"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { saveProfessional } from "@/app/actions/catalog";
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
import { formatPhone } from "@/lib/format";

type ProfessionalValues = {
  id: string;
  name: string;
  phone: string | null;
  commissionPercent: number;
  bio: string | null;
};

export function ProfessionalDialog({
  professional,
}: {
  professional?: ProfessionalValues;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const editing = professional !== undefined;

  function onSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await saveProfessional(professional?.id ?? null, formData);
      if (result.ok) {
        toast.success(editing ? "Profissional atualizado." : "Profissional adicionado.");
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
            <Button variant="ghost" size="icon" aria-label={`Editar ${professional.name}`}>
              <Pencil className="size-4" />
            </Button>
          ) : (
            <Button>
              <UserPlus className="size-4" />
              Adicionar profissional
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Editar profissional" : "Novo profissional"}
          </DialogTitle>
          <DialogDescription>
            Ele aparece como opção na sua página de agendamento.
          </DialogDescription>
        </DialogHeader>

        <form action={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" name="name" required defaultValue={professional?.name} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">WhatsApp</Label>
              <Input
                id="phone"
                name="phone"
                inputMode="tel"
                placeholder="(45) 99999-9999"
                defaultValue={professional?.phone ? formatPhone(professional.phone) : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="commissionPercent">Comissão (%)</Label>
              <Input
                id="commissionPercent"
                name="commissionPercent"
                type="number"
                min={0}
                max={100}
                defaultValue={professional?.commissionPercent ?? 0}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Especialidade</Label>
            <Textarea
              id="bio"
              name="bio"
              rows={2}
              placeholder="Degradê, navalhado, barba desenhada…"
              defaultValue={professional?.bio ?? ""}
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
