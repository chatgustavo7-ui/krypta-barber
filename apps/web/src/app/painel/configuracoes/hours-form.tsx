"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateBusinessHours } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { minutesToTime, WEEKDAYS } from "@/lib/format";

type Day = {
  weekday: number;
  closed: boolean;
  opensAt: number;
  closesAt: number;
  breakStart: number | null;
  breakEnd: number | null;
};

export function HoursForm({ week }: { week: Day[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [closedDays, setClosedDays] = useState(
    () => new Set(week.filter((d) => d.closed).map((d) => d.weekday)),
  );

  function toggleClosed(weekday: number, closed: boolean) {
    setClosedDays((current) => {
      const next = new Set(current);
      if (closed) next.add(weekday);
      else next.delete(weekday);
      return next;
    });
  }

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await updateBusinessHours(formData);
      if (result.ok) {
        toast.success("Horários atualizados.");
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
          <h2 className="font-display font-semibold">Horário de funcionamento</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            É o que define quais horários aparecem para o cliente marcar.
          </p>
        </div>

        <div className="space-y-3">
          {week.map((day) => {
            const closed = closedDays.has(day.weekday);
            return (
              <div
                key={day.weekday}
                className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b pb-3 last:border-0"
              >
                <div className="flex w-32 items-center gap-3">
                  <Switch
                    name={`open-${day.weekday}`}
                    checked={!closed}
                    onCheckedChange={(open) => toggleClosed(day.weekday, !open)}
                    aria-label={`${WEEKDAYS[day.weekday]} aberto`}
                  />
                  <span className="text-sm font-medium">{WEEKDAYS[day.weekday]}</span>
                </div>

                {closed ? (
                  <span className="text-muted-foreground text-sm">Fechado</span>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Input
                      type="time"
                      name={`opensAt-${day.weekday}`}
                      defaultValue={minutesToTime(day.opensAt)}
                      className="w-28"
                      aria-label="Abre às"
                    />
                    <span className="text-muted-foreground text-sm">até</span>
                    <Input
                      type="time"
                      name={`closesAt-${day.weekday}`}
                      defaultValue={minutesToTime(day.closesAt)}
                      className="w-28"
                      aria-label="Fecha às"
                    />
                    <span className="text-muted-foreground ml-2 text-sm">almoço</span>
                    <Input
                      type="time"
                      name={`breakStart-${day.weekday}`}
                      defaultValue={day.breakStart !== null ? minutesToTime(day.breakStart) : ""}
                      className="w-28"
                      aria-label="Início do almoço"
                    />
                    <Input
                      type="time"
                      name={`breakEnd-${day.weekday}`}
                      defaultValue={day.breakEnd !== null ? minutesToTime(day.breakEnd) : ""}
                      className="w-28"
                      aria-label="Fim do almoço"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Salvar horários
          </Button>
        </div>
      </form>
    </Card>
  );
}
