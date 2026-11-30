import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "KRYPTA_ADMIN" ? "/krypta-admin" : "/painel");

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-[#071A2D] px-5 py-14 text-[#F6F8FA]">
      <Link href="/">
        <Logo />
      </Link>

      <div className="mt-8 w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Entrar</h1>
        <p className="mt-1 text-sm text-white/60">Acesse o painel da sua barbearia.</p>
        <SignInForm />
      </div>

      <p className="mt-6 text-sm text-white/50">
        Ainda não tem conta?{" "}
        <Link href="/criar-conta" className="text-[#00E5FF] hover:underline">
          Criar barbearia
        </Link>
      </p>
    </div>
  );
}
