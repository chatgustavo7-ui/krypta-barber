"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Copy, Loader2, QrCode, TimerReset } from "lucide-react";
import { refreshPublicChargeStatus } from "@/app/actions/payments";
import type { BookingDeposit } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";

/**
 * Pagamento do sinal na página pública.
 *
 * Fica em tela até o Pix cair ou vencer, e pergunta o estado ao servidor de
 * tempos em tempos — o cliente paga no app do banco, então nada avisa a página
 * sozinho. Quando vence, o horário volta para a agenda.
 */
export function DepositStep({
  deposit,
  when,
  onPaid,
}: {
  deposit: BookingDeposit;
  when: string;
  onPaid: () => void;
}) {
  const [status, setStatus] = useState<"PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | "REFUNDED">(
    "PENDING",
  );
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    deposit.expiresAt
      ? Math.max(0, Math.floor((new Date(deposit.expiresAt).getTime() - Date.now()) / 1000))
      : 0,
  );

  useEffect(() => {
    if (status !== "PENDING") return;

    const tick = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    const poll = setInterval(async () => {
      const result = await refreshPublicChargeStatus(deposit.statusToken);
      if (result.status !== "PENDING") {
        setStatus(result.status as typeof status);
        if (result.status === "PAID") onPaid();
      }
    }, 4000);

    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [status, deposit.statusToken, onPaid]);

  if (status === "PAID") {
    return (
      <div className="rounded-2xl border border-[#2FD98B]/30 bg-[#2FD98B]/[0.08] p-8 text-center">
        <CheckCircle2 className="mx-auto size-10 text-[#2FD98B]" strokeWidth={1.5} />
        <h2 className="font-display mt-4 text-xl font-semibold">Sinal recebido</h2>
        <p className="mt-2 text-white/70">
          Seu horário está confirmado para <span className="capitalize">{when}</span>.
        </p>
      </div>
    );
  }

  if (status === "REFUNDED") {
    return <div className="rounded-2xl border border-[#FFB020]/30 bg-[#FFB020]/[0.08] p-8 text-center">
      <TimerReset className="mx-auto size-10 text-[#FFB020]" strokeWidth={1.5} />
      <h2 className="font-display mt-4 text-xl font-semibold">Sinal devolvido</h2>
      <p className="mt-2 text-white/70">Confirme seu atendimento com a barbearia. Não pague novamente antes de conversar com o responsável.</p>
    </div>;
  }

  if (status === "EXPIRED" || status === "CANCELLED") {
    return (
      <div className="rounded-2xl border border-[#FFB020]/30 bg-[#FFB020]/[0.08] p-8 text-center">
        <TimerReset className="mx-auto size-10 text-[#FFB020]" strokeWidth={1.5} />
        <h2 className="font-display mt-4 text-xl font-semibold">O prazo do Pix venceu</h2>
        <p className="mt-2 text-white/70">
          O horário voltou para a agenda. Você pode escolher de novo, sem problema.
        </p>
        <Button
          className="mt-6 bg-[#00E5FF] font-semibold text-[#071A2D] hover:bg-[#5EEBFF]"
          onClick={() => window.location.reload()}
        >
          Escolher outro horário
        </Button>
      </div>
    );
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="rounded-2xl border border-[#00E5FF]/30 bg-[#00E5FF]/[0.06] p-6 text-center sm:p-8">
      <QrCode className="mx-auto size-9 text-[#00E5FF]" strokeWidth={1.5} />
      <h2 className="font-display mt-4 text-xl font-semibold">
        Pague {formatMoney(deposit.amountCents)} para confirmar
      </h2>
      <p className="mt-2 text-sm text-white/70">
        É o sinal do seu horário de <span className="capitalize">{when}</span>. O resto
        você paga na barbearia.
      </p>

      {deposit.qrBase64 && (
        <div className="mx-auto mt-6 w-fit rounded-xl bg-white p-3">
          <Image
            src={`data:image/png;base64,${deposit.qrBase64}`}
            alt="QR code do Pix"
            width={200}
            height={200}
            unoptimized
          />
        </div>
      )}

      {deposit.code && (
        <div className="mt-5">
          <p className="text-xs text-white/50">Ou copie o código Pix:</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-black/30 px-3 py-2 text-left font-mono text-xs text-white/70">
              {deposit.code}
            </code>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
              onClick={async () => {
                await navigator.clipboard.writeText(deposit.code ?? "");
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              <Copy className="size-4" />
              {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
        </div>
      )}

      <p className="mt-6 flex items-center justify-center gap-2 text-sm text-white/60">
        <Loader2 className="size-4 animate-spin" />
        Aguardando o pagamento
        {secondsLeft > 0 && (
          <span className="font-mono tabular-nums">
            · {minutes}:{seconds}
          </span>
        )}
      </p>
    </div>
  );
}
