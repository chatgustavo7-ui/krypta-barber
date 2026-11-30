"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setServiceActive } from "@/app/actions/catalog";
import { Switch } from "@/components/ui/switch";

export function ServiceToggle({
  serviceId,
  active,
}: {
  serviceId: string;
  active: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Switch
      checked={active}
      disabled={pending}
      aria-label={active ? "Desativar serviço" : "Ativar serviço"}
      onCheckedChange={(checked) =>
        startTransition(async () => {
          const result = await setServiceActive(serviceId, checked);
          if (result.ok) {
            toast.success(checked ? "Serviço ativado." : "Serviço desativado.");
            router.refresh();
          } else {
            toast.error(result.error);
          }
        })
      }
    />
  );
}
