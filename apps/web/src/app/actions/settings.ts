"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma, withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { normalizePhone, timeToMinutes } from "@/lib/format";
import type { ActionResult } from "@/app/actions/appointments";

const shopSchema = z.object({
  name: z.string().min(2, "Informe o nome da barbearia."),
  phone: z.string().optional(),
  description: z.string().optional(),
  addressLine: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  minNoticeMinutes: z.number().int().min(0).max(60 * 24 * 7),
  bookingWindowDays: z.number().int().min(1).max(180),
  slotIntervalMinutes: z.number().int().min(5).max(120),
});

export async function updateShop(formData: FormData): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  const parsed = shopSchema.safeParse({
    name: String(formData.get("name") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    addressLine: String(formData.get("addressLine") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    state: String(formData.get("state") ?? "").trim(),
    minNoticeMinutes: Number(formData.get("minNoticeMinutes") ?? 60),
    bookingWindowDays: Number(formData.get("bookingWindowDays") ?? 60),
    slotIntervalMinutes: Number(formData.get("slotIntervalMinutes") ?? 15),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const data = parsed.data;

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      name: data.name,
      phone: data.phone ? normalizePhone(data.phone) : null,
      description: data.description || null,
      addressLine: data.addressLine || null,
      city: data.city || null,
      state: data.state || null,
      minNoticeMinutes: data.minNoticeMinutes,
      bookingWindowDays: data.bookingWindowDays,
      slotIntervalMinutes: data.slotIntervalMinutes,
    },
  });

  revalidatePath("/painel", "layout");
  revalidatePath(`/b/${tenant.slug}`);
  return { ok: true };
}

/**
 * Grava os sete dias de uma vez: o formulário manda a semana inteira, e salvar
 * dia a dia deixaria a agenda inconsistente no meio do caminho.
 */
export async function updateBusinessHours(formData: FormData): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    // The form sends the day as open; an unchecked switch sends nothing at all.
    const closed = formData.get(`open-${weekday}`) !== "on";
    const opensAt = timeToMinutes(String(formData.get(`opensAt-${weekday}`) ?? "09:00"));
    const closesAt = timeToMinutes(String(formData.get(`closesAt-${weekday}`) ?? "19:00"));
    const breakStartRaw = String(formData.get(`breakStart-${weekday}`) ?? "");
    const breakEndRaw = String(formData.get(`breakEnd-${weekday}`) ?? "");

    return {
      weekday,
      closed,
      opensAt,
      closesAt,
      breakStart: breakStartRaw ? timeToMinutes(breakStartRaw) : null,
      breakEnd: breakEndRaw ? timeToMinutes(breakEndRaw) : null,
    };
  });

  const invalid = week.find((d) => !d.closed && d.closesAt <= d.opensAt);
  if (invalid) {
    return { ok: false, error: "O horário de fechamento precisa ser depois da abertura." };
  }

  await withTenant(tenant.id, async (tx) => {
    for (const day of week) {
      // Not an upsert: the composite unique includes the nullable
      // professionalId, and Postgres does not match NULL in a unique lookup.
      const existing = await tx.businessHours.findFirst({
        where: { professionalId: null, weekday: day.weekday },
        select: { id: true },
      });

      if (existing) {
        await tx.businessHours.update({ where: { id: existing.id }, data: day });
      } else {
        await tx.businessHours.create({ data: { tenantId: tenant.id, ...day } });
      }
    }
  });

  revalidatePath("/painel/configuracoes");
  revalidatePath(`/b/${tenant.slug}`);
  return { ok: true };
}
