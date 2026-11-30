import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
}) {
  return (
    <Card className="gap-0 p-5">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-sm font-medium">{label}</span>
        {Icon && <Icon className="text-muted-foreground size-4" strokeWidth={1.75} />}
      </div>
      <span className="font-display mt-2 block text-2xl font-semibold tracking-tight">
        {value}
      </span>
      {hint && <span className="text-muted-foreground mt-1 block text-xs">{hint}</span>}
    </Card>
  );
}
