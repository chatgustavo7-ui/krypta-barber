import "server-only";

import { redirect } from "next/navigation";
import { prisma, withTenant } from "@krypta-barber/db";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { hasSubscriptionAccess } from "@/lib/subscription-entitlements";

/**
 * Guards an admin page: requires a logged-in user attached to a barbershop.
 * Returns the session user plus the tenant record.
 */
export async function requireTenantIdentity() {
  const user = await getSessionUser();
  if (!user) redirect("/entrar");
  if (!user.tenantId) redirect("/krypta-admin");

  const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId } });
  if (!tenant) redirect("/entrar");

  return { user, tenant };
}

export async function requireTenant() {
  const identity = await requireTenantIdentity();
  const subscription = await prisma.subscription.findUnique({ where: { tenantId: identity.tenant.id } });
  if (identity.tenant.status === "SUSPENDED" || !hasSubscriptionAccess(subscription)) redirect("/painel/assinatura");
  return identity;
}

export async function requireTenantOwner() {
  const identity = await requireTenantIdentity();
  if (identity.user.role !== "OWNER") throw new Error("Somente o responsável pela barbearia pode realizar esta ação.");
  return identity;
}

export async function requireKryptaAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/entrar");
  if (user.role !== "KRYPTA_ADMIN") redirect("/painel");
  return user;
}

/**
 * Runs a query scoped to the logged-in user's barbershop, with Postgres RLS
 * active for the duration. Use this for every read/write of shop data.
 */
export async function tenantQuery<T>(
  fn: Parameters<typeof withTenant<T>>[1],
): Promise<T> {
  const { tenant } = await requireTenant();
  return withTenant(tenant.id, fn);
}
