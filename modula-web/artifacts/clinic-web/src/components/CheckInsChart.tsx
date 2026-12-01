import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarCheck } from "lucide-react";

interface CheckInPoint {
  date: string;
  didExercise?: boolean | null;
  drankWater?: boolean | null;
  ateWell?: boolean | null;
}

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

const HABITS = [
  { key: "exercicio", label: "Exercício", color: "hsl(24 95% 60%)", field: "didExercise" },
  { key: "agua", label: "Água", color: "hsl(217 91% 60%)", field: "drankWater" },
  { key: "alimentacao", label: "Alimentação", color: "hsl(142 71% 45%)", field: "ateWell" },
] as const;

export function CheckInsChart({ checkIns }: { checkIns: CheckInPoint[] }) {
  const days = lastDays();
  const byDay = new Map(checkIns.map((c) => [c.date.slice(0, 10), c]));
  const data = days.map((d) => {
    const c = byDay.get(d);
    return {
      label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
      exercicio: c?.didExercise ? 1 : 0,
      agua: c?.drankWater ? 1 : 0,
      alimentacao: c?.ateWell ? 1 : 0,
    };
  });

  const checkedDays = days.filter((d) => byDay.has(d)).length;
  if (checkedDays === 0) return null;

  const pct = (k: (typeof HABITS)[number]["key"]) =>
    Math.round((data.reduce((s, d) => s + d[k], 0) / DAYS) * 100);

  return (
    <Card data-testid="checkins-chart-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarCheck className="h-4 w-4 text-primary" />
          Constância dos check-ins — últimos {DAYS} dias
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Check-ins feitos em <b className="text-foreground">{checkedDays}</b> de {DAYS} dias
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {HABITS.map((h) => (
            <div key={h.key} className="rounded-lg bg-muted/50 px-3 py-2">
              <p className="text-lg font-bold" style={{ color: h.color }}>{pct(h.key)}%</p>
              <p className="text-xs text-muted-foreground">{h.label}</p>
            </div>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} domain={[0, 3]} tick={{ fontSize: 11 }} width={28} />
            <Tooltip contentStyle={{ borderRadius: "8px", fontSize: "12px" }} formatter={(v: unknown) => (Number(v) ? "Sim" : "Não")} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {HABITS.map((h) => (
              <Bar key={h.key} dataKey={h.key} name={h.label} stackId="h" fill={h.color} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
