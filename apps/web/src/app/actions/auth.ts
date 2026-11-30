"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma, withTenant } from "@krypta-barber/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { slugify } from "@/lib/slug";
import { TRIAL_DAYS, type PlanId } from "@/lib/plans";

export type ActionState = { error?: string } | undefined;

const signInSchema = z.object({
  email: z.string().email("E-mail inválido."),
  password: z.string().min(1, "Informe a senha."),
});

export async function signIn(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  // Same message either way: telling them the e-mail exists helps whoever is
  // guessing at the door.
  if (!user || !user.active || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "E-mail ou senha incorretos." };
  }

  await createSession(user.id);
  redirect(user.role === "KRYPTA_ADMIN" ? "/krypta-admin" : "/painel");
}

const signUpSchema = z.object({
  shopName: z.string().min(2, "Informe o nome da barbearia."),
  ownerName: z.string().min(2, "Informe seu nome."),
  email: z.string().email("E-mail inválido."),
  phone: z.string().min(10, "Informe um WhatsApp válido com DDD."),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres."),
  // PRO remains a legacy database value, never a plan accepted for new accounts.
  plan: z.literal("ESSENCIAL"),
});

async function uniqueSlug(base: string) {
  const root = slugify(base) || "barbearia";
  for (let attempt = 0; ; attempt++) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    const taken = await prisma.tenant.findUnique({ where: { slug: candidate } });
    if (!taken) return candidate;
  }
}

export async function signUp(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    shopName: String(formData.get("shopName") ?? "").trim(),
    ownerName: String(formData.get("ownerName") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    phone: String(formData.get("phone") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    plan: (String(formData.get("plan") ?? "ESSENCIAL").toUpperCase() as PlanId) || "ESSENCIAL",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { shopName, ownerName, email, phone, password, plan } = parsed.data;

  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Já existe uma conta com este e-mail." };
  }

  const slug = await uniqueSlug(shopName);
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

  const tenant = await prisma.tenant.create({
    data: {
      slug,
      name: shopName,
      ownerName,
      email,
      phone: normalizePhone(phone),
      status: "TRIALING",
      subscription: { create: { plan, status: "TRIALING", trialEndsAt } },
      users: {
        create: {
          email,
          name: ownerName,
          role: "OWNER",
          passwordHash: await hashPassword(password),
        },
      },
    },
    include: { users: true },
  });

  // A shop that opens with an empty agenda has nothing to show the first
  // customer, so it starts with the usual services and hours already set.
  await withTenant(tenant.id, async (tx) => {
    await tx.professional.create({
      data: { tenantId: tenant.id, name: ownerName, phone: normalizePhone(phone) },
    });

    await tx.service.createMany({
      data: [
        { tenantId: tenant.id, name: "Corte masculino", durationMinutes: 45, priceCents: 4500, displayOrder: 1 },
        { tenantId: tenant.id, name: "Barba", durationMinutes: 30, priceCents: 3500, displayOrder: 2 },
        { tenantId: tenant.id, name: "Corte + Barba", durationMinutes: 70, priceCents: 7000, displayOrder: 3 },
      ],
    });

    await tx.businessHours.createMany({
      data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        tenantId: tenant.id,
        weekday,
        opensAt: 9 * 60,
        closesAt: 19 * 60,
        breakStart: 12 * 60,
        breakEnd: 13 * 60,
        closed: weekday === 0,
      })),
    });
  });

  await createSession(tenant.users[0].id);
  redirect("/painel?bemvindo=1");
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
