import { PrismaClient } from "@prisma/client";

export * from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Platform-level client. Reaches every row, including across tenants — use it
 * only for the paths that legitimately need that: login, tenant registry,
 * subscriptions and the Krypta admin panel.
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

type TenantClient = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

/**
 * Runs `fn` with Postgres RLS scoped to one barbershop.
 *
 * Every operational table (customers, appointments, services, …) has a policy
 * keyed on `app.current_tenant_id`, so a query that forgets its `where tenantId`
 * returns nothing instead of another shop's data. Set inside a transaction via
 * `set_config(..., true)`, so it is released with the transaction and never
 * leaks onto the next borrower of a pooled connection.
 */
export async function withTenant<T>(
  tenantId: string,
  fn: (tx: TenantClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
    return fn(tx as TenantClient);
  });
}
