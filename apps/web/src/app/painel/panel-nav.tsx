"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Banknote,
  BarChart3,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  Menu,
  Scissors,
  Settings,
  Users,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { UserMenu } from "./user-menu";

const items = [
  { href: "/painel", label: "Início", icon: LayoutDashboard, exact: true },
  { href: "/painel/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/painel/clientes", label: "Clientes", icon: Users },
  { href: "/painel/servicos", label: "Serviços", icon: Scissors },
  { href: "/painel/equipe", label: "Equipe", icon: UsersRound },
  { href: "/painel/relatorios", label: "Relatórios", icon: BarChart3 },
  { href: "/painel/pagamentos", label: "Recebimentos", icon: Banknote },
  { href: "/painel/configuracoes", label: "Configurações", icon: Settings },
  { href: "/painel/assinatura", label: "Assinatura", icon: CreditCard },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function PanelNav({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const isActive = useIsActive();

  return (
    <nav className={cn("space-y-1 py-2", className)}>
      {items.map((item) => {
        const active = isActive(item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <item.icon className="size-4.5 shrink-0" strokeWidth={1.75} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PanelMobileNav({
  shopName,
  slug,
  userName,
}: {
  shopName: string;
  slug: string;
  userName: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Abrir menu">
            <Menu className="size-5" />
          </Button>
        }
      />
      <SheetContent side="left" className="w-64 p-0">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <div className="flex h-14 items-center px-5">
          <Logo />
        </div>
        <PanelNav className="px-3" onNavigate={() => setOpen(false)} />
        <div className="border-t p-3">
          <UserMenu userName={userName} shopName={shopName} slug={slug} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
