import type { Metadata } from "next";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { formatPhone, initials } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ProfessionalDialog } from "./professional-dialog";
import { ProfessionalToggle } from "./professional-toggle";

export const metadata: Metadata = { title: "Equipe" };

export default async function TeamPage() {
  const { tenant } = await requireTenant();

  const professionals = await withTenant(tenant.id, (tx) =>
    tx.professional.findMany({
      orderBy: [{ active: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { appointments: true } },
      },
    }),
  );

  return (
    <PageShell>
      <PageHeader
        title="Equipe"
        description="Quem atende na barbearia. Cada profissional tem a própria agenda."
        action={<ProfessionalDialog />}
      />

      <Card className="gap-0 p-0">
        <ul className="divide-y">
          {professionals.map((professional) => (
            <li key={professional.id} className="flex items-center gap-4 p-4 px-5">
              <Avatar className="size-10">
                <AvatarFallback className="bg-brand/15 text-sm font-semibold">
                  {initials(professional.name)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{professional.name}</span>
                  {!professional.active && (
                    <Badge variant="outline" className="text-muted-foreground shrink-0">
                      inativo
                    </Badge>
                  )}
                </div>
                <span className="text-muted-foreground block truncate text-sm">
                  {professional.phone ? formatPhone(professional.phone) : "sem telefone"}
                  {professional.commissionPercent > 0 &&
                    ` · comissão ${professional.commissionPercent}%`}
                  {professional._count.appointments > 0 &&
                    ` · ${professional._count.appointments} atendimento(s)`}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <ProfessionalDialog
                  professional={{
                    id: professional.id,
                    name: professional.name,
                    phone: professional.phone,
                    commissionPercent: professional.commissionPercent,
                    bio: professional.bio,
                  }}
                />
                <ProfessionalToggle
                  professionalId={professional.id}
                  active={professional.active}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </PageShell>
  );
}
