import Link from "next/link";
import type { Metadata } from "next";
import { Building2, CircleDollarSign, Users } from "lucide-react";
import { prisma } from "@krypta-barber/db";
import { requireKryptaAdmin } from "@/lib/tenant";
import { PLANS } from "@/lib/plans";
import { formatDate, formatMoney, formatPhone } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Krypta Admin" };

const STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-success/15 text-success border-success/30",
  TRIALING: "bg-brand/15 text-foreground border-brand/30",
  PAST_DUE: "bg-warning/15 text-warning border-warning/30",
  SUSPENDED: "bg-destructive/12 text-destructive border-destructive/25",
  CANCELLED: "bg-muted text-muted-foreground border-transparent",
};

export default async function KryptaAdminPage() {
  await requireKryptaAdmin();

  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      subscription: true,
      _count: { select: { users: true, customers: true, appointments: true } },
    },
  });

  const active = tenants.filter((t) => t.status === "ACTIVE");
  const trialing = tenants.filter((t) => t.status === "TRIALING");

  // Receita recorrente contratada: soma do preço do plano de cada assinatura ativa.
  const mrr = active.reduce((sum, tenant) => {
    const plan = PLANS.find((p) => p.id === (tenant.subscription?.plan ?? "ESSENCIAL"));
    return sum + (plan?.priceCents ?? 0);
  }, 0);

  return (
    <div className="min-h-full">
      <header className="flex h-16 items-center justify-between border-b px-5">
        <div className="flex items-center gap-3">
          <Logo />
          <Badge variant="outline">admin</Badge>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm">
            Sair
          </Button>
        </form>
      </header>

      <PageShell>
        <PageHeader
          title="Barbearias"
          description="Todas as contas do Krypta Barber e o estado da assinatura de cada uma."
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Assinaturas ativas"
            value={String(active.length)}
            hint={`${trialing.length} em teste grátis`}
            icon={Building2}
          />
          <StatCard
            label="Receita recorrente"
            value={formatMoney(mrr)}
            hint="por mês, das contas ativas"
            icon={CircleDollarSign}
          />
          <StatCard
            label="Clientes finais"
            value={String(tenants.reduce((sum, t) => sum + t._count.customers, 0))}
            hint="somando todas as barbearias"
            icon={Users}
          />
        </div>

        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {tenants.map((tenant) => (
              <li key={tenant.id} className="flex flex-wrap items-center gap-4 p-4 px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{tenant.name}</span>
                    <Badge
                      variant="outline"
                      className={STATUS_STYLE[tenant.status] ?? ""}
                    >
                      {tenant.status.toLowerCase()}
                    </Badge>
                    <Badge variant="outline" className="text-muted-foreground">
                      {tenant.subscription?.plan.toLowerCase() ?? "sem plano"}
                    </Badge>
                  </div>
                  <span className="text-muted-foreground block truncate text-sm">
                    /b/{tenant.slug}
                    {tenant.phone && ` · ${formatPhone(tenant.phone)}`}
                    {tenant.email && ` · ${tenant.email}`}
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    Criada em {formatDate(tenant.createdAt)} ·{" "}
                    {tenant._count.customers} cliente(s) ·{" "}
                    {tenant._count.appointments} agendamento(s)
                  </span>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link href={`/b/${tenant.slug}`} target="_blank" rel="noreferrer" />
                  }
                >
                  Ver página
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </PageShell>
    </div>
  );
}
