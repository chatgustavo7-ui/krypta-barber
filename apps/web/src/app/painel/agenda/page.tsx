import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft, ChevronRight, CalendarPlus } from "lucide-react";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { addDays, localInstant, todayIn } from "@/lib/dates";
import { formatMoney, formatTime, WEEKDAYS } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/appointment-status";
import { NewAppointmentDialog } from "./new-appointment-dialog";
import { AppointmentActions } from "./appointment-actions";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string }>;
}) {
  const { tenant } = await requireTenant();

  // A cobrança por Pix só aparece para quem conectou conta de recebimento.
  const paymentAccount = await withTenant(tenant.id, (tx) =>
    tx.paymentAccount.findUnique({ where: { tenantId: tenant.id } }),
  );
  const pixEnabled = Boolean(paymentAccount && !paymentAccount.revokedAt);
  const tz = tenant.timezone;
  const { dia } = await searchParams;

  const day = /^\d{4}-\d{2}-\d{2}$/.test(dia ?? "") ? dia! : todayIn(tz);
  const dayStart = localInstant(day, 0, tz);
  const dayEnd = localInstant(day, 24 * 60, tz);

  const { appointments, professionals, services, customers } = await withTenant(
    tenant.id,
    async (tx) => ({
      appointments: await tx.appointment.findMany({
        where: { startsAt: { gte: dayStart, lt: dayEnd } },
        orderBy: { startsAt: "asc" },
        include: {
          customer: true,
          professional: true,
          services: { include: { service: true } },
          payment: true,
        },
      }),
      professionals: await tx.professional.findMany({
        where: { active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      }),
      services: await tx.service.findMany({
        where: { active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      }),
      customers: await tx.customer.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, phone: true },
      }),
    }),
  );

  const [y, m, d] = day.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const isToday = day === todayIn(tz);
  const expected = appointments
    .filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")
    .reduce((sum, a) => sum + a.totalCents, 0);

  return (
    <PageShell>
      <PageHeader
        title="Agenda"
        description={`${weekday}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}${isToday ? " · hoje" : ""}`}
        action={
          <NewAppointmentDialog
            day={day}
            professionals={professionals}
            services={services}
            customers={customers}
          />
        }
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Dia anterior"
            render={<Link href={`/painel/agenda?dia=${addDays(day, -1)}`} />}
            nativeButton={false}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próximo dia"
            render={<Link href={`/painel/agenda?dia=${addDays(day, 1)}`} />}
            nativeButton={false}
          >
            <ChevronRight className="size-4" />
          </Button>
          {!isToday && (
            <Button
              variant="ghost"
              size="sm"
              render={<Link href="/painel/agenda" />}
              nativeButton={false}
            >
              Voltar para hoje
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-sm">
          Previsto no dia:{" "}
          <span className="text-foreground font-medium">{formatMoney(expected)}</span>
        </p>
      </div>

      {appointments.length === 0 ? (
        <Card className="items-center gap-3 p-12 text-center">
          <CalendarPlus className="text-muted-foreground size-8" strokeWidth={1.5} />
          <div>
            <p className="font-medium">Nenhum horário marcado neste dia.</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Marque por aqui ou compartilhe seu link para o cliente marcar sozinho.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {appointments.map((appointment) => (
              <li
                key={appointment.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 px-5"
              >
                <div className="w-24 shrink-0">
                  <span className="font-display block text-sm font-semibold tabular-nums">
                    {formatTime(appointment.startsAt)}
                  </span>
                  <span className="text-muted-foreground block text-xs tabular-nums">
                    até {formatTime(appointment.endsAt)}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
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
                  {appointment.notes && (
                    <span className="text-muted-foreground mt-0.5 block truncate text-xs italic">
                      {appointment.notes}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-medium tabular-nums">
                    {formatMoney(appointment.totalCents)}
                  </span>
                  <StatusBadge status={appointment.status} />
                  <AppointmentActions
                    tenantId={tenant.id}
                    pixEnabled={pixEnabled}
                    appointmentId={appointment.id}
                    status={appointment.status}
                    totalCents={appointment.totalCents}
                    customerName={appointment.customer.name}
                    customerPhone={appointment.customer.phone}
                    startsAt={appointment.startsAt.toISOString()}
                    alreadyPaid={appointment.payment !== null}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </PageShell>
  );
}
