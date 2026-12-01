import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { GoalTarget } from "@/lib/goal-targets";

interface WeightPoint {
  date: string;
  weightKg: number | string;
}

interface WeightChartProps {
  entries: WeightPoint[];
  startWeight?: number | string | null;
  targetWeight?: number | string | null;
  goalLines?: GoalTarget[];
}

const GREEN = "hsl(142 76% 36%)";
const GOAL_COLORS = ["hsl(221 83% 53%)", "hsl(280 70% 50%)", "hsl(24 95% 53%)"];

export function WeightChart({ entries, startWeight, targetWeight, goalLines = [] }: WeightChartProps) {
  const data = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e, i, arr) => {
      const peso = Number(e.weightKg);
      return {
        label: new Date(`${e.date.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
        }),
        peso,
        variacao: i === 0 ? 0 : peso - Number(arr[i - 1]!.weightKg),
      };
    });

  const lines: GoalTarget[] =
    goalLines.length > 0
      ? goalLines
      : targetWeight
        ? [{ value: Number(targetWeight), label: `Meta ${Number(targetWeight)} kg`, suggested: false }]
        : [];
  const target = lines.length > 0 ? Math.min(...lines.map((l) => l.value)) : null;
  const start = startWeight ? Number(startWeight) : data[0]?.peso;
  const last = data[data.length - 1]?.peso;
  const total = start != null && last != null ? last - start : null;
  const toGoal = target != null && last != null ? last - target : null;
  const recent = data.length >= 5 ? data[data.length - 5]!.peso : null;
  const recentDelta = recent != null && last != null ? last - recent : null;

  return (
    <Card data-testid="weight-chart-card">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base">Variação de peso ao longo do tempo</CardTitle>
          {total != null && (
            <span
              className={`inline-flex items-center gap-1 text-sm font-semibold ${
                total < 0 ? "text-emerald-600" : total > 0 ? "text-amber-600" : "text-muted-foreground"
              }`}
            >
              {total < 0 ? <TrendingDown className="h-4 w-4" /> : total > 0 ? <TrendingUp className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
              {total > 0 ? "+" : ""}
              {total.toFixed(1)} kg desde o início
            </span>
          )}
        </div>
        {(toGoal != null || recentDelta != null) && (
          <p className="text-xs text-muted-foreground flex flex-wrap gap-x-4">
            {toGoal != null && (
              <span>{toGoal > 0 ? `Faltam ${toGoal.toFixed(1)} kg para a meta` : "Meta de peso atingida"}</span>
            )}
            {recentDelta != null && (
              <span className={recentDelta <= 0 ? "text-emerald-600 font-medium" : "text-red-600 font-medium"} data-testid="weight-trend">
                Últimas 4 semanas: {recentDelta > 0 ? "+" : ""}
                {recentDelta.toFixed(1)} kg ({recentDelta <= 0 ? "melhorando" : "piorando"})
              </span>
            )}
          </p>
        )}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">Nenhum registro de peso ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="weightOverviewGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={GREEN} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={GREEN} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(142 20% 92%)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                domain={[
                  (min: number) => Math.floor(Math.min(min, target ?? min) - 1),
                  (max: number) => Math.ceil(max + 1),
                ]}
                tick={{ fontSize: 11 }}
                unit=" kg"
                width={56}
              />
              <Tooltip
                contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                formatter={(v: unknown, name: unknown) =>
                  name === "peso"
                    ? [`${Number(v).toFixed(1)} kg`, "Peso"]
                    : [`${Number(v) > 0 ? "+" : ""}${Number(v).toFixed(1)} kg`, "Variação"]
                }
                labelFormatter={(l: unknown) => `Data: ${l}`}
              />
              {lines.map((l, i) => (
                <ReferenceLine
                  key={`${l.value}-${i}`}
                  y={l.value}
                  stroke={GOAL_COLORS[i % GOAL_COLORS.length]}
                  strokeDasharray="5 4"
                  label={{ value: `Meta ${l.value} kg`, position: i % 2 ? "insideBottomRight" : "insideTopRight", fontSize: 11, fill: GOAL_COLORS[i % GOAL_COLORS.length] }}
                />
              ))}
              <Area
                type="monotone"
                dataKey="peso"
                stroke={GREEN}
                strokeWidth={2.5}
                fill="url(#weightOverviewGrad)"
                dot={{ r: 4, fill: GREEN }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
        {lines.length > 0 && (
          <ul className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
            {lines.map((l, i) => (
              <li key={`${l.label}-${i}`} className="flex items-center gap-1.5">
                <span className="h-0.5 w-4" style={{ background: GOAL_COLORS[i % GOAL_COLORS.length] }} />
                {l.label}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
