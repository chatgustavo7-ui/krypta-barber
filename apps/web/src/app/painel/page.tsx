import Link from "next/link";
import {
  CalendarDays,
  CircleDollarSign,
  TrendingUp,
  UserPlus,
  UserX,
} from "lucide-react";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { daysAgo, localInstant, todayIn } from "@/lib/dates";
import { formatMoney, formatTime } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/appointment-status";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookingLink } from "./booking-link";

export default async function PanelHome() {
  const { tenant } = await requireTenant();
  const tz = tenant.timezone;
  const today = todayIn(tz);

  const dayStart = localInstant(today, 0, tz);
  const dayEnd = localInstant(today, 24 * 60, tz);
  const monthStart = localInstant(`${today.slice(0, 7)}-01`, 0, tz);
  const thirtyDaysAgo = daysAgo(30);

  const data = await withTenant(tenant.id, async (tx) => {
    const [
      todayAppointments,
      revenueToday,
      revenueMonth,
      customerCount,
      newCustomers,
      finished,
      noShows,
    ] = await Promise.all([
      tx.appointment.findMany({
        where: { startsAt: { gte: dayStart, lt: dayEnd }, status: { not: "CANCELLED" } },
        orderBy: { startsAt: "asc" },
        include: {
          customer: true,
          professional: true,
          services: { include: { service: true } },
        },
      }),
      tx.payment.aggregate({
        _sum: { amountCents: true },
        where: { paidAt: { gte: dayStart, lt: dayEnd } },
      }),
      tx.payment.aggregate({
        _sum: { amountCents: true },
        _count: true,
        where: { paidAt: { gte: monthStart } },
      }),
      tx.customer.count(),
      tx.customer.count({ where: { createdAt: { gte: monthStart } } }),
      tx.appointment.count({
        where: { startsAt: { gte: thirtyDaysAgo }, status: "COMPLETED" },
      }),
      tx.appointment.count({
        where: { startsAt: { gte: thirtyDaysAgo }, status: "NO_SHOW" },
      }),
    ]);

    return {
      todayAppointments,
      revenueToday: revenueToday._sum.amountCents ?? 0,
      revenueMonth: revenueMonth._sum.amountCents ?? 0,
      servedMonth: revenueMonth._count,
      customerCount,
      newCustomers,
      finished,
      noShows,
    };
  });

  const ticket = data.servedMonth > 0 ? Math.round(data.revenueMonth / data.servedMonth) : 0;
  const attended = data.finished + data.noShows;
  const noShowRate = attended > 0 ? Math.round((data.noShows / attended) * 100) : 0;

  return (
    <PageShell>
      <PageHeader
        title={`Olá, ${tenant.ownerName?.split(" ")[0] ?? "tudo certo"}`}
        description="Um resumo do dia e do mês da sua barbearia."
        action={
          <Button render={<Link href="/painel/agenda" />} nativeButton={false}>
            <CalendarDays className="size-4" />
            Abrir agenda
          </Button>
        }
      />

      <BookingLink slug={tenant.slug} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Faturamento hoje"
          value={formatMoney(data.revenueToday)}
          hint={`${data.todayAppointments.length} atendimento(s) na agenda`}
          icon={CircleDollarSign}
        />
        <StatCard
          label="Faturamento do mês"
          value={formatMoney(data.revenueMonth)}
          hint={`${data.servedMonth} serviço(s) pago(s)`}
          icon={TrendingUp}
        />
        <StatCard
          label="Ticket médio"
          value={formatMoney(ticket)}
          hint="Média por atendimento no mês"
          icon={CircleDollarSign}
        />
        <StatCard
          label="Faltas (30 dias)"
          value={`${noShowRate}%`}
          hint={`${data.noShows} de ${attended} atendimentos`}
          icon={UserX}
        />
      </div>

      <Card className="gap-0 p-0">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-display font-semibold">Hoje na cadeira</h2>
          <span className="text-muted-foreground text-sm">
            {data.todayAppointments.length} agendamento(s)
          </span>
        </div>

        {data.todayAppointments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-muted-foreground text-sm">
              Nenhum horário marcado para hoje.
            </p>
            <Button
              render={<Link href="/painel/agenda" />}
              nativeButton={false}
              variant="outline"
              className="mt-4"
            >
              Encaixar um cliente
            </Button>
          </div>
        ) : (
          <ul className="divide-y">
            {data.todayAppointments.map((appointment) => (
              <li
                key={appointment.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 px-5"
              >
                <span className="font-display w-14 text-sm font-semibold tabular-nums">
                  {formatTime(appointment.startsAt)}
                </span>
                <span className="min-w-0 flex-1">
                  <Link
                    href={`/painel/clientes/${appointment.customerId}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {appointment.customer.name}
                  </Link>
                  <span className="text-muted-foreground block truncate text-sm">
                    {appointment.services.map((s) => s.service.name).join(" + ")} ·{" "}
                    {appointment.professional.name}
                  </span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(appointment.totalCents)}
                </span>
                <StatusBadge status={appointment.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Clientes cadastrados"
          value={String(data.customerCount)}
          hint="Total na sua base"
          icon={UserPlus}
        />
        <StatCard
          label="Novos clientes no mês"
          value={String(data.newCustomers)}
          hint="Cadastrados desde o dia 1"
          icon={UserPlus}
        />
      </div>
    </PageShell>
  );
}
