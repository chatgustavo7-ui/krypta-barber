import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { PLANS, TRIAL_DAYS, type PlanId } from "@/lib/plans";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Criar barbearia" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ plano?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect(user.role === "KRYPTA_ADMIN" ? "/krypta-admin" : "/painel");

  const { plano } = await searchParams;
  const requested = plano?.toUpperCase();
  const plan: PlanId =
    PLANS.find((p) => p.id === requested)?.id ?? "ESSENCIAL";

  return (
    <div className="flex min-h-full flex-col items-center bg-[#071A2D] px-5 py-14 text-[#F6F8FA]">
      <Link href="/">
        <Logo />
      </Link>

      <div className="mt-8 w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Criar sua barbearia
        </h1>
        <p className="mt-1 text-sm text-white/60">
          {TRIAL_DAYS} dias grátis. Não pedimos cartão agora.
        </p>
        <SignUpForm defaultPlan={plan} />
      </div>

      <p className="mt-6 text-sm text-white/50">
        Já tem conta?{" "}
        <Link href="/entrar" className="text-[#00E5FF] hover:underline">
          Entrar
        </Link>
      </p>
    </div>
  );
}
