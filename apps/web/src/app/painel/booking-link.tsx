"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function BookingLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const path = `/b/${slug}`;

  async function copy() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copiado. Cole na bio do Instagram.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não consegui copiar. Copie manualmente: " + url);
    }
  }

  async function share() {
    const url = `${window.location.origin}${path}`;
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Agende seu horário", url });
    } catch {
      // Cancelar o compartilhamento não é erro.
    }
  }

  return (
    <Card className="bg-brand/5 border-brand/25 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium">Seu link de agendamento</p>
        <p className="text-muted-foreground truncate font-mono text-sm">
          krypta.barber{path}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          Copiar
        </Button>
        <Button variant="outline" size="sm" onClick={share} className="sm:hidden">
          <Share2 className="size-4" />
          Enviar
        </Button>
        <Button
          render={<a href={path} target="_blank" rel="noreferrer" />}
          nativeButton={false}
          variant="outline"
          size="sm"
        >
          <ExternalLink className="size-4" />
          Abrir
        </Button>
      </div>
    </Card>
  );
}
