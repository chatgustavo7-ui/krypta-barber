"use client";

import { ExternalLink, LogOut } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/format";

export function UserMenu({
  userName,
  shopName,
  slug,
}: {
  userName: string;
  shopName: string;
  slug: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hover:bg-sidebar-accent/60 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition">
        <Avatar className="size-8">
          <AvatarFallback className="bg-brand/15 text-foreground text-xs font-semibold">
            {initials(userName)}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{shopName}</span>
          <span className="text-muted-foreground block truncate text-xs">
            {userName}
          </span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem
          render={<a href={`/b/${slug}`} target="_blank" rel="noreferrer" />}
          nativeButton={false}
        >
          <ExternalLink className="size-4" />
          Ver página de agendamento
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action={signOut}>
          <DropdownMenuItem render={<button type="submit" className="w-full" />}>
            <LogOut className="size-4" />
            Sair
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
