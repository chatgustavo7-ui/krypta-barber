import type { AppointmentStatus } from "@krypta-barber/db";
import { Badge } from "@/components/ui/badge";

const LABELS: Record<AppointmentStatus, { label: string; className: string }> = {
  SCHEDULED: {
    label: "Agendado",
    className: "bg-muted text-muted-foreground border-transparent",
  },
  CONFIRMED: {
    label: "Confirmado",
    className: "bg-brand/15 text-foreground border-brand/30",
  },
  COMPLETED: {
    label: "Atendido",
    className: "bg-success/15 text-success border-success/30",
  },
  CANCELLED: {
    label: "Cancelado",
    className: "bg-muted text-muted-foreground border-transparent line-through",
  },
  NO_SHOW: {
    label: "Faltou",
    className: "bg-destructive/12 text-destructive border-destructive/25",
  },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, className } = LABELS[status];
  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  );
}

export const STATUS_LABELS = LABELS;
