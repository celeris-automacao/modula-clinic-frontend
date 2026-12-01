import { useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import {
  useListPatients,
  useGetMe,
  useListDoctors,
  useAssignDoctor,
  useListUpcomingBirthdays,
  useResendPatientInvite,
  getListPatientsQueryKey,
  getListDoctorsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/Avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Zap, Scale, Target, Plus, ChevronRight, UserX, UserCheck, Flame, Cake, Clock, Send } from "lucide-react";
import { toast } from "sonner";

type Tab = "all" | "unassigned" | "pending";
type StatusFilter = "all" | "active" | "inactive" | "former";
type PatientStatus = Exclude<StatusFilter, "all">;

const STATUS_META: Record<PatientStatus, { label: string; badge: string; border: string; chip: string }> = {
  active: {
    label: "Ativo",
    badge: "border-emerald-300 bg-emerald-50 text-emerald-700",
    border: "border-l-4 border-l-emerald-500",
    chip: "border-emerald-400 bg-emerald-100 text-emerald-800",
  },
  inactive: {
    label: "Inativo",
    badge: "border-amber-300 bg-amber-50 text-amber-800",
    border: "border-l-4 border-l-amber-500",
    chip: "border-amber-400 bg-amber-100 text-amber-800",
  },
  former: {
    label: "Ex-paciente",
    badge: "border-slate-300 bg-slate-100 text-slate-700",
    border: "border-l-4 border-l-slate-400",
    chip: "border-slate-400 bg-slate-200 text-slate-800",
  },
};

const SPECIALTY_SHORT: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

export function CareTeamLine({
  team,
  meUserId,
}: {
  team?: Array<{ name: string; specialty: string; userId?: number }>;
  meUserId?: number;
}) {
  if (!team || team.length === 0) {
    return <p className="text-xs text-muted-foreground italic" data-testid="care-team-line">Sem profissional vinculado</p>;
  }
  const label = (d: { name: string; specialty: string }) => `${d.name} (${SPECIALTY_SHORT[d.specialty] ?? d.specialty})`;
  if (meUserId !== undefined && team.some((d) => d.userId === meUserId)) {
    const others = team.filter((d) => d.userId !== meUserId);
    if (others.length === 0) {
      return <p className="text-xs text-muted-foreground" data-testid="care-team-line">Somente você</p>;
    }
    return (
      <p className="text-xs font-medium text-violet-700 truncate" data-testid="care-team-line" title={others.map(label).join(", ")}>
        👥 Também atendido por: {others.map(label).join(", ")}
      </p>
    );
  }
  return (
    <p className="text-xs text-muted-foreground truncate" data-testid="care-team-line">
      Atendido por: {team.map(label).join(", ")}
    </p>
  );
}

export function PatientStatusBadge({ status }: { status: PatientStatus }) {
  return (
    <Badge variant="outline" data-testid={`badge-status-${status}`} className={`gap-1 ${STATUS_META[status].badge}`}>
      {STATUS_META[status].label}
    </Badge>
  );
}

export function PatientStatusTag({ patientId, programStatus }: { patientId: number; programStatus?: string }) {
  const { data: activePatients } = useListPatients(
    { activeThisWeek: true },
    { query: { queryKey: getListPatientsQueryKey({ activeThisWeek: true }) } }
  );
  if (programStatus === "former") return <PatientStatusBadge status="former" />;
  if (!activePatients) return null;
  return <PatientStatusBadge status={activePatients.some((p) => p.id === patientId) ? "active" : "inactive"} />;
}

export const hasNoGoal = (p: { dailyCalorieGoal?: number | null }) =>
  p.dailyCalorieGoal == null;

/** Returns true if the patient has a stale/expired temporary password invite */
export function hasPendingInvite(p: {
  isTemporaryPassword?: boolean;
  temporaryPasswordExpiresAt?: string | null;
}): boolean {
  if (!p.isTemporaryPassword) return false;
  if (!p.temporaryPasswordExpiresAt) return false;
  return new Date(p.temporaryPasswordExpiresAt) < new Date();
}

export function NoGoalFilterChip({
  noGoalCount,
  filterNoGoal,
  onClick,
}: {
  noGoalCount: number;
  filterNoGoal: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
        filterNoGoal
          ? "bg-orange-100 border-orange-400 text-orange-700 dark:bg-orange-900/30 dark:border-orange-500 dark:text-orange-300"
          : "bg-background border-border text-muted-foreground hover:border-orange-300 hover:text-orange-600"
      }`}
    >
      <Flame className="h-3.5 w-3.5" />
      Sem meta nutricional
      {noGoalCount > 0 && (
        <span
          className={`inline-flex items-center justify-center h-4 min-w-[1rem] px-1 rounded-full text-xs font-bold ${
            filterNoGoal
              ? "bg-orange-500 text-white"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {noGoalCount}
        </span>
      )}
    </button>
  );
}

export default function PatientsPage() {
  const [assigningPatientId, setAssigningPatientId] = useState<number | null>(null);
  const [resendingPatientId, setResendingPatientId] = useState<number | null>(null);
  const rawSearch = useSearch();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(rawSearch);
  const filterNoGoal = params.get("filter") === "no-goal";
  const filterShared = params.get("shared") === "1";
  const activeThisWeek = params.get("activeThisWeek") === "true";
  const statusParam = params.get("status") ?? (params.get("inactive") === "true" ? "inactive" : "all");
  const statusFilter: StatusFilter = (["active", "inactive", "former"] as const).find((s) => s === statusParam) ?? "all";
  const search = params.get("search") ?? "";
  const doctorParam = Number(params.get("doctor"));
  const doctorFilter = Number.isInteger(doctorParam) && doctorParam > 0 ? doctorParam : null;
  const tab: Tab =
    params.get("tab") === "unassigned"
      ? "unassigned"
      : params.get("tab") === "pending"
      ? "pending"
      : "all";

  function toggleFilterNoGoal() {
    const next = new URLSearchParams(rawSearch);
    if (filterNoGoal) {
      next.delete("filter");
    } else {
      next.set("filter", "no-goal");
    }
    const qs = next.toString();
    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
  }

  function handleSearchChange(value: string) {
    const next = new URLSearchParams(rawSearch);
    if (value) {
      next.set("search", value);
    } else {
      next.delete("search");
    }
    const qs = next.toString();
    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
  }
  const queryClient = useQueryClient();

  const { data: me } = useGetMe();
  const isOwner = me?.role === "clinic_owner";
  const isSecretary = me?.role === "secretaria";
  const isStaff = isOwner || me?.role === "profissional_saude" || me?.role === "secretaria";

  const { data: patients, isLoading } = useListPatients({
    search: search || undefined,
    unassigned: tab === "unassigned" ? true : undefined,
    activeThisWeek: activeThisWeek || undefined,
    includeFormer: true,
  });

  const { data: unassignedPatients } = useListPatients(
    { unassigned: true },
    { query: { enabled: isOwner, queryKey: ["patients-unassigned-count"] } }
  );

  const { data: activeIdsPatients } = useListPatients(
    { activeThisWeek: true },
    { query: { enabled: isStaff, queryKey: ["patients-active-this-week"] } }
  );

  // Fetch all patients (no search filter) to count those with expired invites
  const { data: allPatientsForCount } = useListPatients(
    {},
    { query: { enabled: isStaff, queryKey: ["patients-all-for-pending-count"] } }
  );

  const { data: doctors } = useListDoctors({
    query: { enabled: isOwner && tab === "unassigned", queryKey: getListDoctorsQueryKey() },
  });

  const { mutate: assignDoctor } = useAssignDoctor({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
        queryClient.invalidateQueries({ queryKey: ["patients-unassigned-count"] });
        setAssigningPatientId(null);
        toast.success("Médico atribuído com sucesso!");
      },
      onError: () => {
        setAssigningPatientId(null);
        toast.error("Erro ao atribuir médico. Tente novamente.");
      },
    },
  });

  const { mutate: resendInvite } = useResendPatientInvite({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
        queryClient.invalidateQueries({ queryKey: ["patients-all-for-pending-count"] });
        setResendingPatientId(null);
        toast.success("Convite reenviado com sucesso!");
      },
      onError: () => {
        setResendingPatientId(null);
        toast.error("Erro ao reenviar convite. Tente novamente.");
      },
    },
  });

  const { data: upcomingBirthdays } = useListUpcomingBirthdays({ days: 7 });

  const birthdayMap = new Map<number, number>(
    (upcomingBirthdays ?? []).map((b) => [b.id, b.daysUntilBirthday])
  );

  function birthdayLabel(days: number): string {
    if (days === 0) return "Aniversário hoje 🎂";
    if (days === 1) return "Aniversário amanhã";
    return `Aniversário em ${days} dias`;
  }

  const allPatients = patients ?? [];
  // For "pending" tab, show all patients with expired invites (ignoring no-goal filter)
  const pendingPatients =
    tab === "pending" ? allPatients.filter(hasPendingInvite) : [];

  const activeIdSet = new Set((activeIdsPatients ?? []).map((p) => p.id));
  const statusOf = (p: { id: number; programStatus?: string }): PatientStatus =>
    p.programStatus === "former" ? "former" : activeIdSet.has(p.id) ? "active" : "inactive";
  const statusCounts = { active: 0, inactive: 0, former: 0 };
  const byDoctor = allPatients.filter((p) => doctorFilter === null || (p.careTeam ?? []).some((d) => d.id === doctorFilter));
  for (const p of byDoctor) statusCounts[statusOf(p)]++;
  const visiblePatients = allPatients.filter(
    (p) =>
      (statusFilter === "all" || statusOf(p) === statusFilter) &&
      (doctorFilter === null || (p.careTeam ?? []).some((d) => d.id === doctorFilter))
  );

  const professionalOptions = (() => {
    const map = new Map<number, { id: number; name: string; count: number }>();
    for (const p of allPatients) {
      for (const d of p.careTeam ?? []) {
        const entry = map.get(d.id) ?? { id: d.id, name: d.name, count: 0 };
        entry.count++;
        map.set(d.id, entry);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  })();

  function handleDoctorChange(value: string) {
    const next = new URLSearchParams(rawSearch);
    if (value === "all") next.delete("doctor");
    else next.set("doctor", value);
    const qs = next.toString();
    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
  }

  const meUserId = me?.role === "profissional_saude" ? me.id : undefined;
  const isShared = (p: { careTeam?: Array<{ userId?: number }> }) =>
    meUserId !== undefined &&
    (p.careTeam ?? []).some((d) => d.userId === meUserId) &&
    (p.careTeam ?? []).some((d) => d.userId !== meUserId);
  const sharedCount = allPatients.filter(isShared).length;

  function toggleFilterShared() {
    const next = new URLSearchParams(rawSearch);
    if (filterShared) next.delete("shared");
    else next.set("shared", "1");
    const qs = next.toString();
    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
  }

  const filtered0 =
    tab === "pending"
      ? pendingPatients
      : filterNoGoal
      ? visiblePatients.filter(hasNoGoal)
      : visiblePatients;
  const filtered = filterShared && tab !== "pending" ? filtered0.filter(isShared) : filtered0;

  const noGoalCount = allPatients.filter(hasNoGoal).length;
  const unassignedCount = unassignedPatients?.length ?? 0;
  const pendingCount = (allPatientsForCount ?? []).filter(hasPendingInvite).length;
  const availableDoctors = doctors ?? [];

  function handleAssign(patientId: number, doctorId: string) {
    setAssigningPatientId(patientId);
    assignDoctor({ patientId, data: { doctorId: Number(doctorId) } });
  }

  function handleResendInvite(patientId: number) {
    setResendingPatientId(patientId);
    resendInvite({ patientId });
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {tab !== "pending" && statusFilter === "inactive"
                ? "Pacientes inativos"
                : tab !== "pending" && statusFilter === "former"
                ? "Ex-pacientes"
                : "Pacientes"}
            </h1>
            <p className="text-muted-foreground">
              {filtered.length} paciente{filtered.length !== 1 ? "s" : ""}
              {statusFilter === "inactive" && tab !== "pending" && " inativos (sem check-in nesta semana)"}
              {statusFilter === "former" && tab !== "pending" && " que já saíram do programa"}
              {statusFilter === "active" && tab !== "pending" && " ativos (check-in nesta semana)"}
              {activeThisWeek && tab !== "pending" && " com check-in nesta semana"}
              {filterNoGoal && tab !== "pending" && " sem meta nutricional"}
              {tab === "pending" && " com convite expirado"}
            </p>
          </div>
          {(isOwner || me?.role === "profissional_saude") && (
            <Button asChild>
              <Link href="/patients/new">
                <a className="flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Novo Paciente
                </a>
              </Link>
            </Button>
          )}
        </div>

        {/* Tabs — Todos/Sem médico for owners; Convite expirado for all staff */}
        {isStaff && !isSecretary && (
          <div className="flex gap-2 flex-wrap">
            {/* "Todos" and "Sem médico" tabs — owners only */}
            {isOwner && (
              <>
                <button
                  onClick={() => {
                    const next = new URLSearchParams(rawSearch);
                    next.delete("tab");
                    const qs = next.toString();
                    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
                  }}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    tab === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => {
                    const next = new URLSearchParams(rawSearch);
                    next.set("tab", "unassigned");
                    const qs = next.toString();
                    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
                  }}
                  className={`relative px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
                    tab === "unassigned"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                  }`}
                >
                  <UserX className="h-4 w-4" />
                  Sem médico
                  {unassignedCount > 0 && (
                    <span
                      className={`inline-flex items-center justify-center h-5 min-w-[1.25rem] px-1 rounded-full text-xs font-bold ${
                        tab === "unassigned"
                          ? "bg-primary-foreground text-primary"
                          : "bg-destructive text-destructive-foreground"
                      }`}
                    >
                      {unassignedCount}
                    </span>
                  )}
                </button>
              </>
            )}

            {/* "Convite expirado" tab — all staff */}
            <button
              onClick={() => {
                const next = new URLSearchParams(rawSearch);
                next.set("tab", "pending");
                const qs = next.toString();
                setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
              }}
              className={`relative px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
                tab === "pending"
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
              }`}
            >
              <Clock className="h-4 w-4" />
              Convite expirado
              {pendingCount > 0 && (
                <span
                  className={`inline-flex items-center justify-center h-5 min-w-[1.25rem] px-1 rounded-full text-xs font-bold ${
                    tab === "pending"
                      ? "bg-primary-foreground text-primary"
                      : "bg-amber-500 text-white"
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar pacientes..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>

        {statusFilter === "inactive" && tab !== "pending" && (
          <div
            data-testid="banner-inactive-patients"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <span>
              <strong>Filtro: pacientes inativos.</strong> Estes pacientes não fizeram check-in nesta semana.
            </span>
            <Link
              href="/patients"
              className="font-medium underline underline-offset-2"
            >
              Ver todos os pacientes
            </Link>
          </div>
        )}

        {tab !== "pending" && (
          <div className="flex flex-wrap gap-2" data-testid="status-filter">
            {(["all", "active", "inactive", "former"] as const).map((s) => {
              const selected = statusFilter === s;
              const count = s === "all" ? byDoctor.length : statusCounts[s];
              return (
                <button
                  key={s}
                  onClick={() => {
                    const next = new URLSearchParams(rawSearch);
                    next.delete("inactive");
                    if (s === "all") next.delete("status");
                    else next.set("status", s);
                    const qs = next.toString();
                    setLocation(`/patients${qs ? `?${qs}` : ""}`, { replace: true });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    selected
                      ? s === "all"
                        ? "bg-primary text-primary-foreground border-primary"
                        : STATUS_META[s].chip
                      : "bg-background border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {s === "all" ? "Todos" : STATUS_META[s].label + (s === "former" ? "s" : "s")}
                  <span className="text-xs font-bold">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {statusFilter === "former" && tab !== "pending" && (
          <div className="rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-800">
            <strong>Filtro: ex-pacientes.</strong> Estes pacientes não fazem mais parte do programa.
          </div>
        )}

        {/* Filter chips — hidden on pending tab since it already filters */}
        {tab !== "pending" && !isSecretary && (
          <div className="flex flex-wrap items-center gap-2">
            <NoGoalFilterChip
              noGoalCount={noGoalCount}
              filterNoGoal={filterNoGoal}
            />
            {meUserId !== undefined && (
              <button
                type="button"
                data-testid="filter-shared-patients"
                onClick={toggleFilterShared}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  filterShared
                    ? "bg-violet-600 text-white border-violet-600"
                    : "bg-background border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                👥 Com outros profissionais
                <span className="text-xs font-bold">{sharedCount}</span>
              </button>
            )}
          </div>
        )}

        {tab !== "pending" && isStaff && professionalOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" data-testid="professional-filter">
            <span className="text-sm text-muted-foreground">Profissional:</span>
            <Select value={doctorFilter === null ? "all" : String(doctorFilter)} onValueChange={handleDoctorChange}>
              <SelectTrigger className="w-72" data-testid="select-professional-filter">
                <SelectValue placeholder="Todos os profissionais" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os profissionais</SelectItem>
                {professionalOptions.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.name} ({d.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <p className="text-muted-foreground">
                {tab === "pending"
                  ? "Nenhum paciente com convite expirado. Todos os convites estão em dia!"
                  : statusFilter === "inactive"
                  ? "Nenhum paciente inativo. Todos fizeram check-in nesta semana!"
                  : statusFilter === "former"
                  ? "Nenhum ex-paciente."
                  : statusFilter === "active"
                  ? "Nenhum paciente ativo nesta semana."
                  : tab === "unassigned" && filterNoGoal
                  ? "Nenhum paciente sem médico e sem meta nutricional."
                  : tab === "unassigned"
                  ? "Nenhum paciente sem médico atribuído."
                  : filterNoGoal
                  ? "Todos os pacientes já têm meta nutricional definida."
                  : search
                  ? "Nenhum paciente encontrado."
                  : "Nenhum paciente cadastrado ainda."}
              </p>
            </CardContent>
          </Card>
        ) : isSecretary ? (
          <div className="space-y-2">
            {filtered.map((patient) => {
              const isPending = hasPendingInvite(patient);
              return (
                <Link key={patient.id} href={`/patients/${patient.id}`} className="block">
                <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                  <CardContent className="py-4">
                    <div className="flex items-center gap-4">
                      <UserAvatar
                        name={patient.name}
                        avatarUrl={patient.avatarUrl}
                        size="md"
                        colorClass="bg-primary/10 text-primary"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-foreground">{patient.name}</span>
                          <PatientStatusBadge status={statusOf(patient)} />
                          {isPending && (
                            <Badge
                              variant="outline"
                              className="gap-1 border-amber-400 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20"
                            >
                              <Clock className="h-3 w-3" />
                              Pendente
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{patient.email}</p>
                        <CareTeamLine team={patient.careTeam} meUserId={meUserId} />
                        <p className="text-sm text-muted-foreground truncate">
                          {patient.phone ?? "Telefone não informado"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {patient.isTemporaryPassword ? (
                          <Badge variant="secondary" className="gap-1 text-amber-700">
                            <Clock className="h-3 w-3" />
                            Convite
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="gap-1 text-emerald-700">
                            <UserCheck className="h-3 w-3" />
                            Ativo
                          </Badge>
                        )}
                        <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((patient) => {
              const weightLost = patient.currentWeight
                ? Math.max(0, patient.startWeight - patient.currentWeight)
                : 0;
              const toGoal = patient.targetWeight && patient.currentWeight
                ? Math.max(0, patient.currentWeight - patient.targetWeight)
                : null;

              const isAssigning = assigningPatientId === patient.id;
              const isResending = resendingPatientId === patient.id;
              const isPending = hasPendingInvite(patient);

              if (tab === "unassigned") {
                return (
                  <Card key={patient.id} className="hover:border-primary/50 transition-colors">
                    <CardContent className="py-4">
                      <div className="flex items-center gap-4">
                        <UserAvatar
                          name={patient.name}
                          avatarUrl={patient.avatarUrl}
                          size="md"
                          colorClass="bg-primary/10 text-primary"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link href={`/patients/${patient.id}`}>
                              <a className="font-medium text-foreground hover:underline">
                                {patient.name}
                              </a>
                            </Link>
                            <PatientStatusBadge status={statusOf(patient)} />
                            {isPending && (
                              <Badge
                                variant="outline"
                                className="gap-1 border-amber-400 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20"
                              >
                                <Clock className="h-3 w-3" />
                                Pendente
                              </Badge>
                            )}
                            {birthdayMap.has(patient.id) && (
                              <span
                                title={birthdayLabel(birthdayMap.get(patient.id)!)}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${
                                  birthdayMap.get(patient.id) === 0
                                    ? "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300"
                                    : "bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300"
                                }`}
                              >
                                <Cake className="h-3 w-3" />
                                {birthdayMap.get(patient.id) === 0
                                  ? "Hoje"
                                  : birthdayMap.get(patient.id) === 1
                                  ? "Amanhã"
                                  : `Em ${birthdayMap.get(patient.id)} dias`}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{patient.email}</p>
                        </div>

                        <div className="hidden sm:flex items-center">
                          {patient.dailyCalorieGoal ? (
                            <Badge variant="secondary" className="text-orange-600 gap-1">
                              <Flame className="h-3 w-3" />
                              {patient.dailyCalorieGoal} kcal/dia
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground gap-1">
                              <Flame className="h-3 w-3" />
                              sem meta
                            </Badge>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-2 flex-shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <UserCheck className="h-4 w-4 text-muted-foreground hidden sm:block" />
                          <Select
                            disabled={isAssigning || availableDoctors.length === 0}
                            onValueChange={(value) => handleAssign(patient.id, value)}
                          >
                            <SelectTrigger className="w-44 h-8 text-sm">
                              <SelectValue
                                placeholder={
                                  isAssigning
                                    ? "Atribuindo..."
                                    : availableDoctors.length === 0
                                    ? "Sem médicos"
                                    : "Atribuir médico"
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {availableDoctors.map((doctor) => (
                                <SelectItem key={doctor.id} value={String(doctor.id)}>
                                  {doctor.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              }

              if (tab === "pending") {
                return (
                  <Card key={patient.id} className="hover:border-primary/50 transition-colors border-amber-200 dark:border-amber-800/40">
                    <CardContent className="py-4">
                      <div className="flex items-center gap-4">
                        <UserAvatar
                          name={patient.name}
                          avatarUrl={patient.avatarUrl}
                          size="md"
                          colorClass="bg-amber-100 text-amber-700"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link href={`/patients/${patient.id}`}>
                              <a className="font-medium text-foreground hover:underline">
                                {patient.name}
                              </a>
                            </Link>
                            <Badge
                              variant="outline"
                              className="gap-1 border-amber-400 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20"
                            >
                              <Clock className="h-3 w-3" />
                              Pendente
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{patient.email}</p>
                          {patient.temporaryPasswordExpiresAt && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                              Convite expirou em{" "}
                              {new Date(patient.temporaryPasswordExpiresAt).toLocaleDateString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          )}
                        </div>

                        <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-2 border-amber-400 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-900/20"
                            disabled={isResending}
                            onClick={() => handleResendInvite(patient.id)}
                          >
                            <Send className="h-3.5 w-3.5" />
                            {isResending ? "Enviando..." : "Reenviar convite"}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              }

              return (
                <Link key={patient.id} href={`/patients/${patient.id}`}>
                  <a className="block">
                    <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                      <CardContent className="py-4">
                        <div className="flex items-center gap-4">
                          <UserAvatar
                            name={patient.name}
                            avatarUrl={patient.avatarUrl}
                            size="md"
                            colorClass="bg-primary/10 text-primary"
                          />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium text-foreground">{patient.name}</p>
                              <PatientStatusBadge status={statusOf(patient)} />
                              {isPending && (
                                <Badge
                                  variant="outline"
                                  className="gap-1 border-amber-400 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20"
                                >
                                  <Clock className="h-3 w-3" />
                                  Pendente
                                </Badge>
                              )}
                              {birthdayMap.has(patient.id) && (
                                <span
                                  title={birthdayLabel(birthdayMap.get(patient.id)!)}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${
                                    birthdayMap.get(patient.id) === 0
                                      ? "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300"
                                      : "bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300"
                                  }`}
                                >
                                  <Cake className="h-3 w-3" />
                                  {birthdayMap.get(patient.id) === 0
                                    ? "Hoje"
                                    : birthdayMap.get(patient.id) === 1
                                    ? "Amanhã"
                                    : `Em ${birthdayMap.get(patient.id)} dias`}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground truncate">{patient.email}</p>
                            <CareTeamLine team={patient.careTeam} meUserId={meUserId} />
                          </div>

                          <div className="hidden sm:flex items-center gap-6 text-sm">
                            {patient.currentWeight && (
                              <div className="text-center">
                                <p className="font-semibold text-foreground">{patient.currentWeight} kg</p>
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Scale className="h-3 w-3" /> Atual
                                </p>
                              </div>
                            )}
                            {weightLost > 0 && (
                              <div className="text-center">
                                <p className="font-semibold text-emerald-600">-{weightLost.toFixed(1)} kg</p>
                                <p className="text-xs text-muted-foreground">Perdidos</p>
                              </div>
                            )}
                            {toGoal !== null && (
                              <div className="text-center">
                                <p className="font-semibold text-blue-600">{toGoal.toFixed(1)} kg</p>
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Target className="h-3 w-3" /> Para meta
                                </p>
                              </div>
                            )}
                            {patient.dailyCalorieGoal ? (
                              <Badge variant="secondary" className="text-orange-600 gap-1">
                                <Flame className="h-3 w-3" />
                                {patient.dailyCalorieGoal} kcal/dia
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-muted-foreground gap-1">
                                <Flame className="h-3 w-3" />
                                sem meta
                              </Badge>
                            )}
                            <Badge variant="secondary" className="text-primary gap-1">
                              <Zap className="h-3 w-3" />
                              {patient.totalXp} XP
                            </Badge>
                          </div>

                          <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        </div>
                      </CardContent>
                    </Card>
                  </a>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
