import type { Metadata } from "next";
import Link from "next/link";
import { CircleDollarSign, Clock, Repeat, TrendingUp } from "lucide-react";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { localInstant, todayIn, addDays } from "@/lib/dates";
import { formatMoney, WEEKDAYS_SHORT } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Relatórios" };

const RANGES = [
  { days: 7, label: "7 dias" },
  { days: 30, label: "30 dias" },
  { days: 90, label: "90 dias" },
];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const { tenant } = await requireTenant();
  const tz = tenant.timezone;
  const { periodo } = await searchParams;

  const days = RANGES.find((r) => String(r.days) === periodo)?.days ?? 30;
  const today = todayIn(tz);
  const from = localInstant(addDays(today, -(days - 1)), 0, tz);
  const to = localInstant(addDays(today, 1), 0, tz);

  const data = await withTenant(tenant.id, async (tx) => {
    const [payments, appointments, professionals, services] = await Promise.all([
      tx.payment.findMany({
        where: { paidAt: { gte: from, lt: to } },
        select: { amountCents: true, paidAt: true, method: true },
      }),
      tx.appointment.findMany({
        where: { startsAt: { gte: from, lt: to } },
        select: {
          status: true,
          startsAt: true,
          totalCents: true,
          professionalId: true,
          customerId: true,
          source: true,
          services: { select: { serviceId: true, priceCents: true } },
        },
      }),
      tx.professional.findMany({ select: { id: true, name: true } }),
      tx.service.findMany({ select: { id: true, name: true } }),
    ]);

    return { payments, appointments, professionals, services };
  });

  const revenue = data.payments.reduce((sum, p) => sum + p.amountCents, 0);
  const served = data.appointments.filter((a) => a.status === "COMPLETED").length;
  const noShows = data.appointments.filter((a) => a.status === "NO_SHOW").length;
  const ticket = served > 0 ? Math.round(revenue / served) : 0;
  const online = data.appointments.filter((a) => a.source === "ONLINE").length;

  // Faturamento por dia da semana e por hora: mostram onde está o movimento.
  const byWeekday = new Array(7).fill(0) as number[];
  const byHour = new Map<number, number>();
  for (const payment of data.payments) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      hour: "numeric",
      hour12: false,
    }).formatToParts(payment.paidAt);
    const weekdayName = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
    const index = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekdayName);
    byWeekday[index === -1 ? 0 : index] += payment.amountCents;

    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    byHour.set(hour, (byHour.get(hour) ?? 0) + payment.amountCents);
  }

  const maxWeekday = Math.max(...byWeekday, 1);
  const peakHours = [...byHour.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  const byProfessional = data.professionals
    .map((pro) => {
      const done = data.appointments.filter(
        (a) => a.professionalId === pro.id && a.status === "COMPLETED",
      );
      return {
        name: pro.name,
        count: done.length,
        total: done.reduce((sum, a) => sum + a.totalCents, 0),
      };
    })
    .filter((p) => p.count > 0)
    .sort((a, b) => b.total - a.total);

  const byService = data.services
    .map((service) => {
      const rows = data.appointments
        .filter((a) => a.status === "COMPLETED")
        .flatMap((a) => a.services.filter((s) => s.serviceId === service.id));
      return {
        name: service.name,
        count: rows.length,
        total: rows.reduce((sum, s) => sum + s.priceCents, 0),
      };
    })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.total - a.total);

  const uniqueCustomers = new Set(
    data.appointments.filter((a) => a.status === "COMPLETED").map((a) => a.customerId),
  ).size;
  const returnRate =
    uniqueCustomers > 0 ? Math.round(((served - uniqueCustomers) / served) * 100) : 0;

  return (
    <PageShell>
      <PageHeader
        title="Relatórios"
        description="Onde está o dinheiro, o movimento e o que dá para melhorar."
        action={
          <div className="flex gap-2">
            {RANGES.map((range) => (
              <Button
                key={range.days}
                size="sm"
                variant={range.days === days ? "secondary" : "outline"}
                render={<Link href={`/painel/relatorios?periodo=${range.days}`} />}
                nativeButton={false}
              >
                {range.label}
              </Button>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Faturamento"
          value={formatMoney(revenue)}
          hint={`${served} atendimento(s) concluído(s)`}
          icon={CircleDollarSign}
        />
        <StatCard label="Ticket médio" value={formatMoney(ticket)} icon={TrendingUp} />
        <StatCard
          label="Agendamento online"
          value={`${online}`}
          hint="marcados pelo seu link"
          icon={Repeat}
        />
        <StatCard
          label="Faltas"
          value={`${noShows}`}
          hint={
            served + noShows > 0
              ? `${Math.round((noShows / (served + noShows)) * 100)}% dos atendimentos`
              : "sem registros"
          }
          icon={Clock}
        />
      </div>

      <Card className="p-6">
        <h2 className="font-display font-semibold">Faturamento por dia da semana</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Serve para decidir em que dia vale abrir mais cedo — ou fechar.
        </p>
        <div className="mt-6 flex items-end gap-2">
          {byWeekday.map((value, index) => (
            <div key={index} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-muted-foreground text-xs tabular-nums">
                {value > 0 ? formatMoney(value).replace("R$ ", "") : ""}
              </span>
              <div
                className="bg-brand/70 w-full rounded-t"
                style={{ height: `${Math.max((value / maxWeekday) * 120, 3)}px` }}
              />
              <span className="text-muted-foreground text-xs">
                {WEEKDAYS_SHORT[index]}
              </span>
            </div>
          ))}
        </div>
        {peakHours.length > 0 && (
          <p className="text-muted-foreground mt-6 text-sm">
            Horários que mais rendem:{" "}
            <span className="text-foreground font-medium">
              {peakHours.map(([hour]) => `${String(hour).padStart(2, "0")}h`).join(", ")}
            </span>
          </p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="gap-0 p-0">
          <div className="border-b p-5">
            <h2 className="font-display font-semibold">Por profissional</h2>
          </div>
          {byProfessional.length === 0 ? (
            <p className="text-muted-foreground p-8 text-center text-sm">
              Nenhum atendimento concluído no período.
            </p>
          ) : (
            <ul className="divide-y">
              {byProfessional.map((row) => (
                <li key={row.name} className="flex items-center justify-between p-4 px-5">
                  <span className="min-w-0 truncate">
                    <span className="block font-medium">{row.name}</span>
                    <span className="text-muted-foreground text-sm">
                      {row.count} atendimento(s)
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{formatMoney(row.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="gap-0 p-0">
          <div className="border-b p-5">
            <h2 className="font-display font-semibold">Serviços mais rentáveis</h2>
          </div>
          {byService.length === 0 ? (
            <p className="text-muted-foreground p-8 text-center text-sm">
              Nenhum serviço concluído no período.
            </p>
          ) : (
            <ul className="divide-y">
              {byService.map((row) => (
                <li key={row.name} className="flex items-center justify-between p-4 px-5">
                  <span className="min-w-0 truncate">
                    <span className="block font-medium">{row.name}</span>
                    <span className="text-muted-foreground text-sm">{row.count}x</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatMoney(row.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="font-display font-semibold">Retorno de clientes</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {served > 0 ? (
            <>
              {uniqueCustomers} cliente(s) diferente(s) geraram {served} atendimento(s) —{" "}
              <span className="text-foreground font-medium">{returnRate}%</span> do movimento
              veio de gente que voltou. Cliente que volta custa menos que cliente novo.
            </>
          ) : (
            "Ainda não há atendimentos concluídos para medir retorno."
          )}
        </p>
      </Card>
    </PageShell>
  );
}
