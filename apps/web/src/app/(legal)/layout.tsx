import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-col bg-[#071A2D] text-[#F6F8FA]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <Logo />
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-white/60 transition hover:text-white"
          >
            <ArrowLeft className="size-4" />
            Voltar
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">{children}</main>

      <footer className="border-t border-white/10">
        <p className="mx-auto max-w-3xl px-5 py-8 text-sm text-white/40">
          Um produto Krypta — engenharia que protege o crescimento. Cascavel/PR.
        </p>
      </footer>
    </div>
  );
}
