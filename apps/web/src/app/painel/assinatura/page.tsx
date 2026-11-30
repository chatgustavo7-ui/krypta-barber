import type { Metadata } from "next";
import { AlertTriangle, Check } from "lucide-react";
import { prisma } from "@krypta-barber/db";
import { requireTenantIdentity } from "@/lib/tenant";
import { isConfigured } from "@/lib/mercadopago";
import { daysUntil } from "@/lib/dates";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { formatDate, formatMoney } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckoutButton } from "./checkout-button";
import { BillingActions } from "./billing-actions";
import { canExportSubscription, canStartCheckout, hasSubscriptionAccess } from "@/lib/subscription-entitlements";
import { isSupplierIdentified } from "@/lib/supplier";

export const metadata: Metadata = { title: "Assinatura" };

const STATUS_LABEL = {
  TRIALING: { label: "Em teste grátis", className: "bg-brand/15 text-foreground border-brand/30" },
  ACTIVE: { label: "Ativa", className: "bg-success/15 text-success border-success/30" },
  PAST_DUE: {
    label: "Pagamento pendente",
    className: "bg-warning/15 text-warning border-warning/30",
  },
  CANCELLED: {
    label: "Cancelada",
    className: "bg-destructive/12 text-destructive border-destructive/25",
  },
} as const;

export default async function SubscriptionPage() {
  const { tenant, user } = await requireTenantIdentity();

  const subscription = await prisma.subscription.findUnique({
    where: { tenantId: tenant.id },
  });

  const recordedStatus = subscription?.status ?? "TRIALING";
  const status = recordedStatus === "ACTIVE" && !subscription?.paidPeriodVerified
    ? subscription?.trialEndsAt && subscription.trialEndsAt > new Date() ? "TRIALING" : "PAST_DUE"
    : recordedStatus;
  const badge = STATUS_LABEL[status];
  const currentPlan = subscription?.plan ?? "ESSENCIAL";
  const trialDaysLeft = subscription?.trialEndsAt
    ? daysUntil(subscription.trialEndsAt)
    : null;
  const checkoutAvailable = user.role === "OWNER" && tenant.status !== "SUSPENDED" && isConfigured() && isSupplierIdentified() && canStartCheckout(subscription);
  const accessAvailable = tenant.status !== "SUSPENDED" && hasSubscriptionAccess(subscription);

  return (
    <PageShell>
      <PageHeader
        title="Assinatura"
        description="Seu plano do Krypta Barber e a forma de pagamento."
      />

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-display text-lg font-semibold">
                Plano {PLANS.find((p) => p.id === currentPlan)?.name}
              </h2>
              <Badge variant="outline" className={badge.className}>
                {badge.label}
              </Badge>
            </div>

            <p className="text-muted-foreground mt-2 text-sm">
              {status === "TRIALING" && trialDaysLeft !== null
                ? trialDaysLeft > 0
                  ? `Faltam ${trialDaysLeft} dia(s) de teste grátis. Depois disso, assine para manter a agenda no ar.`
                  : "Seu período de teste terminou. Assine para continuar usando."
                : status === "ACTIVE"
                  ? subscription?.currentPeriodEnd
                    ? `Período pago disponível até ${formatDate(subscription.currentPeriodEnd)}.`
                    : "Aguardando confirmação de pagamento."
                  : status === "PAST_DUE"
                    ? "Encontramos um problema no último pagamento. Regularize para não perder a agenda."
                    : subscription?.currentPeriodEnd && accessAvailable
                      ? `Próximas cobranças canceladas. Período pago disponível até ${formatDate(subscription.currentPeriodEnd)}.`
                      : "Assinatura cancelada. Solicite suporte se precisar retomar."}
            </p>
          </div>
        </div>
      </Card>

      {user.role === "OWNER" && <Card className="p-6">
        <h2 className="font-display text-lg font-semibold">Sua conta e seus dados</h2>
        <p className="text-muted-foreground mt-2 text-sm">Autorização de cobrança não significa pagamento aprovado. Confira o período pago acima.</p>
        {subscription?.checkoutStartedAt && <p className="mt-2 text-sm">Uma contratação aguarda conferência. Não inicie outro pagamento; fale com o suporte.</p>}
        <BillingActions cancelled={status === "CANCELLED"} />
        {canExportSubscription(subscription) && <div className="mt-4 flex gap-4 text-sm">
          <a href="/api/conta/exportar?formato=json" className="underline">Exportar a base em JSON</a>
          <a href="/api/conta/exportar?formato=csv" className="underline">Clientes em CSV</a>
        </div>}
        <p className="text-muted-foreground mt-4 text-sm">Para exclusão de dados, escreva para <a className="underline" href="mailto:contato@krypta.online">contato@krypta.online</a>. O pedido exige confirmação do responsável e revisão de obrigações de retenção.</p>
      </Card>}

      {(!isConfigured() || !isSupplierIdentified()) && (
        <Card className="border-warning/30 bg-warning/5 flex-row items-start gap-3 p-4">
          <AlertTriangle className="text-warning mt-0.5 size-5 shrink-0" />
          <div className="text-sm">
            <p className="font-medium">Contratação ainda indisponível.</p>
            <p className="text-muted-foreground mt-1">
              Fale com a Krypta antes de iniciar a assinatura. Seu período de teste é preservado.
            </p>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {PLANS.map((plan) => {
          const current = plan.id === currentPlan && status === "ACTIVE";
          return (
            <Card
              key={plan.id}
              className={
                plan.highlight ? "border-brand/40 p-6" : "p-6"
              }
            >
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold">{plan.name}</h3>
                <span className="font-display text-xl font-semibold">
                  {formatMoney(plan.priceCents)}
                  <span className="text-muted-foreground text-sm font-normal">/mês</span>
                </span>
              </div>
              <p className="text-muted-foreground mt-1 text-sm">{plan.tagline}</p>

              <ul className="mt-5 space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2.5 text-sm">
                    <Check className="text-brand mt-0.5 size-4 shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                {current ? (
                  <p className="text-muted-foreground text-center text-sm">
                    Este é o seu plano atual.
                  </p>
                ) : (
                  <CheckoutButton planId={plan.id} planName={plan.name} disabled={!checkoutAvailable} />
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <p className="text-muted-foreground text-sm">
        Teste de {TRIAL_DAYS} dias sem cartão. O checkout fica disponível depois do teste.
        A cobrança usa os meios disponibilizados pelo Mercado Pago e pode ser cancelada a qualquer momento — sem multa e sem
        fidelidade.
      </p>
    </PageShell>
  );
}
