"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { startSubscriptionCheckout } from "@/app/actions/subscription";
import { Button } from "@/components/ui/button";
import type { PlanId } from "@/lib/plans";

export function CheckoutButton({
  planId,
  planName,
  disabled = false,
}: {
  planId: PlanId;
  planName: string;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      className="w-full"
      disabled={pending || disabled}
      onClick={() =>
        startTransition(async () => {
          const result = await startSubscriptionCheckout(planId);
          if (result.ok) {
            window.location.href = result.checkoutUrl;
          } else {
            toast.error(result.error);
          }
        })
      }
    >
      {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
      Assinar {planName}
    </Button>
  );
}
