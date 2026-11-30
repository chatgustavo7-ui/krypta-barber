import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Sem conexão" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 p-8 text-center">
      <Logo />
      <WifiOff className="text-muted-foreground size-10" strokeWidth={1.5} />
      <div>
        <h1 className="font-display text-xl font-semibold">Você está sem internet</h1>
        <p className="text-muted-foreground mt-2 max-w-sm text-sm">
          As telas que você já abriu continuam disponíveis. Assim que o sinal voltar, a
          agenda atualiza sozinha.
        </p>
      </div>
    </div>
  );
}
