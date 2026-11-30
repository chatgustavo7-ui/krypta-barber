"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createAppointment } from "@/app/actions/appointments";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDuration, formatMoney, formatPhone } from "@/lib/format";

type Professional = { id: string; name: string };
type Service = { id: string; name: string; priceCents: number; durationMinutes: number };
type Customer = { id: string; name: string; phone: string };

export function NewAppointmentDialog({
  day,
  professionals,
  services,
  customers,
}: {
  day: string;
  professionals: Professional[];
  services: Service[];
  customers: Customer[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [newCustomer, setNewCustomer] = useState(customers.length === 0);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const chosen = services.filter((s) => selectedServices.includes(s.id));
    return {
      total: chosen.reduce((sum, s) => sum + s.priceCents, 0),
      duration: chosen.reduce((sum, s) => sum + s.durationMinutes, 0),
    };
  }, [selectedServices, services]);

  function toggleService(id: string) {
    setSelectedServices((current) =>
      current.includes(id) ? current.filter((s) => s !== id) : [...current, id],
    );
  }

  function onSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await createAppointment(formData);
      if (result.ok) {
        toast.success("Agendamento criado.");
        setOpen(false);
        setSelectedServices([]);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <CalendarPlus className="size-4" />
            Novo agendamento
          </Button>
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo agendamento</DialogTitle>
          <DialogDescription>
            Marque um cliente na agenda do dia selecionado.
          </DialogDescription>
        </DialogHeader>

        <form action={onSubmit} className="space-y-5">
          <input type="hidden" name="day" value={day} />
          {selectedServices.map((id) => (
            <input key={id} type="hidden" name="serviceIds" value={id} />
          ))}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Cliente</Label>
              {customers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setNewCustomer((v) => !v)}
                  className="text-muted-foreground hover:text-foreground text-xs underline"
                >
                  {newCustomer ? "Escolher da lista" : "Cadastrar novo"}
                </button>
              )}
            </div>

            {newCustomer ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Input name="customerName" placeholder="Nome do cliente" required />
                <Input
                  name="customerPhone"
                  placeholder="WhatsApp com DDD"
                  inputMode="tel"
                  required
                />
              </div>
            ) : (
              <select
                name="customerId"
                required
                className="border-input bg-background h-9 w-full rounded-lg border px-3 text-sm"
                defaultValue=""
              >
                <option value="" disabled>
                  Selecione o cliente
                </option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} — {formatPhone(customer.phone)}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-2">
            <Label>Serviços</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {services.map((service) => {
                const active = selectedServices.includes(service.id);
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => toggleService(service.id)}
                    aria-pressed={active}
                    className={
                      active
                        ? "border-brand bg-brand/10 rounded-lg border p-3 text-left"
                        : "border-input hover:border-muted-foreground/40 rounded-lg border p-3 text-left transition"
                    }
                  >
                    <span className="block text-sm font-medium">{service.name}</span>
                    <span className="text-muted-foreground block text-xs">
                      {formatMoney(service.priceCents)} ·{" "}
                      {formatDuration(service.durationMinutes)}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedServices.length > 0 && (
              <p className="text-muted-foreground text-sm">
                Total {formatMoney(summary.total)} ·{" "}
                {formatDuration(summary.duration)}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="professionalId">Profissional</Label>
              <select
                id="professionalId"
                name="professionalId"
                required
                className="border-input bg-background h-9 w-full rounded-lg border px-3 text-sm"
                defaultValue={professionals[0]?.id ?? ""}
              >
                {professionals.map((pro) => (
                  <option key={pro.id} value={pro.id}>
                    {pro.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="time">Horário</Label>
              <Input id="time" name="time" type="time" required step={300} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observação</Label>
            <Textarea
              id="notes"
              name="notes"
              rows={2}
              placeholder="Máquina 2 nas laterais, tesoura em cima…"
            />
          </div>

          {error && (
            <p className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || selectedServices.length === 0}>
              {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Agendar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
