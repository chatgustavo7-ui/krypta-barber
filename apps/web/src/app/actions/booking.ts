"use server";

import { z } from "zod";
import { signPublicChargeToken } from "@/lib/public-charge-token";
import { hasSubscriptionAccess } from "@/lib/subscription-entitlements";
import { prisma, withTenant } from "@krypta-barber/db";
import { findAvailableSlots, assertSlotFree, assertPublicSchedule, lockProfessional } from "@/lib/availability";
import { localInstant, todayIn, addDays } from "@/lib/dates";
import { normalizePhone } from "@/lib/format";
import { createAppointmentPix } from "@/lib/appointment-payments";

export type SlotOption = {
  time: string;
  professionalId: string;
  professionalName: string;
};

/**
 * Horários livres para a página pública. Devolve um horário por relógio; quando
 * mais de um profissional está livre no mesmo minuto, fica o primeiro da ordem
 * de exibição — o cliente escolhe o profissional antes, se quiser um específico.
 */
export async function getPublicSlots(
  slug: string,
  day: string,
  serviceIds: string[],
  professionalId?: string,
): Promise<SlotOption[]> {
  const tenant = await prisma.tenant.findUnique({ where: { slug }, include: { subscription: true } });
  if (!tenant || tenant.status === "SUSPENDED" || !hasSubscriptionAccess(tenant.subscription)) {
    return [];
  }

  if (!isDay(day) || day < todayIn(tenant.timezone) || day >= addDays(todayIn(tenant.timezone), tenant.bookingWindowDays) ||
      !Array.isArray(serviceIds) || serviceIds.length === 0 || serviceIds.length > 30 || serviceIds.some((id) => typeof id !== "string")) return [];

  const duration = await withTenant(tenant.id, async (tx) => {
    const services = await tx.service.findMany({
      where: { id: { in: serviceIds }, active: true },
      select: { durationMinutes: true },
    });
    return services.reduce((sum, s) => sum + s.durationMinutes, 0);
  });

  if (duration === 0) return [];

  const slots = await findAvailableSlots({
    tenantId: tenant.id,
    timezone: tenant.timezone,
    day,
    durationMinutes: duration,
    slotIntervalMinutes: tenant.slotIntervalMinutes,
    minNoticeMinutes: tenant.minNoticeMinutes,
    professionalId,
  });

  const byTime = new Map<string, SlotOption>();
  for (const slot of slots) {
    const time = new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: tenant.timezone,
    }).format(slot.startsAt);

    if (!byTime.has(time)) {
      byTime.set(time, {
        time,
        professionalId: slot.professionalId,
        professionalName: slot.professionalName,
      });
    }
  }

  return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
}

function isDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const bookingSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(2, "Informe seu nome."),
  phone: z.string().min(10, "Informe seu WhatsApp com DDD."),
  serviceIds: z.array(z.string().min(1)).min(1, "Escolha ao menos um serviço.").max(30),
  professionalId: z.string().min(1, "Escolha o profissional."),
  day: z.string().refine(isDay, "Data inválida."),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Horário inválido."),
  notes: z.string().optional(),
});

/** Pix do sinal, quando a barbearia exige pagamento para segurar o horário. */
export type BookingDeposit = {
  statusToken: string;
  amountCents: number;
  code: string | null;
  qrBase64: string | null;
  expiresAt: string | null;
};

export type BookingResult =
  | {
      ok: true;
      when: string;
      shopPhone: string | null;
      shopName: string;
      deposit?: BookingDeposit;
    }
  | { ok: false; error: string };

export async function bookPublicAppointment(
  formData: FormData,
): Promise<BookingResult> {
  const parsed = bookingSchema.safeParse({
    slug: formData.get("slug"),
    name: String(formData.get("name") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    serviceIds: formData.getAll("serviceIds").map(String).filter(Boolean),
    professionalId: formData.get("professionalId"),
    day: formData.get("day"),
    time: formData.get("time"),
    notes: String(formData.get("notes") ?? "").trim(),
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const input = parsed.data;
  const tenant = await prisma.tenant.findUnique({ where: { slug: input.slug }, include: { subscription: true } });
  if (!tenant) return { ok: false, error: "Barbearia não encontrada." };
  if (tenant.status === "SUSPENDED" || !hasSubscriptionAccess(tenant.subscription)) {
    return { ok: false, error: "Esta barbearia não está aceitando agendamentos online." };
  }

  try {
    const { appointment, prepared } = await withTenant(tenant.id, async (tx) => {
      await lockProfessional(tx, tenant.id, input.professionalId);
      const services = await tx.service.findMany({ where: { id: { in: input.serviceIds }, active: true } });
      if (services.length !== input.serviceIds.length) throw new Error("Serviço indisponível.");
      const duration = services.reduce((sum, service) => sum + service.durationMinutes, 0);
      const total = services.reduce((sum, service) => sum + service.priceCents, 0);
      const [hour, minute] = input.time.split(":").map(Number);
      const startsAt = localInstant(input.day, hour * 60 + minute, tenant.timezone);
      const endsAt = new Date(startsAt.getTime() + duration * 60_000);
      if (input.day < todayIn(tenant.timezone) || input.day >= addDays(todayIn(tenant.timezone), tenant.bookingWindowDays) ||
          startsAt.getTime() < Date.now() + tenant.minNoticeMinutes * 60_000) throw new Error("Horário fora do período disponível para agendamento.");
      await assertSlotFree(tx, { professionalId: input.professionalId, startsAt, endsAt });
      await assertPublicSchedule(tx, { professionalId: input.professionalId, day: input.day, minute: hour * 60 + minute, durationMinutes: duration, timezone: tenant.timezone });
      const phone = normalizePhone(input.phone);
      const customer = await tx.customer.upsert({
        where: { tenantId_phone: { tenantId: tenant.id, phone } },
        create: { tenantId: tenant.id, name: input.name, phone, marketingOptIn: false },
        update: {},
      });
      const appointment = await tx.appointment.create({ data: {
        tenantId: tenant.id, customerId: customer.id, professionalId: input.professionalId,
        startsAt, endsAt, totalCents: total, notes: input.notes || null, source: "ONLINE",
        services: { create: services.map((service) => ({ serviceId: service.id, priceCents: service.priceCents, durationMinutes: service.durationMinutes })) },
      } });
      return { appointment, prepared: { startsAt, total } };
    });

    // Sinal: a loja só consegue exigir se tiver conta conectada, então as duas
    // condições andam juntas. Falha ao gerar o Pix não derruba o agendamento —
    // o horário fica marcado e o barbeiro cobra do jeito dele.
    const account = await withTenant(tenant.id, (tx) =>
      tx.paymentAccount.findUnique({ where: { tenantId: tenant.id } }),
    );

    let deposit: BookingDeposit | undefined;
    if (account && !account.revokedAt && account.depositEnabled) {
      const amountCents = Math.round((prepared.total * account.depositPercent) / 100);
      const charge = await createAppointmentPix({
        tenantId: tenant.id,
        appointmentId: appointment.id,
        amountCents,
        kind: "DEPOSIT",
        description: `Sinal — ${tenant.name}`,
        payerName: input.name,
      });

      if (charge.ok) {
        deposit = {
          statusToken: signPublicChargeToken(tenant.id, charge.charge.id),
          amountCents: charge.charge.amountCents,
          code: charge.charge.pixCode,
          qrBase64: charge.charge.pixQrBase64,
          expiresAt: charge.charge.expiresAt?.toISOString() ?? null,
        };
      }
    }

    const when = new Intl.DateTimeFormat("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: tenant.timezone,
    }).format(prepared.startsAt);

    return { ok: true, when, shopPhone: tenant.phone, shopName: tenant.name, deposit };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Não consegui concluir o agendamento.",
    };
  }
}
