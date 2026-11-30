"use server";

import { revalidatePath } from "next/cache";
import { requireTenantOwner } from "@/lib/tenant";
import { cancelPreapproval, createSubscriptionCheckout, getPlatformAccount, getPreapproval, isConfigured } from "@/lib/mercadopago";
import { planById, type PlanId } from "@/lib/plans";
import { canStartCheckout } from "@/lib/subscription-entitlements";
import { reconcileSubscription, withBillingLock } from "@/lib/subscription-reconciler";
import { isSupplierIdentified } from "@/lib/supplier";
import { randomUUID } from "node:crypto";
import { assertSubscriptionPreapproval } from "@/lib/billing-projection";

export type CheckoutResult =
  | { ok: true; checkoutUrl: string }
  | { ok: false; error: string };

export async function startSubscriptionCheckout(
  planId: PlanId,
): Promise<CheckoutResult> {
  const { tenant, user } = await requireTenantOwner();

  if (!isConfigured() || !isSupplierIdentified()) {
    return {
      ok: false,
      error:
        "A contratação ainda está indisponível. Fale com a Krypta antes de iniciar sua assinatura.",
    };
  }

  try {
    if (planId !== "ESSENCIAL") return { ok: false, error: "Somente o plano Essencial está disponível neste lançamento." };
    const plan = planById(planId);
    const platform = await getPlatformAccount();
    const appUrl = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000");
    if (process.env.NODE_ENV === "production" && appUrl.protocol !== "https:") return { ok: false, error: "Endereço seguro do produto ainda não configurado." };
    const intent = await withBillingLock(tenant.id, async (tx): Promise<CheckoutResult | { attemptId: string }> => {
      const subscription = await tx.subscription.findUnique({ where: { tenantId: tenant.id } });
      if (subscription?.checkoutStartedAt) return { ok: false, error: "Uma contratação aguarda conferência. Não repita o pagamento; fale com o suporte." };
      if (tenant.status === "SUSPENDED" || !canStartCheckout(subscription)) return { ok: false, error: "O checkout fica disponível após os 14 dias de teste, quando não houver período pago em andamento." };
      if (subscription!.providerSubscriptionId) {
        const existing = await getPreapproval(subscription!.providerSubscriptionId);
        assertSubscriptionPreapproval({ subscription: { ...subscription!, providerSubscriptionId: subscription!.providerSubscriptionId }, preapproval: existing, expectedCollectorId: platform.id, checkPrice: false });
        if (existing.status === "pending" && subscription!.plan === planId && existing.init_point) {
          assertSubscriptionPreapproval({ subscription: { ...subscription!, providerSubscriptionId: subscription!.providerSubscriptionId }, preapproval: existing, expectedCollectorId: platform.id });
          return { ok: true, checkoutUrl: safeCheckoutUrl(existing.init_point) };
        }
        if (!["cancelled", "canceled"].includes(existing.status)) return { ok: false, error: "Já existe uma contratação em andamento. Confira o pagamento antes de iniciar outra." };
      }
      const attemptId = randomUUID();
      await tx.subscription.update({ where: { tenantId: tenant.id }, data: { checkoutAttemptId: attemptId, checkoutStartedAt: new Date(), plan: planId } });
      return { attemptId };
    });
    if ("ok" in intent) return intent;
    // The intent is committed BEFORE HTTP. A timeout, crash or failed final
    // write leaves it open and blocks any subsequent create.
    const preapproval = await createSubscriptionCheckout({ tenantId: tenant.id, attemptId: intent.attemptId, planName: plan.name, priceCents: plan.priceCents, payerEmail: tenant.email ?? user.email, backUrl: new URL("/painel/assinatura", appUrl).href });
    assertSubscriptionPreapproval({ subscription: { tenantId: tenant.id, plan: planId, providerSubscriptionId: preapproval.id, checkoutAttemptId: intent.attemptId }, preapproval, expectedCollectorId: platform.id });
    if (!preapproval.init_point || preapproval.status !== "pending") throw new Error("Checkout não confirmado pelo provedor.");
    const checkoutUrl = safeCheckoutUrl(preapproval.init_point);
    await withBillingLock(tenant.id, async (tx) => {
      const current = await tx.subscription.findUnique({ where: { tenantId: tenant.id } });
      if (current?.checkoutAttemptId !== intent.attemptId || !current.checkoutStartedAt) throw new Error("Tentativa mudou durante o checkout.");
      await tx.subscription.update({ where: { tenantId: tenant.id }, data: { providerSubscriptionId: preapproval.id, checkoutStartedAt: null, cancelledAt: null, status: "PAST_DUE", currentPeriodEnd: null, paidPeriodVerified: false } });
    });
    revalidatePath("/painel/assinatura");
    return { ok: true, checkoutUrl };
  } catch {
    return { ok: false, error: "Não foi possível confirmar o checkout. Nenhuma contratação foi confirmada nesta tela; fale com o suporte antes de tentar novamente." };
  }
}

function safeCheckoutUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !["www.mercadopago.com.br", "mercadopago.com.br"].includes(url.hostname)) throw new Error("Endereço de checkout inválido.");
  return url.href;
}

export async function cancelSubscription(): Promise<{ ok: boolean; error?: string }> {
  const { tenant } = await requireTenantOwner();
  try {
    await withBillingLock(tenant.id, async (tx) => {
      const subscription = await tx.subscription.findUnique({ where: { tenantId: tenant.id } });
      if (!subscription) throw new Error("Assinatura não encontrada.");
      if (subscription.checkoutStartedAt) throw new Error("Contratação incerta exige revisão antes de cancelar.");
      if (subscription.providerSubscriptionId) {
        const current = await getPreapproval(subscription.providerSubscriptionId);
        const platform = await getPlatformAccount();
        assertSubscriptionPreapproval({ subscription: { ...subscription, providerSubscriptionId: subscription.providerSubscriptionId }, preapproval: current, expectedCollectorId: platform.id, checkPrice: false });
        if (!["cancelled", "canceled"].includes(current.status)) {
          const cancelled = await cancelPreapproval(subscription.providerSubscriptionId);
          if (cancelled.id !== subscription.providerSubscriptionId || !["cancelled", "canceled"].includes(cancelled.status)) throw new Error("Cancelamento não confirmado.");
        }
      }
      await tx.subscription.update({ where: { tenantId: tenant.id }, data: { status: "CANCELLED", cancelledAt: subscription.cancelledAt ?? new Date() } });
      const currentTenant = await tx.tenant.findUnique({ where: { id: tenant.id }, select: { status: true } });
      if (currentTenant?.status !== "SUSPENDED") await tx.tenant.update({ where: { id: tenant.id }, data: { status: "CANCELLED" } });
      // A verified paid period remains accessible until its end.
    });
    revalidatePath("/painel/assinatura");
    return { ok: true };
  } catch { return { ok: false, error: "Cancelamento não confirmado. Consulte o suporte antes de repetir." }; }
}

export async function refreshSubscription(): Promise<{ ok: boolean; error?: string }> {
  const { tenant } = await requireTenantOwner();
  try { await reconcileSubscription(tenant.id); revalidatePath("/painel/assinatura"); return { ok: true }; }
  catch { return { ok: false, error: "Pagamento não confirmado nesta consulta. Nenhum acesso foi liberado por autorização de cobrança." }; }
}
