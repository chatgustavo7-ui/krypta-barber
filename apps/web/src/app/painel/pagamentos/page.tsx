import type { Metadata } from "next";
import { AlertTriangle, Banknote, CheckCircle2, ShieldCheck } from "lucide-react";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import {
  isMarketplaceConfigured,
  PLATFORM_FEE_PERCENT,
} from "@/lib/mercadopago-marketplace";
import { formatMoney } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConnectAccount } from "./connect-account";
import { DepositForm } from "./deposit-form";

export const metadata: Metadata = { title: "Recebimentos" };

const ERROS: Record<string, string> = {
  "autorizacao-incompleta": "O Mercado Pago não devolveu a autorização. Tente de novo.",
  "link-expirado": "O link de conexão venceu. Comece de novo, leva menos de um minuto.",
  "outra-sessao": "Entre na conta da barbearia que iniciou a conexão e comece de novo.",
  "falha-na-conexao": "Não foi possível concluir a conexão com o Mercado Pago.",
};

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ conectado?: string; erro?: string }>;
}) {
  const { tenant } = await requireTenant();
  const { conectado, erro } = await searchParams;

  const account = await withTenant(tenant.id, (tx) =>
    tx.paymentAccount.findUnique({ where: { tenantId: tenant.id } }),
  );

  const recent = await withTenant(tenant.id, (tx) =>
    tx.charge.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { appointment: { include: { customer: true, payment: { select: { id: true } } } } },
    }),
  );

  const connected = Boolean(account && !account.revokedAt);
  const received = recent
    .filter((c) => c.status === "PAID")
    .reduce((sum, c) => sum + c.amountCents - c.refundedCents, 0);

  return (
    <PageShell>
      <PageHeader
        title="Recebimentos"
        description="Receba do seu cliente por Pix, direto na sua conta."
      />

      {erro && ERROS[erro] && (
        <Card className="border-destructive/30 bg-destructive/5 flex-row items-start gap-3 p-4">
          <AlertTriangle className="text-destructive mt-0.5 size-5 shrink-0" />
          <p className="text-sm">{ERROS[erro]}</p>
        </Card>
      )}

      {conectado && (
        <Card className="border-success/30 bg-success/5 flex-row items-start gap-3 p-4">
          <CheckCircle2 className="text-success mt-0.5 size-5 shrink-0" />
          <p className="text-sm">
            Conta conectada. Agora você pode cobrar sinal no agendamento online e gerar
            Pix na hora de fechar a comanda.
          </p>
        </Card>
      )}

      <Card className="gap-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-lg font-semibold">Sua conta Mercado Pago</h2>
              {connected ? (
                <Badge variant="outline" className="bg-success/15 text-success border-success/30">
                  conectada
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">
                  não conectada
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground mt-2 text-sm">
              O dinheiro do corte cai na <strong>sua</strong> conta, não na da Krypta.
              A gente só intermedia a cobrança e retém {PLATFORM_FEE_PERCENT}% por
              transação — nada é cobrado quando o cliente paga em dinheiro na cadeira.
            </p>
            {connected && account?.liveMode === false && (
              <p className="text-warning mt-2 text-sm">
                Conectada em modo de teste: os Pix gerados não movimentam dinheiro de
                verdade ainda.
              </p>
            )}
          </div>

          <ConnectAccount connected={connected} available={isMarketplaceConfigured()} />
        </div>

        {!isMarketplaceConfigured() && (
          <div className="bg-muted/60 flex gap-3 rounded-lg p-4">
            <ShieldCheck className="text-muted-foreground mt-0.5 size-5 shrink-0" />
            <p className="text-muted-foreground text-sm">
              O recebimento online ainda não foi ativado nesta instalação do Krypta
              Barber. Assim que a Krypta ligar a integração, o botão acima conecta sua
              conta em um clique.
            </p>
          </div>
        )}
      </Card>

      {connected && account && (
        <DepositForm
          depositEnabled={account.depositEnabled}
          depositPercent={account.depositPercent}
        />
      )}

      <Card className="gap-0 p-0">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="font-display font-semibold">Últimas cobranças</h2>
            <p className="text-muted-foreground text-sm">
              Nestas cobranças: {formatMoney(received)} após devoluções, antes das taxas.
            </p>
          </div>
          <Banknote className="text-muted-foreground size-5" />
        </div>

        {recent.length === 0 ? (
          <p className="text-muted-foreground p-10 text-center text-sm">
            Nenhuma cobrança online ainda.
          </p>
        ) : (
          <ul className="divide-y">
            {recent.map((charge) => (
              <li key={charge.id} className="flex flex-wrap items-center gap-4 p-4 px-5">
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {charge.appointment?.customer.name ?? "Cobrança avulsa"}
                  </span>
                  <span className="text-muted-foreground font-mono text-xs">
                    {charge.kind === "DEPOSIT" ? "sinal" : "valor cheio"} ·{" "}
                    {new Intl.DateTimeFormat("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(charge.createdAt)}
                  </span>
                  {(charge.status === "PAID" || charge.status === "REFUNDED") && !charge.receiptIncluded && charge.appointment?.payment && (
                    <p className="text-warning mt-1 text-xs">Confira este Pix com o recebimento já registrado. A correspondência precisa ser confirmada; o registro foi preservado. Concilie os valores com o suporte.</p>
                  )}
                </div>
                <div className="text-right text-sm tabular-nums">
                  <span className="block">Valor original: {formatMoney(charge.amountCents)}</span>
                  {charge.refundedCents > 0 && <span className="text-muted-foreground block">Devolvido: {formatMoney(charge.refundedCents)}</span>}
                  {(charge.status === "PAID" || charge.status === "REFUNDED") && <span className="block">Recebido após devoluções: {formatMoney(charge.amountCents - charge.refundedCents)}</span>}
                  {charge.feeCents > 0 && <span className="text-muted-foreground block text-xs">Taxa original calculada: {formatMoney(charge.feeCents)}. Confira o saldo no Mercado Pago.</span>}
                </div>
                <Badge
                  variant="outline"
                  className={
                    charge.status === "PAID"
                      ? "bg-success/15 text-success border-success/30"
                      : charge.status === "PENDING"
                        ? "bg-warning/15 text-warning border-warning/30"
                        : "text-muted-foreground"
                  }
                >
                  {charge.status === "PAID"
                    ? charge.refundedCents > 0 ? "devolução parcial" : "pago"
                    : charge.status === "PENDING"
                      ? "aguardando"
                      : charge.status === "EXPIRED"
                        ? "venceu"
                        : charge.status === "REFUNDED" ? "devolvido" : "cancelado"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageShell>
  );
}
