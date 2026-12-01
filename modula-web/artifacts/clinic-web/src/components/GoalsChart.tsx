import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import {
  listGoalProgress,
  getListGoalProgressQueryKey,
  type Goal,
} from "@workspace/api-client-react";

const DAYS = 14;

function lastDays(): string[] {
  const out: string[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
    );
  }
  return out;
}

function cleanTitle(title: string) {
  return title.replace(/^\[TROCA\]\s*/i, "");
}

function pctColor(pct: number) {
  if (pct >= 70) return "text-green-700";
  if (pct >= 40) return "text-amber-600";
  return "text-red-600";
}

export function GoalsChart({ goals }: { goals: Goal[] }) {
  const results = useQueries({
    queries: goals.map((g) => ({
      queryKey: getListGoalProgressQueryKey(g.id, { limit: 60 }),
      queryFn: () => listGoalProgress(g.id, { limit: 60 }),
    })),
  });

  const stamp = results.map((r) => r.dataUpdatedAt).join(",");
  const { days, rows, overall } = useMemo(() => {
    const days = lastDays();
    let doneTotal = 0;
    const rows = goals.map((g, i) => {
      const done = new Set<string>();
      for (const e of results[i]?.data ?? []) {
        const day = e.date.slice(0, 10);
        if (e.done && days.includes(day)) done.add(day);
      }
      doneTotal += done.size;
      return { goal: g, done, pct: Math.round((done.size / DAYS) * 100) };
    });
    const overall = goals.length ? Math.round((doneTotal / (DAYS * goals.length)) * 100) : 0;
    return { days, rows, overall };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goals, stamp]);

  if (goals.length === 0) return null;

  return (
    <div className="rounded-lg border p-3 space-y-3" data-testid="goals-chart">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm font-semibold">Evolução das metas — últimos {DAYS} dias</p>
        <p className="text-xs text-muted-foreground">
          Cumprimento geral:{" "}
          <span className={`font-bold text-sm ${pctColor(overall)}`}>{overall}%</span>
        </p>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[520px] space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-48 shrink-0" />
            <div className="flex-1 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${DAYS}, minmax(0, 1fr))` }}>
              {days.map((d) => (
                <span key={d} className="text-[10px] text-center text-muted-foreground">
                  {d.slice(8, 10)}
                </span>
              ))}
            </div>
            <div className="w-10 shrink-0" />
          </div>
          {rows.map(({ goal, done, pct }) => (
            <div key={goal.id} className="flex items-center gap-2" data-testid={`goal-row-${goal.id}`}>
              <p className="w-48 shrink-0 text-xs leading-tight line-clamp-2" title={goal.title}>
                {cleanTitle(goal.title)}
              </p>
              <div className="flex-1 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${DAYS}, minmax(0, 1fr))` }}>
                {days.map((d) => (
                  <div
                    key={d}
                    title={`${d.slice(8, 10)}/${d.slice(5, 7)} — ${done.has(d) ? "cumprida" : "sem registro"}`}
                    className={`h-5 rounded-sm ${done.has(d) ? "bg-primary" : "bg-muted"}`}
                  />
                ))}
              </div>
              <span className={`w-10 shrink-0 text-right text-xs font-semibold ${pctColor(pct)}`}>{pct}%</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-primary" /> Cumprida</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-muted" /> Sem registro</span>
      </div>
    </div>
  );
}
