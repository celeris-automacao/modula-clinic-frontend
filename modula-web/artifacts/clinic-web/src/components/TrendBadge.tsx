import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { trend } from "@/lib/goal-targets";

type Trend = ReturnType<typeof trend>;

export function TrendBadge({ t, label }: { t: Trend; label: string }) {
  const Icon = t.dir === "up" ? TrendingUp : t.dir === "down" ? TrendingDown : Minus;
  const color = t.dir === "flat" ? "text-muted-foreground" : t.good ? "text-emerald-600" : "text-red-600";
  const text = t.dir === "flat" ? "estável" : `${t.pct > 0 ? "+" : ""}${t.pct}%`;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${color}`} data-testid="trend-badge">
      <Icon className="h-3.5 w-3.5" />
      {text} {label}
      {t.dir !== "flat" && <span className="font-normal">({t.good ? "melhorando" : "piorando"})</span>}
    </span>
  );
}
