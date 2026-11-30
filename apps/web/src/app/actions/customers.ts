"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { normalizePhone } from "@/lib/format";
import type { ActionResult } from "@/app/actions/appointments";

const customerSchema = z.object({
  name: z.string().min(2, "Informe o nome do cliente."),
  phone: z.string().min(10, "Informe o WhatsApp com DDD."),
  email: z.string().email("E-mail inválido.").or(z.literal("")).optional(),
  birthDate: z.string().optional(),
  notes: z.string().optional(),
  marketingOptIn: z.boolean(),
});

function parse(formData: FormData) {
  return customerSchema.safeParse({
    name: String(formData.get("name") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    birthDate: String(formData.get("birthDate") ?? "").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
    marketingOptIn: formData.get("marketingOptIn") === "on",
  });
}

export async function createCustomer(formData: FormData): Promise<ActionResult> {
  const { tenant } = await requireTenant();
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { name, phone, email, birthDate, notes, marketingOptIn } = parsed.data;

  try {
    await withTenant(tenant.id, (tx) =>
      tx.customer.create({
        data: {
          tenantId: tenant.id,
          name,
          phone: normalizePhone(phone),
          email: email || null,
          birthDate: birthDate ? new Date(birthDate) : null,
          notes: notes || null,
          marketingOptIn,
          optInAt: marketingOptIn ? new Date() : null,
        },
      }),
    );
  } catch {
    // The unique index on (tenantId, phone) is what stops the same person from
    // being cadastrado twice.
    return { ok: false, error: "Já existe um cliente com esse WhatsApp." };
  }

  revalidatePath("/painel/clientes");
  return { ok: true };
}

export async function updateCustomer(
  customerId: string,
  formData: FormData,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { name, phone, email, birthDate, notes, marketingOptIn } = parsed.data;

  try {
    await withTenant(tenant.id, async (tx) => {
      const current = await tx.customer.findUnique({ where: { id: customerId } });
      if (!current) throw new Error("Cliente não encontrado.");

      await tx.customer.update({
        where: { id: customerId },
        data: {
          name,
          phone: normalizePhone(phone),
          email: email || null,
          birthDate: birthDate ? new Date(birthDate) : null,
          notes: notes || null,
          marketingOptIn,
          // Keeps the original consent date instead of refreshing it on every edit.
          optInAt: marketingOptIn ? (current.optInAt ?? new Date()) : null,
        },
      });
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Não consegui salvar.",
    };
  }

  revalidatePath("/painel/clientes");
  revalidatePath(`/painel/clientes/${customerId}`);
  return { ok: true };
}

/** Apaga o cliente e o histórico dele — usado para pedido de exclusão (LGPD). */
export async function deleteCustomer(customerId: string): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  await withTenant(tenant.id, async (tx) => {
    await tx.appointment.deleteMany({ where: { customerId } });
    await tx.customer.deleteMany({ where: { id: customerId } });
  });

  revalidatePath("/painel/clientes");
  return { ok: true };
}
