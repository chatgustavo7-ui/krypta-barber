"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateDepositSettings } from "@/app/actions/payments";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function DepositForm({
  depositEnabled,
  depositPercent,
}: {
  depositEnabled: boolean;
  depositPercent: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [enabled, setEnabled] = useState(depositEnabled);
  const [percent, setPercent] = useState(String(depositPercent));

  function save(next: { depositEnabled: boolean; depositPercent: number }) {
    startTransition(async () => {
      const result = await updateDepositSettings(next);
      if (result.ok) {
        toast.success("Salvo.");
        router.refresh();
      } else {
        toast.error(result.error);
        setEnabled(depositEnabled);
      }
    });
  }

  return (
    <Card className="gap-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="font-display font-semibold">Sinal para segurar o horário</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Quem marca pela internet paga uma parte antes por Pix. É o jeito mais direto
            de derrubar o furo de horário: quem pagou, aparece.
          </p>
        </div>

        <Switch
          checked={enabled}
          onCheckedChange={(value) => {
            setEnabled(value);
            save({ depositEnabled: value, depositPercent: Number(percent) });
          }}
          aria-label="Cobrar sinal"
        />
      </div>

      {enabled && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Label htmlFor="percent">Quanto do valor</Label>
            <div className="relative mt-1.5">
              <Input
                id="percent"
                inputMode="numeric"
                value={percent}
                onChange={(e) => setPercent(e.target.value.replace(/\D/g, "").slice(0, 3))}
                className="pr-8"
              />
              <span className="text-muted-foreground absolute top-1/2 right-3 -translate-y-1/2 text-sm">
                %
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            disabled={pending}
            onClick={() => save({ depositEnabled: true, depositPercent: Number(percent) })}
          >
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Salvar
          </Button>

          <p className="text-muted-foreground w-full text-sm">
            Num corte de R$ 50, o cliente paga {Number(percent) || 0}% —{" "}
            {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
              (50 * (Number(percent) || 0)) / 100,
            )}{" "}
            — para confirmar, e o resto na cadeira.
          </p>
        </div>
      )}
    </Card>
  );
}
