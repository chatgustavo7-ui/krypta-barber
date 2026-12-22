import Link from "next/link";
import type { Metadata } from "next";
import { MessageCircle, Search, Users } from "lucide-react";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { daysAgo } from "@/lib/dates";
import { formatDate, formatMoney, formatPhone, whatsappLink } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CustomerDialog } from "./customer-dialog";

export const metadata: Metadata = { title: "Clientes" };

const INACTIVE_DAYS = 45;

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filtro?: string }>;
}) {
  const { tenant } = await requireTenant();
  const { q, filtro } = await searchParams;
  const search = q?.trim() ?? "";
  const inactiveSince = daysAgo(INACTIVE_DAYS);

  const customers = await withTenant(tenant.id, (tx) =>
    tx.customer.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { phone: { contains: search.replace(/\D/g, "") } },
            ],
          }
        : undefined,
      orderBy: { name: "asc" },
      include: {
        appointments: {
          where: { status: "COMPLETED" },
          orderBy: { startsAt: "desc" },
          select: { startsAt: true, totalCents: true },
        },
      },
    }),
  );

  const enriched = customers.map((customer) => {
    const visits = customer.appointments.length;
    const spent = customer.appointments.reduce((sum, a) => sum + a.totalCents, 0);
    const lastVisit = customer.appointments[0]?.startsAt ?? null;
    return {
      ...customer,
      visits,
      spent,
      lastVisit,
      inactive: visits > 0 && lastVisit !== null && lastVisit < inactiveSince,
    };
  });

  const list = filtro === "sumidos" ? enriched.filter((c) => c.inactive) : enriched;
  const inactiveCount = enriched.filter((c) => c.inactive).length;

  return (
    <PageShell>
      <PageHeader
        title="Clientes"
        description={`${enriched.length} cadastrado(s) na sua base.`}
        action={<CustomerDialog />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form className="relative flex-1" action="/painel/clientes">
          {filtro && <input type="hidden" name="filtro" value={filtro} />}
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            name="q"
            defaultValue={search}
            placeholder="Buscar por nome ou WhatsApp"
            className="pl-9"
          />
        </form>

        <div className="flex gap-2">
          <Button
            variant={filtro === "sumidos" ? "outline" : "secondary"}
            size="sm"
            render={<Link href={`/painel/clientes${search ? `?q=${encodeURIComponent(search)}` : ""}`} />}
            nativeButton={false}
          >
            Todos
          </Button>
          <Button
            variant={filtro === "sumidos" ? "secondary" : "outline"}
            size="sm"
            nativeButton={false}
            render={
              <Link
                href={`/painel/clientes?filtro=sumidos${search ? `&q=${encodeURIComponent(search)}` : ""}`}
              />
            }
          >
            Sumidos ({inactiveCount})
          </Button>
        </div>
      </div>

      {list.length === 0 ? (
        <Card className="items-center gap-3 p-12 text-center">
          <Users className="text-muted-foreground size-8" strokeWidth={1.5} />
          <div>
            <p className="font-medium">
              {search || filtro
                ? "Nenhum cliente encontrado com esse filtro."
                : "Sua base de clientes começa aqui."}
            </p>
            <p className="text-muted-foreground mt-1 text-sm">
              Todo cliente atendido pela agenda entra automaticamente nesta lista.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {list.map((customer) => (
              <li key={customer.id} className="flex items-center gap-4 p-4 px-5">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/painel/clientes/${customer.id}`}
                    className="flex items-center gap-2 font-medium hover:underline"
                  >
                    <span className="truncate">{customer.name}</span>
                    {customer.inactive && (
                      <Badge
                        variant="outline"
                        className="border-warning/30 bg-warning/10 text-warning shrink-0"
                      >
                        sumido
                      </Badge>
                    )}
                  </Link>
                  <span className="text-muted-foreground block truncate text-sm">
                    {formatPhone(customer.phone)}
                    {customer.lastVisit &&
                      ` · último corte em ${formatDate(customer.lastVisit)}`}
                  </span>
                </div>

                <div className="hidden text-right sm:block">
                  <span className="block text-sm font-medium tabular-nums">
                    {formatMoney(customer.spent)}
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    {customer.visits} corte(s)
                  </span>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Chamar ${customer.name} no WhatsApp`}
                  nativeButton={false}
                  render={
                    <a
                      href={whatsappLink(customer.phone)}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <MessageCircle className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </PageShell>
  );
}
