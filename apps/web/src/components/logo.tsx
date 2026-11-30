import { cn } from "@/lib/utils";

/** Símbolo K-Vértice da marca Krypta. */
export function KVertice({ className }: { className?: string }) {
  return (
    <svg
      viewBox="4 3 13.6 18"
      className={cn("h-5 w-auto", className)}
      role="img"
      aria-label="Krypta"
    >
      <defs>
        <linearGradient id="kv-stem" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#5EEBFF" />
          <stop offset="100%" stopColor="#00C2DE" />
        </linearGradient>
        <linearGradient id="kv-arm-up" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7FF1FF" />
          <stop offset="55%" stopColor="#00E5FF" />
          <stop offset="100%" stopColor="#0090B0" />
        </linearGradient>
        <linearGradient id="kv-arm-down" x1="100%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#7FF1FF" />
          <stop offset="55%" stopColor="#00E5FF" />
          <stop offset="100%" stopColor="#0090B0" />
        </linearGradient>
      </defs>
      <polygon points="4,3 7.4,3 7.4,21 4,21" fill="url(#kv-stem)" />
      <polygon points="8.4,9.6 8.4,3.4 17.6,3.4 8.4,12.2" fill="url(#kv-arm-up)" />
      <polygon points="8.4,14.4 8.4,20.6 17.6,20.6 8.4,11.8" fill="url(#kv-arm-down)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <KVertice />
      <span className="font-display text-[15px] font-semibold tracking-tight">
        Krypta <span className="text-muted-foreground font-medium">Barber</span>
      </span>
    </span>
  );
}
