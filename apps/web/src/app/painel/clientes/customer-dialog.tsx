"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { createCustomer, updateCustomer } from "@/app/actions/customers";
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
import { Switch } from "@/components/ui/switch";
import { formatPhone } from "@/lib/format";

export type CustomerFormValues = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  birthDate: string | null;
  notes: string | null;
  marketingOptIn: boolean;
};

export function CustomerDialog({ customer }: { customer?: CustomerFormValues }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const editing = customer !== undefined;

  function onSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = editing
        ? await updateCustomer(customer.id, formData)
        : await createCustomer(formData);

      if (result.ok) {
        toast.success(editing ? "Cliente atualizado." : "Cliente cadastrado.");
        setOpen(false);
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
          editing ? (
            <Button variant="outline" size="sm">
              <Pencil className="size-4" />
              Editar
            </Button>
          ) : (
            <Button>
              <UserPlus className="size-4" />
              Novo cliente
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar cliente" : "Novo cliente"}</DialogTitle>
          <DialogDescription>
            Quanto mais completo, melhor a campanha de retorno funciona depois.
          </DialogDescription>
        </DialogHeader>

        <form action={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" name="name" required defaultValue={customer?.name} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">WhatsApp</Label>
              <Input
                id="phone"
                name="phone"
                required
                inputMode="tel"
                placeholder="(45) 99999-9999"
                defaultValue={customer ? formatPhone(customer.phone) : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="birthDate">Aniversário</Label>
              <Input
                id="birthDate"
                name="birthDate"
                type="date"
                defaultValue={customer?.birthDate ?? ""}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={customer?.email ?? ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Preferências e observações</Label>
            <Textarea
              id="notes"
              name="notes"
              rows={3}
              placeholder="Máquina 1 dos lados, gosta de conversar pouco, alérgico a…"
              defaultValue={customer?.notes ?? ""}
            />
          </div>

          <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <div>
              <Label htmlFor="marketingOptIn" className="text-sm">
                Aceita receber mensagens
              </Label>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Necessário para campanhas e lembretes. Só marque se o cliente
                autorizou.
              </p>
            </div>
            <Switch
              id="marketingOptIn"
              name="marketingOptIn"
              defaultChecked={customer?.marketingOptIn ?? true}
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
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
