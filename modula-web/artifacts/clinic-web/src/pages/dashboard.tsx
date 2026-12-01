import { useMemo, useState, type ElementType } from "react";
import { Link } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { formatDate } from "@/lib/date";
import {
  useGetMe,
  useGetClinicDashboard,
  useListPatients,
  useListUpcomingBirthdays,
  useGetClinicSettings,
  useListAppointments,
  useGetFinanceRevenue,
  useGetFinanceSummary,
  useGetUnreadMessageCount,
  getGetClinicDashboardQueryKey,
  getGetClinicSettingsQueryKey,
  getGetUnreadMessageCountQueryKey,
  getListAppointmentsQueryKey,
  getListPatientsQueryKey,
  getListUpcomingBirthdaysQueryKey,
} from "@workspace/api-client-react";
import type { Appointment, UpcomingBirthday } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Stethoscope, Zap, UserX, Cake, CreditCard, CalendarDays, MessageCircle } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ProfessionalsOverview } from "@/components/ProfessionalsOverview";
import { getGetFinanceRevenueQueryKey, getGetFinanceSummaryQueryKey } from "@workspace/api-client-react";

function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatBirthdayLabel(daysUntil: number, dateOfBirth: string): string {
  const [, month, day] = dateOfBirth.split("-");
  const formatted = `${day}/${month}`;
  if (daysUntil === 0) return `Hoje (${formatted})`;
  if (daysUntil === 1) return `Amanhã (${formatted})`;
  return `Em ${daysUntil} dias (${formatted})`;
}

const BIRTHDAY_WINDOW_KEY = "birthday-window-days";

function useBirthdayWindow(): [number, (days: number) => void] {
  const stored = localStorage.getItem(BIRTHDAY_WINDOW_KEY);
  const initial = stored === "30" ? 30 : 7;
  const [days, setDaysState] = useState<number>(initial);
  const setDays = (d: number) => {
    localStorage.setItem(BIRTHDAY_WINDOW_KEY, String(d));
    setDaysState(d);
  };
  return [days, setDays];
}

function SectionError({ label, onRetry }: { label: string; onRetry?: () => void }) {
  return (
    <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive flex items-center justify-between gap-3">
      <span>Não foi possível carregar {label}.</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon: Icon,
  loading,
  description,
  href,
}: {
  title: string;
  value: string | number;
  icon: ElementType;
  loading?: boolean;
  description?: string;
  href?: string;
}) {
  const content = (
    <Card className={`h-full transition-colors ${href ? "cursor-pointer hover:border-primary/50 hover:bg-secondary/40" : ""}`}>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{title}</p>
            {loading ? (
              <Skeleton className="mt-2 h-8 w-24" />
            ) : (
              <p className="mt-2 text-3xl font-bold text-foreground">{value}</p>
            )}
            {description && <p className="mt-2 text-xs text-muted-foreground">{description}</p>}
          </div>
          <div className="rounded-full bg-secondary p-3 text-primary shrink-0">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (!href) return content;
  return (
    <Link
      href={href}
      className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      aria-label={`Ver detalhes: ${title}`}
      title={`Ver detalhes: ${title}`}
    >
      {content}
    </Link>
  );
}

function UpcomingBirthdaysCard({
  birthdays,
  loading,
  days,
  onDaysChange,
}: {
  birthdays: UpcomingBirthday[] | undefined;
  loading: boolean;
  days: number;
  onDaysChange: (d: number) => void;
}) {
  const windowLabel = days === 30 ? "30 dias" : "7 dias";
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Cake className="h-4 w-4 text-pink-500" />
            Aniversários próximos
          </CardTitle>
          <Select value={String(days)} onValueChange={(v) => onDaysChange(Number(v))}>
            <SelectTrigger className="h-7 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Próximos 7 dias</SelectItem>
              <SelectItem value="30">Próximos 30 dias</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !birthdays || birthdays.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhum aniversário nos próximos {windowLabel}.
          </p>
        ) : (
          <div className="space-y-3">
            {birthdays.map((b) => (
              <Link key={b.id} href={`/patients/${b.id}`}>
                <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary transition-colors cursor-pointer">
                  <div className="rounded-full bg-pink-100 dark:bg-pink-900/30 p-2 shrink-0">
                    <Cake className="h-4 w-4 text-pink-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{b.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBirthdayLabel(b.daysUntilBirthday, b.dateOfBirth)} · {b.ageTheyWillTurn} anos
                    </p>
                  </div>
                  {b.daysUntilBirthday === 0 && (
                    <Badge variant="secondary" className="text-pink-600 shrink-0">
                      🎂 Hoje!
                    </Badge>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { data: me } = useGetMe();
  const isOwner = me?.role === "clinic_owner";
  const isProfessional = me?.role === "profissional_saude";
  const isSecretary = me?.role === "secretaria";
  const isStaff = isOwner || isProfessional || isSecretary;

  const [birthdayDays, setBirthdayDays] = useBirthdayWindow();
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  const { data: clinicDashboard, isLoading: loadingClinicDashboard, error: clinicDashboardError, refetch: refetchClinicDashboard } =
    useGetClinicDashboard({ query: { enabled: isOwner, queryKey: getGetClinicDashboardQueryKey() } });

  const { data: settings, isLoading: loadingSettings } = useGetClinicSettings({
    query: { enabled: isOwner, queryKey: getGetClinicSettingsQueryKey() },
  });

  const { data: myPatients = [], isLoading: loadingMyPatients, error: myPatientsError, refetch: refetchMyPatients } = useListPatients(
    {},
    { query: { enabled: isStaff, queryKey: getListPatientsQueryKey() } }
  );

  const { data: activeStaffPatients = [] } = useListPatients(
    { activeThisWeek: true },
    { query: { enabled: isStaff, queryKey: getListPatientsQueryKey({ activeThisWeek: true }) } }
  );

  const { data: formerPatients = [], isLoading: loadingFormerPatients } = useListPatients(
    { former: true },
    { query: { enabled: isStaff, queryKey: getListPatientsQueryKey({ former: true }) } }
  );

  const { data: unassignedPatients = [], isLoading: loadingUnassignedPatients } = useListPatients(
    { unassigned: true },
    { query: { enabled: isOwner, queryKey: getListPatientsQueryKey({ unassigned: true }) } }
  );

  const { data: birthdays = [], isLoading: loadingBirthdays } = useListUpcomingBirthdays(
    { days: birthdayDays },
    { query: { enabled: isStaff, queryKey: getListUpcomingBirthdaysQueryKey({ days: birthdayDays }) } }
  );

  const currentPeriod = new Date().toISOString().slice(0, 7);

  const { data: appointments = [], isLoading: loadingAppointments, error: appointmentsError, refetch: refetchAppointments } =
    useListAppointments(
      isOwner || isProfessional || isSecretary ? { status: "scheduled" } : undefined,
      { query: { enabled: isStaff, queryKey: getListAppointmentsQueryKey(isOwner || isProfessional || isSecretary ? { status: "scheduled" } : undefined) } }
    );

  const { data: unreadMessages } = useGetUnreadMessageCount({
    query: { enabled: isStaff, queryKey: getGetUnreadMessageCountQueryKey() },
  });

  const { data: revenue, isLoading: revenueLoading, error: revenueError, refetch: refetchRevenue } = useGetFinanceRevenue(
    { period: currentPeriod },
    { query: { enabled: isOwner, queryKey: getGetFinanceRevenueQueryKey({ period: currentPeriod }) } }
  );

  const { data: summary, isLoading: summaryLoading, error: summaryError, refetch: refetchSummary } = useGetFinanceSummary(
    { period: currentPeriod },
    { query: { enabled: isOwner, queryKey: getGetFinanceSummaryQueryKey({ period: currentPeriod }) } }
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayAppointments = useMemo(
    () => appointments.filter((appointment) => appointment.date === todayIso),
    [appointments, todayIso]
  );
  const upcomingAppointments = useMemo(
    () => appointments.filter((appointment) => appointment.date > todayIso && appointment.status !== "cancelled").slice(0, 5),
    [appointments, todayIso]
  );

  const inactivePatients = useMemo(() => {
    const activeIds = new Set(activeStaffPatients.map((patient) => patient.id));
    return myPatients.filter((patient) => !activeIds.has(patient.id));
  }, [myPatients, activeStaffPatients]);

  const activePatientsCount = isOwner ? clinicDashboard?.activeThisWeek ?? 0 : activeStaffPatients.length;
  const totalPatientsCount = isOwner ? clinicDashboard?.totalPatients ?? 0 : myPatients.length;
  const totalDoctors = clinicDashboard?.totalDoctors ?? 0;

  const metrics = [
    { id: "patients-total", label: "Total de pacientes", value: totalPatientsCount, loading: isOwner ? loadingClinicDashboard : loadingMyPatients, icon: Users, href: "/patients" },
    { id: "patients-active", label: "Pacientes ativos", value: activePatientsCount, loading: isOwner ? loadingClinicDashboard : loadingMyPatients, icon: Zap, href: "/patients?activeThisWeek=true" },
    { id: "patients-inactive", label: "Pacientes não ativos", value: inactivePatients.length, loading: loadingMyPatients,     icon: UserX, href: "/patients?status=inactive" },
        { id: "patients-former", label: "Ex-pacientes", value: formerPatients.length, loading: loadingFormerPatients, icon: UserX, href: "/patients?status=former" },
        { id: "appointments-today", label: "Consultas hoje", value: todayAppointments.length, loading: loadingAppointments, icon: CalendarDays, href: `/agenda?date=${todayIso}` },
    { id: "appointments-upcoming", label: "Próximas consultas", value: upcomingAppointments.length, loading: loadingAppointments, icon: CalendarDays, href: "/agenda" },
    { id: "messages-unread", label: "Mensagens não lidas", value: unreadMessages?.count ?? 0, loading: false, icon: MessageCircle, href: "/conversations" },
  ];

  const ownerMetrics = [
    { id: "doctors-total", label: "Profissionais", value: totalDoctors, loading: loadingClinicDashboard, icon: Stethoscope, href: "/doctors" },
    { id: "revenue-paid", label: "Receita paga", value: revenueLoading ? "—" : formatCurrency(revenue?.totalPaid ?? 0), loading: revenueLoading, icon: CreditCard, href: "/finance" },
    { id: "revenue-pending", label: "Receita pendente", value: revenueLoading ? "—" : formatCurrency(revenue?.totalPending ?? 0), loading: revenueLoading, icon: CreditCard, href: "/finance" },
    { id: "cash-balance", label: "Saldo", value: summaryLoading ? "—" : formatCurrency(summary?.cashBalance ?? 0), loading: summaryLoading, icon: CreditCard, href: "/finance" },
    { id: "unassigned", label: "Sem médico atribuído", value: unassignedPatients.length, loading: loadingUnassignedPatients, icon: UserX, href: "/patients?tab=unassigned" },
  ];

  if (me?.role === "patient") {
    return (
      <AppShell>
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Acesso restrito</h1>
          <p className="text-muted-foreground">O dashboard administrativo não está disponível para pacientes.</p>
        </div>
      </AppShell>
    );
  }

  if (!me) {
    return null;
  }

  const hasError = clinicDashboardError || myPatientsError || appointmentsError || revenueError || summaryError;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">
            {isOwner ? "Visão executiva da clínica" : isProfessional ? "Visão operacional dos seus pacientes" : "Visão administrativa"}
          </p>
        </div>

        {hasError && (
          <SectionError
            label="o dashboard"
            onRetry={() => {
              void refetchClinicDashboard?.();
              void refetchMyPatients?.();
              void refetchAppointments?.();
              void refetchRevenue?.();
              void refetchSummary?.();
            }}
          />
        )}

        {isOwner ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                Plano atual
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingSettings ? (
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-56" />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-lg font-semibold">{settings?.planLabel ?? "—"}</p>
                    <p className="text-sm text-muted-foreground">{settings?.planPrice ?? "Plano sem preço exibido"}</p>
                  </div>
                  <Link href="/billing" className="text-sm text-primary underline underline-offset-2">
                    Gerenciar plano
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}

        {(isOwner || isProfessional || isSecretary) && (
          <>
            {isOwner ? (
              loadingClinicDashboard ? <DashboardSkeleton /> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {metrics.filter((metric) => metric.id !== "appointments-upcoming").map((metric) => (
                    <MetricCard key={metric.id} title={metric.label} value={metric.value} icon={metric.icon} loading={metric.loading} href={metric.href} />
                  ))}
                  {ownerMetrics.map((metric) => (
                    <MetricCard key={metric.id} title={metric.label} value={metric.value} icon={metric.icon} loading={metric.loading} href={metric.href} />
                  ))}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {metrics
                  .filter((metric) => metric.id !== "patients-total" || isProfessional || isSecretary)
                  .map((metric) => (
                    <MetricCard key={metric.id} title={metric.label} value={metric.value} icon={metric.icon} loading={metric.loading} href={metric.href} />
                  ))}
              </div>
            )}

        {isOwner && <ProfessionalsOverview />}

        {(isOwner || isSecretary) && (
              <UpcomingBirthdaysCard birthdays={birthdays} loading={loadingBirthdays} days={birthdayDays} onDaysChange={setBirthdayDays} />
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Consultas de hoje</CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingAppointments ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
                    </div>
                  ) : todayAppointments.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Nenhuma consulta hoje.</p>
                  ) : (
                    <div className="space-y-2">
                      {todayAppointments.slice(0, 5).map((appointment) => (
                        <button
                          type="button"
                          key={appointment.id}
                          onClick={() => setSelectedAppointment(appointment)}
                          className="flex w-full items-center justify-between rounded-lg border p-3 text-left hover:bg-muted/50 transition-colors cursor-pointer"
                        >
                          <div>
                            <p className="font-medium">{appointment.patientName ?? `Paciente #${appointment.patientId}`}</p>
                            <p className="text-sm text-muted-foreground">{appointment.startTime} · {appointment.status}</p>
                          </div>
                          <Badge variant="secondary">{appointment.isPaid ? "Pago" : "Pendente"}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Próximas consultas</CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingAppointments ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
                    </div>
                  ) : upcomingAppointments.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Nenhuma consulta futura encontrada.</p>
                  ) : (
                    <div className="space-y-2">
                      {upcomingAppointments.map((appointment) => (
                        <button
                          type="button"
                          key={appointment.id}
                          onClick={() => setSelectedAppointment(appointment)}
                          className="flex w-full items-center justify-between rounded-lg border p-3 text-left hover:bg-muted/50 transition-colors cursor-pointer"
                        >
                          <div>
                            <p className="font-medium">{appointment.patientName ?? `Paciente #${appointment.patientId}`}</p>
                            <p className="text-sm text-muted-foreground">{formatDate(appointment.date)} · {appointment.startTime}</p>
                          </div>
                          <Badge variant="outline">{appointment.status}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}

        {isProfessional && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Meus pacientes</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingMyPatients ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : myPatients.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Nenhum paciente atribuído ainda.</p>
              ) : (
                <div className="space-y-3">
                  {myPatients.slice(0, 8).map((patient) => (
                    <div key={patient.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-primary/10 text-primary text-sm">{patient.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{patient.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {patient.currentWeight ? `${patient.currentWeight} kg` : "Peso não registrado"} · {patient.totalXp} XP
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-primary">
                        <Zap className="h-3 w-3 mr-1" />
                        {patient.totalXp}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {isStaff && (
          <Card data-testid="card-inactive-patients">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <UserX className="h-4 w-4" />
                Pacientes não ativos
                <Badge variant="secondary">{inactivePatients.length}</Badge>
              </CardTitle>
              <p className="text-xs text-muted-foreground">Sem check-in nesta semana.</p>
            </CardHeader>
            <CardContent>
              {loadingMyPatients ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : inactivePatients.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Todos os pacientes estão ativos.</p>
              ) : (
                <div className="space-y-2">
                  {inactivePatients.slice(0, 8).map((patient) => (
                    <Link
                      key={patient.id}
                      href={`/patients/${patient.id}`}
                      className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors"
                    >
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-muted text-muted-foreground text-sm">{patient.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{patient.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {patient.currentWeight ? `${patient.currentWeight} kg` : "Peso não registrado"} · {patient.totalXp} XP
                        </p>
                      </div>
                    </Link>
                  ))}
                  {inactivePatients.length > 8 && (
                    <Link href="/patients?status=inactive" className="block text-center text-sm text-primary py-1">
                      Ver todos ({inactivePatients.length})
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={!!selectedAppointment} onOpenChange={(open) => { if (!open) setSelectedAppointment(null); }}>
        <DialogContent>
          {selectedAppointment && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedAppointment.patientName ?? `Paciente #${selectedAppointment.patientId}`}</DialogTitle>
                <DialogDescription>
                  {formatDate(selectedAppointment.date)} · {selectedAppointment.startTime} – {selectedAppointment.endTime}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Profissional</dt>
                <dd>{selectedAppointment.doctorName}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd>{selectedAppointment.status}</dd>
                <dt className="text-muted-foreground">Modalidade</dt>
                <dd>{selectedAppointment.modality === "teleconsulta" ? "Teleconsulta" : "Presencial"}</dd>
                {selectedAppointment.meetingLink ? (
                  <>
                    <dt className="text-muted-foreground">Link</dt>
                    <dd>
                      <a href={selectedAppointment.meetingLink} target="_blank" rel="noreferrer" className="text-primary underline">
                        Abrir reunião
                      </a>
                    </dd>
                  </>
                ) : null}
                <dt className="text-muted-foreground">Pagamento</dt>
                <dd>{selectedAppointment.isPaid ? "Pago" : "Pendente"}</dd>
                {selectedAppointment.amountCharged != null ? (
                  <>
                    <dt className="text-muted-foreground">Valor</dt>
                    <dd>{selectedAppointment.amountCharged.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd>
                  </>
                ) : null}
              </dl>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button variant="outline" asChild>
                  <Link href={`/patients/${selectedAppointment.patientId}`}>Ver paciente</Link>
                </Button>
                <Button asChild>
                  <Link href={`/agenda?date=${selectedAppointment.date}`}>Abrir na agenda</Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
