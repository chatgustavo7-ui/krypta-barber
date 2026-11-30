import { hasSubscriptionAccess } from "@/lib/subscription-entitlements";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MapPin, Phone } from "lucide-react";
import { prisma, withTenant } from "@krypta-barber/db";
import { todayIn } from "@/lib/dates";
import { formatPhone, initials } from "@/lib/format";
import { KVertice } from "@/components/logo";
import { BookingFlow } from "./booking-flow";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { slug }, include: { subscription: true } });
  if (!tenant) return { title: "Barbearia não encontrada" };

  return {
    title: `${tenant.name} — agende seu horário`,
    description:
      tenant.description ?? `Agende online na ${tenant.name}. Escolha o serviço e o horário.`,
  };
}

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { slug }, include: { subscription: true } });
  if (!tenant) notFound();

  const closed = tenant.status === "SUSPENDED" || !hasSubscriptionAccess(tenant.subscription);

  const { services, professionals } = await withTenant(tenant.id, async (tx) => ({
    services: await tx.service.findMany({
      where: { active: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    professionals: await tx.professional.findMany({
      where: { active: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
  }));

  const address = [tenant.addressLine, tenant.city, tenant.state]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex min-h-full flex-col bg-[#071A2D] text-[#F6F8FA]">
      <header className="border-b border-white/10">
        <div className="mx-auto max-w-2xl px-5 py-8">
          <div className="flex items-center gap-4">
            <div className="bg-brand/15 text-brand font-display flex size-14 shrink-0 items-center justify-center rounded-2xl text-lg font-semibold">
              {initials(tenant.name)}
            </div>
            <div className="min-w-0">
              <h1 className="font-display truncate text-2xl font-semibold tracking-tight">
                {tenant.name}
              </h1>
              {tenant.description && (
                <p className="mt-0.5 line-clamp-2 text-sm text-white/60">
                  {tenant.description}
                </p>
              )}
            </div>
          </div>

          {(address || tenant.phone) && (
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/55">
              {address && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4" />
                  {address}
                </span>
              )}
              {tenant.phone && (
                <a
                  href={`tel:${tenant.phone}`}
                  className="flex items-center gap-1.5 hover:text-white"
                >
                  <Phone className="size-4" />
                  {formatPhone(tenant.phone)}
                </a>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
        {closed ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
            <p className="font-medium">
              Esta barbearia não está aceitando agendamentos online no momento.
            </p>
            {tenant.phone && (
              <p className="mt-2 text-sm text-white/60">
                Fale direto pelo telefone {formatPhone(tenant.phone)}.
              </p>
            )}
          </div>
        ) : services.length === 0 || professionals.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
            <p className="font-medium">Agendamento online ainda não configurado.</p>
            <p className="mt-2 text-sm text-white/60">
              A barbearia precisa cadastrar serviços e profissionais.
            </p>
          </div>
        ) : (
          <BookingFlow
            slug={tenant.slug}
            today={todayIn(tenant.timezone)}
            bookingWindowDays={tenant.bookingWindowDays}
            services={services.map((s) => ({
              id: s.id,
              name: s.name,
              description: s.description,
              priceCents: s.priceCents,
              durationMinutes: s.durationMinutes,
            }))}
            professionals={professionals.map((p) => ({
              id: p.id,
              name: p.name,
              bio: p.bio,
            }))}
          />
        )}
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-2 px-5 py-6 text-xs text-white/40">
          <KVertice className="h-3.5" />
          Agenda por Krypta Barber
        </div>
      </footer>
    </div>
  );
}
