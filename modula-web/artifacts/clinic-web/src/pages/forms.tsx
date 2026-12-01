import { useState, useEffect, useCallback, useRef } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  useListForms,
  useCreateForm,
  useUpdateForm,
  useDeleteForm,
  useAddFormQuestion,
  useDeleteFormQuestion,
  useUpdateFormQuestion,
  useAssignForm,
  useGetMe,
  useListPatients,
  getListFormsQueryKey,
  getForm,
  type FormSummary,
  type FormDetail,
  type FormQuestion,
} from "@workspace/api-client-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Trash2,
  Pencil,
  ClipboardList,
  Users,
  Lock,
  Unlock,
  GripVertical,
  X,
  UserPlus,
  ChevronDown,
  ChevronUp,
  ImagePlus,
} from "lucide-react";
import { StorageImage, StorageVideo } from "@/components/StorageImage";
import { uploadFile } from "@/utils/uploadFile";

type QuestionType = FormQuestion["questionType"];

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  yes_no: "Sim/Não",
  text: "Texto livre",
  multiple_choice: "Múltipla escolha",
};

// Inline question entry used in the create/edit modal
type InlineQuestion = {
  key: string;       // stable React key
  id?: number;       // undefined = new (not yet saved)
  text: string;
  originalText?: string; // to detect edits
  questionType: QuestionType;
  optionsText: string;
  originalQuestionType?: QuestionType;
  originalOptionsText?: string;
};

let inlineKeyCounter = 0;
function nextKey() {
  return `new-${++inlineKeyCounter}`;
}

// Sortable row used inside the create/edit modal (InlineQuestion entries)
function SortableInlineQuestion({
  question,
  index,
  onChange,
  onDelete,
}: {
  question: InlineQuestion;
  index: number;
  onChange: (updates: Partial<InlineQuestion>) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question.key,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className="flex items-start gap-2">
      <button
        {...attributes}
        {...listeners}
        type="button"
        className="cursor-grab active:cursor-grabbing text-muted-foreground mt-2.5 flex-shrink-0 focus:outline-none"
        title="Arrastar para reordenar"
      >
        <GripVertical className="size-4" />
      </button>
      <span className="text-sm text-muted-foreground mt-2.5 w-5 text-right flex-shrink-0">
        {index + 1}.
      </span>
      <div className="flex-1 min-w-0 space-y-2">
        <Textarea
          aria-label={`Pergunta ${index + 1}`}
          value={question.text}
          onChange={(e) => onChange({ text: e.target.value })}
          placeholder="Ex: Você pratica atividade física regularmente?"
          rows={2}
          className="text-sm resize-none"
        />
        <Label htmlFor={`type-${question.key}`}>Tipo de resposta</Label>
        <select
          id={`type-${question.key}`}
          aria-label={`Tipo de resposta da pergunta ${index + 1}`}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={question.questionType}
          onChange={(e) => {
            const value = e.target.value;
            if (value === "yes_no" || value === "text" || value === "multiple_choice") {
              onChange({ questionType: value });
            }
          }}
        >
          {Object.entries(QUESTION_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        {question.questionType === "text" && (
          <p className="text-xs text-muted-foreground">O paciente poderá escrever a resposta.</p>
        )}
        {question.questionType === "multiple_choice" && (
          <>
            <Label htmlFor={`options-${question.key}`}>Alternativas (uma por linha)</Label>
            <Textarea
              id={`options-${question.key}`}
              aria-label={`Alternativas da pergunta ${index + 1}`}
              value={question.optionsText}
              onChange={(e) => onChange({ optionsText: e.target.value })}
              placeholder={"Caminhada\nMusculação\nNatação"}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              Cadastre pelo menos duas alternativas diferentes. O paciente poderá marcar mais de uma.
            </p>
          </>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-1 text-muted-foreground hover:text-destructive flex-shrink-0"
        onClick={onDelete}
        title="Remover pergunta"
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}

// Sortable row used in the expanded read-only card view (saved FormQuestion entries)
function SortableQuestionItem({
  question,
  index,
  onDelete,
}: {
  question: FormQuestion;
  index: number;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-start gap-3 p-3 rounded-lg bg-muted/40 group select-none"
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-muted-foreground mt-0.5 flex-shrink-0 focus:outline-none"
        title="Arrastar para reordenar"
        type="button"
      >
        <GripVertical className="size-4" />
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">
          {index + 1}. {question.text}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {QUESTION_TYPE_LABELS[question.questionType as QuestionType]}
          {question.questionType === "multiple_choice" && question.options && (
            <span className="ml-1">
              — {(question.options as string[]).join(", ")}
            </span>
          )}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive flex-shrink-0"
        onClick={onDelete}
      >
        <X className="size-3.5" />
      </Button>
    </div>
  );
}

export default function FormsPage() {
  const { data: forms = [], isLoading } = useListForms();
  const { data: me } = useGetMe();
  const { data: patients = [] } = useListPatients({});
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createForm = useCreateForm();
  const updateForm = useUpdateForm();
  const deleteFormMutation = useDeleteForm();
  const addQuestion = useAddFormQuestion();
  const deleteQuestion = useDeleteFormQuestion();
  const updateQuestion = useUpdateFormQuestion();
  const assignForm = useAssignForm();

  // ── Create / Edit form modal state ────────────────────────────────────────
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<FormSummary | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIsMandatory, setFormIsMandatory] = useState(false);
  const [formIsActive, setFormIsActive] = useState(true);
  const [formMediaUrl, setFormMediaUrl] = useState<string | null>(null);
  const [formMediaType, setFormMediaType] = useState<"image" | "video" | null>(null);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  async function handleMediaPick(file: File | undefined) {
    if (!file) return;
    setMediaError(null);
    const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!type) {
      setMediaError("Escolha uma imagem ou um vídeo.");
      return;
    }
    setMediaUploading(true);
    try {
      setFormMediaUrl(await uploadFile(file));
      setFormMediaType(type);
    } catch (e) {
      setMediaError(e instanceof Error ? e.message : "Não foi possível enviar o arquivo.");
    } finally {
      setMediaUploading(false);
    }
  }
  const [formSaving, setFormSaving] = useState(false);

  // ── Inline questions state (inside create/edit modal) ──────────────────────
  const [inlineQuestions, setInlineQuestions] = useState<InlineQuestion[]>([]);
  const [inlineQuestionsLoading, setInlineQuestionsLoading] = useState(false);
  const [inlineQuestionsError, setInlineQuestionsError] = useState(false);
  // Track which question ids existed when the modal opened (so we can delete removed ones)
  const originalQuestionIdsRef = useRef<number[]>([]);

  // ── Assign modal state ─────────────────────────────────────────────────────
  const [assignModalFormId, setAssignModalFormId] = useState<number | null>(null);
  const [assignTarget, setAssignTarget] = useState<"all" | "patient">("all");
  const [assignPatientId, setAssignPatientId] = useState<string>("");
  const [assignSaving, setAssignSaving] = useState(false);

  // ── Delete confirm state ───────────────────────────────────────────────────
  const [deleteFormId, setDeleteFormId] = useState<number | null>(null);

  // ── Expanded form questions state ──────────────────────────────────────────
  const [expandedFormId, setExpandedFormId] = useState<number | null>(null);
  const [expandedFormData, setExpandedFormData] = useState<FormDetail | null>(null);
  const [expandedLoading, setExpandedLoading] = useState(false);

  // ── Drag-and-drop state ────────────────────────────────────────────────────
  const [orderedQuestions, setOrderedQuestions] = useState<FormQuestion[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (expandedFormData) {
      setOrderedQuestions([...expandedFormData.questions]);
    } else {
      setOrderedQuestions([]);
    }
  }, [expandedFormData]);

  function openCreateForm() {
    setInlineQuestionsError(false);
    setEditingForm(null);
    setFormTitle("");
    setFormDescription("");
    setFormIsMandatory(false);
    setFormIsActive(true);
    setFormMediaUrl(null);
    setFormMediaType(null);
    setMediaError(null);
    originalQuestionIdsRef.current = [];
    setFormModalOpen(true);
  }

  async function openEditForm(form: FormSummary) {
    setInlineQuestionsError(false);
    setEditingForm(form);
    setFormTitle(form.title);
    setFormDescription(form.description ?? "");
    setFormIsMandatory(form.isMandatory);
    setFormIsActive(form.isActive);
    setFormMediaUrl(form.mediaUrl ?? null);
    setFormMediaType((form.mediaType as "image" | "video" | null | undefined) ?? null);
    setMediaError(null);
    originalQuestionIdsRef.current = [];
    setFormModalOpen(true);

    // Load existing questions
    setInlineQuestionsLoading(true);
    try {
      const data = await getForm(form.id);
      const sorted = [...data.questions].sort((a, b) => a.orderIndex - b.orderIndex);
      const loaded: InlineQuestion[] = sorted.map((q) => ({
        key: `id:${q.id}`,
        id: q.id,
        text: q.text,
        originalText: q.text,
        questionType: q.questionType,
        optionsText: (q.options ?? []).join("\n"),
        originalQuestionType: q.questionType,
        originalOptionsText: (q.options ?? []).join("\n"),
      }));
      setInlineQuestions(loaded);
      originalQuestionIdsRef.current = sorted.map((q) => q.id);
    } catch {
      setInlineQuestionsError(true);
      toast({ title: "Erro ao carregar perguntas. Feche e abra o formulário para tentar novamente.", variant: "destructive" });
    } finally {
      setInlineQuestionsLoading(false);
    }
  }

  function addInlineQuestion() {
    setInlineQuestions((prev) => [
      ...prev,
      { key: nextKey(), text: "", questionType: "yes_no", optionsText: "" },
    ]);
  }

  function removeInlineQuestion(key: string) {
    setInlineQuestions((prev) => prev.filter((q) => q.key !== key));
  }

  function updateInlineQuestion(key: string, updates: Partial<InlineQuestion>) {
    setInlineQuestions((prev) =>
      prev.map((q) => (q.key === key ? { ...q, ...updates } : q)),
    );
  }

  async function handleSaveForm() {
    if (!formTitle.trim() || inlineQuestionsLoading || inlineQuestionsError) return;
    const invalidQuestion = inlineQuestions.find((q) => {
      if (!q.text.trim()) return true;
      if (q.questionType !== "multiple_choice") return false;
      const options = q.optionsText.split("\n").map((option) => option.trim()).filter(Boolean);
      return options.length < 2 || new Set(options).size !== options.length || options.some((option) => option.includes("|"));
    });
    if (invalidQuestion) {
      toast({
        title: "Revise as perguntas",
        description: "Preencha o enunciado e, na múltipla escolha, informe pelo menos duas alternativas diferentes, sem o caractere |.",
        variant: "destructive",
      });
      return;
    }
    setFormSaving(true);
    try {
      let savedFormId: number;

      if (editingForm) {
        await updateForm.mutateAsync({
          formId: editingForm.id,
          data: {
            title: formTitle.trim(),
            description: formDescription.trim() || null,
            isMandatory: formIsMandatory,
            isActive: formIsActive,
            mediaUrl: formMediaUrl,
            mediaType: formMediaUrl ? formMediaType : null,
          },
        });
        savedFormId = editingForm.id;
      } else {
        const created = await createForm.mutateAsync({
          data: {
            title: formTitle.trim(),
            description: formDescription.trim() || undefined,
            isMandatory: formIsMandatory,
            isActive: formIsActive,
            mediaUrl: formMediaUrl,
            mediaType: formMediaUrl ? formMediaType : null,
          },
        });
        savedFormId = created.id;
      }

      // Sync questions
      const validQuestions = inlineQuestions.filter((q) => q.text.trim());
      const currentIds = new Set(validQuestions.filter((q) => q.id !== undefined).map((q) => q.id!));
      const removedIds = originalQuestionIdsRef.current.filter((id) => !currentIds.has(id));

      // Delete removed questions
      await Promise.all(
        removedIds.map((questionId) =>
          deleteQuestion.mutateAsync({ formId: savedFormId, questionId }),
        ),
      );

      // Create new or update existing questions (in order)
      for (let i = 0; i < validQuestions.length; i++) {
        const q = validQuestions[i];
        const options = q.questionType === "multiple_choice"
          ? q.optionsText.split("\n").map((option) => option.trim()).filter(Boolean)
          : null;
        if (q.id === undefined) {
          // New question — include orderIndex so dragged position is respected
          await addQuestion.mutateAsync({
            formId: savedFormId,
            data: { text: q.text.trim(), questionType: q.questionType, options: options ?? undefined, orderIndex: i },
          });
        } else {
          // Update if text changed OR order changed
          const textChanged = q.text.trim() !== q.originalText;
          const originalOrder = originalQuestionIdsRef.current.indexOf(q.id);
          const orderChanged = originalOrder !== i;
          if (textChanged || orderChanged || q.questionType !== q.originalQuestionType || q.optionsText !== q.originalOptionsText) {
            await updateQuestion.mutateAsync({
              formId: savedFormId,
              questionId: q.id,
              data: { text: q.text.trim(), questionType: q.questionType, options, orderIndex: i },
            });
          }
        }
      }

      await queryClient.invalidateQueries({ queryKey: getListFormsQueryKey() });
      // Refresh expanded panel if this form is currently expanded
      if (expandedFormId === savedFormId) {
        setExpandedFormData(await getForm(savedFormId));
      }

      toast({ title: editingForm ? "Formulário atualizado" : "Formulário criado" });
      setFormModalOpen(false);
    } catch {
      toast({ title: "Erro ao salvar formulário", variant: "destructive" });
    } finally {
      setFormSaving(false);
    }
  }

  async function handleDeleteForm() {
    if (!deleteFormId) return;
    try {
      await deleteFormMutation.mutateAsync({ formId: deleteFormId });
      await queryClient.invalidateQueries({ queryKey: getListFormsQueryKey() });
      toast({ title: "Formulário excluído" });
    } catch {
      toast({ title: "Erro ao excluir formulário", variant: "destructive" });
    } finally {
      setDeleteFormId(null);
    }
  }

  async function handleExpandForm(formId: number) {
    if (expandedFormId === formId) {
      setExpandedFormId(null);
      setExpandedFormData(null);
      return;
    }
    setExpandedFormId(formId);
    setExpandedLoading(true);
    try {
      const data = await getForm(formId);
      setExpandedFormData(data);
    } catch {
      /* ignore */
    } finally {
      setExpandedLoading(false);
    }
  }

  async function handleDeleteQuestion(formId: number, questionId: number) {
    try {
      await deleteQuestion.mutateAsync({ formId, questionId });
      setExpandedFormData(await getForm(formId));
      await queryClient.invalidateQueries({ queryKey: getListFormsQueryKey() });
      toast({ title: "Pergunta removida" });
    } catch {
      toast({ title: "Erro ao remover pergunta", variant: "destructive" });
    }
  }

  // Drag-and-drop handler for inline questions inside the create/edit modal
  function handleModalDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setInlineQuestions((prev) => {
      const oldIndex = prev.findIndex((q) => q.key === active.id);
      const newIndex = prev.findIndex((q) => q.key === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !expandedFormId) return;

    const oldIndex = orderedQuestions.findIndex((q) => q.id === active.id);
    const newIndex = orderedQuestions.findIndex((q) => q.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(orderedQuestions, oldIndex, newIndex);
    setOrderedQuestions(reordered);

    const changedItems = reordered
      .map((q, idx) => ({ ...q, newOrderIndex: idx }))
      .filter((q, idx) => q.orderIndex !== idx);

    try {
      await Promise.all(
        changedItems.map((q) =>
          updateQuestion.mutateAsync({
            formId: expandedFormId,
            questionId: q.id,
            data: { orderIndex: q.newOrderIndex },
          }),
        ),
      );
      setOrderedQuestions((prev) => prev.map((q, idx) => ({ ...q, orderIndex: idx })));
    } catch {
      setOrderedQuestions(orderedQuestions);
      toast({ title: "Erro ao reordenar perguntas", variant: "destructive" });
    }
  }, [orderedQuestions, expandedFormId, updateQuestion, toast]);

  async function handleAssignForm() {
    if (!assignModalFormId) return;
    setAssignSaving(true);
    try {
      const patientId =
        assignTarget === "patient" && assignPatientId
          ? parseInt(assignPatientId)
          : null;
      await assignForm.mutateAsync({
        formId: assignModalFormId,
        data: { patientId },
      });
      toast({ title: patientId ? "Formulário atribuído ao paciente" : "Formulário atribuído a todos os pacientes" });
      setAssignModalFormId(null);
    } catch (err: unknown) {
      const msg = err && typeof err === "object" && "message" in err ? (err as { message: string }).message : "";
      if (msg.includes("409") || msg.includes("já atribuído")) {
        toast({ title: "Formulário já está atribuído", variant: "destructive" });
      } else {
        toast({ title: "Erro ao atribuir formulário", variant: "destructive" });
      }
    } finally {
      setAssignSaving(false);
    }
  }

  const canDelete = me?.role === "clinic_owner";

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ClipboardList className="size-6" />
              Questionários
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Crie e gerencie formulários personalizados para seus pacientes
            </p>
          </div>
          <Button onClick={openCreateForm}>
            <Plus className="size-4 mr-2" /> Novo formulário
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : forms.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <ClipboardList className="size-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhum formulário criado ainda.</p>
              <Button className="mt-4" onClick={openCreateForm}>
                <Plus className="size-4 mr-2" /> Criar primeiro formulário
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {forms.map((form) => (
              <Card key={form.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CardTitle className="text-base">{form.title}</CardTitle>
                        {form.isMandatory ? (
                          <Badge variant="destructive" className="text-xs">
                            <Lock className="size-3 mr-1" /> Obrigatório
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            <Unlock className="size-3 mr-1" /> Opcional
                          </Badge>
                        )}
                        {!form.isActive && (
                          <Badge variant="outline" className="text-xs text-muted-foreground">
                            Inativo
                          </Badge>
                        )}
                      </div>
                      {form.description && (
                        <p className="text-muted-foreground text-sm mt-1">{form.description}</p>
                      )}
                      {form.mediaUrl && form.mediaType === "image" && (
                        <StorageImage src={form.mediaUrl} alt="Mídia do formulário" className="mt-2 max-h-40 rounded-md border object-contain" />
                      )}
                      {form.mediaUrl && form.mediaType === "video" && (
                        <StorageVideo src={form.mediaUrl} controls className="mt-2 max-h-40 rounded-md border bg-black" />
                      )}
                      <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                        <span>{form.questionCount} pergunta{form.questionCount !== 1 ? "s" : ""}</span>
                        <span>{form.responseCount} resposta{form.responseCount !== 1 ? "s" : ""}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAssignModalFormId(form.id)}
                        title="Atribuir a pacientes"
                      >
                        <UserPlus className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditForm(form)}
                        title="Editar formulário"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteFormId(form.id)}
                          title="Excluir formulário"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleExpandForm(form.id)}
                        title="Ver perguntas"
                      >
                        {expandedFormId === form.id ? (
                          <ChevronUp className="size-4" />
                        ) : (
                          <ChevronDown className="size-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                {expandedFormId === form.id && (
                  <CardContent className="pt-0">
                    <div className="border-t pt-4 mt-2">
                      {expandedLoading ? (
                        <div className="space-y-2">
                          <Skeleton className="h-8 w-full" />
                          <Skeleton className="h-8 w-full" />
                        </div>
                      ) : expandedFormData ? (
                        <>
                          {orderedQuestions.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-4">
                              Nenhuma pergunta ainda.
                            </p>
                          ) : (
                            <DndContext
                              sensors={sensors}
                              collisionDetection={closestCenter}
                              onDragEnd={handleDragEnd}
                            >
                              <SortableContext
                                items={orderedQuestions.map((q) => q.id)}
                                strategy={verticalListSortingStrategy}
                              >
                                <div className="space-y-2 mb-4">
                                  {orderedQuestions.map((q, idx) => (
                                    <SortableQuestionItem
                                      key={q.id}
                                      question={q}
                                      index={idx}
                                      onDelete={() => handleDeleteQuestion(form.id, q.id)}
                                    />
                                  ))}
                                </div>
                              </SortableContext>
                            </DndContext>
                          )}
                        </>
                      ) : null}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* ── Create / Edit Form Modal ────────────────────────────────────────── */}
      <Dialog open={formModalOpen} onOpenChange={setFormModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingForm ? "Editar formulário" : "Novo formulário"}</DialogTitle>
            <DialogDescription>
              {editingForm ? "Atualize as informações e perguntas do formulário." : "Configure o novo formulário e adicione as perguntas."}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-y-auto pr-1 space-y-4">
            <div>
              <Label htmlFor="form-title">Título *</Label>
              <Input
                id="form-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex: PAR-Q — Questionário de Aptidão Física"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="form-description">Descrição (opcional)</Label>
              <Textarea
                id="form-description"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Instrução ou contexto para o paciente"
                className="mt-1"
                rows={2}
              />
            </div>
            <div>
              <Label>Foto ou vídeo (opcional)</Label>
              <div className="mt-1 space-y-2">
                {formMediaUrl && formMediaType === "image" && (
                  <StorageImage src={formMediaUrl} alt="Mídia do formulário" className="max-h-48 rounded-md border object-contain" />
                )}
                {formMediaUrl && formMediaType === "video" && (
                  <StorageVideo src={formMediaUrl} controls className="max-h-48 rounded-md border bg-black" />
                )}
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
                    <ImagePlus className="h-4 w-4" />
                    {mediaUploading ? "Enviando..." : formMediaUrl ? "Trocar" : "Adicionar foto ou vídeo"}
                    <input
                      type="file"
                      className="hidden"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                      disabled={mediaUploading}
                      data-testid="input-form-media"
                      onChange={(e) => { void handleMediaPick(e.target.files?.[0]); e.target.value = ""; }}
                    />
                  </label>
                  {formMediaUrl && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => { setFormMediaUrl(null); setFormMediaType(null); }}>
                      Remover
                    </Button>
                  )}
                </div>
                {mediaError && <p className="text-xs text-destructive">{mediaError}</p>}
              </div>
            </div>

            {/* ── Inline questions section ── */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Perguntas</Label>
                <span className="text-xs text-muted-foreground">
                  {inlineQuestions.filter((q) => q.text.trim()).length} pergunta{inlineQuestions.filter((q) => q.text.trim()).length !== 1 ? "s" : ""}
                </span>
              </div>

              {inlineQuestionsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                <div className="space-y-2">
                  {inlineQuestions.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-3 border border-dashed rounded-lg">
                      Nenhuma pergunta adicionada ainda.
                    </p>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleModalDragEnd}
                    >
                      <SortableContext
                        items={inlineQuestions.map((q) => q.key)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-2">
                          {inlineQuestions.map((q, idx) => (
                            <SortableInlineQuestion
                              key={q.key}
                              question={q}
                              index={idx}
                              onChange={(updates) => updateInlineQuestion(q.key, updates)}
                              onDelete={() => removeInlineQuestion(q.key)}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addInlineQuestion}
                    className="w-full mt-1"
                  >
                    <Plus className="size-3.5 mr-1" /> Adicionar pergunta
                  </Button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Obrigatório</p>
                <p className="text-xs text-muted-foreground">
                  Bloqueia acesso ao app até ser respondido
                </p>
              </div>
              <Switch checked={formIsMandatory} onCheckedChange={setFormIsMandatory} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Ativo</p>
                <p className="text-xs text-muted-foreground">
                  Formulários inativos não aparecem para os pacientes
                </p>
              </div>
              <Switch checked={formIsActive} onCheckedChange={setFormIsActive} />
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-2 border-t">
            <Button variant="outline" onClick={() => setFormModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveForm} disabled={formSaving || inlineQuestionsLoading || inlineQuestionsError || !formTitle.trim()}>
              {formSaving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Assign Form Modal ───────────────────────────────────────────────── */}
      <Dialog open={assignModalFormId !== null} onOpenChange={(open) => !open && setAssignModalFormId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Atribuir formulário</DialogTitle>
            <DialogDescription>
              Escolha se o formulário será enviado a um paciente específico ou a todos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Atribuir a</Label>
              <Select value={assignTarget} onValueChange={(v) => setAssignTarget(v as "all" | "patient")}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    <span className="flex items-center gap-2">
                      <Users className="size-4" /> Todos os pacientes da clínica
                    </span>
                  </SelectItem>
                  <SelectItem value="patient">
                    <span className="flex items-center gap-2">
                      <UserPlus className="size-4" /> Paciente específico
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {assignTarget === "patient" && (
              <div>
                <Label>Paciente</Label>
                <Select value={assignPatientId} onValueChange={setAssignPatientId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Selecione o paciente" />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setAssignModalFormId(null)}>
                Cancelar
              </Button>
              <Button
                onClick={handleAssignForm}
                disabled={assignSaving || (assignTarget === "patient" && !assignPatientId)}
              >
                {assignSaving ? "Atribuindo..." : "Atribuir"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ──────────────────────────────────────────────────── */}
      <AlertDialog open={deleteFormId !== null} onOpenChange={(open) => !open && setDeleteFormId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir formulário?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é irreversível. Todas as perguntas e respostas associadas serão perdidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteForm}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
