import type { Goal } from "@workspace/api-client-react";

export interface GoalTarget {
  value: number;
  label: string;
  suggested: boolean;
}

const DEFAULT_WATER_ML = 2000;
const DEFAULT_WORKOUTS_PER_WEEK = 3;

const byAuthor = (g: Goal) => (g.createdByName ? ` — ${g.createdByName}` : "");

function numeric(g: Goal): number | null {
  const n = g.targetValue != null ? Number(g.targetValue) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function waterTarget(goals: Goal[]): GoalTarget {
  for (const g of goals) {
    const v = numeric(g);
    const unit = (g.unit ?? "").trim().toLowerCase();
    const isWater = /(água|agua|hidrat)/i.test(g.title);
    if (v == null || !(isWater || unit === "ml")) continue;
    if (unit === "ml") return { value: v, label: `Meta: ${v} ml${byAuthor(g)}`, suggested: false };
    if (unit === "l") return { value: v * 1000, label: `Meta: ${v} L${byAuthor(g)}`, suggested: false };
  }
  return { value: DEFAULT_WATER_ML, label: "Meta sugerida: 2 L", suggested: true };
}

export function workoutsTarget(goals: Goal[]): GoalTarget {
  for (const g of goals) {
    const v = numeric(g);
    const unit = (g.unit ?? "").toLowerCase();
    if (v != null && /x\s*\/\s*semana|vez|treino/.test(unit) && /(caminh|muscul|exerc|treino|corrid|academia)/i.test(g.title)) {
      return { value: v, label: `Meta: ${v}x/semana${byAuthor(g)}`, suggested: false };
    }
  }
  return { value: DEFAULT_WORKOUTS_PER_WEEK, label: `Meta sugerida: ${DEFAULT_WORKOUTS_PER_WEEK}x/semana`, suggested: true };
}

export function weightTargets(goals: Goal[], fallbackTarget?: number | string | null): GoalTarget[] {
  const out: GoalTarget[] = [];
  for (const g of goals) {
    const v = numeric(g);
    if (v != null && (g.unit ?? "").trim().toLowerCase() === "kg") {
      out.push({ value: v, label: `${g.title.replace(/^\[TROCA\]\s*/i, "")}: ${v} kg${byAuthor(g)}`, suggested: false });
    }
  }
  const fb = fallbackTarget ? Number(fallbackTarget) : null;
  if (out.length === 0 && fb) out.push({ value: fb, label: `Meta de peso: ${fb} kg`, suggested: false });
  return out;
}

/** Compara a média do período atual com o anterior. `higherIsBetter=false` inverte (ex.: peso). */
export function trend(current: number, previous: number, higherIsBetter = true) {
  if (previous === 0 && current === 0) return { dir: "flat" as const, pct: 0, good: true };
  const pct = previous === 0 ? 100 : Math.round(((current - previous) / previous) * 100);
  const dir = pct > 2 ? ("up" as const) : pct < -2 ? ("down" as const) : ("flat" as const);
  const good = dir === "flat" ? true : (dir === "up") === higherIsBetter;
  return { dir, pct, good };
}
