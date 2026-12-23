/**
 * Demo data for local development.
 *
 * Creates two barbershops on purpose: isolation is only believable when there is
 * a second tenant whose data must never show up in the first one's panel.
 */
import bcrypt from "bcryptjs";
import { PrismaClient, type Prisma } from "@prisma/client";
import { withTenant } from "../src/index";

const prisma = new PrismaClient();

/**
 * The app client connects as `krypta_app`, which RLS correctly stops from
 * touching another tenant's rows — including during a wipe. Resetting is an
 * owner-level operation, so it gets the migration connection.
 */
const owner = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATE_URL } },
});

// Em produção o deploy passa uma senha gerada; "barbeiro123" é só conveniência local.
if (process.env.NODE_ENV === "production" && !process.env.SEED_PASSWORD) {
  throw new Error("Defina SEED_PASSWORD: a senha local é pública e não serve em produção.");
}
const DEMO_PASSWORD = process.env.SEED_PASSWORD ?? "barbeiro123";

function at(daysFromToday: number, hour: number, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function seedShop(input: {
  slug: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  phone: string;
  city: string;
  professionals: string[];
  customers: Array<{ name: string; phone: string; birthDate?: Date }>;
}) {
  const tenant = await prisma.tenant.create({
    data: {
      slug: input.slug,
      name: input.name,
      ownerName: input.ownerName,
      email: input.ownerEmail,
      phone: input.phone,
      city: input.city,
      state: "PR",
      status: "ACTIVE",
      description: `${input.name} — cortes, barba e cuidados na régua.`,
      subscription: {
        create: {
          plan: "ESSENCIAL",
          status: "TRIALING",
          trialEndsAt: at(14, 23, 59),
        },
      },
      users: {
        create: {
          email: input.ownerEmail,
          name: input.ownerName,
          role: "OWNER",
          passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
        },
      },
    },
  });

  await withTenant(tenant.id, async (tx) => {
    const services = await Promise.all(
      [
        { name: "Corte masculino", durationMinutes: 45, priceCents: 4500, displayOrder: 1 },
        { name: "Barba", durationMinutes: 30, priceCents: 3500, displayOrder: 2 },
        { name: "Corte + Barba", durationMinutes: 70, priceCents: 7000, displayOrder: 3 },
        { name: "Pezinho", durationMinutes: 15, priceCents: 2000, displayOrder: 4 },
      ].map((s) => tx.service.create({ data: { ...s, tenantId: tenant.id } })),
    );

    const professionals = await Promise.all(
      input.professionals.map((name, i) =>
        tx.professional.create({
          data: {
            tenantId: tenant.id,
            name,
            displayOrder: i,
            commissionPercent: 40,
          },
        }),
      ),
    );

    // Terça a sábado, 9h às 19h, almoço 12h-13h. Domingo e segunda fechado.
    await tx.businessHours.createMany({
      data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        tenantId: tenant.id,
        weekday,
        opensAt: 9 * 60,
        closesAt: 19 * 60,
        breakStart: 12 * 60,
        breakEnd: 13 * 60,
        closed: weekday === 0 || weekday === 1,
      })),
    });

    const customers = await Promise.all(
      input.customers.map((c) =>
        tx.customer.create({
          data: {
            tenantId: tenant.id,
            name: c.name,
            phone: c.phone,
            birthDate: c.birthDate,
            marketingOptIn: true,
            optInAt: new Date(),
          },
        }),
      ),
    );

    // Shops seeded with fewer customers than bookings just reuse them.
    const who = (i: number) => customers[i % customers.length];
    const by = (i: number) => professionals[i % professionals.length];

    const bookings: Array<{
      customer: (typeof customers)[number];
      professional: (typeof professionals)[number];
      service: (typeof services)[number];
      start: Date;
      status: Prisma.AppointmentCreateInput["status"];
    }> = [
      { customer: who(0), professional: by(0), service: services[2], start: at(-21, 10), status: "COMPLETED" },
      { customer: who(1), professional: by(0), service: services[0], start: at(-14, 14), status: "COMPLETED" },
      { customer: who(2), professional: by(1), service: services[1], start: at(-10, 16), status: "COMPLETED" },
      { customer: who(0), professional: by(0), service: services[0], start: at(-7, 10), status: "COMPLETED" },
      { customer: who(3), professional: by(0), service: services[3], start: at(-5, 11), status: "NO_SHOW" },
      { customer: who(1), professional: by(1), service: services[2], start: at(-2, 15), status: "COMPLETED" },
      { customer: who(2), professional: by(0), service: services[0], start: at(0, 14), status: "CONFIRMED" },
      { customer: who(4), professional: by(0), service: services[1], start: at(0, 16, 30), status: "SCHEDULED" },
      { customer: who(3), professional: by(1), service: services[2], start: at(1, 9), status: "SCHEDULED" },
      { customer: who(0), professional: by(0), service: services[0], start: at(2, 10), status: "SCHEDULED" },
    ];

    for (const b of bookings) {
      const endsAt = new Date(b.start.getTime() + b.service.durationMinutes * 60_000);
      const appointment = await tx.appointment.create({
        data: {
          tenantId: tenant.id,
          customerId: b.customer.id,
          professionalId: b.professional.id,
          startsAt: b.start,
          endsAt,
          status: b.status,
          source: b.start < new Date() ? "ADMIN" : "ONLINE",
          totalCents: b.service.priceCents,
          completedAt: b.status === "COMPLETED" ? endsAt : null,
          services: {
            create: {
              serviceId: b.service.id,
              priceCents: b.service.priceCents,
              durationMinutes: b.service.durationMinutes,
            },
          },
        },
      });

      if (b.status === "COMPLETED") {
        await tx.payment.create({
          data: {
            tenantId: tenant.id,
            appointmentId: appointment.id,
            amountCents: b.service.priceCents,
            method: b.service.priceCents > 5000 ? "PIX" : "CASH",
            paidAt: endsAt,
          },
        });
      }
    }
  });

  return tenant;
}

async function main() {
  // Appointments go first: appointment_services holds a RESTRICT on serviceId so
  // that a service with history can never be silently deleted, which also means
  // the tenant cascade cannot clear it on its own.
  await owner.appointment.deleteMany();
  await owner.session.deleteMany();
  await owner.user.deleteMany();
  await owner.tenant.deleteMany();

  await prisma.user.create({
    data: {
      email: "admin@krypta.online",
      name: "Krypta Admin",
      role: "KRYPTA_ADMIN",
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
    },
  });

  const vertice = await seedShop({
    slug: "barbearia-vertice",
    name: "Barbearia Vértice",
    ownerName: "Marcos Ferreira",
    ownerEmail: "marcos@vertice.com.br",
    phone: "5545999990001",
    city: "Cascavel",
    professionals: ["Marcos Ferreira", "Diego Alves"],
    customers: [
      { name: "João Pedro Silva", phone: "5545998880001", birthDate: new Date("1992-04-12") },
      { name: "Rafael Souza", phone: "5545998880002", birthDate: new Date("1988-09-30") },
      { name: "Lucas Martins", phone: "5545998880003" },
      { name: "André Ribeiro", phone: "5545998880004", birthDate: new Date("1995-01-21") },
      { name: "Bruno Carvalho", phone: "5545998880005" },
    ],
  });

  const corteReal = await seedShop({
    slug: "corte-real",
    name: "Corte Real",
    ownerName: "Tiago Nunes",
    ownerEmail: "tiago@cortereal.com.br",
    phone: "5545999990002",
    city: "Toledo",
    professionals: ["Tiago Nunes"],
    customers: [
      { name: "Cliente da Corte Real", phone: "5545997770001" },
      { name: "Outro Cliente Corte Real", phone: "5545997770002" },
    ],
  });

  console.log("Seed pronto.");
  console.log(`  ${vertice.name} (/b/${vertice.slug}) — marcos@vertice.com.br`);
  console.log(`  ${corteReal.name} (/b/${corteReal.slug}) — tiago@cortereal.com.br`);
  console.log(`  Krypta admin — admin@krypta.online`);
  console.log(`  Senha de todos: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await owner.$disconnect();
  });
