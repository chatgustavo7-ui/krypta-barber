"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, Loader2 } from "lucide-react";
import { signUp } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PLANS, type PlanId } from "@/lib/plans";
import { formatMoney } from "@/lib/format";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      className="h-11 w-full bg-[#00E5FF] font-semibold text-[#071A2D] hover:bg-[#5EEBFF]"
    >
      {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
      Criar barbearia
    </Button>
  );
}

const fieldClass = "border-white/15 bg-white/5 text-white placeholder:text-white/30";

export function SignUpForm({ defaultPlan }: { defaultPlan: PlanId }) {
  const [state, formAction] = useActionState(signUp, undefined);
  const [plan, setPlan] = useState<PlanId>(defaultPlan);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <input type="hidden" name="plan" value={plan} />

      <div className="space-y-2">
        <Label htmlFor="shopName" className="text-white/80">
          Nome da barbearia
        </Label>
        <Input
          id="shopName"
          name="shopName"
          required
          placeholder="Barbearia do Zé"
          className={fieldClass}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ownerName" className="text-white/80">
          Seu nome
        </Label>
        <Input id="ownerName" name="ownerName" required className={fieldClass} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="phone" className="text-white/80">
            WhatsApp
          </Label>
          <Input
            id="phone"
            name="phone"
            required
            inputMode="tel"
            placeholder="(45) 99999-9999"
            className={fieldClass}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-white/80">
            E-mail
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="text-white/80">
          Senha
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={fieldClass}
        />
        <p className="text-xs text-white/40">Mínimo de 8 caracteres.</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-white/80">Plano</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PLANS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setPlan(option.id)}
              aria-pressed={plan === option.id}
              className={
                plan === option.id
                  ? "rounded-xl border border-[#00E5FF] bg-[#00E5FF]/10 p-3 text-left"
                  : "rounded-xl border border-white/15 p-3 text-left transition hover:border-white/30"
              }
            >
              <span className="font-display block text-sm font-semibold">
                {option.name}
              </span>
              <span className="block text-xs text-white/55">
                {formatMoney(option.priceCents)}/mês após o teste
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      {state?.error && (
        <p className="flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
