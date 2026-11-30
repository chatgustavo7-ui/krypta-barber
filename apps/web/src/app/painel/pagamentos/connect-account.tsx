"use client";

import { useTransition } from "react";
import { Link2, Loader2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { disconnectAccount, startAccountConnection } from "@/app/actions/payments";
import { Button } from "@/components/ui/button";

export function ConnectAccount({
  connected,
  available,
}: {
  connected: boolean;
  available: boolean;
}) {
  const [pending, startTransition] = useTransition();

  if (connected) {
    return (
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await disconnectAccount();
            toast.success("Conta desconectada. Você volta a receber por fora do sistema.");
          })
        }
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Unlink className="size-4" />}
        Desconectar
      </Button>
    );
  }

  return (
    <Button
      disabled={pending || !available}
      onClick={() =>
        startTransition(async () => {
          const result = await startAccountConnection();
          if (result.ok) {
            window.location.href = result.url;
          } else {
            toast.error(result.error);
          }
        })
      }
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
      Conectar Mercado Pago
    </Button>
  );
}
