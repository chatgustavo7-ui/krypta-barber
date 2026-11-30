import type { Metadata } from "next";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { formatDuration, formatMoney } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ServiceDialog } from "./service-dialog";
import { ServiceToggle } from "./service-toggle";

export const metadata: Metadata = { title: "Serviços" };

export default async function ServicesPage() {
  const { tenant } = await requireTenant();

  const services = await withTenant(tenant.id, (tx) =>
    tx.service.findMany({
      orderBy: [{ active: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { appointments: true } } },
    }),
  );

  return (
    <PageShell>
      <PageHeader
        title="Serviços"
        description="O que você oferece, quanto custa e quanto tempo leva na cadeira."
        action={<ServiceDialog />}
      />

      {services.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="font-medium">Nenhum serviço cadastrado.</p>
          <p className="text-muted-foreground mt-1 text-sm">
            O cliente só consegue agendar depois que existir pelo menos um serviço.
          </p>
        </Card>
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {services.map((service) => (
              <li key={service.id} className="flex items-center gap-4 p-4 px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{service.name}</span>
                    {!service.active && (
                      <Badge variant="outline" className="text-muted-foreground shrink-0">
                        inativo
                      </Badge>
                    )}
                  </div>
                  <span className="text-muted-foreground block text-sm">
                    {formatMoney(service.priceCents)} ·{" "}
                    {formatDuration(service.durationMinutes)}
                    {service._count.appointments > 0 &&
                      ` · ${service._count.appointments} atendimento(s)`}
                  </span>
                  {service.description && (
                    <span className="text-muted-foreground block truncate text-xs">
                      {service.description}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <ServiceDialog
                    service={{
                      id: service.id,
                      name: service.name,
                      priceCents: service.priceCents,
                      durationMinutes: service.durationMinutes,
                      description: service.description,
                    }}
                  />
                  <ServiceToggle serviceId={service.id} active={service.active} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </PageShell>
  );
}
