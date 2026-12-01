import { useState, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  useListLeads,
  useCreateLead,
  useUpdateLead,
  useDeleteLead,
  useUpdateLeadStage,
  useListPatients,
  getListLeadsQueryKey,
  type Lead,
  type LeadStatus,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, Trash2, Pencil, Phone, Target, ArrowRight, User, GripVertical } from "lucide-react";

const STAGES: { value: LeadStatus; label: string; color: string }[] = [
  { value: "novo", label: "Novo", color: "border-slate-300 bg-slate-50" },
  { value: "contatado", label: "Contatado", color: "border-blue-300 bg-blue-50" },
  { value: "agendado", label: "Agendado", color: "border-amber-300 bg-amber-50" },
  { value: "convertido", label: "Convertido", color: "border-emerald-300 bg-emerald-50" },
  { value: "perdido", label: "Perdido", color: "border-rose-300 bg-rose-50" },
];

const NEXT_STAGE: Partial<Record<LeadStatus, LeadStatus>> = {
  novo: "contatado",
  contatado: "agendado",
  agendado: "convertido",
};

function LeadDropZone({
  stage,
  isOver,
  children,
}: {
  stage: LeadStatus;
  isOver: boolean;
  children: ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: `stage:${stage}` });

  return (
    <div
      ref={setNodeRef}
      className={`space-y-2 min-h-[100px] rounded-md transition-colors ${
        isOver ? "bg-primary/10 ring-2 ring-primary/40" : ""
      }`}
    >
      {children}
    </div>
  );
}

function DraggableLeadCard({
  leadId,
  color,
  children,
}: {
  leadId: number;
  color: string;
  children: (dragHandle: ReactNode) => ReactNode;
}) {
  const {
    attributes,
    isDragging,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
  } = useDraggable({ id: `lead:${leadId}` });

  const dragHandle = (
    <button
      ref={setActivatorNodeRef}
      type="button"
      aria-label="Arrastar lead para outra etapa"
      title="Arraste para outra etapa"
      className="h-6 w-5 shrink-0 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`border-2 ${color} ${isDragging ? "z-10 opacity-50" : ""}`}
    >
      {children(dragHandle)}
    </Card>
  );
}

export default function LeadsPage() {
  const { data: leads = [], isLoading, isError, refetch } = useListLeads(undefined, {
    query: { queryKey: getListLeadsQueryKey(), refetchInterval: 30_000 },
  });
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListLeadsQueryKey() });

  const createMutation = useCreateLead({ mutation: { onSuccess: invalidate } });
  const updateMutation = useUpdateLead({ mutation: { onSuccess: invalidate } });
  const deleteMutation = useDeleteLead({ mutation: { onSuccess: invalidate } });
  const stageMutation = useUpdateLeadStage({ mutation: { onSuccess: invalidate } });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Lead | null>(null);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [source, setSource] = useState("");
  const [notes, setNotes] = useState("");
  const [insuranceName, setInsuranceName] = useState("");
  const [removeTarget, setRemoveTarget] = useState<Lead | null>(null);
  const [convertTarget, setConvertTarget] = useState<Lead | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<Lead | null>(null);
  const [convertPatientId, setConvertPatientId] = useState<string>("");
  const [patientSearch, setPatientSearch] = useState("");
  const [dragOverStage, setDragOverStage] = useState<LeadStatus | null>(null);
  const dragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const { data: patientsForConversion = [], isLoading: isSearchingPatients } = useListPatients(
    { search: patientSearch || undefined },
    { query: { enabled: !!convertTarget || !!scheduleTarget, queryKey: ["patients-for-lead-link", patientSearch] } }
  );
  const sortedPatientsForSelection = [...patientsForConversion].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
  );

  function resetForm() {
    setName("");
    setContact("");
    setSource("");
    setNotes("");
    setInsuranceName("");
    setEditing(null);
  }

  function openCreateDialog() {
    resetForm();
    setDialogOpen(true);
  }

  function openEditDialog(lead: Lead) {
    setEditing(lead);
    setName(lead.name);
    setContact(lead.contact ?? "");
    setSource(lead.source ?? "");
    setNotes(lead.notes ?? "");
    setInsuranceName(lead.insuranceName ?? "");
    setDialogOpen(true);
  }

  function handleCloseDialog() {
    setDialogOpen(false);
    resetForm();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast({ title: "Informe o nome do lead", variant: "destructive" });
      return;
    }

    const payload = {
      name: name.trim(),
      contact: contact.trim() || undefined,
      source: source.trim() || undefined,
      notes: notes.trim() || undefined,
      paymentType: insuranceName.trim() ? "convenio" as const : "particular" as const,
      insuranceName: insuranceName.trim() || undefined,
    };

    if (editing) {
      updateMutation.mutate(
        { leadId: editing.id, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Lead atualizado com sucesso!" });
            handleCloseDialog();
          },
          onError: (err: any) => {
            toast({ title: "Erro ao atualizar lead", description: err?.response?.data?.error, variant: "destructive" });
          },
        }
      );
    } else {
      createMutation.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast({ title: "Lead criado com sucesso!" });
            handleCloseDialog();
          },
          onError: (err: any) => {
            toast({ title: "Erro ao criar lead", description: err?.response?.data?.error, variant: "destructive" });
          },
        }
      );
    }
  }

  function handleConfirmDelete() {
    if (!removeTarget) return;
    deleteMutation.mutate(
      { leadId: removeTarget.id },
      {
        onSuccess: () => {
          toast({ title: `Lead "${removeTarget.name}" removido.` });
          setRemoveTarget(null);
        },
        onError: (err: any) => {
          toast({ title: "Erro ao remover lead", description: err?.response?.data?.error, variant: "destructive" });
          setRemoveTarget(null);
        },
      }
    );
  }

  function moveToStage(lead: Lead, status: LeadStatus) {
    if (status === "agendado") {
      setScheduleTarget(lead);
      setConvertPatientId(lead.convertedPatientId ? String(lead.convertedPatientId) : "");
      setPatientSearch("");
      return;
    }
    if (status === "convertido") {
      setConvertTarget(lead);
      setConvertPatientId(lead.convertedPatientId ? String(lead.convertedPatientId) : "");
      setPatientSearch("");
      return;
    }
    stageMutation.mutate(
      { leadId: lead.id, data: { status } },
      {
        onError: (err: any) => {
          toast({ title: "Erro ao mover lead", description: err?.response?.data?.error, variant: "destructive" });
        },
      }
    );
  }

  function handleConfirmSchedule() {
    if (!scheduleTarget || !convertPatientId) {
      toast({ title: "Selecione um paciente para continuar", variant: "destructive" });
      return;
    }
    stageMutation.mutate(
      {
        leadId: scheduleTarget.id,
        data: { status: "agendado", convertedPatientId: Number(convertPatientId) },
      },
      {
        onSuccess: () => {
          toast({ title: `Lead "${scheduleTarget.name}" movido para Agendado.` });
          setScheduleTarget(null);
          setConvertPatientId("");
          setPatientSearch("");
        },
        onError: (err: any) => {
          toast({ title: "Erro ao agendar lead", description: err?.response?.data?.error, variant: "destructive" });
        },
      }
    );
  }

  function getStageFromDropId(id: UniqueIdentifier) {
    return STAGES.find((stage) => `stage:${stage.value}` === id)?.value ?? null;
  }

  function handleDragOver(event: DragOverEvent) {
    setDragOverStage(event.over ? getStageFromDropId(event.over.id) : null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const leadId = Number(String(event.active.id).replace(/^lead:/, ""));
    const lead = leads.find((item) => item.id === leadId);
    const targetStage = event.over ? getStageFromDropId(event.over.id) : null;

    if (lead && targetStage && lead.status !== targetStage) {
      moveToStage(lead, targetStage);
    }

    setDragOverStage(null);
  }

  function handleConfirmConvert() {
    if (!convertTarget) return;
    stageMutation.mutate(
      {
        leadId: convertTarget.id,
        data: {
          status: "convertido",
          convertedPatientId: convertPatientId ? Number(convertPatientId) : undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: `Lead "${convertTarget.name}" convertido!` });
          setConvertTarget(null);
          setConvertPatientId("");
        },
        onError: (err: any) => {
          toast({ title: "Erro ao converter lead", description: err?.response?.data?.error, variant: "destructive" });
        },
      }
    );
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Solicitações e Leads
            </h1>
            <p className="text-muted-foreground">
              {leads.length} lead{leads.length !== 1 ? "s" : ""} no funil
            </p>
          </div>
          <Button onClick={openCreateDialog} className="gap-2">
            <Plus className="h-4 w-4" />
            Novo Lead
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          Recados enviados pela página pública entram em Novo. Use a alça de
          arraste do card para movê-lo a qualquer etapa, inclusive para voltar.
          Owner e secretaria podem contatar o interessado e acompanhar o lead
          pelo funil.
        </p>
        {isError ? (
          <div role="alert" className="space-y-2">
            <p>Não foi possível carregar as solicitações.</p>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-48 w-full" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Target className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                Nenhum lead cadastrado ainda.
              </p>
              <Button
                variant="outline"
                className="mt-4 gap-2"
                onClick={openCreateDialog}
              >
                <Plus className="h-4 w-4" />
                Adicionar o primeiro lead
              </Button>
            </CardContent>
          </Card>
        ) : (
          <DndContext
            sensors={dragSensors}
            collisionDetection={closestCorners}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={() => {
              setDragOverStage(null);
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {STAGES.map((stage) => {
                const stageLeads = leads.filter(
                  (l) => l.status === stage.value,
                );
                return (
                  <div key={stage.value} className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-sm font-semibold text-foreground">
                        {stage.label}
                      </h3>
                      <span className="text-xs text-muted-foreground">
                        {stageLeads.length}
                      </span>
                    </div>
                    <LeadDropZone
                      stage={stage.value}
                      isOver={dragOverStage === stage.value}
                    >
                      {stageLeads.map((lead) => (
                        <DraggableLeadCard
                          key={lead.id}
                          leadId={lead.id}
                          color={stage.color}
                        >
                          {(dragHandle) => (
                            <CardContent className="p-3 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 items-start gap-1">
                                  {dragHandle}
                                  <p className="min-w-0 break-words text-sm font-medium text-foreground">
                                    {lead.name}
                                  </p>
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => openEditDialog(lead)}
                                    title="Editar lead"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => setRemoveTarget(lead)}
                                    title="Remover lead"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                              {lead.contact && (
                                <p className="text-xs text-muted-foreground flex items-start gap-1">
                                  <Phone className="h-3 w-3 shrink-0" />
                                  <span className="min-w-0 break-all">{lead.contact}</span>
                                </p>
                              )}
                              {lead.source && (
                                <p className="break-words text-xs text-muted-foreground">
                                  Origem: {lead.source}
                                </p>
                              )}
                              {lead.insuranceName && (
                                <p className="break-words text-xs text-muted-foreground">
                                  Convênio — {lead.insuranceName}
                                </p>
                              )}
                              {lead.notes && (
                                <p className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-xs text-muted-foreground">
                                  {lead.notes}
                                </p>
                              )}
                              <p className="text-[11px] text-muted-foreground flex items-start gap-1">
                                <User className="h-3 w-3 shrink-0" />
                                <span className="min-w-0 break-words">{lead.source === "Recado pela página pública"
                                  ? `Recado recebido pela página · Responsável: ${lead.authorName}`
                                  : lead.authorName}</span>
                              </p>
                              {lead.convertedPatientId && (
                                <p className="text-[11px] text-emerald-700 flex items-center gap-1">
                                  <Target className="h-3 w-3" />
                                  {lead.status === "agendado"
                                    ? `Paciente para agendamento (#${lead.convertedPatientId})`
                                    : `Paciente vinculado (#${lead.convertedPatientId})`}
                                  {lead.status === "convertido" && (
                                    <button
                                      type="button"
                                      className="underline underline-offset-2 ml-1"
                                      onClick={() => {
                                        setConvertTarget(lead);
                                        setConvertPatientId(String(lead.convertedPatientId));
                                        setPatientSearch("");
                                      }}
                                    >
                                      editar vínculo
                                    </button>
                                  )}
                                </p>
                              )}
                              <div className="flex items-center gap-1.5 pt-1">
                                <Select
                                  value={lead.status}
                                  onValueChange={(value) =>
                                    moveToStage(lead, value as LeadStatus)
                                  }
                                >
                                  <SelectTrigger className="h-7 text-xs flex-1">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {STAGES.map((s) => (
                                      <SelectItem
                                        key={s.value}
                                        value={s.value}
                                        className="text-xs"
                                      >
                                        {s.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                {NEXT_STAGE[lead.status] && (
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-7 w-7 shrink-0"
                                    onClick={() =>
                                      moveToStage(
                                        lead,
                                        NEXT_STAGE[lead.status]!,
                                      )
                                    }
                                    title={`Mover para ${STAGES.find((s) => s.value === NEXT_STAGE[lead.status])?.label}`}
                                  >
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </CardContent>
                          )}
                        </DraggableLeadCard>
                      ))}
                    </LeadDropZone>
                  </div>
                );
              })}
            </div>
          </DndContext>
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) handleCloseDialog();
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Lead" : "Novo Lead"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="lead-name">Nome *</Label>
              <Input
                id="lead-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do contato"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-contact">Contato</Label>
              <Input
                id="lead-contact"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Telefone ou email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-source">Origem</Label>
              <Input
                id="lead-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Instagram, indicação, site..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-notes">Notas</Label>
              <Textarea
                id="lead-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-insurance-name">Convênio (opcional)</Label>
              <Input
                id="lead-insurance-name"
                value={insuranceName}
                onChange={(e) => setInsuranceName(e.target.value)}
                placeholder="Ex.: Unimed, Bradesco Saúde..."
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={handleCloseDialog}
              >
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" disabled={isSaving}>
                {isSaving ? "Salvando..." : editing ? "Salvar" : "Criar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!scheduleTarget}
        onOpenChange={(open) => {
          if (!open) {
            setScheduleTarget(null);
            setConvertPatientId("");
            setPatientSearch("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Preparar agendamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Para mover <strong>{scheduleTarget?.name}</strong> para Agendado,
              encontre um paciente existente ou cadastre um novo com a ficha completa.
            </p>
            <div className="space-y-2">
              <Label htmlFor="schedule-patient-search">Buscar paciente</Label>
              <Input
                id="schedule-patient-search"
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setConvertPatientId("");
                }}
                placeholder="Digite o nome do paciente..."
                autoComplete="off"
              />
              {patientSearch.trim() && !convertPatientId && (
                <div
                  role="listbox"
                  aria-label="Pacientes encontrados"
                  className="max-h-52 overflow-y-auto rounded-md border bg-popover p-1 shadow-sm"
                >
                  {isSearchingPatients ? (
                    <p className="px-3 py-2 text-sm text-muted-foreground">Buscando pacientes...</p>
                  ) : sortedPatientsForSelection.length > 0 ? (
                    sortedPatientsForSelection.map((patient) => (
                      <button
                        key={patient.id}
                        type="button"
                        role="option"
                        aria-selected={convertPatientId === String(patient.id)}
                        onClick={() => {
                          setConvertPatientId(String(patient.id));
                          setPatientSearch(patient.name);
                        }}
                        className={`flex w-full flex-col items-start rounded-sm px-3 py-2 text-left text-sm hover:bg-accent ${
                          convertPatientId === String(patient.id) ? "bg-accent" : ""
                        }`}
                      >
                        <span className="font-medium">{patient.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {[patient.phone, patient.email].filter(Boolean).join(" · ")}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum paciente encontrado.</p>
                  )}
                </div>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                if (!scheduleTarget) return;
                setLocation(`/patients/new?leadId=${scheduleTarget.id}`);
              }}
            >
              Cadastrar novo paciente
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setScheduleTarget(null);
                  setConvertPatientId("");
                  setPatientSearch("");
                }}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={!convertPatientId || stageMutation.isPending}
                onClick={handleConfirmSchedule}
              >
                {stageMutation.isPending ? "Salvando..." : "Continuar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!convertTarget}
        onOpenChange={(open) => {
          if (!open) {
            setConvertTarget(null);
            setConvertPatientId("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Vincular paciente convertido</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Vincule <strong>{convertTarget?.name}</strong> a um paciente já
              cadastrado, ou marque como convertido sem vínculo (por exemplo, se
              o cadastro será feito depois).
            </p>
            <div className="space-y-2">
              <Label htmlFor="convert-search">Buscar paciente</Label>
              <Input
                id="convert-search"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder="Nome do paciente..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="convert-patient">Paciente</Label>
              <Select
                value={convertPatientId}
                onValueChange={setConvertPatientId}
              >
                <SelectTrigger id="convert-patient">
                  <SelectValue placeholder="Nenhum paciente vinculado" />
                </SelectTrigger>
                <SelectContent>
                  {patientsForConversion.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setConvertTarget(null);
                  setConvertPatientId("");
                }}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={stageMutation.isPending}
                onClick={handleConfirmConvert}
              >
                {stageMutation.isPending
                  ? "Salvando..."
                  : "Confirmar conversão"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!removeTarget}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover lead?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{removeTarget?.name}</strong> será removido do funil
              permanentemente. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Removendo..." : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
