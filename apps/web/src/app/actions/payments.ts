"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAppointmentPix as createInternalAppointmentPix, refreshChargeStatus as refreshInternalChargeStatus } from "@/lib/appointment-payments";
import { readPublicChargeToken } from "@/lib/public-charge-token";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { canEncryptSecrets } from "@/lib/secrets";
import { signOAuthState } from "@/lib/oauth-state";
import {
  authorizeUrl,
  isMarketplaceConfigured,
} from "@/lib/mercadopago-marketplace";

async function requirePaymentOwner() {
  const identity = await requireTenant();
  if (identity.user.role !== "OWNER") throw new Error("Somente o responsável pela barbearia pode configurar o recebimento.");
  return identity;
}

export async function startAccountConnection() {
  const { tenant } = await requirePaymentOwner();

  if (!isMarketplaceConfigured()) {
    return {
      ok: false as const,
      error:
        "O recebimento online ainda não foi ativado nesta instalação. Fale com a Krypta.",
    };
  }
  if (!canEncryptSecrets()) {
    return {
      ok: false as const,
      error: "O servidor não está preparado para guardar credenciais com segurança.",
    };
  }

  return { ok: true as const, url: authorizeUrl(signOAuthState(tenant.id)) };
}

export async function disconnectAccount() {
  const { tenant } = await requirePaymentOwner();

  await withTenant(tenant.id, (tx) =>
    tx.paymentAccount.update({
      where: { tenantId: tenant.id },
      data: { revokedAt: new Date(), depositEnabled: false },
    }),
  );

  revalidatePath("/painel/pagamentos");
  return { ok: true as const };
}

const depositSchema = z.object({
  depositEnabled: z.boolean(),
  depositPercent: z.coerce.number().int().min(10).max(100),
});

export async function updateDepositSettings(input: unknown) {
  const { tenant } = await requirePaymentOwner();
  const parsed = depositSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: "Percentual precisa ficar entre 10% e 100%." };
  }

  const account = await withTenant(tenant.id, (tx) =>
    tx.paymentAccount.findUnique({ where: { tenantId: tenant.id } }),
  );
  if (!account || account.revokedAt) {
    return { ok: false as const, error: "Conecte uma conta de recebimento primeiro." };
  }

  await withTenant(tenant.id, (tx) =>
    tx.paymentAccount.update({ where: { tenantId: tenant.id }, data: parsed.data }),
  );

  revalidatePath("/painel/pagamentos");
  return { ok: true as const };
}

/** Authenticated shop action: identity and price are loaded on the server. */
export async function createAppointmentPix(appointmentId: string) {
  const { tenant } = await requireTenant();
  if (typeof appointmentId !== "string" || !appointmentId) return { ok: false as const, error: "Atendimento inválido." };
  try {
    const data = await withTenant(tenant.id, async (tx) => {
      const appointment = await tx.appointment.findUnique({ where: { id: appointmentId }, include: { customer: true } });
      if (!appointment || ["CANCELLED", "NO_SHOW", "COMPLETED"].includes(appointment.status)) throw new Error("Atendimento indisponível para cobrança.");
      const deposits = await tx.charge.findMany({ where: { appointmentId, kind: "DEPOSIT", status: "PAID" }, select: { amountCents: true, refundedCents: true } });
      const depositedCents = deposits.reduce((sum, deposit) => sum + deposit.amountCents - deposit.refundedCents, 0);
      return { amountCents: appointment.totalCents - depositedCents, payerName: appointment.customer.name };
    });
    const result = await createInternalAppointmentPix({ tenantId: tenant.id, appointmentId, amountCents: data.amountCents, kind: "FULL", description: `Atendimento — ${tenant.name}`, payerName: data.payerName });
    if (!result.ok) return result;
    return { ok: true as const, charge: { id: result.charge.id, amountCents: result.charge.amountCents, pixCode: result.charge.pixCode, pixQrBase64: result.charge.pixQrBase64 } };
  } catch {
    return { ok: false as const, error: "Não foi possível preparar a cobrança deste atendimento." };
  }
}

/** Authenticated staff may only query a charge from the current shop. */
export async function refreshChargeStatus(chargeId: string) {
  const { tenant } = await requireTenant();
  if (typeof chargeId !== "string" || !chargeId) return { status: "CANCELLED" as const };
  return refreshInternalChargeStatus(tenant.id, chargeId);
}

/** Public booking capability cannot select a different shop, charge, amount or status. */
export async function refreshPublicChargeStatus(token: string) {
  const scope = readPublicChargeToken(token);
  if (!scope) return { status: "CANCELLED" as const };
  return refreshInternalChargeStatus(scope.tenantId, scope.chargeId);
}
