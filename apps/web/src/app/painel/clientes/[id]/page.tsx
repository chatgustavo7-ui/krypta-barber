import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Cake, CircleDollarSign, MessageCircle, Scissors } from "lucide-react";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { daysSince } from "@/lib/dates";
import {
  formatDate,
  formatMoney,
  formatPhone,
  formatTime,
  whatsappLink,
} from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/appointment-status";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CustomerDialog } from "../customer-dialog";

export const metadata: Metadata = { title: "Ficha do cliente" };

export default async function CustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { tenant } = await requireTenant();

  const customer = await withTenant(tenant.id, (tx) =>
    tx.customer.findUnique({
      where: { id },
      include: {
        appointments: {
          orderBy: { startsAt: "desc" },
          include: {
            professional: true,
            services: { include: { service: true } },
            payment: true,
          },
        },
      },
    }),
  );

  if (!customer) notFound();

  const completed = customer.appointments.filter((a) => a.status === "COMPLETED");
  const spent = completed.reduce((sum, a) => sum + a.totalCents, 0);
  const noShows = customer.appointments.filter((a) => a.status === "NO_SHOW").length;
  const ticket = completed.length > 0 ? Math.round(spent / completed.length) : 0;
  const lastVisit = completed[0]?.startsAt ?? null;

  // Média de dias entre cortes: ajuda a saber quando o cliente está atrasado.
  let averageGap: number | null = null;
  if (completed.length > 1) {
    const gaps = completed
      .slice(0, -1)
      .map(
        (a, i) =>
          (a.startsAt.getTime() - completed[i + 1].startsAt.getTime()) /
          (24 * 60 * 60 * 1000),
      );
    averageGap = Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length);
  }

  const sinceLastVisit = lastVisit ? daysSince(lastVisit) : null;

  return (
    <PageShell>
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 w-fit"
        render={<Link href="/painel/clientes" />}
        nativeButton={false}
      >
        <ArrowLeft className="size-4" />
        Clientes
      </Button>

      <PageHeader
        title={customer.name}
        description={formatPhone(customer.phone)}
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <a href={whatsappLink(customer.phone)} target="_blank" rel="noreferrer" />
              }
            >
              <MessageCircle className="size-4" />
              WhatsApp
            </Button>
            <CustomerDialog
              customer={{
                id: customer.id,
                name: customer.name,
                phone: customer.phone,
                email: customer.email,
                birthDate: customer.birthDate
                  ? customer.birthDate.toISOString().slice(0, 10)
                  : null,
                notes: customer.notes,
                marketingOptIn: customer.marketingOptIn,
              }}
            />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Já gastou"
          value={formatMoney(spent)}
          hint={`${completed.length} corte(s) concluído(s)`}
          icon={CircleDollarSign}
        />
        <StatCard label="Ticket médio" value={formatMoney(ticket)} icon={CircleDollarSign} />
        <StatCard
          label="Última visita"
          value={lastVisit ? formatDate(lastVisit) : "—"}
          hint={sinceLastVisit !== null ? `há ${sinceLastVisit} dia(s)` : "ainda não veio"}
          icon={Scissors}
        />
        <StatCard
          label="Volta a cada"
          value={averageGap ? `${averageGap} dias` : "—"}
          hint={noShows > 0 ? `${noShows} falta(s) registrada(s)` : "sem faltas"}
          icon={Cake}
        />
      </div>

      {(customer.notes || customer.birthDate) && (
        <Card className="gap-2 p-5">
          {customer.birthDate && (
            <p className="text-sm">
              <span className="text-muted-foreground">Aniversário: </span>
              {formatDate(customer.birthDate)}
            </p>
          )}
          {customer.notes && (
            <p className="text-sm">
              <span className="text-muted-foreground">Preferências: </span>
              {customer.notes}
            </p>
          )}
          {!customer.marketingOptIn && (
            <p className="text-muted-foreground text-xs">
              Este cliente não autorizou receber mensagens de campanha.
            </p>
          )}
        </Card>
      )}

      <Card className="gap-0 p-0">
        <div className="border-b p-5">
          <h2 className="font-display font-semibold">Histórico</h2>
        </div>

        {customer.appointments.length === 0 ? (
          <p className="text-muted-foreground p-10 text-center text-sm">
            Nenhum atendimento registrado ainda.
          </p>
        ) : (
          <ul className="divide-y">
            {customer.appointments.map((appointment) => (
              <li
                key={appointment.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 px-5"
              >
                <div className="w-28 shrink-0">
                  <span className="block text-sm font-medium tabular-nums">
                    {formatDate(appointment.startsAt)}
                  </span>
                  <span className="text-muted-foreground block text-xs tabular-nums">
                    {formatTime(appointment.startsAt)}
                  </span>
                </div>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {appointment.services.map((s) => s.service.name).join(" + ")}
                  <span className="text-muted-foreground">
                    {" "}
                    · {appointment.professional.name}
                  </span>
                </span>
                <span className="text-sm font-medium tabular-nums">
                  {formatMoney(appointment.totalCents)}
                </span>
                <StatusBadge status={appointment.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageShell>
  );
}
