"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { CheckCircle2, Copy, Loader2, QrCode } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { createAppointmentPix, refreshChargeStatus } from "@/app/actions/payments";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format";

/**
 * Pix na cadeira: o barbeiro gera o QR e mostra a tela para o cliente pagar.
 *
 * Fica esperando a confirmação em vez de o barbeiro ter que conferir no
 * aplicativo do banco — quando cai, a comanda fecha sozinha.
 */
export function PixChargeDialog({
  open,
  onOpenChange,
  appointmentId,
  customerName,
  totalCents,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantId: string;
  appointmentId: string;
  customerName: string;
  totalCents: number;
}) {
  const router = useRouter();
  const [creating, startCreating] = useTransition();
  const [charge, setCharge] = useState<{
    id: string;
    amountCents: number;
    code: string | null;
    qrBase64: string | null;
  } | null>(null);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    if (!open || charge) return;

    startCreating(async () => {
      const result = await createAppointmentPix(appointmentId);

      if (result.ok) {
        setCharge({
          id: result.charge.id,
          amountCents: result.charge.amountCents,
          code: result.charge.pixCode,
          qrBase64: result.charge.pixQrBase64,
        });
      } else {
        toast.error(result.error);
        onOpenChange(false);
      }
    });
  }, [open, charge, appointmentId, totalCents, customerName, onOpenChange]);

  useEffect(() => {
    if (!charge || paid) return;

    const poll = setInterval(async () => {
      const result = await refreshChargeStatus(charge.id);
      if (result.status === "PAID") {
        setPaid(true);
        toast.success("Pix recebido. Comanda fechada.");
        router.refresh();
      }
    }, 4000);

    return () => clearInterval(poll);
  }, [charge, paid, router]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setCharge(null);
          setPaid(false);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{paid ? "Pagamento recebido" : "Cobrar por Pix"}</DialogTitle>
          <DialogDescription>
            {customerName} · {formatMoney(charge?.amountCents ?? totalCents)}
          </DialogDescription>
        </DialogHeader>

        {paid ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="text-success mx-auto size-12" strokeWidth={1.5} />
            <p className="mt-3 text-sm">O dinheiro caiu na sua conta.</p>
          </div>
        ) : creating || !charge ? (
          <div className="text-muted-foreground flex items-center justify-center gap-2 py-10 text-sm">
            <Loader2 className="size-4 animate-spin" />
            Gerando o código...
          </div>
        ) : (
          <div className="space-y-4">
            {charge.qrBase64 ? (
              <div className="mx-auto w-fit rounded-xl bg-white p-3">
                <Image
                  src={`data:image/png;base64,${charge.qrBase64}`}
                  alt="QR code do Pix"
                  width={200}
                  height={200}
                  unoptimized
                />
              </div>
            ) : (
              <QrCode className="text-muted-foreground mx-auto size-16" strokeWidth={1} />
            )}

            {charge.code && (
              <Button
                variant="outline"
                className="w-full"
                onClick={async () => {
                  await navigator.clipboard.writeText(charge.code ?? "");
                  toast.success("Código copiado.");
                }}
              >
                <Copy className="size-4" />
                Copiar código Pix
              </Button>
            )}

            <p className="text-muted-foreground flex items-center justify-center gap-2 text-sm">
              <Loader2 className="size-3.5 animate-spin" />
              Esperando o pagamento
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
