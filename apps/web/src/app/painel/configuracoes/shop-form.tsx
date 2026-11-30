"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateShop } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Shop = {
  name: string;
  phone: string;
  description: string;
  addressLine: string;
  city: string;
  state: string;
  minNoticeMinutes: number;
  bookingWindowDays: number;
  slotIntervalMinutes: number;
  slug: string;
};

export function ShopForm({ shop }: { shop: Shop }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await updateShop(formData);
      if (result.ok) {
        toast.success("Configurações salvas.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Card className="p-6">
      <form action={onSubmit} className="space-y-5">
        <div>
          <h2 className="font-display font-semibold">Dados da barbearia</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Aparecem na sua página pública de agendamento.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" name="name" required defaultValue={shop.name} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">WhatsApp</Label>
            <Input id="phone" name="phone" inputMode="tel" defaultValue={shop.phone} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Descrição</Label>
          <Textarea
            id="description"
            name="description"
            rows={2}
            placeholder="Cortes clássicos e modernos, ambiente climatizado…"
            defaultValue={shop.description}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_auto]">
          <div className="space-y-2">
            <Label htmlFor="addressLine">Endereço</Label>
            <Input
              id="addressLine"
              name="addressLine"
              placeholder="Rua Exemplo, 123"
              defaultValue={shop.addressLine}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">Cidade</Label>
            <Input id="city" name="city" defaultValue={shop.city} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="state">UF</Label>
            <Input
              id="state"
              name="state"
              maxLength={2}
              className="w-20"
              defaultValue={shop.state}
            />
          </div>
        </div>

        <div className="border-t pt-5">
          <h3 className="font-medium">Regras de agendamento online</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="minNoticeMinutes">Antecedência mínima (min)</Label>
              <Input
                id="minNoticeMinutes"
                name="minNoticeMinutes"
                type="number"
                min={0}
                step={15}
                defaultValue={shop.minNoticeMinutes}
              />
              <p className="text-muted-foreground text-xs">
                Evita marcarem em cima da hora.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bookingWindowDays">Antecipação máxima (dias)</Label>
              <Input
                id="bookingWindowDays"
                name="bookingWindowDays"
                type="number"
                min={1}
                max={180}
                defaultValue={shop.bookingWindowDays}
              />
              <p className="text-muted-foreground text-xs">
                Até quando o cliente pode marcar.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="slotIntervalMinutes">Intervalo entre horários</Label>
              <Input
                id="slotIntervalMinutes"
                name="slotIntervalMinutes"
                type="number"
                min={5}
                max={120}
                step={5}
                defaultValue={shop.slotIntervalMinutes}
              />
              <p className="text-muted-foreground text-xs">
                De quanto em quanto tempo abrir vaga.
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Salvar
          </Button>
        </div>
      </form>
    </Card>
  );
}
