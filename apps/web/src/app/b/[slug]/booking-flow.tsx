"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { CalendarDays, Check, CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import {
  bookPublicAppointment,
  getPublicSlots,
  type BookingDeposit,
  type SlotOption,
} from "@/app/actions/booking";
import { DepositStep } from "./deposit-step";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addDays } from "@/lib/dates";
import {
  formatDuration,
  formatMoney,
  WEEKDAYS_SHORT,
  whatsappLink,
} from "@/lib/format";

type Service = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
};
type Professional = { id: string; name: string; bio: string | null };

const ANY = "qualquer";

function dayLabel(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: WEEKDAYS_SHORT[date.getUTCDay()],
    dayNumber: String(d).padStart(2, "0"),
  };
}

export function BookingFlow({
  slug,
  today,
  bookingWindowDays,
  services,
  professionals,
}: {
  slug: string;
  today: string;
  bookingWindowDays: number;
  services: Service[];
  professionals: Professional[];
}) {
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [professionalId, setProfessionalId] = useState<string>(ANY);
  const [day, setDay] = useState(today);
  const [slots, setSlots] = useState<SlotOption[] | null>(null);
  const [slot, setSlot] = useState<SlotOption | null>(null);
  const [loadingSlots, startLoadingSlots] = useTransition();
  const [submitting, startSubmitting] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    when: string;
    shopName: string;
    shopPhone: string | null;
  } | null>(null);
  const [deposit, setDeposit] = useState<BookingDeposit | null>(null);

  const days = useMemo(
    () => Array.from({ length: Math.min(bookingWindowDays, 21) }, (_, i) => addDays(today, i)),
    [today, bookingWindowDays],
  );

  const summary = useMemo(() => {
    const chosen = services.filter((s) => selectedServices.includes(s.id));
    return {
      total: chosen.reduce((sum, s) => sum + s.priceCents, 0),
      duration: chosen.reduce((sum, s) => sum + s.durationMinutes, 0),
      names: chosen.map((s) => s.name),
    };
  }, [selectedServices, services]);

  useEffect(() => {
    if (selectedServices.length === 0) return;

    startLoadingSlots(async () => {
      const result = await getPublicSlots(
        slug,
        day,
        selectedServices,
        professionalId === ANY ? undefined : professionalId,
      );
      setSlots(result);
      // O horário escolhido pode ter sumido enquanto o cliente mexia nas opções.
      setSlot((current) =>
        current && result.some((s) => s.time === current.time) ? current : null,
      );
    });
  }, [slug, day, selectedServices, professionalId]);

  function toggleService(id: string) {
    setSelectedServices((current) =>
      current.includes(id) ? current.filter((s) => s !== id) : [...current, id],
    );
  }

  function onSubmit(formData: FormData) {
    setError(null);
    startSubmitting(async () => {
      const result = await bookPublicAppointment(formData);
      if (result.ok) {
        setDone({
          when: result.when,
          shopName: result.shopName,
          shopPhone: result.shopPhone,
        });
        // Com sinal, o horário só vira confirmado depois que o Pix cair.
        setDeposit(result.deposit ?? null);
      } else {
        setError(result.error);
      }
    });
  }

  if (done && deposit) {
    return (
      <DepositStep
        deposit={deposit}
        when={done.when}
        onPaid={() => setDeposit(null)}
      />
    );
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-[#00E5FF]/30 bg-[#00E5FF]/[0.06] p-8 text-center">
        <CheckCircle2 className="text-brand mx-auto size-10" strokeWidth={1.5} />
        <h2 className="font-display mt-4 text-xl font-semibold">Horário confirmado!</h2>
        <p className="mt-2 text-white/70">
          {summary.names.join(" + ")} · <span className="capitalize">{done.when}</span>
        </p>
        <p className="mt-1 text-sm text-white/50">
          Guarde a data. Se precisar remarcar, fale com a barbearia.
        </p>

        {done.shopPhone && (
          <Button
            className="mt-6 bg-[#00E5FF] font-semibold text-[#071A2D] hover:bg-[#5EEBFF]"
            nativeButton={false}
            render={
              <a
                href={whatsappLink(
                  done.shopPhone,
                  `Olá! Acabei de agendar um horário (${done.when}).`,
                )}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <MessageCircle className="size-4" />
            Falar no WhatsApp
          </Button>
        )}
      </div>
    );
  }

  return (
    <form action={onSubmit} className="space-y-8">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="day" value={day} />
      {selectedServices.map((id) => (
        <input key={id} type="hidden" name="serviceIds" value={id} />
      ))}
      <input type="hidden" name="time" value={slot?.time ?? ""} />
      <input type="hidden" name="professionalId" value={slot?.professionalId ?? ""} />

      <section>
        <h2 className="font-display text-lg font-semibold">1. O que você vai fazer?</h2>
        <div className="mt-4 space-y-2">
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
                    ? "flex w-full items-center gap-4 rounded-xl border border-[#00E5FF] bg-[#00E5FF]/10 p-4 text-left"
                    : "flex w-full items-center gap-4 rounded-xl border border-white/12 p-4 text-left transition hover:border-white/30"
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{service.name}</span>
                  {service.description && (
                    <span className="mt-0.5 block text-sm text-white/50">
                      {service.description}
                    </span>
                  )}
                  <span className="mt-0.5 block text-sm text-white/60">
                    {formatDuration(service.durationMinutes)}
                  </span>
                </span>
                <span className="font-display shrink-0 font-semibold">
                  {formatMoney(service.priceCents)}
                </span>
                <span
                  className={
                    active
                      ? "flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00E5FF]"
                      : "size-5 shrink-0 rounded-full border border-white/25"
                  }
                >
                  {active && <Check className="size-3.5 text-[#071A2D]" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>

        {selectedServices.length > 0 && (
          <p className="mt-3 text-sm text-white/60">
            Total: <span className="font-medium text-white">{formatMoney(summary.total)}</span>{" "}
            · {formatDuration(summary.duration)}
          </p>
        )}
      </section>

      {professionals.length > 1 && (
        <section>
          <h2 className="font-display text-lg font-semibold">2. Com quem?</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setProfessionalId(ANY)}
              aria-pressed={professionalId === ANY}
              className={
                professionalId === ANY
                  ? "rounded-xl border border-[#00E5FF] bg-[#00E5FF]/10 px-4 py-2.5 text-sm font-medium"
                  : "rounded-xl border border-white/12 px-4 py-2.5 text-sm transition hover:border-white/30"
              }
            >
              Tanto faz
            </button>
            {professionals.map((pro) => (
              <button
                key={pro.id}
                type="button"
                onClick={() => setProfessionalId(pro.id)}
                aria-pressed={professionalId === pro.id}
                className={
                  professionalId === pro.id
                    ? "rounded-xl border border-[#00E5FF] bg-[#00E5FF]/10 px-4 py-2.5 text-sm font-medium"
                    : "rounded-xl border border-white/12 px-4 py-2.5 text-sm transition hover:border-white/30"
                }
              >
                {pro.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-display text-lg font-semibold">
          {professionals.length > 1 ? "3." : "2."} Quando?
        </h2>

        <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-2">
          {days.map((option) => {
            const { weekday, dayNumber } = dayLabel(option);
            const active = option === day;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setDay(option)}
                aria-pressed={active}
                className={
                  active
                    ? "flex w-14 shrink-0 flex-col items-center rounded-xl border border-[#00E5FF] bg-[#00E5FF]/10 py-2.5"
                    : "flex w-14 shrink-0 flex-col items-center rounded-xl border border-white/12 py-2.5 transition hover:border-white/30"
                }
              >
                <span className="text-xs text-white/50">{weekday}</span>
                <span className="font-display text-lg font-semibold">{dayNumber}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {selectedServices.length === 0 ? (
            <p className="text-sm text-white/45">Escolha um serviço para ver os horários.</p>
          ) : loadingSlots ? (
            <p className="flex items-center gap-2 text-sm text-white/60">
              <Loader2 className="size-4 animate-spin" />
              Buscando horários…
            </p>
          ) : slots && slots.length > 0 ? (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {slots.map((option) => {
                const active = slot?.time === option.time;
                return (
                  <button
                    key={option.time}
                    type="button"
                    onClick={() => setSlot(option)}
                    aria-pressed={active}
                    className={
                      active
                        ? "rounded-lg border border-[#00E5FF] bg-[#00E5FF]/15 py-2.5 text-sm font-semibold tabular-nums"
                        : "rounded-lg border border-white/12 py-2.5 text-sm tabular-nums transition hover:border-white/30"
                    }
                  >
                    {option.time}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-white/50">
              <CalendarDays className="size-4" />
              Sem horário livre neste dia. Tente outra data.
            </p>
          )}
        </div>

        {slot && professionalId === ANY && professionals.length > 1 && (
          <p className="mt-3 text-sm text-white/50">
            Você será atendido por {slot.professionalName}.
          </p>
        )}
      </section>

      {slot && (
        <section className="space-y-4 border-t border-white/10 pt-8">
          <h2 className="font-display text-lg font-semibold">
            {professionals.length > 1 ? "4." : "3."} Seus dados
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-white/80">
                Nome
              </Label>
              <Input
                id="name"
                name="name"
                required
                className="border-white/15 bg-white/5 text-white placeholder:text-white/30"
              />
            </div>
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
                className="border-white/15 bg-white/5 text-white placeholder:text-white/30"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes" className="text-white/80">
              Alguma observação?
            </Label>
            <Textarea
              id="notes"
              name="notes"
              rows={2}
              placeholder="Opcional"
              className="border-white/15 bg-white/5 text-white placeholder:text-white/30"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="h-12 w-full bg-[#00E5FF] text-base font-semibold text-[#071A2D] hover:bg-[#5EEBFF]"
          >
            {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            Confirmar {slot.time} · {formatMoney(summary.total)}
          </Button>

          <p className="text-center text-xs text-white/40">
            Ao confirmar, você concorda em receber mensagens sobre este agendamento.
          </p>
        </section>
      )}
    </form>
  );
}
