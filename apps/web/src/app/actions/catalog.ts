"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { normalizePhone, parseMoneyToCents } from "@/lib/format";
import type { ActionResult } from "@/app/actions/appointments";

// --------------------------------------------------------------------------
// Serviços
// --------------------------------------------------------------------------

const serviceSchema = z.object({
  name: z.string().min(2, "Informe o nome do serviço."),
  priceCents: z.number().int().positive("Informe um preço válido."),
  durationMinutes: z.number().int().positive("Informe a duração em minutos."),
  description: z.string().optional(),
});

function parseService(formData: FormData) {
  return serviceSchema.safeParse({
    name: String(formData.get("name") ?? "").trim(),
    priceCents: parseMoneyToCents(String(formData.get("price") ?? "")),
    durationMinutes: Number(formData.get("durationMinutes") ?? 0),
    description: String(formData.get("description") ?? "").trim(),
  });
}

export async function saveService(
  serviceId: string | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();
  const parsed = parseService(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { name, priceCents, durationMinutes, description } = parsed.data;

  await withTenant(tenant.id, async (tx) => {
    if (serviceId) {
      await tx.service.updateMany({
        where: { id: serviceId },
        data: { name, priceCents, durationMinutes, description: description || null },
      });
    } else {
      const count = await tx.service.count();
      await tx.service.create({
        data: {
          tenantId: tenant.id,
          name,
          priceCents,
          durationMinutes,
          description: description || null,
          displayOrder: count + 1,
        },
      });
    }
  });

  revalidatePath("/painel/servicos");
  return { ok: true };
}

/**
 * Serviço com histórico não é apagado — desativar preserva o que já foi
 * cobrado e some da lista de agendamento.
 */
export async function setServiceActive(
  serviceId: string,
  active: boolean,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  await withTenant(tenant.id, (tx) =>
    tx.service.updateMany({ where: { id: serviceId }, data: { active } }),
  );

  revalidatePath("/painel/servicos");
  return { ok: true };
}

// --------------------------------------------------------------------------
// Equipe
// --------------------------------------------------------------------------

const professionalSchema = z.object({
  name: z.string().min(2, "Informe o nome."),
  phone: z.string().optional(),
  commissionPercent: z.number().int().min(0).max(100, "Comissão entre 0 e 100."),
  bio: z.string().optional(),
});

export async function saveProfessional(
  professionalId: string | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  const parsed = professionalSchema.safeParse({
    name: String(formData.get("name") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    commissionPercent: Number(formData.get("commissionPercent") ?? 0),
    bio: String(formData.get("bio") ?? "").trim(),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { name, phone, commissionPercent, bio } = parsed.data;

  try {
    await withTenant(tenant.id, async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`team:${tenant.id}`}, 0))`;
      if (professionalId) {
        const professional = await tx.professional.findUnique({ where: { id: professionalId } });
        if (!professional) throw new Error("Profissional não encontrado.");
        await tx.professional.update({ where: { id: professionalId }, data: { name, phone: phone ? normalizePhone(phone) : null, commissionPercent, bio: bio || null } });
      } else {
        const subscription = await tx.subscription.findUnique({ where: { tenantId: tenant.id } });
        const activeCount = await tx.professional.count({ where: { active: true } });
        if (subscription?.plan !== "PRO" && activeCount >= 1) throw new Error("O plano Essencial permite um profissional ativo.");
        const count = await tx.professional.count();
        await tx.professional.create({ data: { tenantId: tenant.id, name, phone: phone ? normalizePhone(phone) : null, commissionPercent, bio: bio || null, displayOrder: count } });
      }
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Não consegui salvar o profissional." };
  }

  revalidatePath("/painel/equipe");
  return { ok: true };
}

export async function setProfessionalActive(
  professionalId: string,
  active: boolean,
): Promise<ActionResult> {
  const { tenant } = await requireTenant();

  if (typeof active !== "boolean") return { ok: false, error: "Situação inválida." };
  try {
    await withTenant(tenant.id, async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`team:${tenant.id}`}, 0))`;
      const professional = await tx.professional.findUnique({ where: { id: professionalId } });
      if (!professional) throw new Error("Profissional não encontrado.");
      const remaining = await tx.professional.count({ where: { active: true, id: { not: professionalId } } });
      if (!active && remaining === 0) throw new Error("A barbearia precisa de pelo menos um profissional ativo.");
      const subscription = await tx.subscription.findUnique({ where: { tenantId: tenant.id } });
      if (active && !professional.active && subscription?.plan !== "PRO" && remaining >= 1) throw new Error("O plano Essencial permite um profissional ativo.");
      await tx.professional.update({ where: { id: professionalId }, data: { active } });
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Não consegui atualizar o profissional." };
  }

  revalidatePath("/painel/equipe");
  return { ok: true };
}
