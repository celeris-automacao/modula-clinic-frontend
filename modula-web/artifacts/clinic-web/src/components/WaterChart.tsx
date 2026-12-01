import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Droplets } from "lucide-react";

interface WaterEntry {
  date: string;
  amountMl: number;
}

export function WaterChart({
  entries,
  goalMl = 2000,
  goalLabel,
}: {
  entries: WaterEntry[];
  goalMl?: number;
  goalLabel?: string;
}) {
  const GOAL_ML = goalMl;
  const byDate = new Map<string, number>();
  for (const e of entries) byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amountMl);

  const data = [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, ml]) => ({
      label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
      litros: Math.round(ml) / 1000,
      ml,
    }));

  if (data.length === 0) return null;

  const avg = data.reduce((s, d) => s + d.ml, 0) / data.length;
  const hit = data.filter((d) => d.ml >= GOAL_ML).length;

  return (
    <Card data-testid="water-chart-card">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base flex items-center gap-2">
            <Droplets className="h-4 w-4 text-blue-500" />
            Consumo de água por dia
          </CardTitle>
          <div className="flex gap-4 text-xs text-muted-foreground">
            <span>
              Média: <b className="text-foreground">{(avg / 1000).toFixed(1)} L/dia</b>
            </span>
            <span>
              Meta batida: <b className="text-foreground">{hit}/{data.length} dias</b>
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 11 }} unit=" L" width={48} />
            <Tooltip
              contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
              formatter={(v: unknown) => [`${Number(v).toFixed(2)} L`, "Água"]}
              labelFormatter={(l: unknown) => `Data: ${l}`}
            />
            <ReferenceLine
              y={GOAL_ML / 1000}
              stroke="hsl(221 83% 53%)"
              strokeDasharray="5 4"
              label={{ value: `Meta ${GOAL_ML / 1000} L`, position: "insideTopRight", fontSize: 11, fill: "hsl(221 83% 53%)" }}
            />
            <Bar dataKey="litros" radius={[4, 4, 0, 0]}>
              {data.map((d) => (
                <Cell key={d.label} fill={d.ml >= GOAL_ML ? "hsl(217 91% 60%)" : "hsl(217 91% 80%)"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: "hsl(217 91% 60%)" }} /> Meta atingida</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: "hsl(217 91% 80%)" }} /> Abaixo da meta</span>
          {goalLabel && <span className="ml-auto">{goalLabel}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
