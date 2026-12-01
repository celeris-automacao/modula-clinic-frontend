import { useState } from "react";
import {
  useListGoals,
  useCreateGoal,
  useUpdateGoal,
  useDeleteGoal,
  useListGoalProgress,
  getListGoalsQueryKey,
  getListGoalProgressQueryKey,
  type Goal,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Target, Plus, Pencil, Trash2, ChevronDown, ChevronUp, History } from "lucide-react";
import { formatDate } from "@/lib/date";
import { GoalsChart } from "@/components/GoalsChart";

interface GoalsSectionProps {
  patientId: number;
}

type StatusFilter = "active" | "completed" | "archived";

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: "active", label: "Ativas" },
  { key: "completed", label: "Concluídas" },
  { key: "archived", label: "Arquivadas" },
];

const emptyForm = {
  title: "",
  description: "",
  targetValue: "",
  unit: "",
  dueDate: "",
};

function statusLabel(status: Goal["status"]) {
  if (status === "completed") return "Concluída";
  if (status === "archived") return "Arquivada";
  return "Ativa";
}

function statusVariant(status: Goal["status"]): "default" | "secondary" | "outline" {
  if (status === "completed") return "default";
  if (status === "archived") return "outline";
  return "secondary";
}

export function GoalsSection({ patientId }: GoalsSectionProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [historyGoalId, setHistoryGoalId] = useState<number | null>(null);

  const { data: goals = [], isLoading } = useListGoals(
    patientId,
    { status: statusFilter },
    {
      query: {
        queryKey: getListGoalsQueryKey(patientId, { status: statusFilter }),
      },
    }
  );

  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();

  const { data: historyProgress = [] } = useListGoalProgress(
    historyGoalId ?? 0,
    { limit: 30 },
    { query: { enabled: historyGoalId != null, queryKey: getListGoalProgressQueryKey(historyGoalId ?? 0, { limit: 30 }) } },
  );

  function invalidateAll() {
    STATUS_TABS.forEach(({ key }) => {
      queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey(patientId, { status: key }) });
    });
  }

  function openCreateDialog() {
    setEditingGoal(null);
    setForm(emptyForm);
    setFormError("");
    setDialogOpen(true);
  }

  function openEditDialog(goal: Goal) {
    setEditingGoal(goal);
    setForm({
      title: goal.title,
      description: goal.description ?? "",
      targetValue: goal.targetValue != null ? String(goal.targetValue) : "",
      unit: goal.unit ?? "",
      dueDate: goal.dueDate ?? "",
    });
    setFormError("");
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.title.trim()) {
      setFormError("Informe um título para a meta.");
      return;
    }
    setSaving(true);
    setFormError("");
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      targetValue: form.targetValue ? Number(form.targetValue) : null,
      unit: form.unit.trim() || null,
      dueDate: form.dueDate || null,
    };
    try {
      if (editingGoal) {
        await updateGoal.mutateAsync({ goalId: editingGoal.id, data: payload });
      } else {
        await createGoal.mutateAsync({ patientId, data: payload });
      }
      invalidateAll();
      setDialogOpen(false);
    } catch {
      setFormError("Não foi possível salvar a meta. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(goal: Goal, status: Goal["status"]) {
    try {
      await updateGoal.mutateAsync({ goalId: goal.id, data: { status } });
      invalidateAll();
    } catch {
      // no-op — UI stays unchanged, user can retry
    }
  }

  async function handleDelete(goalId: number) {
    setDeletingId(goalId);
    try {
      await deleteGoal.mutateAsync({ goalId });
      invalidateAll();
    } finally {
      setDeletingId(null);
    }
  }

  const emptyMessages: Record<StatusFilter, string> = {
    active: "Nenhuma meta ativa. Clique em \"Nova meta\" para criar a primeira.",
    completed: "Nenhuma meta concluída ainda.",
    archived: "Nenhuma meta arquivada.",
  };

  return (
    <Card>
      <CardHeader
        className="cursor-pointer select-none flex flex-row items-center justify-between"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Metas</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={(e) => {
              e.stopPropagation();
              openCreateDialog();
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Nova meta
          </Button>
          {open ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </CardHeader>
      {open && (
        <CardContent className="space-y-3">
          {/* Status filter tabs */}
          <div className="flex border-b" onClick={(e) => e.stopPropagation()}>
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  className={`flex-1 py-2 text-xs font-semibold transition-colors border-b-2 ${
                    active
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setStatusFilter(tab.key)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isLoading && <p className="text-sm text-muted-foreground">Carregando metas...</p>}
          {!isLoading && goals.length === 0 && (
            <p className="text-sm text-muted-foreground">{emptyMessages[statusFilter]}</p>
          )}
          {goals.length > 0 && <GoalsChart goals={goals} />}
          {goals.map((goal) => (
            <div
              key={goal.id}
              className="rounded-lg border p-3 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm">{goal.title}</p>
                    <Badge variant={statusVariant(goal.status)} className="text-xs">
                      {statusLabel(goal.status)}
                    </Badge>
                  </div>
                  {goal.description && (
                    <p className="text-sm text-muted-foreground mt-0.5">{goal.description}</p>
                  )}
                  <p className="mt-1 text-xs font-medium text-primary" data-testid={`goal-author-${goal.id}`}>
                    Meta estipulada por {goal.createdByName ?? "profissional não identificado"}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-1 text-xs text-muted-foreground">
                    {goal.targetValue != null && (
                      <span>
                        Meta: {goal.targetValue} {goal.unit ?? ""}
                      </span>
                    )}
                    {goal.dueDate && (
                      <span>
                        Prazo: {formatDate(goal.dueDate)}
                      </span>
                    )}
                    {goal.latestProgress && (
                      <span>
                        Último registro:{" "}
                        {formatDate(goal.latestProgress.date)}
                        {goal.latestProgress.value != null ? ` — ${goal.latestProgress.value}` : ""}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0"
                    onClick={() => setHistoryGoalId(goal.id)}
                    title="Ver histórico"
                  >
                    <History className="h-3.5 w-3.5" />
                  </Button>
                  {goal.canEdit && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0"
                        onClick={() => openEditDialog(goal)}
                        title="Editar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(goal.id)}
                        disabled={deletingId === goal.id}
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {goal.canEdit && goal.status === "active" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleStatusChange(goal, "completed")}>
                    Marcar como concluída
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleStatusChange(goal, "archived")}>
                    Arquivar
                  </Button>
                </div>
              )}
              {goal.canEdit && goal.status !== "active" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleStatusChange(goal, "active")}>
                    Reativar
                  </Button>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingGoal ? "Editar meta" : "Nova meta"}</DialogTitle>
            <DialogDescription>
              Defina uma meta livre para o paciente acompanhar no app.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Título *</Label>
              <Input
                placeholder="Ex: Caminhar 30 minutos por dia"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Descrição</Label>
              <Textarea
                placeholder="Detalhes adicionais (opcional)"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Valor alvo</Label>
                <Input
                  type="number"
                  placeholder="Ex: 60"
                  value={form.targetValue}
                  onChange={(e) => setForm((f) => ({ ...f, targetValue: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Unidade</Label>
                <Input
                  placeholder="Ex: kg, ml, passos"
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Prazo</Label>
              <DateInput
                value={form.dueDate}
                onValueChange={(value) => setForm((f) => ({ ...f, dueDate: value }))}
              />
            </div>
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={historyGoalId != null} onOpenChange={(v) => !v && setHistoryGoalId(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Histórico de progresso</DialogTitle>
            <DialogDescription>Registros diários feitos pelo paciente para esta meta.</DialogDescription>
          </DialogHeader>
          {historyProgress.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum registro ainda.</p>
          ) : (
            <div className="space-y-2">
              {historyProgress.map((p) => (
                <div key={p.id} className="rounded-md border p-2 text-sm flex flex-col gap-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {formatDate(p.date)}
                    </span>
                    <Badge variant={p.done ? "default" : "secondary"} className="text-xs">
                      {p.done ? "Concluído" : "Em progresso"}
                    </Badge>
                  </div>
                  {p.value != null && (
                    <span className="text-muted-foreground">Valor: {p.value}</span>
                  )}
                  {p.note && <span className="text-muted-foreground">{p.note}</span>}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
