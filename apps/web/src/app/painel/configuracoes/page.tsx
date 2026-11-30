import type { Metadata } from "next";
import { withTenant } from "@krypta-barber/db";
import { requireTenant } from "@/lib/tenant";
import { formatPhone } from "@/lib/format";
import { PageHeader, PageShell } from "@/components/page-header";
import { ShopForm } from "./shop-form";
import { HoursForm } from "./hours-form";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { tenant } = await requireTenant();

  const hours = await withTenant(tenant.id, (tx) =>
    tx.businessHours.findMany({
      where: { professionalId: null },
      orderBy: { weekday: "asc" },
    }),
  );

  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const row = hours.find((h) => h.weekday === weekday);
    return {
      weekday,
      closed: row?.closed ?? weekday === 0,
      opensAt: row?.opensAt ?? 9 * 60,
      closesAt: row?.closesAt ?? 19 * 60,
      breakStart: row?.breakStart ?? null,
      breakEnd: row?.breakEnd ?? null,
    };
  });

  return (
    <PageShell>
      <PageHeader
        title="Configurações"
        description="Dados da barbearia, horário de funcionamento e regras de agendamento."
      />

      <ShopForm
        shop={{
          name: tenant.name,
          phone: tenant.phone ? formatPhone(tenant.phone) : "",
          description: tenant.description ?? "",
          addressLine: tenant.addressLine ?? "",
          city: tenant.city ?? "",
          state: tenant.state ?? "",
          minNoticeMinutes: tenant.minNoticeMinutes,
          bookingWindowDays: tenant.bookingWindowDays,
          slotIntervalMinutes: tenant.slotIntervalMinutes,
          slug: tenant.slug,
        }}
      />

      <HoursForm week={week} />
    </PageShell>
  );
}
