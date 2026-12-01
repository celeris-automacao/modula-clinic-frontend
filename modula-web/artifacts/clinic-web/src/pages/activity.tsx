import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useGetActivityFeed } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Scale, AlertTriangle, Activity, UserCheck, CalendarPlus, CalendarX, CalendarClock, StickyNote, UserPlus, ArrowRightLeft, Gauge, ShieldAlert, ClipboardList, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const typeConfig = {
  check_in: {
    icon: CheckCircle2,
    color: "text-primary",
    bgColor: "bg-primary/10",
    label: "Check-in",
  },
  weight_entry: {
    icon: Scale,
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    label: "Peso",
  },
  sabotage_note: {
    icon: AlertTriangle,
    color: "text-orange-500",
    bgColor: "bg-orange-100",
    label: "Sabotagem",
  },
  staff_onboarding: {
    icon: UserCheck,
    color: "text-emerald-600",
    bgColor: "bg-emerald-100",
    label: "Cadastro concluído",
  },
  appointment_booked: {
    icon: CalendarPlus,
    color: "text-violet-600",
    bgColor: "bg-violet-100",
    label: "Consulta agendada",
  },
  appointment_cancelled: {
    icon: CalendarX,
    color: "text-rose-600",
    bgColor: "bg-rose-100",
    label: "Consulta cancelada",
  },
  appointment_updated: {
    icon: CalendarClock,
    color: "text-amber-600",
    bgColor: "bg-amber-100",
    label: "Consulta atualizada",
  },
  patient_note: {
    icon: StickyNote,
    color: "text-amber-600",
    bgColor: "bg-amber-100",
    label: "Nota de CRM",
  },
  lead_created: {
    icon: UserPlus,
    color: "text-teal-600",
    bgColor: "bg-teal-100",
    label: "Novo lead",
  },
  lead_stage_changed: {
    icon: ArrowRightLeft,
    color: "text-indigo-600",
    bgColor: "bg-indigo-100",
    label: "Lead atualizado",
  },
  plan_limit_warning: {
    icon: Gauge,
    color: "text-amber-600",
    bgColor: "bg-amber-100",
    label: "Perto do limite do plano",
  },
  plan_limit_reached: {
    icon: ShieldAlert,
    color: "text-red-600",
    bgColor: "bg-red-100",
    label: "Limite do plano atingido",
  },
  form_response_submitted: {
    icon: ClipboardList,
    color: "text-cyan-600",
    bgColor: "bg-cyan-100",
    label: "Formulário respondido",
  },
  audit_write_failure: {
    icon: ShieldAlert,
    color: "text-red-700",
    bgColor: "bg-red-100",
    label: "Falha de auditoria LGPD",
  },
  access_code_auto_resent: {
    icon: RefreshCw,
    color: "text-sky-600",
    bgColor: "bg-sky-100",
    label: "Código reenviado automaticamente",
  },
};

export default function ActivityPage() {
  const { data: feed = [], isLoading } = useGetActivityFeed({ limit: 50 });
  const [selectedActivity, setSelectedActivity] = useState<(typeof feed)[number] | null>(null);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Feed de Atividade</h1>
          <p className="text-muted-foreground">Ações recentes de pacientes e profissionais</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Atividade Recente
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-4 px-6 py-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-3 w-64" />
                    </div>
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : feed.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                Nenhuma atividade registrada ainda.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {feed.map((item, i) => {
                  const config = typeConfig[item.type as keyof typeof typeConfig] ?? typeConfig.check_in;
                  const Icon = config.icon;
                  return (
                    <button
                      type="button"
                      key={`${item.type}-${item.id}-${i}`}
                      onClick={() => setSelectedActivity(item)}
                      className="flex w-full items-center gap-4 px-6 py-4 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <div className="relative flex-shrink-0">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="bg-secondary text-foreground text-sm">
                            {item.patientName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className={`absolute -bottom-1 -right-1 rounded-full p-0.5 ${config.bgColor}`}>
                          <Icon className={`h-3 w-3 ${config.color}`} />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{item.patientName}</p>
                        <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="outline" className={`text-xs ${config.color} hidden sm:flex`}>
                          {config.label}
                        </Badge>
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true, locale: ptBR })}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
        <Dialog open={selectedActivity !== null} onOpenChange={(open) => { if (!open) setSelectedActivity(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedActivity ? (typeConfig[selectedActivity.type as keyof typeof typeConfig]?.label ?? "Atividade") : "Detalhes da atividade"}</DialogTitle>
            </DialogHeader>
            {selectedActivity && (
              <div className="space-y-3 text-sm">
                <div><p className="text-xs text-muted-foreground">Paciente</p><p className="font-medium">{selectedActivity.patientName}</p></div>
                <div><p className="text-xs text-muted-foreground">Descrição</p><p>{selectedActivity.description}</p></div>
                <div><p className="text-xs text-muted-foreground">Data</p><p>{new Date(selectedActivity.createdAt).toLocaleString("pt-BR")}</p></div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
