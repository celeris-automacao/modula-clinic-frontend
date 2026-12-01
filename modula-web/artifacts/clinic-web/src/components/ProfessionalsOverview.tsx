import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Stethoscope, CalendarDays, TrendingDown, AlertTriangle, Users } from "lucide-react";

interface ProfessionalOverview {
  doctorId: number;
  name: string;
  avatarUrl: string | null;
  specialty: string;
  patientsTotal: number;
  patientsActive: number;
  patientsInactive: number;
  patientsFormer: number;
  engagementRate: number;
  avgWeightLoss: number;
  appointmentsToday: number;
  appointmentsNext7Days: number;
  completedLast30Days: number;
  cancelledLast30Days: number;
  cancelRate: number;
  revenuePaidLast30Days: number;
  revenuePendingLast30Days: number;
}

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function Stat({ label, value, tone, href }: { label: string; value: string | number; tone?: string; href?: string }) {
  const body = (
    <div className={`rounded-lg bg-secondary/50 px-3 py-2 h-full ${href ? "transition-colors hover:bg-secondary hover:ring-1 hover:ring-primary/40" : ""}`}>
      <p className="text-[11px] text-muted-foreground leading-tight">{label}</p>
      <p className={`text-lg font-semibold leading-tight ${tone ?? "text-foreground"}`}>{value}</p>
    </div>
  );
  return href ? (
    <Link href={href} className="block" title={`Ver: ${label}`}>
      {body}
    </Link>
  ) : (
    body
  );
}

function StatusLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="underline-offset-2 hover:underline hover:text-primary">
      {children}
    </Link>
  );
}

function ProfessionalCard({ pro }: { pro: ProfessionalOverview }) {
  const needsAttention = pro.patientsInactive > 0 || pro.cancelRate >= 20;
  const pacientes = `/patients?doctor=${pro.doctorId}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  return (
    <Card data-testid={`pro-card-${pro.doctorId}`}>
      <CardContent className="pt-5 space-y-4">
        <div className="flex items-start gap-3">
          <Avatar className="h-10 w-10">
            <AvatarFallback className="bg-primary/10 text-primary">{pro.name.charAt(0)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{pro.name}</p>
            <p className="text-xs text-muted-foreground">{pro.specialty}</p>
          </div>
          {needsAttention && (
            <Badge variant="outline" className="gap-1 border-amber-400 bg-amber-50 text-amber-800">
              <AlertTriangle className="h-3 w-3" />
              Atenção
            </Badge>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Engajamento esta semana</span>
            <span className="font-medium text-foreground">{pro.engagementRate}%</span>
          </div>
          <Progress value={pro.engagementRate} className="h-2" />
          <p className="mt-1 text-xs text-muted-foreground">
            <StatusLink href={`${pacientes}&status=active`}>{pro.patientsActive} ativos</StatusLink>
            {" · "}
            <StatusLink href={`${pacientes}&status=inactive`}>{pro.patientsInactive} inativos</StatusLink>
            {" · "}
            <StatusLink href={`${pacientes}&status=former`}>{pro.patientsFormer} ex-pacientes</StatusLink>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Pacientes" value={pro.patientsTotal} href={pacientes} />
          <Stat label="Hoje" value={pro.appointmentsToday} href={`/agenda?date=${todayIso}`} />
          <Stat label="Próx. 7 dias" value={pro.appointmentsNext7Days} href="/agenda" />
          <Stat
            label="Perda média (kg)"
            value={pro.avgWeightLoss ? `-${pro.avgWeightLoss}` : "—"}
            tone="text-emerald-600"
            href={pacientes}
          />
          <Stat label="Atendidas (30d)" value={pro.completedLast30Days} href="/agenda" />
          <Stat
            label="Cancelamentos"
            value={`${pro.cancelRate}%`}
            tone={pro.cancelRate >= 20 ? "text-destructive" : undefined}
            href="/agenda"
          />
        </div>

        <Link href="/finance" className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-secondary/50">
          <div>
            <p className="text-[11px] text-muted-foreground">Receita paga (30d)</p>
            <p className="font-semibold text-emerald-600">{money(pro.revenuePaidLast30Days)}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Pendente</p>
            <p className="font-semibold text-amber-600">{money(pro.revenuePendingLast30Days)}</p>
          </div>
        </Link>

        <div className="flex gap-3 text-xs">
          <Link href={pacientes} className="inline-flex items-center gap-1 text-primary underline underline-offset-2">
            <Users className="h-3 w-3" />
            Pacientes
          </Link>
          <Link href="/agenda" className="inline-flex items-center gap-1 text-primary underline underline-offset-2">
            <CalendarDays className="h-3 w-3" />
            Agenda
          </Link>
          <Link href="/doctors" className="inline-flex items-center gap-1 text-primary underline underline-offset-2">
            <Stethoscope className="h-3 w-3" />
            Perfil
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProfessionalsOverview() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["clinic-professionals-overview"],
    queryFn: () => customFetch<{ professionals: ProfessionalOverview[] }>("/api/clinic/professionals-overview"),
  });
  const pros = data?.professionals ?? [];

  return (
    <Card data-testid="professionals-overview">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <TrendingDown className="h-4 w-4 text-primary" />
          Desempenho por profissional
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Carteira de pacientes, engajamento, agenda e receita de cada profissional da clínica.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-72 w-full" />)}
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">Não foi possível carregar a visão por profissional.</p>
        ) : pros.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum profissional cadastrado.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {pros.map((pro) => <ProfessionalCard key={pro.doctorId} pro={pro} />)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
