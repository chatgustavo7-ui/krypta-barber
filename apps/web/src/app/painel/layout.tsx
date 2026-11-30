import Link from "next/link";
import { requireTenantIdentity } from "@/lib/tenant";
import { Logo } from "@/components/logo";
import { PanelNav, PanelMobileNav } from "./panel-nav";
import { UserMenu } from "./user-menu";

export default async function PanelLayout({ children }: LayoutProps<"/painel">) {
  const { user, tenant } = await requireTenantIdentity();

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="bg-sidebar hidden w-60 shrink-0 flex-col border-r md:flex">
        <div className="flex h-16 items-center px-5">
          <Link href="/painel">
            <Logo />
          </Link>
        </div>
        <PanelNav className="flex-1 px-3" />
        <div className="border-t p-3">
          <UserMenu userName={user.name} shopName={tenant.name} slug={tenant.slug} />
        </div>
      </aside>

      <header className="bg-sidebar sticky top-0 z-40 flex h-14 items-center justify-between border-b px-4 md:hidden">
        <PanelMobileNav shopName={tenant.name} slug={tenant.slug} userName={user.name} />
        <Link href="/painel">
          <Logo />
        </Link>
        <div className="w-9" />
      </header>

      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
