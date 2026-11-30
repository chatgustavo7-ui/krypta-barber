"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  MessageCircle,
  MoreVertical,
  UserX,
  XCircle,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import type { AppointmentStatus, PaymentMethod } from "@krypta-barber/db";
import { completeWithPayment, setAppointmentStatus } from "@/app/actions/appointments";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PixChargeDialog } from "./pix-charge-dialog";
import { formatMoney, formatTime, whatsappLink } from "@/lib/format";

const METHODS: Array<{ id: PaymentMethod; label: string }> = [
  { id: "PIX", label: "Pix" },
  { id: "CASH", label: "Dinheiro" },
  { id: "DEBIT", label: "Débito" },
  { id: "CREDIT", label: "Crédito" },
  { id: "OTHER", label: "Outro" },
];

export function AppointmentActions({
  appointmentId,
  status,
  totalCents,
  customerName,
  customerPhone,
  startsAt,
  alreadyPaid,
  tenantId,
  pixEnabled,
}: {
  appointmentId: string;
  status: AppointmentStatus;
  totalCents: number;
  customerName: string;
  customerPhone: string;
  startsAt: string;
  alreadyPaid: boolean;
  tenantId: string;
  /** Só aparece quando a barbearia conectou conta de recebimento. */
  pixEnabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [payOpen, setPayOpen] = useState(false);
  const [pixOpen, setPixOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("PIX");

  function changeStatus(next: AppointmentStatus, message: string) {
    startTransition(async () => {
      const result = await setAppointmentStatus(appointmentId, next);
      if (result.ok) {
        toast.success(message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function finish() {
    startTransition(async () => {
      const result = await completeWithPayment(appointmentId, method);
      if (result.ok) {
        toast.success("Atendimento fechado.");
        setPayOpen(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const reminder = `Olá, ${customerName.split(" ")[0]}! Confirmando seu horário às ${formatTime(new Date(startsAt))}. Até já!`;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Ações do agendamento">
              <MoreVertical className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem
            nativeButton={false}
            render={
              <a
                href={whatsappLink(customerPhone, reminder)}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <MessageCircle className="size-4" />
            Chamar no WhatsApp
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          {status !== "CONFIRMED" && status !== "COMPLETED" && (
            <DropdownMenuItem
              onClick={() => changeStatus("CONFIRMED", "Cliente confirmado.")}
              disabled={pending}
            >
              <BadgeCheck className="size-4" />
              Marcar como confirmado
            </DropdownMenuItem>
          )}

          {status !== "COMPLETED" && pixEnabled && (
            <DropdownMenuItem onClick={() => setPixOpen(true)} disabled={pending}>
              <QrCode className="size-4" />
              Cobrar por Pix
            </DropdownMenuItem>
          )}

          {status !== "COMPLETED" && (
            <DropdownMenuItem onClick={() => setPayOpen(true)} disabled={pending}>
              <CheckCircle2 className="size-4" />
              Fechar atendimento
            </DropdownMenuItem>
          )}

          {status !== "NO_SHOW" && status !== "COMPLETED" && (
            <DropdownMenuItem
              onClick={() => changeStatus("NO_SHOW", "Marcado como falta.")}
              disabled={pending}
            >
              <UserX className="size-4" />
              Cliente faltou
            </DropdownMenuItem>
          )}

          {status !== "CANCELLED" && (
            <DropdownMenuItem
              onClick={() => changeStatus("CANCELLED", "Agendamento cancelado.")}
              disabled={pending}
              variant="destructive"
            >
              <XCircle className="size-4" />
              Cancelar
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Fechar atendimento</DialogTitle>
            <DialogDescription>
              {customerName} · {formatMoney(totalCents)}
              {alreadyPaid && " — o recebimento já registrado será preservado."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label>Forma de pagamento</Label>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setMethod(option.id)}
                  aria-pressed={method === option.id}
                  className={
                    method === option.id
                      ? "border-brand bg-brand/10 rounded-lg border px-3 py-2 text-sm font-medium"
                      : "border-input hover:border-muted-foreground/40 rounded-lg border px-3 py-2 text-sm transition"
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPayOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button onClick={finish} disabled={pending}>
              Registrar {formatMoney(totalCents)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PixChargeDialog
        open={pixOpen}
        onOpenChange={setPixOpen}
        tenantId={tenantId}
        appointmentId={appointmentId}
        customerName={customerName}
        totalCents={totalCents}
      />
    </>
  );
}
