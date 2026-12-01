import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dumbbell } from "lucide-react";

interface ExerciseEntry {
  date: string;
  durationMin?: number | null;
  calorieEstimate?: number | null;
}

const DAYS = 30;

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

export function ExerciseChart({ entries }: { entries: ExerciseEntry[] }) {
  const days = lastDays();
  const byDay = new Map<string, { min: number; kcal: number; n: number }>();
  for (const e of entries) {
    const day = e.date.slice(0, 10);
    const cur = byDay.get(day) ?? { min: 0, kcal: 0, n: 0 };
    byDay.set(day, {
      min: cur.min + (e.durationMin ?? 0),
      kcal: cur.kcal + (e.calorieEstimate ?? 0),
      n: cur.n + 1,
    });
  }
  const data = days.map((d) => ({
    label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
    minutos: byDay.get(d)?.min ?? 0,
    kcal: byDay.get(d)?.kcal ?? 0,
  }));

  const inWindow = days.map((d) => byDay.get(d)).filter((v): v is { min: number; kcal: number; n: number } => !!v);
  const sessions = inWindow.reduce((s, v) => s + v.n, 0);
  const totalMin = inWindow.reduce((s, v) => s + v.min, 0);
  const totalKcal = inWindow.reduce((s, v) => s + v.kcal, 0);
  const activeDays = inWindow.length;

  if (sessions === 0) return null;

  const kpis = [
    { label: "Treinos", value: sessions },
    { label: "Dias ativos", value: `${activeDays}/${DAYS}` },
    { label: "Minutos", value: totalMin },
    { label: "kcal gastas", value: totalKcal },
  ];

  return (
    <Card data-testid="exercise-chart-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Dumbbell className="h-4 w-4 text-orange-500" />
          Exercícios — últimos {DAYS} dias
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-lg bg-muted/50 px-3 py-2">
              <p className="text-lg font-bold">{k.value}</p>
              <p className="text-xs text-muted-foreground">{k.label}</p>
            </div>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} />
            <YAxis yAxisId="min" tick={{ fontSize: 11 }} unit=" min" width={52} />
            <YAxis yAxisId="kcal" orientation="right" tick={{ fontSize: 11 }} unit=" kcal" width={60} />
            <Tooltip contentStyle={{ borderRadius: "8px", fontSize: "12px" }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar yAxisId="min" dataKey="minutos" name="Minutos" fill="hsl(24 95% 60%)" radius={[4, 4, 0, 0]} />
            <Line yAxisId="kcal" dataKey="kcal" name="kcal gastas" stroke="hsl(0 72% 51%)" strokeWidth={2} dot={{ r: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
