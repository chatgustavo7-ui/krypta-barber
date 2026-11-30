"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AppointmentStatus, PaymentMethod } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { withTenant } from "@krypta-barber/db";
import { assertSlotFree, lockProfessional } from "@/lib/availability";
import { localInstant } from "@/lib/dates";
import { normalizePhone } from "@/lib/format";

export type ActionResult = { ok: true } | { ok: false; error: string };

const createSchema = z.object({
  customerId: z.string().optional(),
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  professionalId: z.string().min(1, "Escolha o profissional."),
  serviceIds: z.array(z.string()).min(1, "Escolha pelo menos um serviço."),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Horário inválido."),
  notes: z.string().optional(),
});

export async function createAppointment(formData: FormData): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  const parsed = createSchema.safeParse({
    customerId: (formData.get("customerId") as string) || undefined,
    customerName: (formData.get("customerName") as string) || undefined,
    customerPhone: (formData.get("customerPhone") as string) || undefined,
    professionalId: formData.get("professionalId"),
    serviceIds: formData.getAll("serviceIds").map(String).filter(Boolean),
    day: formData.get("day"),
    time: formData.get("time"),
    notes: (formData.get("notes") as string) || undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const input = parsed.data;

  if (!input.customerId && !(input.customerName && input.customerPhone)) {
    return { ok: false, error: "Informe o cliente: escolha um existente ou digite nome e WhatsApp." };
  }

  try {
    await withTenant(tenant.id, async (tx) => {
      await lockProfessional(tx, tenant.id, input.professionalId);
      const services = await tx.service.findMany({ where: { id: { in: input.serviceIds }, active: true } });
      if (services.length !== input.serviceIds.length) throw new Error("Serviço não encontrado.");
      const duration = services.reduce((sum, service) => sum + service.durationMinutes, 0);
      const total = services.reduce((sum, service) => sum + service.priceCents, 0);
      const [hour, minute] = input.time.split(":").map(Number);
      const startsAt = localInstant(input.day, hour * 60 + minute, tenant.timezone);
      const endsAt = new Date(startsAt.getTime() + duration * 60_000);
      await assertSlotFree(tx, { professionalId: input.professionalId, startsAt, endsAt });
      let customerId = input.customerId;
      if (customerId) {
        if (!await tx.customer.findUnique({ where: { id: customerId } })) throw new Error("Cliente não encontrado.");
      } else {
        const phone = normalizePhone(input.customerPhone!);
        customerId = (await tx.customer.upsert({
          where: { tenantId_phone: { tenantId: tenant.id, phone } },
          create: { tenantId: tenant.id, name: input.customerName!.trim(), phone, marketingOptIn: false }, update: {},
        })).id;
      }
      await tx.appointment.create({ data: {
        tenantId: tenant.id, customerId, professionalId: input.professionalId, startsAt, endsAt,
        totalCents: total, notes: input.notes, source: "ADMIN",
        services: { create: services.map((service) => ({ serviceId: service.id, priceCents: service.priceCents, durationMinutes: service.durationMinutes })) },
      } });
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Não consegui salvar o agendamento.",
    };
  }

  revalidatePath("/painel", "layout");
  return { ok: true };
}

export async function setAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  if (!z.enum(["SCHEDULED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]).safeParse(status).success) {
    return { ok: false, error: "Situação inválida." };
  }
  try {
    await withTenant(tenant.id, async (tx) => {
      const before = await tx.appointment.findUnique({ where: { id: appointmentId } });
      if (!before) throw new Error("Agendamento não encontrado.");
      await lockProfessional(tx, tenant.id, before.professionalId);
      const appointment = await tx.appointment.findUnique({ where: { id: appointmentId } });
      if (!appointment) throw new Error("Agendamento não encontrado.");
      if (status !== "CANCELLED" && status !== "NO_SHOW") {
        await assertSlotFree(tx, { professionalId: appointment.professionalId, startsAt: appointment.startsAt, endsAt: appointment.endsAt, excludeAppointmentId: appointmentId });
      }
      await tx.appointment.update({ where: { id: appointmentId }, data: {
        status, completedAt: status === "COMPLETED" ? new Date() : null,
        cancelledAt: status === "CANCELLED" ? new Date() : null,
      } });
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Não consegui atualizar o atendimento." };
  }

  revalidatePath("/painel", "layout");
  return { ok: true };
}

/**
 * Marks the appointment as served and records what came in. Payment and status
 * move together because that is how it happens at the counter.
 */
export async function completeWithPayment(
  appointmentId: string,
  method: PaymentMethod,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();
  if (!z.enum(["CASH", "PIX", "DEBIT", "CREDIT", "OTHER"]).safeParse(method).success) return { ok: false, error: "Forma de pagamento inválida." };

  try {
    await withTenant(tenant.id, async (tx) => {
      const before = await tx.appointment.findUnique({ where: { id: appointmentId } });
      if (!before) throw new Error("Agendamento não encontrado.");
      await lockProfessional(tx, tenant.id, before.professionalId);
      const appointment = await tx.appointment.findUnique({ where: { id: appointmentId } });
      if (!appointment || ["CANCELLED", "NO_SHOW"].includes(appointment.status)) throw new Error("Atendimento indisponível.");
      await assertSlotFree(tx, { professionalId: appointment.professionalId, startsAt: appointment.startsAt, endsAt: appointment.endsAt, excludeAppointmentId: appointmentId });
      const pending = await tx.charge.findFirst({ where: { appointmentId, status: "PENDING" } });
      if (pending) throw new Error("Consulte o Pix pendente antes de registrar outro recebimento.");
      const paidFull = await tx.charge.findFirst({ where: { appointmentId, kind: "FULL", status: "PAID" } });
      const amountCents = appointment.totalCents;

      await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });

      // Repeating completion is not a new receipt and cannot restore a refund.
      const receipt = await tx.payment.findUnique({ where: { appointmentId } });
      if (!paidFull && !receipt) {
        await tx.payment.create({ data: { tenantId: tenant.id, appointmentId, amountCents, method } });
        // The new total receipt includes the paid net deposits known now.
        // Repeated completion cannot attach a later Pix to this manual receipt.
        await tx.charge.updateMany({ where: { appointmentId, kind: "DEPOSIT", status: "PAID" }, data: { receiptIncluded: true } });
      }
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Não consegui registrar o pagamento.",
    };
  }

  revalidatePath("/painel", "layout");
  return { ok: true };
}
