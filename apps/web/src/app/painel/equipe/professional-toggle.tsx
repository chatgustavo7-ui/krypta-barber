"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setProfessionalActive } from "@/app/actions/catalog";
import { Switch } from "@/components/ui/switch";

export function ProfessionalToggle({
  professionalId,
  active,
}: {
  professionalId: string;
  active: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Switch
      checked={active}
      disabled={pending}
      aria-label={active ? "Desativar profissional" : "Ativar profissional"}
      onCheckedChange={(checked) =>
        startTransition(async () => {
          const result = await setProfessionalActive(professionalId, checked);
          if (result.ok) {
            toast.success(checked ? "Profissional ativado." : "Profissional desativado.");
            router.refresh();
          } else {
            toast.error(result.error);
          }
        })
      }
    />
  );
}
