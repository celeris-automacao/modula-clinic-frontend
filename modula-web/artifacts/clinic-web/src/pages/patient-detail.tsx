import { useState, useRef } from "react";
import { useParams, Link } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { StorageImage, StorageLink } from "@/components/StorageImage";
import {
  ApiError,
  useGetPatient,
  useGetPatientSummary,
  useListCheckIns,
  useListWeightEntries,
  useListWaterEntries,
  useListExerciseEntries,
  useGetXpSummary,
  useListSabotageNotes,
  useListPatientNotes,
  useCreatePatientNote,
  useUpdatePatientNote,
  useDeletePatientNote,
  useGeneratePatientAccessToken,
  useListPatientMaterials,
  useCreatePatientMaterial,
  useDeletePatientMaterial,
  useGeneratePatientSummary,
  useListPatientAiSummaries,
  useDeletePatientAiSummary,
  useUpdatePatientAiSummaryNotes,
  useResendPatientInvite,
  useGetMe,
  useGetNutritionGoals,
  useUpdateNutritionGoals,
  useUpdatePatient,
  getListPatientsQueryKey,
  useAssignDoctor,
  useListDoctors,
  useListPatientContracts,
  useCreatePatientContract,
  useDeleteContract,
  useListPatientForms,
  getPatientFormResponse,
  useGetPatientFormResponse,
  useListPackages,
  useGetPackage,
  getGetPackageQueryKey,
  useListPatientPackages,
  useEnrollPatientInPackage,
  useUpdatePatientPackage,
  getListPatientPackagesQueryKey,
  getGetPatientQueryKey,
  getGetNutritionGoalsQueryKey,
  getListDoctorsQueryKey,
  getGetPatientSummaryQueryKey,
  getListCheckInsQueryKey,
  getListWeightEntriesQueryKey,
  getListWaterEntriesQueryKey,
  getListExerciseEntriesQueryKey,
  getGetXpSummaryQueryKey,
  getListSabotageNotesQueryKey,
  getListPatientNotesQueryKey,
  getListPatientAiSummariesQueryKey,
  getListPatientMaterialsQueryKey,
  getListPatientContractsQueryKey,
  type PatientMaterial,
  type Contract,
  type PatientFormStatus,
  type FormResponseDetail,
  type PatientPackageDetail,
  type CarePackageSummary,
  useListGoals,
  getListGoalsQueryKey,
} from "@workspace/api-client-react";
import { waterTarget, workoutsTarget, weightTargets, trend } from "@/lib/goal-targets";
import { TrendBadge } from "@/components/TrendBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/Avatar";
import { LocalPhotoInput } from "@/components/LocalPhotoInput";
import { ReminderSettingsDialog } from "@/components/ReminderSettingsDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { formatDate } from "@/lib/date";
import { EDUCATION_OPTIONS, GENDER_OPTIONS, MARITAL_STATUS_OPTIONS, NATIVE_SELECT_CLASS, SKIN_COLOR_OPTIONS } from "@/lib/patient-intake";
import { formatCpf, formatPhone, formatRg, formatZipCode, getCpfError, getPhoneError } from "@/lib/input-masks";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PatientTeamChat } from "@/components/PatientTeamChat";
import { PatientStatusTag } from "@/pages/patients";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Zap,
  Flame,
  Scale,
  Target,
  Dumbbell,
  Droplets,
  Salad,
  Trophy,
  AlertTriangle,
  Smartphone,
  Copy,
  Check,
  KeyRound,
  FileText,
  Video,
  Clipboard,
  List,
  Paperclip,
  Trash2,
  Plus,
  Upload,
  ExternalLink,
  FolderOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Download,
  Mail,
  Clock,
  Utensils,
  Pencil,
  Cake,
  Phone,
  ClipboardList,
  Lock,
  X,
  Images,
  Package,
  Camera,
} from "lucide-react";
import { NutritionGoalsChips } from "@/components/NutritionGoalsChips";
import { GoalsSection } from "@/components/GoalsSection";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "@/lib/recharts";
import { WeightChart } from "@/components/WeightChart";
import { WaterChart } from "@/components/WaterChart";
import { ExerciseChart } from "@/components/ExerciseChart";
import { CheckInsChart } from "@/components/CheckInsChart";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/utils/uploadFile";
import { NoteAttachmentsEditor, NoteAttachmentsView, type NoteAttachment } from "@/components/NoteAttachments";
import { exportSummaryPdf } from "@/utils/exportSummaryPdf";

/**
 * Returns the number of days until the patient's next birthday relative to
 * `today` (defaults to now).  Returns `null` when `dateOfBirth` is falsy.
 *
 * - 0  → birthday is today
 * - 7  → birthday is in exactly 7 days
 * - 8+ → caller should treat as "no badge"
 */
export function daysUntilNextBirthday(
  dateOfBirth: string | null | undefined,
  today?: Date,
): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth + "T12:00:00");
  const todayMidnight = today ? new Date(today) : new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  let nextBirthday = new Date(todayMidnight.getFullYear(), dob.getMonth(), dob.getDate());
  if (nextBirthday < todayMidnight) {
    nextBirthday = new Date(todayMidnight.getFullYear() + 1, dob.getMonth(), dob.getDate());
  }
  return Math.round(
    (nextBirthday.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24),
  );
}

const SPECIALTY_LABELS: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

function formatCurrency(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "não definido";
  const numeric = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(numeric)) return "não definido";
  return numeric.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const NOTE_AUTHOR_ROLE_LABELS: Record<string, string> = {
  clinic_owner: "Proprietário(a)",
  profissional_saude: "Profissional de Saúde",
  secretaria: "Secretária",
  patient: "Paciente",
  super_admin: "Admin",
};

const MAT_TYPE_CONFIG = {
  video:       { label: "Vídeo",    icon: Video,     color: "text-red-500",    bg: "bg-red-50" },
  pdf:         { label: "PDF",      icon: FileText,  color: "text-blue-500",   bg: "bg-blue-50" },
  prescription:{ label: "Receita",  icon: Clipboard, color: "text-purple-500", bg: "bg-purple-50" },
  meal_plan:   { label: "Cardápio", icon: List,      color: "text-amber-500",  bg: "bg-amber-50" },
  other:       { label: "Arquivo",  icon: Paperclip, color: "text-gray-500",   bg: "bg-gray-100" },
} as const;

function MaterialCard({ mat, onDelete }: { mat: PatientMaterial; onDelete: (id: number) => void }) {
  const type = (mat.type ?? "other") as keyof typeof MAT_TYPE_CONFIG;
  const cfg = MAT_TYPE_CONFIG[type] ?? MAT_TYPE_CONFIG.other;
  const Icon = cfg.icon;
  const url = mat.externalUrl ?? mat.fileUrl ?? null;

  return (
    <Card>
      <CardContent className="py-3">
        <div className="flex items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${cfg.bg}`}>
            <Icon className={`h-5 w-5 ${cfg.color}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${cfg.color}`}>{cfg.label}</Badge>
                </div>
                <p className="text-sm font-medium leading-snug truncate">{mat.title}</p>
                {mat.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{mat.description}</p>
                )}
                <p className="text-xs font-medium text-primary mt-1">
                  Compartilhado por {mat.senderName ?? "Equipe médica"} · {formatDate(mat.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {url && (
                  <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
                    <StorageLink href={url} target="_blank" rel="noreferrer" title="Abrir">
                      <ExternalLink className="h-4 w-4" />
                    </StorageLink>
                  </Button>
                )}
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => onDelete(mat.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CheckInBadge({ done, label, icon: Icon }: { done: boolean; label: string; icon: React.ElementType }) {
  return (
    <div className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
      done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground line-through"
    }`}>
      <Icon className="h-3 w-3" />
      {label}
    </div>
  );
}

function CheckInPhoto({ label, objectPath }: { label: string; objectPath: string }) {
  return (
    <StorageLink
      href={objectPath}
      target="_blank"
      rel="noreferrer"
      className="flex flex-col gap-1"
      title={`Abrir foto: ${label}`}
    >
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      <StorageImage
        src={objectPath}
        alt={label}
        className="h-24 w-24 rounded-lg border border-border object-cover"
        fallback={null}
      />
    </StorageLink>
  );
}

type PhotoFilterType = "all" | "food" | "exercise" | "day";

const PHOTO_FILTERS: { value: PhotoFilterType; label: string }[] = [
  { value: "all",      label: "Todas" },
  { value: "food",     label: "Refeição" },
  { value: "exercise", label: "Exercício" },
  { value: "day",      label: "Dia" },
];

function SummaryPhotos({
  patientId,
  startDate,
  endDate,
  onPhotoClick,
}: {
  patientId: number;
  startDate: string | null | undefined;
  endDate: string | null | undefined;
  onPhotoClick: (src: string) => void;
}) {
  const [photoFilter, setPhotoFilter] = useState<PhotoFilterType>("all");

  const { data: periodCheckIns = [], isLoading } = useListCheckIns({
    patientId,
    startDate: startDate ?? undefined,
    endDate: endDate ?? undefined,
    // No limit: when both dates are supplied the API returns the full range.
  });

  const allPhotos = periodCheckIns.flatMap((ci) => {
    const result: { label: string; objectPath: string; type: PhotoFilterType }[] = [];
    if (ci.photoUrl)         result.push({ label: "Foto do dia", objectPath: ci.photoUrl,         type: "day" });
    if (ci.foodPhotoUrl)     result.push({ label: "Refeição",    objectPath: ci.foodPhotoUrl,     type: "food" });
    if (ci.exercisePhotoUrl) result.push({ label: "Exercício",   objectPath: ci.exercisePhotoUrl, type: "exercise" });
    return result;
  });

  const photos = photoFilter === "all"
    ? allPhotos
    : allPhotos.filter((p) => p.type === photoFilter);

  const countByType: Record<PhotoFilterType, number> = {
    all:      allPhotos.length,
    food:     allPhotos.filter((p) => p.type === "food").length,
    exercise: allPhotos.filter((p) => p.type === "exercise").length,
    day:      allPhotos.filter((p) => p.type === "day").length,
  };

  if (isLoading) {
    return (
      <div className="flex gap-2">
        <Skeleton className="h-16 w-16 rounded-md shrink-0" />
        <Skeleton className="h-16 w-16 rounded-md shrink-0" />
        <Skeleton className="h-16 w-16 rounded-md shrink-0" />
      </div>
    );
  }

  if (allPhotos.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <Images className="h-3.5 w-3.5" />
          Fotos do período ({allPhotos.length})
        </p>
        <div className="flex gap-1 flex-wrap">
          {PHOTO_FILTERS.filter((f) => f.value === "all" || countByType[f.value] > 0).map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setPhotoFilter(f.value)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
                photoFilter === f.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {f.label}
              {f.value !== "all" && countByType[f.value] > 0 && (
                <span className="ml-1 opacity-70">{countByType[f.value]}</span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {photos.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">Nenhuma foto deste tipo no período.</p>
        ) : (
          photos.map((photo, idx) => {
            return (
              <button
                key={idx}
                type="button"
                className="shrink-0 flex flex-col gap-1 text-left"
                title={`Ampliar: ${photo.label}`}
                onClick={() => onPhotoClick(photo.objectPath)}
              >
                <span className="text-[10px] text-muted-foreground truncate max-w-[72px]">
                  {photo.label}
                </span>
                <StorageImage
                  src={photo.objectPath}
                  alt={photo.label}
                  className="h-16 w-16 rounded-md border border-border object-cover hover:opacity-80 transition-opacity"
                  fallback={null}
                />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const id = Number(patientId);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: me } = useGetMe();
  const { data: patient, isLoading: loadingPatient, refetch: refetchPatient } = useGetPatient(id);
  const isDoctor = me?.role === "profissional_saude";
  const isStaff = me?.role === "clinic_owner" || me?.role === "profissional_saude" || me?.role === "secretaria";

  const { data: summary, isLoading: loadingSummary } = useGetPatientSummary(id, {
    query: { enabled: isDoctor, queryKey: getGetPatientSummaryQueryKey(id) },
  });
  const { data: checkIns = [] } = useListCheckIns({ patientId: id, limit: 30 }, {
    query: { enabled: isDoctor, queryKey: getListCheckInsQueryKey({ patientId: id, limit: 30 }) },
  });
  const { data: activeGoals = [] } = useListGoals(id, { status: "active" }, {
    query: { queryKey: getListGoalsQueryKey(id, { status: "active" }) },
  });
  const { data: weights = [] } = useListWeightEntries({ patientId: id, limit: 52 }, {
    query: { enabled: isDoctor, queryKey: getListWeightEntriesQueryKey({ patientId: id, limit: 52 }) },
  });

  const [waterDateFrom, setWaterDateFrom] = useState("");
  const [waterDateTo, setWaterDateTo] = useState("");
  const { data: waterEntries = [], isLoading: loadingWater } = useListWaterEntries({
    patientId: id,
    dateFrom: waterDateFrom || undefined,
    dateTo: waterDateTo || undefined,
  }, {
    query: {
      enabled: isDoctor,
      queryKey: getListWaterEntriesQueryKey({ patientId: id, dateFrom: waterDateFrom || undefined, dateTo: waterDateTo || undefined }),
    },
  });

  const [exerciseDateFrom, setExerciseDateFrom] = useState("");
  const [exerciseDateTo, setExerciseDateTo] = useState("");
  const { data: exerciseEntries = [], isLoading: loadingExercise } = useListExerciseEntries({
    patientId: id,
    dateFrom: exerciseDateFrom || undefined,
    dateTo: exerciseDateTo || undefined,
  }, {
    query: {
      enabled: isDoctor,
      queryKey: getListExerciseEntriesQueryKey({ patientId: id, dateFrom: exerciseDateFrom || undefined, dateTo: exerciseDateTo || undefined }),
    },
  });
  const { data: xp } = useGetXpSummary({ patientId: id }, {
    query: { enabled: isDoctor, queryKey: getGetXpSummaryQueryKey({ patientId: id }) },
  });
  const { data: sabotages = [] } = useListSabotageNotes({ patientId: id }, {
    query: { enabled: isDoctor, queryKey: getListSabotageNotesQueryKey({ patientId: id }) },
  });
  const { data: patientNotes = [], isLoading: loadingPatientNotes } = useListPatientNotes({ patientId: id }, {
    query: { enabled: isStaff, queryKey: getListPatientNotesQueryKey({ patientId: id }) },
  });
  const [newNoteText, setNewNoteText] = useState("");
  const [newNotePrivate, setNewNotePrivate] = useState(false);
  const [ownerAdminView, setOwnerAdminView] = useState(false);
  const [editingNotePrivate, setEditingNotePrivate] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const [newNoteAttachments, setNewNoteAttachments] = useState<NoteAttachment[]>([]);
  const [editingNoteAttachments, setEditingNoteAttachments] = useState<NoteAttachment[]>([]);
  const createNoteMutation = useCreatePatientNote({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPatientNotesQueryKey({ patientId: id }) });
        setNewNoteText("");
        setNewNoteAttachments([]);
        setNewNotePrivate(false);
      },
    },
  });
  const updateNoteMutation = useUpdatePatientNote({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPatientNotesQueryKey({ patientId: id }) });
        setEditingNoteId(null);
        setEditingNoteText("");
      },
    },
  });
  const deleteNoteMutation = useDeletePatientNote({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListPatientNotesQueryKey({ patientId: id }) }),
    },
  });
  // Care team is sourced directly from the patient detail payload (GET /patients/:id),
  // which returns every professional linked via patient_doctors — not just the caller's
  // own relationship — keeping web/mobile clients on a single source of truth.
  const doctors = patient?.careTeam ?? [];
  const { data: allDoctors = [] } = useListDoctors({
    query: { queryKey: getListDoctorsQueryKey() },
  });
  const { mutate: assignDoctor, isPending: isAssigning } = useAssignDoctor({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) }),
    },
  });
  const { data: materials = [], refetch: refetchMaterials } = useListPatientMaterials(id, {
    query: { enabled: isDoctor, queryKey: getListPatientMaterialsQueryKey(id) },
  });
  const createMaterial = useCreatePatientMaterial();

  const deleteMaterial = useDeletePatientMaterial();

  const [tokenOpen, setTokenOpen] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const generateToken = useGeneratePatientAccessToken();
  const [reminderSettingsOpen, setReminderSettingsOpen] = useState(false);

  const updatePatient = useUpdatePatient();
  const [patientPhotoFile, setPatientPhotoFile] = useState<File | null>(null);
  const [patientPhotoSaving, setPatientPhotoSaving] = useState(false);
  async function handlePatientPhotoChange(file: File | null) {
    setPatientPhotoFile(file);
    if (!file) return;

    setPatientPhotoSaving(true);
    try {
      const avatarUrl = await uploadFile(file);
      await updatePatient.mutateAsync({ patientId: id, data: { avatarUrl } });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      await queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
      setPatientPhotoFile(null);
      toast({ title: "Foto do paciente atualizada com sucesso." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tente novamente.";
      toast({ title: "Erro ao atualizar foto", description: message, variant: "destructive" });
    } finally {
      setPatientPhotoSaving(false);
    }
  }
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileNameValue, setProfileNameValue] = useState("");
  const [profileEmailValue, setProfileEmailValue] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");

  function openProfileEditing() {
    setProfileNameValue(patient?.name ?? "");
    setProfileEmailValue(patient?.email ?? "");
    setProfileError("");
    setProfileEditing(true);
  }

  async function handleSaveProfile() {
    setProfileSaving(true);
    setProfileError("");
    try {
      await updatePatient.mutateAsync({
        patientId: id,
        data: {
          name: profileNameValue.trim(),
          email: profileEmailValue.trim(),
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setProfileEditing(false);
    } catch (error) {
      const apiError = error instanceof ApiError && typeof error.data === "object" && error.data !== null
        ? error.data
        : null;
      const message = apiError && "error" in apiError && typeof apiError.error === "string"
        ? apiError.error
        : "Não foi possível salvar. Verifique os dados e tente novamente.";
      setProfileError(message);
    } finally {
      setProfileSaving(false);
    }
  }

  const [dobEditing, setDobEditing] = useState(false);
  const [dobValue, setDobValue] = useState("");
  const [dobSaving, setDobSaving] = useState(false);

  async function handleSaveDob() {
    setDobSaving(true);
    try {
      await updatePatient.mutateAsync({ patientId: id, data: { dateOfBirth: dobValue || undefined } });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setDobEditing(false);
    } catch {
      // keep editing open on error
    } finally {
      setDobSaving(false);
    }
  }

  const [phoneEditing, setPhoneEditing] = useState(false);
  const [phoneValue, setPhoneValue] = useState("");
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  async function handleSavePhone() {
    const validationError = getPhoneError(phoneValue);
    if (validationError) {
      setPhoneError(validationError);
      return;
    }
    setPhoneError(null);
    setPhoneSaving(true);
    try {
      await updatePatient.mutateAsync({ patientId: id, data: { phone: phoneValue.trim() || null } });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setPhoneEditing(false);
    } catch (err: any) {
      setPhoneError((err?.response?.data?.error as string | undefined) ?? "Erro ao salvar telefone. Tente novamente.");
    } finally {
      setPhoneSaving(false);
    }
  }

  const [cpfEditing, setCpfEditing] = useState(false);
  const [cpfValue, setCpfValue] = useState("");
  const [cpfSaving, setCpfSaving] = useState(false);
  const [cpfError, setCpfError] = useState<string | null>(null);

  async function handleSaveCpf() {
    const validationError = getCpfError(cpfValue);
    if (validationError) {
      setCpfError(validationError);
      return;
    }
    setCpfSaving(true);
    setCpfError(null);
    try {
      await updatePatient.mutateAsync({ patientId: id, data: { cpf: cpfValue.trim() || null } });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setCpfEditing(false);
    } catch (err: any) {
      const msg = err?.response?.data?.error as string | undefined;
      setCpfError(msg || "Erro ao salvar CPF. Tente novamente.");
    } finally {
      setCpfSaving(false);
    }
  }

  const [rgEditing, setRgEditing] = useState(false);
  const [rgValue, setRgValue] = useState("");
  const [rgSaving, setRgSaving] = useState(false);

  async function handleSaveRg() {
    setRgSaving(true);
    try {
      await updatePatient.mutateAsync({ patientId: id, data: { rg: rgValue.trim() || null } });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setRgEditing(false);
    } catch {
      // keep editing open on error
    } finally {
      setRgSaving(false);
    }
  }

  const [addressEditing, setAddressEditing] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressForm, setAddressForm] = useState({
    addressStreet: "",
    addressNumber: "",
    addressComplement: "",
    addressNeighborhood: "",
    addressCity: "",
    addressState: "",
    addressZip: "",
  });

  function openAddressEditing() {
    setAddressForm({
      addressStreet: patient?.addressStreet ?? "",
      addressNumber: patient?.addressNumber ?? "",
      addressComplement: patient?.addressComplement ?? "",
      addressNeighborhood: patient?.addressNeighborhood ?? "",
      addressCity: patient?.addressCity ?? "",
      addressState: patient?.addressState ?? "",
      addressZip: formatZipCode(patient?.addressZip ?? ""),
    });
    setAddressEditing(true);
  }

  async function handleSaveAddress() {
    setAddressSaving(true);
    try {
      await updatePatient.mutateAsync({
        patientId: id,
        data: {
          addressStreet: addressForm.addressStreet.trim() || null,
          addressNumber: addressForm.addressNumber.trim() || null,
          addressComplement: addressForm.addressComplement.trim() || null,
          addressNeighborhood: addressForm.addressNeighborhood.trim() || null,
          addressCity: addressForm.addressCity.trim() || null,
          addressState: addressForm.addressState.trim() || null,
          addressZip: addressForm.addressZip.trim() || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setAddressEditing(false);
    } catch {
      // keep editing open on error
    } finally {
      setAddressSaving(false);
    }
  }

  const [insuranceEditing, setInsuranceEditing] = useState(false);
  const [insuranceNameValue, setInsuranceNameValue] = useState("");
  const [insuranceSaving, setInsuranceSaving] = useState(false);

  async function handleSaveInsurance() {
    setInsuranceSaving(true);
    try {
      await updatePatient.mutateAsync({
        patientId: id,
        data: {
          paymentType: insuranceNameValue.trim() ? "convenio" : "particular",
          insuranceName: insuranceNameValue.trim() || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      await queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
      setInsuranceEditing(false);
    } catch {
      // keep editing open on error
    } finally {
      setInsuranceSaving(false);
    }
  }

  const [personalEditing, setPersonalEditing] = useState(false);
  const [personalSaving, setPersonalSaving] = useState(false);
  const [personalError, setPersonalError] = useState("");
  const [personalForm, setPersonalForm] = useState({
    gender: "", maritalStatus: "", partnerInfo: "", skinColor: "",
    birthplace: "", educationLevel: "", profession: "", referralSource: "",
  });

  function openPersonalEditing() {
    setPersonalError("");
    setPersonalForm({
      gender: patient?.gender ?? "",
      maritalStatus: patient?.maritalStatus ?? "",
      partnerInfo: patient?.partnerInfo ?? "",
      skinColor: patient?.skinColor ?? "",
      birthplace: patient?.birthplace ?? "",
      educationLevel: patient?.educationLevel ?? "",
      profession: patient?.profession ?? "",
      referralSource: patient?.referralSource ?? "",
    });
    setPersonalEditing(true);
  }

  async function handleSavePersonal() {
    setPersonalSaving(true);
    try {
      const f = personalForm;
      await updatePatient.mutateAsync({
        patientId: id,
        data: {
          gender: f.gender || null,
          maritalStatus: f.maritalStatus || null,
          partnerInfo: f.maritalStatus === "Casado(a)" ? f.partnerInfo.trim() || null : null,
          skinColor: f.skinColor || null,
          birthplace: f.birthplace.trim() || null,
          educationLevel: f.educationLevel || null,
          profession: f.profession.trim() || null,
          referralSource: f.referralSource.trim() || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setPersonalEditing(false);
    } catch {
      setPersonalError("Não foi possível salvar os dados pessoais. Tente novamente.");
    } finally {
      setPersonalSaving(false);
    }
  }

  const [healthEditing, setHealthEditing] = useState(false);
  const [healthSaving, setHealthSaving] = useState(false);
  const [healthError, setHealthError] = useState("");
  const [healthForm, setHealthForm] = useState({
    hasAllergies: false,
    allergies: "",
    hasDietaryRestrictions: false,
    dietaryRestrictions: "",
    medicalConditions: "",
    psychologyNotes: "",
    physicalActivityNotes: "",
    endocrinologyNotes: "",
  });

  function openHealthEditing() {
    setHealthError("");
    setHealthForm({
      hasAllergies: Boolean(patient?.hasAllergies || patient?.allergies),
      allergies: patient?.allergies ?? "",
      hasDietaryRestrictions: Boolean(patient?.hasDietaryRestrictions || patient?.dietaryRestrictions),
      dietaryRestrictions: patient?.dietaryRestrictions ?? "",
      medicalConditions: patient?.medicalConditions ?? "",
      psychologyNotes: patient?.psychologyNotes ?? "",
      physicalActivityNotes: patient?.physicalActivityNotes ?? "",
      endocrinologyNotes: patient?.endocrinologyNotes ?? "",
    });
    setHealthEditing(true);
  }

  async function handleSaveHealth() {
    setHealthSaving(true);
    try {
      await updatePatient.mutateAsync({
        patientId: id,
        data: {
          hasAllergies: healthForm.hasAllergies,
          allergies: healthForm.hasAllergies ? healthForm.allergies.trim() || null : null,
          hasDietaryRestrictions: healthForm.hasDietaryRestrictions,
          dietaryRestrictions: healthForm.hasDietaryRestrictions ? healthForm.dietaryRestrictions.trim() || null : null,
          medicalConditions: healthForm.medicalConditions.trim() || null,
          psychologyNotes: healthForm.psychologyNotes.trim() || null,
          physicalActivityNotes: healthForm.physicalActivityNotes.trim() || null,
          endocrinologyNotes: healthForm.endocrinologyNotes.trim() || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setHealthEditing(false);
    } catch {
      setHealthError("Não foi possível salvar os dados de saúde. Tente novamente.");
    } finally {
      setHealthSaving(false);
    }
  }

  const resendInvite = useResendPatientInvite();
  const [inviteStatus, setInviteStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function handleResendInvite() {
    setInviteStatus("sending");
    try {
      // Fetch fresh patient data to avoid acting on stale cache
      const { data: freshPatient } = await refetchPatient();
      if (!freshPatient?.isTemporaryPassword) {
        // Patient has already set their own password — abort and hide the button
        setInviteStatus("idle");
        return;
      }
      await resendInvite.mutateAsync({ patientId: id });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setInviteStatus("sent");
      setTimeout(() => setInviteStatus("idle"), 4000);
    } catch {
      setInviteStatus("error");
      setTimeout(() => setInviteStatus("idle"), 4000);
    }
  }

  const [aiSummaryOpen, setAiSummaryOpen] = useState(false);
  const [aiStartDate, setAiStartDate] = useState("");
  const [aiEndDate, setAiEndDate] = useState("");
  const [aiSummaryText, setAiSummaryText] = useState("");
  const [aiError, setAiError] = useState("");
  const generateSummary = useGeneratePatientSummary();

  const { data: aiSummaryHistory = [], refetch: refetchAiHistory } = useListPatientAiSummaries(id, {
    query: { enabled: isDoctor, queryKey: getListPatientAiSummariesQueryKey(id) },
  });
  const deleteAiSummary = useDeletePatientAiSummary();
  const updateAiSummaryNotes = useUpdatePatientAiSummaryNotes();
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Set<number>>(new Set());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deletingSummaryId, setDeletingSummaryId] = useState<number | null>(null);
  const [editingNotesId, setEditingNotesId] = useState<number | null>(null);
  const [editingNotesText, setEditingNotesText] = useState("");

  const { data: nutritionGoals } = useGetNutritionGoals(id, {
    query: { enabled: isDoctor, queryKey: getGetNutritionGoalsQueryKey(id) },
  });
  const updateNutritionGoals = useUpdateNutritionGoals();
  const [nutritionOpen, setNutritionOpen] = useState(false);
  const nutritionCardRef = useRef<HTMLDivElement>(null);
  const [nutritionSaving, setNutritionSaving] = useState(false);
  const [nutritionStatus, setNutritionStatus] = useState<"idle" | "saved" | "error">("idle");
  const [nutritionForm, setNutritionForm] = useState({
    dailyCalorieGoal: "",
    proteinGoalG: "",
    carbGoalG: "",
    fatGoalG: "",
    mealsPerDay: "",
    dietaryRestrictions: "",
    nutritionNotes: "",
  });
  const [nutritionFormLoaded, setNutritionFormLoaded] = useState(false);

  if (nutritionGoals && !nutritionFormLoaded) {
    setNutritionFormLoaded(true);
    setNutritionForm({
      dailyCalorieGoal: nutritionGoals.dailyCalorieGoal != null ? String(nutritionGoals.dailyCalorieGoal) : "",
      proteinGoalG: nutritionGoals.proteinGoalG != null ? String(nutritionGoals.proteinGoalG) : "",
      carbGoalG: nutritionGoals.carbGoalG != null ? String(nutritionGoals.carbGoalG) : "",
      fatGoalG: nutritionGoals.fatGoalG != null ? String(nutritionGoals.fatGoalG) : "",
      mealsPerDay: nutritionGoals.mealsPerDay != null ? String(nutritionGoals.mealsPerDay) : "",
      dietaryRestrictions: nutritionGoals.dietaryRestrictions ?? "",
      nutritionNotes: nutritionGoals.nutritionNotes ?? "",
    });
  }

  async function handleSaveNutritionGoals() {
    setNutritionSaving(true);
    setNutritionStatus("idle");
    try {
      await updateNutritionGoals.mutateAsync({
        patientId: id,
        data: {
          dailyCalorieGoal: nutritionForm.dailyCalorieGoal ? Number(nutritionForm.dailyCalorieGoal) : null,
          proteinGoalG: nutritionForm.proteinGoalG ? Number(nutritionForm.proteinGoalG) : null,
          carbGoalG: nutritionForm.carbGoalG ? Number(nutritionForm.carbGoalG) : null,
          fatGoalG: nutritionForm.fatGoalG ? Number(nutritionForm.fatGoalG) : null,
          mealsPerDay: nutritionForm.mealsPerDay ? Number(nutritionForm.mealsPerDay) : null,
          dietaryRestrictions: nutritionForm.dietaryRestrictions || null,
          nutritionNotes: nutritionForm.nutritionNotes || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetNutritionGoalsQueryKey(id) });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(id) });
      setNutritionStatus("saved");
      setTimeout(() => setNutritionStatus("idle"), 3000);
    } catch {
      setNutritionStatus("error");
      setTimeout(() => setNutritionStatus("idle"), 3000);
    } finally {
      setNutritionSaving(false);
    }
  }

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [viewingDoctor, setViewingDoctor] = useState<(typeof doctors)[number] | null>(null);

  const { data: contracts = [], refetch: refetchContracts } = useListPatientContracts(id, {
    query: { enabled: me?.role === "clinic_owner" || isStaff, queryKey: getListPatientContractsQueryKey(id) },
  });
  const createContract = useCreatePatientContract();
  const deleteContractMutation = useDeleteContract();

  const [contractOpen, setContractOpen] = useState(false);
  const [contractTitle, setContractTitle] = useState("");
  const [contractTerms, setContractTerms] = useState("");
  const [contractPeriodStart, setContractPeriodStart] = useState("");
  const [contractPeriodEnd, setContractPeriodEnd] = useState("");
  const [contractValue, setContractValue] = useState("");
  const [contractError, setContractError] = useState("");
  const [contractSaving, setContractSaving] = useState(false);

  function resetContractForm() {
    setContractTitle("");
    setContractTerms("");
    setContractPeriodStart("");
    setContractPeriodEnd("");
    setContractValue("");
    setContractError("");
  }

  async function handleCreateContract() {
    if (!contractTitle.trim()) { setContractError("Título obrigatório"); return; }
    if (!contractTerms.trim()) { setContractError("Termos do contrato obrigatórios"); return; }
    if (!contractPeriodStart) { setContractError("Data de início obrigatória"); return; }
    if (!contractPeriodEnd) { setContractError("Data de término obrigatória"); return; }
    const valueCents = Math.round((parseFloat(contractValue.replace(",", ".")) || 0) * 100);
    setContractSaving(true);
    setContractError("");
    try {
      await createContract.mutateAsync({
        patientId: id,
        data: {
          title: contractTitle.trim(),
          termsContent: contractTerms.trim(),
          periodStart: contractPeriodStart,
          periodEnd: contractPeriodEnd,
          totalValueCents: valueCents,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getListPatientContractsQueryKey(id) });
      setContractOpen(false);
      resetContractForm();
    } catch {
      setContractError("Erro ao criar contrato. Tente novamente.");
    } finally {
      setContractSaving(false);
    }
  }

  async function handleDeleteContract(contractId: number) {
    if (!confirm("Tem certeza que deseja excluir este contrato?")) return;
    try {
      await deleteContractMutation.mutateAsync({ id: contractId });
      await queryClient.invalidateQueries({ queryKey: getListPatientContractsQueryKey(id) });
    } catch {
      // ignore
    }
  }

  const [materialOpen, setMaterialOpen] = useState(false);
  const [matType, setMatType] = useState<"video" | "pdf" | "prescription" | "meal_plan" | "other">("pdf");
  const [matTitle, setMatTitle] = useState("");
  const [matDesc, setMatDesc] = useState("");
  const [matUrl, setMatUrl] = useState("");
  const [matFile, setMatFile] = useState<File | null>(null);
  const [matUploading, setMatUploading] = useState(false);
  const [matError, setMatError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isVideoType = matType === "video";

  async function handleSendMaterial() {
    if (!matTitle.trim()) { setMatError("Título obrigatório"); return; }
    if (isVideoType && !matUrl.trim()) { setMatError("Informe a URL do vídeo"); return; }
    if (!isVideoType && !matFile && !matUrl.trim()) { setMatError("Selecione um arquivo ou informe uma URL"); return; }
    setMatError("");
    setMatUploading(true);
    try {
      let fileUrl: string | undefined;
      let externalUrl: string | undefined;
      if (matUrl.trim()) {
        externalUrl = matUrl.trim();
      } else if (matFile) {
        fileUrl = await uploadFile(matFile);
      }
      await createMaterial.mutateAsync({
        patientId: id,
        data: {
          type: matType,
          title: matTitle.trim(),
          description: matDesc.trim() || undefined,
          fileUrl,
          externalUrl,
        },
      });
      await refetchMaterials();
      setMaterialOpen(false);
      setMatTitle(""); setMatDesc(""); setMatUrl(""); setMatFile(null);
    } catch {
      setMatError("Erro ao enviar material. Tente novamente.");
    } finally {
      setMatUploading(false);
    }
  }

  async function handleDeleteMaterial(matId: number) {
    if (!confirm("Excluir este material?")) return;
    await deleteMaterial.mutateAsync({ materialId: matId });
    await refetchMaterials();
  }

  async function handleGenerateAiSummary() {
    setAiError("");
    setAiSummaryText("");
    try {
      const result = await generateSummary.mutateAsync({
        data: {
          patientId: id,
          startDate: aiStartDate || undefined,
          endDate: aiEndDate || undefined,
          saveSummary: true,
        },
      });
      setAiSummaryText(result.summary);
      await refetchAiHistory();
    } catch {
      setAiError("Não foi possível gerar o resumo. Tente novamente.");
    }
  }

  function toggleHistoryEntry(entryId: number) {
    setExpandedHistoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) {
        next.delete(entryId);
      } else {
        next.add(entryId);
      }
      return next;
    });
  }

  async function handleGenerateToken() {
    setCopied(false);
    setAccessToken(null);
    setTokenOpen(true);
    try {
      const res = await generateToken.mutateAsync({ patientId: id });
      setAccessToken(res.accessToken);
    } catch {
      setAccessToken(null);
    }
  }

  async function handleCopy() {
    if (!accessToken) return;
    await navigator.clipboard.writeText(accessToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const today = new Date();
  const dateFrom30 = new Date(today);
  dateFrom30.setDate(today.getDate() - 29);

  const waterGoal = waterTarget(activeGoals);
  const setProgressFrom = (v: string) => { setWaterDateFrom(v); setExerciseDateFrom(v); };
  const setProgressTo = (v: string) => { setWaterDateTo(v); setExerciseDateTo(v); };
  const progressWeights = weights.filter(
    (w) => (!waterDateFrom || w.date >= waterDateFrom) && (!waterDateTo || w.date <= waterDateTo),
  );
  const workoutsGoal = workoutsTarget(activeGoals);
  const weightGoalLines = weightTargets(activeGoals, patient?.targetWeight);

  const waterChartData = (() => {
    const byDate = new Map<string, number>();
    for (const e of waterEntries) {
      byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amountMl);
    }
    const days: { date: string; ml: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().split("T")[0];
      days.push({ date: format(new Date(key + "T12:00:00"), "dd/MM", { locale: ptBR }), ml: byDate.get(key) ?? 0 });
    }
    return days;
  })();

  const exerciseChartData = (() => {
    const byWeek = new Map<string, number>();
    for (const e of exerciseEntries) {
      const d = new Date(e.date + "T12:00:00");
      const dayOfWeek = d.getDay();
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - dayOfWeek);
      const key = weekStart.toISOString().split("T")[0];
      byWeek.set(key, (byWeek.get(key) ?? 0) + 1);
    }
    const weeks: { semana: string; treinos: number }[] = [];
    const start = new Date(dateFrom30);
    start.setDate(start.getDate() - start.getDay());
    const end = new Date(today);
    end.setDate(today.getDate() - today.getDay());
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 7)) {
      const key = d.toISOString().split("T")[0];
      weeks.push({
        semana: format(new Date(key + "T12:00:00"), "dd/MM", { locale: ptBR }),
        treinos: byWeek.get(key) ?? 0,
      });
    }
    return weeks;
  })();

  const waterTrend = (() => {
    const avg = (a: { ml: number }[]) => (a.length ? a.reduce((s, d) => s + d.ml, 0) / a.length : 0);
    return trend(avg(waterChartData.slice(-7)), avg(waterChartData.slice(-14, -7)));
  })();
  const workoutsTrend = (() => {
    const n = exerciseChartData.length;
    return trend(exerciseChartData[n - 1]?.treinos ?? 0, exerciseChartData[n - 2]?.treinos ?? 0);
  })();

  if (loadingPatient) {
    return (
      <AppShell>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppShell>
    );
  }

  if (!patient) {
    return (
      <AppShell>
        <p className="text-muted-foreground">Paciente não encontrado.</p>
      </AppShell>
    );
  }

  const isOwner = me?.role === "clinic_owner";
  if (me?.role === "secretaria") {
    const patientClinicId = (patient as { clinic?: { id?: number | null } }).clinic?.id;
    return (
      <AppShell>
        <div className="space-y-6">
          <div>
            <Link href="/patients">
              <a className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
                <ArrowLeft className="h-4 w-4" />
                Voltar para pacientes
              </a>
            </Link>

            <div className="flex items-center gap-4">
              <UserAvatar
                name={patient.name}
                avatarUrl={patient.avatarUrl}
                size="lg"
                colorClass="bg-primary/10 text-primary"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold text-foreground">{patient.name}</h1>
                  <PatientStatusTag patientId={patient.id} programStatus={patient.programStatus} />
                  {patient.isTemporaryPassword ? (
                    <Badge variant="outline" className="gap-1 border-amber-400 text-amber-700 bg-amber-50">
                      <Clock className="h-3 w-3" />
                      Convite pendente
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="gap-1 text-emerald-700">
                      <Check className="h-3 w-3" />
                      Ativo
                    </Badge>
                  )}
                </div>
                <p className="text-muted-foreground">{patient.email}</p>
                <p className="text-sm text-muted-foreground">
                  {patient.phone ?? "Telefone não informado"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Clínica: {patientClinicId ?? "—"}
                </p>
              </div>
              {patient.isTemporaryPassword && (
                <Button variant="outline" size="sm" className="gap-2" onClick={handleResendInvite}>
                  <Mail className="h-4 w-4" />
                  Reenviar convite
                </Button>
              )}
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dados Administrativos</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Nome completo</p>
                <p className="text-sm font-medium">{patient.name}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">E-mail</p>
                <p className="text-sm font-medium">{patient.email}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Telefone</p>
                <p className="text-sm font-medium">{patient.phone ?? "Não informado"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Clínica</p>
                <p className="text-sm font-medium">{patientClinicId ?? "Não vinculada"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <p className="text-sm font-medium">{patient.isTemporaryPassword ? "Convite pendente" : "Ativo"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Convite</p>
                <p className="text-sm font-medium">
                  {patient.isTemporaryPassword && patient.temporaryPasswordExpiresAt
                    ? `Expira em ${format(new Date(patient.temporaryPasswordExpiresAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}`
                    : "Nenhum convite pendente"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-care-team">
            <CardHeader>
              <CardTitle className="text-base">Profissionais que atendem este paciente</CardTitle>
            </CardHeader>
            <CardContent>
              {doctors.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum profissional vinculado.</p>
              ) : (
                <div className="space-y-3">
                  {doctors.map((d) => (
                    <div key={d.id} className="flex items-center gap-3">
                      <UserAvatar name={d.name} avatarUrl={d.avatarUrl} size="sm" colorClass="bg-blue-100 text-blue-600" />
                      <div>
                        <p className="text-sm font-medium">{d.name}</p>
                        <p className="text-xs text-muted-foreground">{SPECIALTY_LABELS[d.specialty] ?? d.specialty}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  // ── Clinic owner: administrative/cadastral view (toggle); default is the full record ──
  if (isOwner && ownerAdminView) {
    return (
      <AppShell>
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <Link href="/patients">
                <a className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                  <ArrowLeft className="h-4 w-4" />
                  Voltar para pacientes
                </a>
              </Link>
              <Button variant="outline" size="sm" data-testid="button-owner-full-view" onClick={() => setOwnerAdminView(false)}>
                Ver ficha completa
              </Button>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setReminderSettingsOpen(true)}
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title="Ver lembretes do paciente"
              >
                <UserAvatar
                  name={patient.name}
                  avatarUrl={patient.avatarUrl}
                  size="lg"
                  colorClass="bg-primary/10 text-primary"
                />
              </button>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold text-foreground">{patient.name}</h1>
                  <PatientStatusTag patientId={patient.id} programStatus={patient.programStatus} />
                </div>
                <p className="text-muted-foreground">{patient.email}</p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                {patient.isTemporaryPassword && (
                  <div className="flex flex-col items-end gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={handleResendInvite}
                      disabled={inviteStatus === "sending"}
                    >
                      {inviteStatus === "sending" ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          Enviando…
                        </>
                      ) : inviteStatus === "sent" ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-600" />
                          <span className="text-emerald-600">Convite enviado!</span>
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4" />
                          Reenviar convite
                        </>
                      )}
                    </Button>
                    {inviteStatus === "error" && (
                      <p className="text-xs text-destructive">Falha ao enviar. Tente novamente.</p>
                    )}
                    <p className="text-xs text-muted-foreground">Senha temporária ainda ativa</p>
                  </div>
                )}
                <Button variant="outline" className="gap-2" onClick={handleGenerateToken}>
                  <Smartphone className="h-4 w-4" />
                  Acesso ao app
                </Button>
              </div>
            </div>
          </div>

          {/* Cadastral data */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dados Cadastrais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <LocalPhotoInput
                id="patient-photo"
                name={patient.name}
                avatarUrl={patient.avatarUrl}
                file={patientPhotoFile}
                onChange={handlePatientPhotoChange}
                disabled={patientPhotoSaving}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Nome completo</p>
                  {profileEditing ? (
                    <Input
                      value={profileNameValue}
                      onChange={(e) => setProfileNameValue(e.target.value)}
                      className="mt-1 h-8"
                      aria-label="Nome completo"
                    />
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">{patient.name}</p>
                      <button
                        type="button"
                        title="Editar nome completo"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={openProfileEditing}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">E-mail</p>
                  {profileEditing ? (
                    <Input
                      type="email"
                      value={profileEmailValue}
                      onChange={(e) => setProfileEmailValue(e.target.value)}
                      className="mt-1 h-8"
                      aria-label="E-mail"
                    />
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">{patient.email}</p>
                      <button
                        type="button"
                        title="Editar e-mail"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={openProfileEditing}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Telefone</p>
                  {phoneEditing ? (
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <Input
                        type="tel"
                        value={phoneValue}
                        onChange={(e) => setPhoneValue(formatPhone(e.target.value))}
                        placeholder="(00) 00000-0000"
                        inputMode="tel"
                        maxLength={15}
                        className="h-7 text-xs w-40"
                        autoFocus
                      />
                      <Button
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={handleSavePhone}
                        disabled={phoneSaving}
                      >
                        {phoneSaving ? (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Salvar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => { setPhoneEditing(false); setPhoneError(null); }}
                        disabled={phoneSaving}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                      {phoneError && <p className="w-full text-xs text-destructive">{phoneError}</p>}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">
                        {patient.phone
                          ? patient.phone
                          : <span className="italic text-muted-foreground">Não informado</span>}
                      </p>
                      <button
                        type="button"
                        title="Editar telefone"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={() => {
                          setPhoneValue(formatPhone(patient.phone ?? ""));
                          setPhoneEditing(true);
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Alergias</p>
                  <p className="text-sm font-medium">
                    {patient.allergies || (
                      <span className="italic text-muted-foreground">Não informado</span>
                    )}
                  </p>
                  <button
                    type="button"
                    title="Editar dados de saúde"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                    onClick={openHealthEditing}
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Condições médicas</p>
                  <p className="text-sm font-medium">
                    {patient.medicalConditions || (
                      <span className="italic text-muted-foreground">Não informado</span>
                    )}
                  </p>
                  <button
                    type="button"
                    title="Editar dados de saúde"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                    onClick={openHealthEditing}
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Restrições alimentares</p>
                  <p className="text-sm font-medium">
                    {patient.dietaryRestrictions || (
                      <span className="italic text-muted-foreground">Não informado</span>
                    )}
                  </p>
                  <button
                    type="button"
                    title="Editar dados de saúde"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                    onClick={openHealthEditing}
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                </div>
                {profileEditing && (
                  <div className="sm:col-span-2 space-y-2">
                    {profileError && <p role="alert" className="text-sm text-destructive">{profileError}</p>}
                    <p className="text-xs text-muted-foreground">
                      Se a conta usa login externo, a alteração do e-mail deve ser feita também pelo provedor de acesso.
                    </p>
                    <div className="flex gap-2">
                      <Button size="sm" className="gap-1" onClick={handleSaveProfile} disabled={profileSaving || !profileNameValue.trim() || !profileEmailValue.trim()}>
                        {profileSaving ? (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Salvar nome e e-mail
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setProfileEditing(false)} disabled={profileSaving}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
                <div>
                  <p className="text-xs text-muted-foreground">Convênio</p>
                  {insuranceEditing ? (
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <Input
                        value={insuranceNameValue}
                        onChange={(e) => setInsuranceNameValue(e.target.value)}
                        placeholder="Nome do convênio (opcional)"
                        maxLength={255}
                        className="h-7 text-xs w-40"
                      />
                      <Button
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={handleSaveInsurance}
                        disabled={insuranceSaving}
                      >
                        {insuranceSaving ? (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Salvar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => setInsuranceEditing(false)}
                        disabled={insuranceSaving}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">
                        {patient.insuranceName || "Não informado"}
                      </p>
                      <button
                        type="button"
                        title="Editar convênio"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={() => {
                          setInsuranceNameValue(patient.insuranceName ?? "");
                          setInsuranceEditing(true);
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Data de nascimento</p>
                  {dobEditing ? (
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <DateInput
                        value={dobValue}
                        onValueChange={setDobValue}
                        className="h-7 text-xs w-36"
                        autoFocus
                      />
                      <Button
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={handleSaveDob}
                        disabled={dobSaving}
                      >
                        {dobSaving ? (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Salvar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => setDobEditing(false)}
                        disabled={dobSaving}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">
                        {patient.dateOfBirth
                          ? format(new Date(patient.dateOfBirth + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })
                          : <span className="italic text-muted-foreground">Não informado</span>}
                      </p>
                      <button
                        type="button"
                        title="Editar data de nascimento"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={() => {
                          setDobValue(patient.dateOfBirth ?? "");
                          setDobEditing(true);
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">CPF</p>
                  {cpfEditing ? (
                    <div className="mt-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <Input
                          value={cpfValue}
                          onChange={(e) => { setCpfValue(formatCpf(e.target.value)); setCpfError(null); }}
                          placeholder="000.000.000-00"
                          inputMode="numeric"
                          maxLength={14}
                          className={`h-7 text-xs w-40${cpfError ? " border-destructive focus-visible:ring-destructive" : ""}`}
                          autoFocus
                        />
                        <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={handleSaveCpf} disabled={cpfSaving}>
                          {cpfSaving ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-3 w-3" />}
                          Salvar
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setCpfEditing(false); setCpfError(null); }} disabled={cpfSaving}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                      {cpfError && (
                        <p className="text-xs text-destructive">{cpfError}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">
                        {patient.cpf || <span className="italic text-muted-foreground">Não informado</span>}
                      </p>
                      <button
                        type="button"
                        title="Editar CPF"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={() => { setCpfValue(formatCpf(patient.cpf ?? "")); setCpfEditing(true); }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">RG</p>
                  {rgEditing ? (
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <Input
                        value={rgValue}
                        onChange={(e) => setRgValue(formatRg(e.target.value))}
                        placeholder="00.000.000-0"
                        inputMode="numeric"
                        maxLength={12}
                        className="h-7 text-xs w-40"
                        autoFocus
                      />
                      <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={handleSaveRg} disabled={rgSaving}>
                        {rgSaving ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-3 w-3" />}
                        Salvar
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setRgEditing(false)} disabled={rgSaving}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium">
                        {patient.rg || <span className="italic text-muted-foreground">Não informado</span>}
                      </p>
                      <button
                        type="button"
                        title="Editar RG"
                        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                        onClick={() => { setRgValue(formatRg(patient.rg ?? "")); setRgEditing(true); }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Address block */}
              <div className="border-t pt-3 mt-1">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Endereço</p>
                  {!addressEditing && (
                    <button
                      type="button"
                      title="Editar endereço"
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                      onClick={openAddressEditing}
                    >
                      <Pencil className="h-3 w-3" />
                      Editar
                    </button>
                  )}
                </div>
                {addressEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2 space-y-1">
                        <p className="text-xs text-muted-foreground">Logradouro</p>
                        <Input
                          value={addressForm.addressStreet}
                          onChange={(e) => setAddressForm((f) => ({ ...f, addressStreet: e.target.value }))}
                          placeholder="Rua das Flores"
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">Número</p>
                        <Input
                          value={addressForm.addressNumber}
                          onChange={(e) => setAddressForm((f) => ({ ...f, addressNumber: e.target.value }))}
                          placeholder="123"
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">Complemento</p>
                        <Input
                          value={addressForm.addressComplement}
                          onChange={(e) => setAddressForm((f) => ({ ...f, addressComplement: e.target.value }))}
                          placeholder="Apto 4"
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">Bairro</p>
                        <Input
                          value={addressForm.addressNeighborhood}
                          onChange={(e) => setAddressForm((f) => ({ ...f, addressNeighborhood: e.target.value }))}
                          placeholder="Centro"
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2 space-y-1">
                        <p className="text-xs text-muted-foreground">Cidade</p>
                        <Input
                          value={addressForm.addressCity}
                          onChange={(e) => setAddressForm((f) => ({ ...f, addressCity: e.target.value }))}
                          placeholder="São Paulo"
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">UF</p>
                        <Input
                          value={addressForm.addressState}
                          onChange={(e) => setAddressForm((f) => ({ ...f, addressState: e.target.value }))}
                          placeholder="SP"
                          maxLength={2}
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">CEP</p>
                      <Input
                        value={addressForm.addressZip}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressZip: formatZipCode(e.target.value) }))}
                        placeholder="00000-000"
                        inputMode="numeric"
                        maxLength={9}
                        className="h-7 text-xs w-32"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="gap-1" onClick={handleSaveAddress} disabled={addressSaving}>
                        {addressSaving ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-3 w-3" />}
                        Salvar endereço
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setAddressEditing(false)} disabled={addressSaving}>
                        <X className="h-3 w-3" />
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (patient.addressStreet || patient.addressCity) ? (
                  <p className="text-sm text-muted-foreground">
                    {[patient.addressStreet, patient.addressNumber, patient.addressComplement].filter(Boolean).join(", ")}
                    {(patient.addressNeighborhood || patient.addressCity) && (
                      <><br />{[patient.addressNeighborhood, patient.addressCity, patient.addressState].filter(Boolean).join(", ")}</>
                    )}
                    {patient.addressZip && <><br />CEP: {patient.addressZip}</>}
                  </p>
                ) : (
                  <p className="text-sm italic text-muted-foreground">Não informado</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="owner-team-chat">
            <CardHeader>
              <CardTitle className="text-base">Conversa da equipe</CardTitle>
            </CardHeader>
            <CardContent>
              <PatientTeamChat patientId={Number(id)} />
            </CardContent>
          </Card>

          {/* Full care team — every professional linked to this patient, not just who assigned them */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Equipe médica</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {doctors.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum profissional vinculado.</p>
              ) : (
                <div className="space-y-3">
                  {doctors.map((d) => (
                    <div key={d.id} className="flex items-center gap-3">
                      <UserAvatar
                        name={d.name}
                        avatarUrl={d.avatarUrl}
                        size="sm"
                        colorClass="bg-blue-100 text-blue-600"
                      />
                      <div>
                        <p className="text-sm font-medium">{d.name}</p>
                        <p className="text-xs text-muted-foreground">{SPECIALTY_LABELS[d.specialty] ?? d.specialty}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Particular: {formatCurrency(d.consultationPrice)}
                          {d.acceptsInsurance && d.insurances && d.insurances.length > 0
                            ? ` · Convênios: ${d.insurances.map((i) => i.name).join(", ")}`
                            : d.acceptsInsurance
                              ? " · Aceita convênio"
                              : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {allDoctors.length > 0 && (
                <div className="flex items-center gap-2 pt-1">
                  <Select
                    disabled={isAssigning}
                    onValueChange={(value) => assignDoctor({ patientId: id, data: { doctorId: Number(value) } })}
                  >
                    <SelectTrigger className="h-8 text-sm w-56">
                      <SelectValue placeholder={isAssigning ? "Atribuindo…" : "Atribuir outro médico"} />
                    </SelectTrigger>
                    <SelectContent>
                      {allDoctors.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Token dialog */}
        <Dialog open={tokenOpen} onOpenChange={setTokenOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-primary" />
                Acesso ao app do paciente
              </DialogTitle>
              <DialogDescription>
                Envie este token para <strong>{patient.name}</strong> colar na tela de login
                do app móvel. Gerar um novo token invalida o anterior.
              </DialogDescription>
            </DialogHeader>
            {generateToken.isPending && !accessToken ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                Gerando token...
              </div>
            ) : accessToken ? (
              <div className="space-y-4">
                <div className="rounded-lg border bg-muted/50 p-3">
                  <div className="flex items-start gap-2">
                    <KeyRound className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    <code className="text-xs break-all text-foreground font-mono leading-relaxed">
                      {accessToken}
                    </code>
                  </div>
                </div>
                <Button className="w-full gap-2" onClick={handleCopy}>
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copiar token
                    </>
                  )}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Guarde este token em local seguro. Por segurança, ele não será exibido
                  novamente — caso necessário, gere um novo.
                </p>
              </div>
            ) : (
              <div className="py-6 text-center text-sm text-destructive">
                Não foi possível gerar o token. Tente novamente.
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog
          open={healthEditing}
          onOpenChange={(open) => {
            if (healthSaving) return;
            setHealthEditing(open);
            if (open) setHealthError("");
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Editar dados de saúde</DialogTitle>
              <DialogDescription>
                Atualize alergias, condições médicas e restrições alimentares do paciente.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="owner-patient-allergies">Alergias</Label>
                <Textarea
                  id="owner-patient-allergies"
                  value={healthForm.allergies}
                  onChange={(e) => setHealthForm((f) => ({ ...f, allergies: e.target.value, hasAllergies: Boolean(e.target.value.trim()) }))}
                  placeholder="Ex.: amendoim, lactose..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-patient-medical-conditions">Condições médicas</Label>
                <Textarea
                  id="owner-patient-medical-conditions"
                  value={healthForm.medicalConditions}
                  onChange={(e) => setHealthForm((f) => ({ ...f, medicalConditions: e.target.value }))}
                  placeholder="Ex.: hipertensão, hipotireoidismo..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-patient-dietary-restrictions">Restrições alimentares</Label>
                <Textarea
                  id="owner-patient-dietary-restrictions"
                  value={healthForm.dietaryRestrictions}
                  onChange={(e) => setHealthForm((f) => ({ ...f, dietaryRestrictions: e.target.value, hasDietaryRestrictions: Boolean(e.target.value.trim()) }))}
                  placeholder="Ex.: vegetariano, sem lactose..."
                />
              </div>
              {healthError && <p role="alert" className="text-sm text-destructive">{healthError}</p>}
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setHealthEditing(false)}
                  disabled={healthSaving}
                >
                  Cancelar
                </Button>
                <Button onClick={handleSaveHealth} disabled={healthSaving}>
                  {healthSaving ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <ReminderSettingsDialog
          open={reminderSettingsOpen}
          onOpenChange={setReminderSettingsOpen}
          patientName={patient.name}
          avatarUrl={patient.avatarUrl}
          reminderSettings={patient.reminderSettings}
        />
      </AppShell>
    );
  }

  const level = xp ? Math.floor(xp.totalXp / 500) + 1 : 1;
  const levelProgress = xp ? (xp.totalXp % 500) / 5 : 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back + header */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-4">
            <Link href="/patients">
              <a className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4" />
                Voltar para pacientes
              </a>
            </Link>
            {isOwner && (
              <Button variant="outline" size="sm" data-testid="button-owner-admin-view" onClick={() => setOwnerAdminView(true)}>
                Dados cadastrais e equipe
              </Button>
            )}
          </div>

          <div className="flex items-center gap-5">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setReminderSettingsOpen(true)}
                className="block rounded-full ring-4 ring-primary/10 focus:outline-none focus-visible:ring-ring"
                title="Ver lembretes do paciente"
              >
                <UserAvatar
                  name={patient.name}
                  avatarUrl={patient.avatarUrl}
                  size="xl"
                  colorClass="bg-primary/10 text-primary"
                />
              </button>
              <label
                htmlFor="patient-photo-doctor"
                title="Alterar foto"
                className={`absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow hover:opacity-90 ${patientPhotoSaving ? "opacity-50 pointer-events-none" : ""}`}
              >
                <Camera className="h-4 w-4" />
                <span className="sr-only">Foto (opcional)</span>
              </label>
              <input
                id="patient-photo-doctor"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={patientPhotoSaving}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  e.currentTarget.value = "";
                  handlePatientPhotoChange(f);
                }}
              />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-foreground">{patient.name}</h1>
                <PatientStatusTag patientId={patient.id} programStatus={patient.programStatus} />
                {(() => {
                  const days = daysUntilNextBirthday(patient.dateOfBirth);
                  if (days === null || days > 7) return null;
                  return (
                    <Badge
                      className={`gap-1 text-xs ${days === 0 ? "bg-pink-500 text-white hover:bg-pink-600" : "bg-pink-100 text-pink-700 hover:bg-pink-200"}`}
                      title={days === 0 ? "Aniversário hoje!" : days === 1 ? "Aniversário amanhã" : `Aniversário em ${days} dias`}
                    >
                      🎂 {days === 0 ? "Aniversário hoje!" : days === 1 ? "Amanhã" : `Em ${days} dias`}
                    </Badge>
                  );
                })()}
              </div>
              <p className="text-muted-foreground">{patient.email}</p>

              {/* Date of birth display / edit */}
              {dobEditing ? (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <DateInput
                    value={dobValue}
                    onValueChange={setDobValue}
                    className="h-7 text-xs w-36"
                    autoFocus
                  />
                  <Button
                    size="sm"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={handleSaveDob}
                    disabled={dobSaving}
                  >
                    {dobSaving ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    Salvar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => setDobEditing(false)}
                    disabled={dobSaving}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-1">
                  <Cake className="h-3.5 w-3.5 text-muted-foreground" />
                  {patient.dateOfBirth ? (
                    <span className="text-sm text-muted-foreground">
                      {format(new Date(patient.dateOfBirth + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })}
                      {" · "}
                      {(() => {
                        const dob = new Date(patient.dateOfBirth + "T12:00:00");
                        const today = new Date();
                        let age = today.getFullYear() - dob.getFullYear();
                        const m = today.getMonth() - dob.getMonth();
                        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
                        return `${age} anos`;
                      })()}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground italic">Nascimento não informado</span>
                  )}
                  {(me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
                    <button
                      type="button"
                      title="Editar data de nascimento"
                      className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                      onClick={() => {
                        setDobValue(patient.dateOfBirth ?? "");
                        setDobEditing(true);
                      }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Phone display / edit */}
              {phoneEditing ? (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <Input
                    type="tel"
                    value={phoneValue}
                    onChange={(e) => setPhoneValue(formatPhone(e.target.value))}
                    className="h-7 text-xs w-40"
                    placeholder="(11) 98765-4321"
                    inputMode="tel"
                    maxLength={15}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={handleSavePhone}
                    disabled={phoneSaving}
                  >
                    {phoneSaving ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    Salvar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => { setPhoneEditing(false); setPhoneError(null); }}
                    disabled={phoneSaving}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                  {phoneError && <p className="w-full text-xs text-destructive">{phoneError}</p>}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-1">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  {patient.phone ? (
                    <span className="text-sm text-muted-foreground">{patient.phone}</span>
                  ) : (
                    <span className="text-sm text-muted-foreground italic">Não informado</span>
                  )}
                  {(me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
                    <button
                      type="button"
                      title="Editar telefone"
                      className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                      onClick={() => {
                        setPhoneValue(formatPhone(patient.phone ?? ""));
                        setPhoneEditing(true);
                      }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Insurance display / edit */}
              {insuranceEditing ? (
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Input
                    value={insuranceNameValue}
                    onChange={(e) => setInsuranceNameValue(e.target.value)}
                    placeholder="Nome do convênio (opcional)"
                    maxLength={255}
                    className="h-7 text-xs w-40"
                  />
                  <Button
                    size="sm"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={handleSaveInsurance}
                    disabled={insuranceSaving}
                  >
                    {insuranceSaving ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    Salvar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => setInsuranceEditing(false)}
                    disabled={insuranceSaving}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-xs text-muted-foreground">Convênio:</span>
                  <span className="text-sm text-muted-foreground">
                    {patient.insuranceName || "Não informado"}
                  </span>
                  {(me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
                    <button
                      type="button"
                      title="Editar convênio"
                      className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                      onClick={() => {
                        setInsuranceNameValue(patient.insuranceName ?? "");
                        setInsuranceEditing(true);
                      }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-1">
                <Badge variant="secondary" className="text-primary gap-1">
                  <Zap className="h-3 w-3" />
                  {xp?.totalXp ?? 0} XP
                </Badge>
                <Badge variant="secondary" className="text-amber-600 gap-1">
                  <Trophy className="h-3 w-3" />
                  Nível {level}
                </Badge>
                {(summary?.currentStreak ?? 0) > 0 && (
                  <Badge variant="secondary" className="text-orange-500 gap-1">
                    <Flame className="h-3 w-3" />
                    {summary?.currentStreak} dias seguidos
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              {patient.isTemporaryPassword &&
                (me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
                  <div className="flex flex-col items-end gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={handleResendInvite}
                      disabled={inviteStatus === "sending"}
                    >
                      {inviteStatus === "sending" ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          Enviando…
                        </>
                      ) : inviteStatus === "sent" ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-600" />
                          <span className="text-emerald-600">Convite enviado!</span>
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4" />
                          Reenviar convite
                        </>
                      )}
                    </Button>
                    {inviteStatus === "error" && (
                      <p className="text-xs text-destructive">Falha ao enviar. Tente novamente.</p>
                    )}
                    <p className="text-xs text-muted-foreground">Senha temporária ainda ativa</p>
                  </div>
                )}
              {me?.role !== "profissional_saude" && (
                <Button variant="outline" className="gap-2" onClick={handleGenerateToken}>
                  <Smartphone className="h-4 w-4" />
                  Acesso ao app
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Dados pessoais (ficha de pré-cadastro) */}
        <Card data-testid="patient-personal-card">
          <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Dados Pessoais</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1" onClick={openPersonalEditing} data-testid="button-edit-personal">
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                ["Identidade de gênero", patient.gender],
                ["Estado civil", patient.maritalStatus],
                ...(patient.maritalStatus === "Casado(a)" ? [["Parceiro(a)", patient.partnerInfo]] : []),
                ["Cor da pele", patient.skinColor],
                ["Naturalidade", patient.birthplace],
                ["Grau de instrução", patient.educationLevel],
                ["Profissão", patient.profession],
                ["Indicação / onde nos localizou", patient.referralSource],
              ] as Array<[string, string | null | undefined]>).map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  {value ? <p className="text-sm">{value}</p> : <p className="text-sm italic text-muted-foreground">Não informado</p>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Dialog open={personalEditing} onOpenChange={(open) => { if (!personalSaving) setPersonalEditing(open); }}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Editar dados pessoais</DialogTitle>
              <DialogDescription>Informações da ficha de pré-cadastro do paciente.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="pf-gender">Identidade de gênero</Label>
                <select id="pf-gender" className={NATIVE_SELECT_CLASS} value={personalForm.gender} onChange={(e) => setPersonalForm((f) => ({ ...f, gender: e.target.value }))}>
                  <option value="">Selecione</option>
                  {GENDER_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pf-marital">Estado civil</Label>
                <select id="pf-marital" className={NATIVE_SELECT_CLASS} value={personalForm.maritalStatus} onChange={(e) => setPersonalForm((f) => ({ ...f, maritalStatus: e.target.value }))}>
                  <option value="">Selecione</option>
                  {MARITAL_STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              {personalForm.maritalStatus === "Casado(a)" && (
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="pf-partner">Nome completo e idade do parceiro(a)</Label>
                  <Input id="pf-partner" value={personalForm.partnerInfo} maxLength={200} onChange={(e) => setPersonalForm((f) => ({ ...f, partnerInfo: e.target.value }))} />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="pf-skin">Cor da pele</Label>
                <select id="pf-skin" className={NATIVE_SELECT_CLASS} value={personalForm.skinColor} onChange={(e) => setPersonalForm((f) => ({ ...f, skinColor: e.target.value }))}>
                  <option value="">Selecione</option>
                  {SKIN_COLOR_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pf-education">Grau de instrução</Label>
                <select id="pf-education" className={NATIVE_SELECT_CLASS} value={personalForm.educationLevel} onChange={(e) => setPersonalForm((f) => ({ ...f, educationLevel: e.target.value }))}>
                  <option value="">Selecione</option>
                  {EDUCATION_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pf-birthplace">Naturalidade</Label>
                <Input id="pf-birthplace" value={personalForm.birthplace} maxLength={120} onChange={(e) => setPersonalForm((f) => ({ ...f, birthplace: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pf-profession">Profissão</Label>
                <Input id="pf-profession" value={personalForm.profession} maxLength={120} onChange={(e) => setPersonalForm((f) => ({ ...f, profession: e.target.value }))} />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="pf-referral">Quem indicou ou onde nos localizou</Label>
                <Input id="pf-referral" value={personalForm.referralSource} maxLength={200} onChange={(e) => setPersonalForm((f) => ({ ...f, referralSource: e.target.value }))} />
              </div>
            </div>
            {personalError && <p role="alert" className="text-sm text-destructive">{personalError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPersonalEditing(false)} disabled={personalSaving}>Cancelar</Button>
              <Button onClick={handleSavePersonal} disabled={personalSaving}>{personalSaving ? "Salvando..." : "Salvar"}</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Documentos & Endereço — doctor view */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Documentos & Endereço</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">CPF</p>
                {cpfEditing ? (
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <Input
                      value={cpfValue}
                      onChange={(e) => setCpfValue(formatCpf(e.target.value))}
                      placeholder="000.000.000-00"
                      className="h-7 text-xs w-40"
                      inputMode="numeric"
                      maxLength={14}
                      autoFocus
                    />
                    <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={handleSaveCpf} disabled={cpfSaving}>
                      {cpfSaving ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-3 w-3" />}
                      Salvar
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setCpfEditing(false)} disabled={cpfSaving}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium">
                      {patient.cpf || <span className="italic text-muted-foreground">Não informado</span>}
                    </p>
                    <button
                      type="button"
                      title="Editar CPF"
                      className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                      onClick={() => { setCpfValue(formatCpf(patient.cpf ?? "")); setCpfEditing(true); }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">RG</p>
                {rgEditing ? (
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <Input
                      value={rgValue}
                      onChange={(e) => setRgValue(formatRg(e.target.value))}
                      placeholder="00.000.000-0"
                      className="h-7 text-xs w-40"
                      inputMode="numeric"
                      maxLength={12}
                      autoFocus
                    />
                    <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={handleSaveRg} disabled={rgSaving}>
                      {rgSaving ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-3 w-3" />}
                      Salvar
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setRgEditing(false)} disabled={rgSaving}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium">
                      {patient.rg || <span className="italic text-muted-foreground">Não informado</span>}
                    </p>
                    <button
                      type="button"
                      title="Editar RG"
                      className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                      onClick={() => { setRgValue(formatRg(patient.rg ?? "")); setRgEditing(true); }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Address block */}
            <div className="border-t pt-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium">Endereço</p>
                {!addressEditing && (
                  <button
                    type="button"
                    title="Editar endereço"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                    onClick={openAddressEditing}
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                )}
              </div>
              {addressEditing ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2 space-y-1">
                      <p className="text-xs text-muted-foreground">Logradouro</p>
                      <Input
                        value={addressForm.addressStreet}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressStreet: e.target.value }))}
                        placeholder="Rua das Flores"
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Número</p>
                      <Input
                        value={addressForm.addressNumber}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressNumber: e.target.value }))}
                        placeholder="123"
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Complemento</p>
                      <Input
                        value={addressForm.addressComplement}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressComplement: e.target.value }))}
                        placeholder="Apto 4"
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Bairro</p>
                      <Input
                        value={addressForm.addressNeighborhood}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressNeighborhood: e.target.value }))}
                        placeholder="Centro"
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2 space-y-1">
                      <p className="text-xs text-muted-foreground">Cidade</p>
                      <Input
                        value={addressForm.addressCity}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressCity: e.target.value }))}
                        placeholder="São Paulo"
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">UF</p>
                      <Input
                        value={addressForm.addressState}
                        onChange={(e) => setAddressForm((f) => ({ ...f, addressState: e.target.value }))}
                        placeholder="SP"
                        maxLength={2}
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">CEP</p>
                    <Input
                      value={addressForm.addressZip}
                      onChange={(e) => setAddressForm((f) => ({ ...f, addressZip: formatZipCode(e.target.value) }))}
                      placeholder="00000-000"
                      inputMode="numeric"
                      maxLength={9}
                      className="h-7 text-xs w-32"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="gap-1" onClick={handleSaveAddress} disabled={addressSaving}>
                      {addressSaving ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-3 w-3" />}
                      Salvar endereço
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setAddressEditing(false)} disabled={addressSaving}>
                      <X className="h-3 w-3" />
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (patient.addressStreet || patient.addressCity) ? (
                <p className="text-sm text-muted-foreground">
                  {[patient.addressStreet, patient.addressNumber, patient.addressComplement].filter(Boolean).join(", ")}
                  {(patient.addressNeighborhood || patient.addressCity) && (
                    <><br />{[patient.addressNeighborhood, patient.addressCity, patient.addressState].filter(Boolean).join(", ")}</>
                  )}
                  {patient.addressZip && <><br />CEP: {patient.addressZip}</>}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">Não informado</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Dados de Saúde */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Dados de Saúde</CardTitle>
              {!healthEditing && (
                <button
                  type="button"
                  title="Editar dados de saúde"
                  className="inline-flex items-center justify-center rounded-full p-1 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                  onClick={openHealthEditing}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {healthEditing ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Possui alergia?</Label>
                      <Switch
                        checked={healthForm.hasAllergies}
                        onCheckedChange={(checked) => setHealthForm((f) => ({ ...f, hasAllergies: checked }))}
                      />
                    </div>
                    {healthForm.hasAllergies && (
                      <Textarea
                        value={healthForm.allergies}
                        onChange={(e) => setHealthForm((f) => ({ ...f, allergies: e.target.value }))}
                        placeholder="Qual(is)? Ex.: amendoim, lactose..."
                        className="text-sm min-h-[70px]"
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Possui restrição alimentar?</Label>
                      <Switch
                        checked={healthForm.hasDietaryRestrictions}
                        onCheckedChange={(checked) => setHealthForm((f) => ({ ...f, hasDietaryRestrictions: checked }))}
                      />
                    </div>
                    {healthForm.hasDietaryRestrictions && (
                      <Textarea
                        value={healthForm.dietaryRestrictions}
                        onChange={(e) => setHealthForm((f) => ({ ...f, dietaryRestrictions: e.target.value }))}
                        placeholder="Qual(is)? Ex.: vegetariano, sem lactose, low carb..."
                        className="text-sm min-h-[70px]"
                      />
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Condições médicas</Label>
                    <Textarea
                      value={healthForm.medicalConditions}
                      onChange={(e) => setHealthForm((f) => ({ ...f, medicalConditions: e.target.value }))}
                      placeholder="Ex.: hipertensão, hipotireoidismo..."
                      className="text-sm min-h-[70px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Notas para psicólogo</Label>
                    <Textarea
                      value={healthForm.psychologyNotes}
                      onChange={(e) => setHealthForm((f) => ({ ...f, psychologyNotes: e.target.value }))}
                      placeholder="Opcional"
                      className="text-sm min-h-[70px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Notas para educador físico / atividade física</Label>
                    <Textarea
                      value={healthForm.physicalActivityNotes}
                      onChange={(e) => setHealthForm((f) => ({ ...f, physicalActivityNotes: e.target.value }))}
                      placeholder="Opcional"
                      className="text-sm min-h-[70px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Notas para endocrinologista</Label>
                    <Textarea
                      value={healthForm.endocrinologyNotes}
                      onChange={(e) => setHealthForm((f) => ({ ...f, endocrinologyNotes: e.target.value }))}
                      placeholder="Opcional"
                      className="text-sm min-h-[70px]"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {healthError && <p role="alert" className="text-sm text-destructive">{healthError}</p>}
                  <Button size="sm" className="gap-1" onClick={handleSaveHealth} disabled={healthSaving}>
                    {healthSaving ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    Salvar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setHealthEditing(false)}
                    disabled={healthSaving}
                  >
                    Cancelar
                  </Button>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Alergias</p>
                  <p className="text-sm font-medium">
                    {patient.hasAllergies ? (
                      patient.allergies || <span className="italic text-muted-foreground">Sim, sem detalhes informados</span>
                    ) : (
                      <span className="text-muted-foreground">Não</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Restrição alimentar</p>
                  <p className="text-sm font-medium">
                    {patient.hasDietaryRestrictions ? (
                      patient.dietaryRestrictions || <span className="italic text-muted-foreground">Sim, sem detalhes informados</span>
                    ) : (
                      <span className="text-muted-foreground">Não</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Notas para psicólogo</p>
                  <p className="text-sm font-medium whitespace-pre-wrap">
                    {patient.psychologyNotes || <span className="italic text-muted-foreground">Não informado</span>}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Notas para educador físico / atividade física</p>
                  <p className="text-sm font-medium whitespace-pre-wrap">
                    {patient.physicalActivityNotes || <span className="italic text-muted-foreground">Não informado</span>}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Notas para endocrinologista</p>
                  <p className="text-sm font-medium whitespace-pre-wrap">
                    {patient.endocrinologyNotes || <span className="italic text-muted-foreground">Não informado</span>}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: "Início",
              value: `${patient.startWeight} kg`,
              icon: Scale,
              color: "text-muted-foreground",
            },
            {
              label: "Atual",
              value: patient.currentWeight ? `${patient.currentWeight} kg` : "—",
              icon: Scale,
              color: "text-foreground",
            },
            {
              label: "Perdidos",
              value: summary ? `-${summary.weightLostKg.toFixed(1)} kg` : "—",
              icon: Target,
              color: "text-emerald-600",
            },
            {
              label: "Meta",
              value: patient.targetWeight ? `${patient.targetWeight} kg` : "—",
              icon: Target,
              color: "text-blue-600",
            },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="pt-5 pb-4">
                <s.icon className={`h-4 w-4 mb-2 ${s.color}`} />
                <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <WeightChart
          entries={weights}
          startWeight={patient.startWeight}
          targetWeight={patient.targetWeight}
          goalLines={weightGoalLines}
        />

        {/* XP Progress bar */}
        {xp && (
          <Card className="bg-primary text-white border-0">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  <span className="font-bold">Nível {level}</span>
                </div>
                <span className="text-sm text-white/70">{xp.totalXp} / {level * 500} XP</span>
              </div>
              <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${levelProgress}%` }}
                />
              </div>
              <p className="text-xs text-white/60 mt-2">
                {500 - (xp.totalXp % 500)} XP para o próximo nível
              </p>
            </CardContent>
          </Card>
        )}

        {/* Nutrition goals quick summary */}
        <NutritionGoalsChips goals={nutritionGoals}>
          {(me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
            <button
              type="button"
              title="Editar metas nutricionais"
              className="inline-flex items-center justify-center rounded-full p-1 text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
              onClick={() => {
                setNutritionOpen(true);
                setTimeout(() => {
                  nutritionCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 50);
              }}
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
        </NutritionGoalsChips>

        {/* AI Summary Card */}
        <Card>
          <CardHeader className="pb-3">
            <button
              type="button"
              className="flex w-full items-center justify-between text-left"
              onClick={() => setAiSummaryOpen((o) => !o)}
            >
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">Resumo com IA</CardTitle>
              </div>
              {aiSummaryOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
          </CardHeader>

          {aiSummaryOpen && (
            <CardContent className="space-y-4 pt-0">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">Data inicial (opcional)</Label>
                  <DateInput
                    value={aiStartDate}
                    onValueChange={setAiStartDate}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">Data final (opcional)</Label>
                  <DateInput
                    value={aiEndDate}
                    onValueChange={setAiEndDate}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={handleGenerateAiSummary}
                    disabled={generateSummary.isPending}
                    className="gap-2 h-9 whitespace-nowrap"
                  >
                    {generateSummary.isPending ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Gerando…
                      </>
                    ) : (
                      <>
                        <Brain className="h-4 w-4" />
                        Gerar Resumo
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {!aiStartDate && !aiEndDate && (
                <p className="text-xs text-muted-foreground">
                  Sem datas definidas, o resumo cobrirá todo o histórico do paciente.
                </p>
              )}

              {aiError && (
                <p className="text-sm text-destructive">{aiError}</p>
              )}

              {aiSummaryText && (
                <div className="rounded-lg border bg-muted/40 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Resumo gerado pela IA
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1.5 text-xs"
                        onClick={() => navigator.clipboard.writeText(aiSummaryText)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1.5 text-xs"
                        onClick={() =>
                          exportSummaryPdf({
                            patientName: patient?.name ?? "paciente",
                            summaryText: aiSummaryText,
                            generatedAt: new Date(),
                            startDate: aiStartDate || undefined,
                            endDate: aiEndDate || undefined,
                          })
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        Exportar PDF
                      </Button>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                    {aiSummaryText}
                  </p>
                </div>
              )}
            </CardContent>
          )}
        </Card>

        {/* AI Summary History Card */}
        <Card>
          <CardHeader className="pb-3">
            <button
              type="button"
              className="flex w-full items-center justify-between text-left"
              onClick={() => setHistoryOpen((o) => !o)}
            >
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-base">Histórico de resumos</CardTitle>
                {aiSummaryHistory.length > 0 && (
                  <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {aiSummaryHistory.length}
                  </span>
                )}
              </div>
              {historyOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
          </CardHeader>

          {historyOpen && (
            <CardContent className="space-y-3 pt-0">
              {aiSummaryHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhum resumo salvo ainda. Gere um resumo com IA para começar o histórico.
                </p>
              ) : (
                aiSummaryHistory.map((entry) => {
                  const isExpanded = expandedHistoryIds.has(entry.id);
                  const periodLabel =
                    entry.startDate || entry.endDate
                      ? `${entry.startDate ?? "início"} → ${entry.endDate ?? "hoje"}`
                      : "Histórico completo";
                  const createdAt = new Date(entry.createdAt);
                  return (
                    <div key={entry.id} className="rounded-lg border bg-muted/30">
                      <button
                        type="button"
                        className="flex w-full items-start justify-between gap-3 p-3 text-left"
                        onClick={() => toggleHistoryEntry(entry.id)}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {format(createdAt, "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Período: {periodLabel}
                          </p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
                        )}
                      </button>
                      {isExpanded && (
                        <div className="border-t px-3 pb-3 pt-2 space-y-2">
                          <SummaryPhotos
                            patientId={id}
                            startDate={entry.startDate}
                            endDate={entry.endDate}
                            onPhotoClick={setLightboxUrl}
                          />
                          <div className="flex justify-between gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1.5 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setDeletingSummaryId(entry.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Excluir
                            </Button>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1.5 text-xs"
                                onClick={() => navigator.clipboard.writeText(entry.summaryText)}
                              >
                                <Copy className="h-3.5 w-3.5" />
                                Copiar
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1.5 text-xs"
                                onClick={() =>
                                  exportSummaryPdf({
                                    patientName: patient?.name ?? "paciente",
                                    summaryText: entry.summaryText,
                                    generatedAt: new Date(entry.createdAt),
                                    startDate: entry.startDate ?? undefined,
                                    endDate: entry.endDate ?? undefined,
                                  })
                                }
                              >
                                <Download className="h-3.5 w-3.5" />
                                Exportar PDF
                              </Button>
                            </div>
                          </div>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                            {entry.summaryText}
                          </p>
                          <div className="pt-1 border-t">
                            {editingNotesId === entry.id ? (
                              <div className="space-y-2">
                                <Label className="text-xs text-muted-foreground">Anotações clínicas</Label>
                                <Textarea
                                  className="text-sm min-h-[80px]"
                                  placeholder="Adicione observações clínicas sobre este resumo..."
                                  value={editingNotesText}
                                  onChange={(e) => setEditingNotesText(e.target.value)}
                                />
                                <div className="flex gap-2 justify-end">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 text-xs"
                                    onClick={() => setEditingNotesId(null)}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="h-7 text-xs"
                                    disabled={updateAiSummaryNotes.isPending}
                                    onClick={() => {
                                      updateAiSummaryNotes.mutate(
                                        { patientId: id, summaryId: entry.id, data: { doctorNotes: editingNotesText || null } },
                                        { onSuccess: () => { refetchAiHistory(); setEditingNotesId(null); } }
                                      );
                                    }}
                                  >
                                    Salvar
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                {entry.doctorNotes ? (
                                  <div className="space-y-1">
                                    <p className="text-xs font-medium text-muted-foreground">Anotações clínicas</p>
                                    <p className="text-sm text-foreground whitespace-pre-wrap">{entry.doctorNotes}</p>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 text-xs px-2 text-muted-foreground"
                                      onClick={() => { setEditingNotesId(entry.id); setEditingNotesText(entry.doctorNotes ?? ""); }}
                                    >
                                      Editar anotação
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1.5 text-xs text-muted-foreground"
                                    onClick={() => { setEditingNotesId(entry.id); setEditingNotesText(""); }}
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Adicionar anotação clínica
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          )}
        </Card>

        {/* Metas — visible to clinic_owner and profissional_saude */}
        {(me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
          <GoalsSection patientId={id} />
        )}

        {/* Metas Nutricionais — visible to clinic_owner and profissional_saude */}
        {(me?.role === "clinic_owner" || me?.role === "profissional_saude") && (
          <Card ref={nutritionCardRef}>
            <CardHeader className="pb-3">
              <button
                type="button"
                className="flex w-full items-center justify-between text-left"
                onClick={() => setNutritionOpen((o) => !o)}
              >
                <div className="flex items-center gap-2">
                  <Utensils className="h-5 w-5 text-primary" />
                  <CardTitle className="text-base">Metas Nutricionais</CardTitle>
                  {nutritionGoals?.dailyCalorieGoal != null && (
                    <Badge variant="secondary" className="text-xs">
                      {nutritionGoals.dailyCalorieGoal} kcal/dia
                    </Badge>
                  )}
                </div>
                {nutritionOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
            </CardHeader>

            {nutritionOpen && (
              <CardContent className="space-y-4 pt-0">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Meta calórica (kcal/dia)</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Ex: 1800"
                      value={nutritionForm.dailyCalorieGoal}
                      onChange={(e) => setNutritionForm((f) => ({ ...f, dailyCalorieGoal: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Proteínas (g/dia)</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Ex: 120"
                      value={nutritionForm.proteinGoalG}
                      onChange={(e) => setNutritionForm((f) => ({ ...f, proteinGoalG: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Carboidratos (g/dia)</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Ex: 200"
                      value={nutritionForm.carbGoalG}
                      onChange={(e) => setNutritionForm((f) => ({ ...f, carbGoalG: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Gorduras (g/dia)</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Ex: 60"
                      value={nutritionForm.fatGoalG}
                      onChange={(e) => setNutritionForm((f) => ({ ...f, fatGoalG: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Refeições por dia</Label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    placeholder="Ex: 5"
                    className="max-w-[120px]"
                    value={nutritionForm.mealsPerDay}
                    onChange={(e) => setNutritionForm((f) => ({ ...f, mealsPerDay: e.target.value }))}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Restrições alimentares</Label>
                  <Textarea
                    placeholder="Ex: Sem glúten, intolerância à lactose..."
                    className="text-sm min-h-[60px]"
                    value={nutritionForm.dietaryRestrictions}
                    onChange={(e) => setNutritionForm((f) => ({ ...f, dietaryRestrictions: e.target.value }))}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Observações nutricionais</Label>
                  <Textarea
                    placeholder="Orientações gerais de alimentação para este paciente..."
                    className="text-sm min-h-[80px]"
                    value={nutritionForm.nutritionNotes}
                    onChange={(e) => setNutritionForm((f) => ({ ...f, nutritionNotes: e.target.value }))}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleSaveNutritionGoals}
                    disabled={nutritionSaving}
                    className="gap-2"
                  >
                    {nutritionSaving ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Salvando…
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Salvar metas
                      </>
                    )}
                  </Button>
                  {nutritionStatus === "saved" && (
                    <p className="text-sm text-emerald-600 font-medium">Metas salvas com sucesso!</p>
                  )}
                  {nutritionStatus === "error" && (
                    <p className="text-sm text-destructive">Erro ao salvar. Tente novamente.</p>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
        )}

        <Tabs defaultValue="checkins">
          <TabsList className="w-full flex-wrap h-auto">
            <TabsTrigger value="checkins" className="flex-1">Check-ins</TabsTrigger>
            <TabsTrigger value="progress" className="flex-1">Progresso</TabsTrigger>
            <TabsTrigger value="sabotage" className="flex-1">Sabotagem</TabsTrigger>
            {isStaff && <TabsTrigger value="crm" className="flex-1">CRM</TabsTrigger>}
            <TabsTrigger value="team" className="flex-1">Equipe</TabsTrigger>
            <TabsTrigger value="team-chat" className="flex-1" data-testid="tab-team-chat">Conversa</TabsTrigger>
            <TabsTrigger value="materials" className="flex-1">Materiais</TabsTrigger>
            {isOwner && <TabsTrigger value="contracts" className="flex-1">Contratos</TabsTrigger>}
            {isOwner && <TabsTrigger value="programs" className="flex-1">Programas</TabsTrigger>}
            <TabsTrigger value="forms" className="flex-1">Questionários</TabsTrigger>
          </TabsList>

          <TabsContent value="checkins" className="space-y-3 mt-4">
            <CheckInsChart checkIns={checkIns} />
            {checkIns.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  Nenhum check-in registrado ainda.
                </CardContent>
              </Card>
            ) : (
              checkIns.map((ci) => (
                <Card key={ci.id}>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-foreground mb-2">
                          {format(new Date(ci.date + "T12:00:00"), "EEEE, dd/MM/yyyy", { locale: ptBR })}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <CheckInBadge done={!!ci.didExercise} label="Exercício" icon={Dumbbell} />
                          <CheckInBadge done={!!ci.drankWater} label="Água" icon={Droplets} />
                          <CheckInBadge done={!!ci.ateWell} label="Alimentação" icon={Salad} />
                        </div>
                        {ci.note && (
                          <p className="text-xs text-muted-foreground mt-2 italic">"{ci.note}"</p>
                        )}
                        {ci.exerciseDescription && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {ci.exerciseDescription}
                          </p>
                        )}
                        {(ci.foodCalorieEstimate != null || ci.exerciseCalorieEstimate != null) && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {ci.foodCalorieEstimate != null && (
                              <Badge variant="outline" className="text-xs text-amber-600 border-amber-200">
                                Est. refeição: ~{ci.foodCalorieEstimate} kcal
                              </Badge>
                            )}
                            {ci.exerciseCalorieEstimate != null && (
                              <Badge variant="outline" className="text-xs text-orange-600 border-orange-200">
                                Est. gasto: ~{ci.exerciseCalorieEstimate} kcal
                              </Badge>
                            )}
                          </div>
                        )}
                        {(ci.photoUrl || ci.foodPhotoUrl || ci.exercisePhotoUrl) && (
                          <div className="flex flex-wrap gap-3 mt-3">
                            {ci.photoUrl && (
                              <CheckInPhoto label="Foto do dia" objectPath={ci.photoUrl} />
                            )}
                            {ci.foodPhotoUrl && (
                              <CheckInPhoto label="Refeição" objectPath={ci.foodPhotoUrl} />
                            )}
                            {ci.exercisePhotoUrl && (
                              <CheckInPhoto label="Exercício" objectPath={ci.exercisePhotoUrl} />
                            )}
                          </div>
                        )}
                      </div>
                      {(ci.xpEarned ?? 0) > 0 && (
                        <Badge variant="secondary" className="text-primary gap-1 shrink-0">
                          <Zap className="h-3 w-3" />
                          +{ci.xpEarned} XP
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="progress" className="flex flex-col gap-8 mt-4">
            <div className="flex flex-wrap items-end gap-3" data-testid="progress-filter">
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground whitespace-nowrap">De</Label>
                <DateInput className="h-8 text-xs w-36" value={waterDateFrom} onValueChange={setProgressFrom} />
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground whitespace-nowrap">Até</Label>
                <DateInput className="h-8 text-xs w-36" value={waterDateTo} onValueChange={setProgressTo} />
              </div>
              {(waterDateFrom || waterDateTo) && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs gap-1"
                  onClick={() => { setProgressFrom(""); setProgressTo(""); }}
                >
                  <X className="h-3 w-3" />
                  Limpar
                </Button>
              )}
              <span className="text-xs text-muted-foreground">Filtro aplicado a todos os gráficos de progresso</span>
            </div>
            <div className="space-y-4">
              <WeightChart
                entries={progressWeights}
                startWeight={patient.startWeight}
                targetWeight={patient.targetWeight}
                goalLines={weightGoalLines}
              />

              {progressWeights.length > 0 && (
                <details className="rounded-lg border bg-card px-4 py-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Registros de peso ({progressWeights.length})
                  </summary>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    {progressWeights.slice(0, 10).map((w) => (
                      <Card key={w.id}>
                        <CardContent className="py-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm text-muted-foreground">{formatDate(w.date)}</p>
                            <p className="font-semibold text-foreground">{Number(w.weightKg).toFixed(1)} kg</p>
                          </div>
                          {w.photoUrl && (
                            <div className="mt-3">
                              <CheckInPhoto label="Foto" objectPath={w.photoUrl} />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </details>
              )}
            </div>

            <div className="space-y-3">
            {loadingWater ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (() => {
              const byDate = waterEntries.reduce<Record<string, number>>((acc, e) => {
                acc[e.date] = (acc[e.date] ?? 0) + e.amountMl;
                return acc;
              }, {});
              const days = Object.entries(byDate).sort((a, b) => b[0].localeCompare(a[0]));
              if (days.length === 0) {
                return (
                  <Card>
                    <CardContent className="py-10 text-center text-muted-foreground">
                      Nenhum registro de água encontrado.
                    </CardContent>
                  </Card>
                );
              }
              return (
                <>
                <WaterChart entries={waterEntries} goalMl={waterGoal.value} goalLabel={waterGoal.label} />
                <details className="rounded-lg border bg-card px-4 py-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Registros de água ({days.length})
                  </summary>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {days.map(([date, totalMl]) => {
                    const displayLiters = totalMl >= 1000;
                    const displayValue = displayLiters
                      ? `${(totalMl / 1000).toFixed(2).replace(/\.?0+$/, "")} L`
                      : `${totalMl} ml`;
                    return (
                      <Card key={date}>
                        <CardContent className="py-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Droplets className="h-4 w-4 text-blue-500 shrink-0" />
                              <p className="text-sm text-muted-foreground">
                                {formatDate(date)}
                              </p>
                            </div>
                            <p className="font-semibold text-foreground">{displayValue}</p>
                          </div>
                          <div className="mt-2">
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-400 transition-all"
                                style={{ width: `${Math.min(100, (totalMl / waterGoal.value) * 100)}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {Math.round((totalMl / waterGoal.value) * 100)}% da meta diária de {(waterGoal.value / 1000).toFixed(2).replace(/\.?0+$/, "")} L
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
                </details>
                </>
              );
            })()}
          </div>

          <div className="space-y-3 order-last">
            {loadingExercise ? (
              <div className="space-y-2">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : exerciseEntries.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  Nenhum registro de exercício encontrado.
                </CardContent>
              </Card>
            ) : (
              <>
              <ExerciseChart entries={exerciseEntries} />
              <details className="rounded-lg border bg-card px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Registros de exercício ({exerciseEntries.length})
                </summary>
              <div className="mt-3 space-y-3">
              {[...exerciseEntries]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((e) => (
                  <Card key={e.id}>
                    <CardContent className="py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50">
                            <Dumbbell className="h-4 w-4 text-orange-500" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-1">
                              {format(new Date(e.date + "T12:00:00"), "EEEE, dd/MM/yyyy", { locale: ptBR })}
                            </p>
                            <p className="text-sm font-medium text-foreground leading-snug">{e.description}</p>
                            <div className="flex flex-wrap gap-2 mt-2">
                              {e.durationMin != null && (
                                <Badge variant="secondary" className="text-xs gap-1">
                                  <Target className="h-3 w-3" />
                                  {e.durationMin} min
                                </Badge>
                              )}
                              {e.calorieEstimate != null && (
                                <Badge variant="outline" className="text-xs text-orange-600 border-orange-200 gap-1">
                                  <Flame className="h-3 w-3" />
                                  ~{e.calorieEstimate} kcal gastas (IA)
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        {e.photoUrl && (
                          <CheckInPhoto label="Foto do exercício" objectPath={e.photoUrl} />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              </details>
              </>
            )}
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-blue-500" />
                  Hidratação — últimos 30 dias (ml/dia)
                  <span className="ml-auto"><TrendBadge t={waterTrend} label="vs. 7 dias anteriores" /></span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {waterEntries.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nenhum registro de água nos últimos 30 dias.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={waterChartData}>
                      <defs>
                        <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(210 80% 56%)" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="hsl(210 80% 56%)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(210 20% 92%)" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={4} />
                      <YAxis tick={{ fontSize: 11 }} unit=" ml" />
                      <Tooltip
                        contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                        formatter={(v: unknown) => [`${v} ml`, "Água"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="ml"
                        stroke="hsl(210 80% 56%)"
                        strokeWidth={2}
                        fill="url(#waterGrad)"
                        dot={{ r: 2, fill: "hsl(210 80% 56%)" }}
                      />
                      <ReferenceLine
                        y={waterGoal.value}
                        stroke="hsl(221 83% 53%)"
                        strokeDasharray="5 4"
                        label={{ value: `Meta ${waterGoal.value} ml`, position: "insideTopRight", fontSize: 11, fill: "hsl(221 83% 53%)" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">{waterGoal.label}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Dumbbell className="h-4 w-4 text-orange-500" />
                  Exercícios — treinos por semana
                  <span className="ml-auto"><TrendBadge t={workoutsTrend} label="vs. semana anterior" /></span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {exerciseEntries.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nenhum exercício registrado nos últimos 30 dias.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={exerciseChartData} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(30 20% 92%)" />
                      <XAxis dataKey="semana" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} domain={[0, (m: number) => Math.max(m, workoutsGoal.value + 1)]} />
                      <Tooltip
                        contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                        formatter={(v: unknown) => [`${v}`, "Treinos"]}
                      />
                      <Bar
                        dataKey="treinos"
                        fill="hsl(25 95% 53%)"
                        radius={[4, 4, 0, 0]}
                      />
                      <ReferenceLine
                        y={workoutsGoal.value}
                        stroke="hsl(221 83% 53%)"
                        strokeDasharray="5 4"
                        label={{ value: `Meta ${workoutsGoal.value}x`, position: "insideTopRight", fontSize: 11, fill: "hsl(221 83% 53%)" }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">{workoutsGoal.label}</p>
              </CardContent>
            </Card>
          </div>
          </TabsContent>

          <TabsContent value="sabotage" className="space-y-3 mt-4">
            {sabotages.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  Nenhuma nota de sabotagem registrada.
                </CardContent>
              </Card>
            ) : (
              sabotages.map((s) => (
                <Card key={s.id} className="border-orange-200">
                  <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-foreground">{s.reason}</p>
                        {s.whatHappened && (
                          <p className="text-xs text-muted-foreground mt-1">{s.whatHappened}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          {formatDate(s.date)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          {isStaff && (
            <TabsContent value="crm" className="space-y-3 mt-4">
              <Card>
                <CardContent className="py-4 space-y-3">
                  <Label htmlFor="new-note">Nova nota</Label>
                  <Textarea
                    id="new-note"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder="Registre uma observação sobre este paciente..."
                    rows={3}
                  />
                  <NoteAttachmentsEditor value={newNoteAttachments} onChange={setNewNoteAttachments} />
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                      <Switch
                        checked={newNotePrivate}
                        onCheckedChange={setNewNotePrivate}
                        data-testid="switch-note-private"
                      />
                      <Lock className="h-3.5 w-3.5" />
                      Privada (só eu vejo)
                    </label>
                    <Button
                      size="sm"
                      className="gap-2"
                      disabled={!newNoteText.trim() || createNoteMutation.isPending}
                      onClick={() =>
                        createNoteMutation.mutate({
                          data: { patientId: id, text: newNoteText.trim(), isPrivate: newNotePrivate, attachments: newNoteAttachments },
                        })
                      }
                    >
                      <Plus className="h-4 w-4" />
                      {createNoteMutation.isPending ? "Salvando..." : "Adicionar nota"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {loadingPatientNotes ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
                </div>
              ) : patientNotes.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-muted-foreground">
                    Nenhuma nota de CRM registrada ainda.
                  </CardContent>
                </Card>
              ) : (
                patientNotes.map((note) => (
                  <Card key={note.id}>
                    <CardContent className="py-4">
                      {editingNoteId === note.id ? (
                        <div className="space-y-2">
                          <Textarea
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            rows={3}
                          />
                          <NoteAttachmentsEditor value={editingNoteAttachments} onChange={setEditingNoteAttachments} />
                          <div className="flex justify-end gap-2">
                            {note.authorUserId === me?.id && (
                              <label className="mr-auto flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                                <Switch checked={editingNotePrivate} onCheckedChange={setEditingNotePrivate} />
                                <Lock className="h-3.5 w-3.5" />
                                Privada
                              </label>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingNoteId(null);
                                setEditingNoteText("");
                              }}
                            >
                              Cancelar
                            </Button>
                            <Button
                              size="sm"
                              disabled={!editingNoteText.trim() || updateNoteMutation.isPending}
                              onClick={() =>
                                updateNoteMutation.mutate({
                                  noteId: note.id,
                                  data: {
                                    text: editingNoteText.trim(),
                                    attachments: editingNoteAttachments,
                                    ...(note.authorUserId === me?.id ? { isPrivate: editingNotePrivate } : {}),
                                  },
                                })
                              }
                            >
                              {updateNoteMutation.isPending ? "Salvando..." : "Salvar"}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-foreground whitespace-pre-wrap">
                              {note.isPrivate && (
                                <Badge variant="outline" className="mr-2 gap-1 border-amber-400 bg-amber-50 text-amber-800" data-testid="badge-note-private">
                                  <Lock className="h-3 w-3" />
                                  Privada
                                </Badge>
                              )}
                              {note.text}
                            </div>
                            <NoteAttachmentsView attachments={note.attachments} />
                            <p className="text-xs text-muted-foreground mt-2">
                              {note.authorName}
                              {" "}({NOTE_AUTHOR_ROLE_LABELS[note.authorRole] ?? note.authorRole}){" "}
                              &middot;{" "}
                              {format(new Date(note.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                              {note.updatedAt !== note.createdAt && " (editado)"}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingNoteId(note.id);
                                setEditingNoteText(note.text);
                                setEditingNoteAttachments(note.attachments ?? []);
                                setEditingNotePrivate(!!note.isPrivate);
                              }}
                              title="Editar nota"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => deleteNoteMutation.mutate({ noteId: note.id })}
                              title="Apagar nota"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>
          )}

          <TabsContent value="team" className="space-y-3 mt-4">
            <p className="text-sm text-muted-foreground">
              Todos os profissionais vinculados a este paciente
            </p>
            {doctors.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  Nenhum profissional vinculado.
                </CardContent>
              </Card>
            ) : (
              doctors.map((d) => (
                <Card
                  key={d.id}
                  className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => setViewingDoctor(d)}
                  data-testid={`team-member-${d.id}`}
                >
                  <CardContent className="py-4">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        name={d.name}
                        avatarUrl={d.avatarUrl}
                        size="sm"
                        colorClass="bg-blue-100 text-blue-600"
                      />
                      <div>
                        <p className="text-sm font-medium">{d.name}</p>
                        <p className="text-xs text-muted-foreground">{SPECIALTY_LABELS[d.specialty] ?? d.specialty}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
            <Dialog open={!!viewingDoctor} onOpenChange={(o) => !o && setViewingDoctor(null)}>
              <DialogContent>
                <DialogHeader>
                  <div className="flex items-center gap-4">
                    {viewingDoctor && (
                      <UserAvatar
                        name={viewingDoctor.name}
                        avatarUrl={viewingDoctor.avatarUrl}
                        size="lg"
                        colorClass="bg-blue-100 text-blue-600"
                      />
                    )}
                    <div className="space-y-1 text-left">
                      <DialogTitle>{viewingDoctor?.name}</DialogTitle>
                      <DialogDescription>
                        {viewingDoctor ? SPECIALTY_LABELS[viewingDoctor.specialty] ?? viewingDoctor.specialty : ""}
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>
                {viewingDoctor && (
                  <div className="space-y-3 text-sm">
                    <p>
                      <span className="text-muted-foreground">E-mail: </span>
                      {viewingDoctor.email || "não cadastrado"}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Telefone: </span>
                      {viewingDoctor.phone || "não cadastrado"}
                    </p>
                  </div>
                )}
              </DialogContent>
            </Dialog>
            {isOwner && allDoctors.length > 0 && (
              <Select
                disabled={isAssigning}
                onValueChange={(value) => assignDoctor({ patientId: id, data: { doctorId: Number(value) } })}
              >
                <SelectTrigger className="h-8 text-sm w-56">
                  <SelectValue placeholder={isAssigning ? "Atribuindo…" : "Atribuir outro médico"} />
                </SelectTrigger>
                <SelectContent>
                  {allDoctors.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </TabsContent>

          <TabsContent value="team-chat" className="mt-4">
            <PatientTeamChat patientId={Number(id)} />
          </TabsContent>

          <TabsContent value="forms" className="mt-4">
            <FormsTabContent patientId={Number(id)} />
          </TabsContent>

          <TabsContent value="materials" className="space-y-3 mt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {materials.length} {materials.length === 1 ? "material enviado" : "materiais enviados"}
              </p>
              <Button size="sm" onClick={() => { setMaterialOpen(true); setMatError(""); }} className="gap-2">
                <Plus className="h-4 w-4" />
                Enviar material
              </Button>
            </div>

            {materials.length === 0 ? (
              <Card>
                <CardContent className="py-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
                  <FolderOpen className="h-10 w-10 opacity-30" />
                  <div>
                    <p className="font-medium text-foreground">Nenhum material enviado</p>
                    <p className="text-sm mt-1">Envie vídeos, PDFs, receitas ou cardápios para este paciente.</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              materials.map((mat) => <MaterialCard key={mat.id} mat={mat} onDelete={handleDeleteMaterial} />)
            )}
          </TabsContent>

          {isOwner && (
            <TabsContent value="contracts" className="space-y-3 mt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {contracts.length} {contracts.length === 1 ? "contrato" : "contratos"}
                </p>
                <Button size="sm" onClick={() => { setContractOpen(true); resetContractForm(); }} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Novo contrato
                </Button>
              </div>

              {contracts.length === 0 ? (
                <Card>
                  <CardContent className="py-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
                    <FileText className="h-10 w-10 opacity-30" />
                    <div>
                      <p className="font-medium text-foreground">Nenhum contrato</p>
                      <p className="text-sm mt-1">Crie contratos para este paciente assinar pelo app.</p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                contracts.map((c) => (
                  <Card key={c.id}>
                    <CardContent className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant={c.status === "signed" ? "default" : "secondary"} className={c.status === "signed" ? "bg-green-100 text-green-700 border-green-200" : ""}>
                              {c.status === "signed" ? "Assinado" : "Pendente de assinatura"}
                            </Badge>
                          </div>
                          <p className="text-sm font-medium leading-snug">{c.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {c.periodStart} — {c.periodEnd} · {(c.totalValueCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </p>
                          {c.status === "signed" && c.signedAt && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Assinado em {formatDate(c.signedAt)}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {c.status === "signed" && c.signatureImageUrl && (
                            <Button size="icon" variant="ghost" className="h-8 w-8" asChild title="Ver assinatura">
                              <StorageLink href={c.signatureImageUrl} target="_blank" rel="noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </StorageLink>
                            </Button>
                          )}
                          {c.status !== "signed" && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => handleDeleteContract(c.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {c.status === "signed" && c.signatureImageUrl && (
                        <div className="mt-3 border-t pt-3">
                          <p className="text-xs text-muted-foreground mb-2">Assinatura:</p>
                          <StorageImage
                            src={c.signatureImageUrl}
                            alt="Assinatura do paciente"
                            className="h-20 max-w-xs border rounded-md object-contain bg-white"
                            fallback={null}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>
          )}

          {isOwner && (
            <TabsContent value="programs" className="space-y-3 mt-4">
              <ProgramsTabContent patientId={id} />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Contract creation dialog */}
      <Dialog open={contractOpen} onOpenChange={(o) => { setContractOpen(o); if (!o) resetContractForm(); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo contrato</DialogTitle>
            <DialogDescription>Preencha os dados e os termos. O paciente assinará pelo app móvel.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input placeholder="Ex: Contrato de prestação de serviços" value={contractTitle} onChange={(e) => setContractTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Início do período</Label>
                <DateInput value={contractPeriodStart} onValueChange={setContractPeriodStart} />
              </div>
              <div className="space-y-1.5">
                <Label>Fim do período</Label>
                <DateInput value={contractPeriodEnd} onValueChange={setContractPeriodEnd} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Valor total (R$)</Label>
              <Input type="number" min="0" step="0.01" placeholder="0,00" value={contractValue} onChange={(e) => setContractValue(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Termos e condições</Label>
              <Textarea placeholder="Descreva os termos do contrato..." value={contractTerms} onChange={(e) => setContractTerms(e.target.value)} rows={6} />
            </div>
            {contractError && <p className="text-sm text-destructive">{contractError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setContractOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreateContract} disabled={contractSaving} className="gap-2">
                {contractSaving ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <Plus className="h-4 w-4" />}
                {contractSaving ? "Criando…" : "Criar contrato"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Material send dialog */}
      <Dialog open={materialOpen} onOpenChange={(o) => { setMaterialOpen(o); if (!o) { setMatError(""); setMatFile(null); setMatUrl(""); setMatTitle(""); setMatDesc(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enviar material ao paciente</DialogTitle>
            <DialogDescription>Escolha o tipo, dê um título e anexe um arquivo ou URL.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={matType} onValueChange={(v) => { setMatType(v as typeof matType); setMatUrl(""); setMatFile(null); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pdf"><span className="flex items-center gap-2"><FileText className="h-4 w-4 text-blue-500" />PDF / Documento</span></SelectItem>
                  <SelectItem value="video"><span className="flex items-center gap-2"><Video className="h-4 w-4 text-red-500" />Vídeo (URL)</span></SelectItem>
                  <SelectItem value="prescription"><span className="flex items-center gap-2"><Clipboard className="h-4 w-4 text-purple-500" />Receita médica</span></SelectItem>
                  <SelectItem value="meal_plan"><span className="flex items-center gap-2"><List className="h-4 w-4 text-amber-500" />Cardápio</span></SelectItem>
                  <SelectItem value="other"><span className="flex items-center gap-2"><Paperclip className="h-4 w-4 text-gray-500" />Outro</span></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input placeholder="Ex: Cardápio semana 1" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição <span className="text-muted-foreground">(opcional)</span></Label>
              <Textarea placeholder="Instruções ou observações..." value={matDesc} onChange={(e) => setMatDesc(e.target.value)} rows={2} />
            </div>
            {isVideoType ? (
              <div className="space-y-1.5">
                <Label>URL do vídeo</Label>
                <Input placeholder="https://youtube.com/..." value={matUrl} onChange={(e) => setMatUrl(e.target.value)} />
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Arquivo ou URL</Label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-4 w-4" />
                    {matFile ? matFile.name.slice(0, 22) + (matFile.name.length > 22 ? "…" : "") : "Selecionar arquivo"}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => { setMatFile(e.target.files?.[0] ?? null); setMatUrl(""); }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">ou</p>
                <Input placeholder="https://... (URL pública)" value={matUrl} onChange={(e) => { setMatUrl(e.target.value); setMatFile(null); }} />
              </div>
            )}
            {matError && <p className="text-sm text-destructive">{matError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setMaterialOpen(false)}>Cancelar</Button>
              <Button onClick={handleSendMaterial} disabled={matUploading} className="gap-2">
                {matUploading ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <Upload className="h-4 w-4" />}
                {matUploading ? "Enviando…" : "Enviar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={tokenOpen} onOpenChange={setTokenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              Acesso ao app do paciente
            </DialogTitle>
            <DialogDescription>
              Envie este token para <strong>{patient.name}</strong> colar na tela de login
              do app móvel. Gerar um novo token invalida o anterior.
            </DialogDescription>
          </DialogHeader>

          {generateToken.isPending && !accessToken ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              Gerando token...
            </div>
          ) : accessToken ? (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/50 p-3">
                <div className="flex items-start gap-2">
                  <KeyRound className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <code className="text-xs break-all text-foreground font-mono leading-relaxed">
                    {accessToken}
                  </code>
                </div>
              </div>
              <Button className="w-full gap-2" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar token
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground">
                Guarde este token em local seguro. Por segurança, ele não será exibido
                novamente — caso necessário, gere um novo.
              </p>
            </div>
          ) : (
            <div className="py-6 text-center text-sm text-destructive">
              Não foi possível gerar o token. Tente novamente.
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ReminderSettingsDialog
        open={reminderSettingsOpen}
        onOpenChange={setReminderSettingsOpen}
        patientName={patient.name}
        avatarUrl={patient.avatarUrl}
        reminderSettings={patient.reminderSettings}
      />

      <Dialog open={lightboxUrl !== null} onOpenChange={(open) => { if (!open) setLightboxUrl(null); }}>
        <DialogContent className="max-w-3xl p-2 sm:p-4 flex items-center justify-center">
          <DialogHeader className="sr-only">
            <DialogTitle>Foto ampliada</DialogTitle>
            <DialogDescription>Visualização ampliada da foto do check-in</DialogDescription>
          </DialogHeader>
          {lightboxUrl && (
            <StorageImage
              src={lightboxUrl}
              alt="Foto ampliada"
              className="max-h-[80vh] w-auto max-w-full rounded-lg object-contain"
              fallback={null}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={deletingSummaryId !== null} onOpenChange={(open) => { if (!open) setDeletingSummaryId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Excluir resumo
            </DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir este resumo? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setDeletingSummaryId(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleteAiSummary.isPending}
              onClick={() => {
                if (deletingSummaryId === null) return;
                deleteAiSummary.mutate(
                  { patientId: id, summaryId: deletingSummaryId },
                  {
                    onSuccess: () => {
                      refetchAiHistory();
                      setExpandedHistoryIds((prev) => {
                        const next = new Set(prev);
                        next.delete(deletingSummaryId);
                        return next;
                      });
                      setDeletingSummaryId(null);
                    },
                  }
                );
              }}
            >
              {deleteAiSummary.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

// ─── ProgramsTabContent ───────────────────────────────────────────────────────

const SPECIALTY_LABELS_PKG: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

type AssignmentDraft = { slotId: number; specialty: string; doctorId: string };

function EnrollDialog({
  patientId,
  packages,
  doctors,
  onClose,
  onSuccess,
}: {
  patientId: number;
  packages: CarePackageSummary[];
  doctors: { id: number; name: string; specialty: string }[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [assignments, setAssignments] = useState<AssignmentDraft[]>([]);
  const [error, setError] = useState("");
  const enrollMutation = useEnrollPatientInPackage();

  const pkgId = selectedPackageId ? parseInt(selectedPackageId, 10) : 0;
  const { data: packageDetail } = useGetPackage(pkgId, {
    query: { enabled: !!selectedPackageId, queryKey: getGetPackageQueryKey(pkgId) },
  });

  function handlePackageChange(pkgId: string) {
    setSelectedPackageId(pkgId);
    setAssignments([]);
    setError("");
  }

  const slots = packageDetail?.slots ?? [];

  function setAssignmentDoctor(slotId: number, specialty: string, doctorId: string) {
    setAssignments((prev) => {
      const existing = prev.find((a) => a.slotId === slotId);
      if (existing) {
        return prev.map((a) => a.slotId === slotId ? { ...a, doctorId } : a);
      }
      return [...prev, { slotId, specialty, doctorId }];
    });
  }

  function getAssignmentDoctor(slotId: number) {
    return assignments.find((a) => a.slotId === slotId)?.doctorId ?? "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!selectedPackageId) { setError("Selecione um programa"); return; }
    if (!startDate) { setError("Selecione a data de início"); return; }

    const filled = assignments.filter((a) => a.doctorId);
    if (slots.length > 0 && filled.length < slots.length) {
      setError("Atribua um profissional para cada vaga");
      return;
    }

    try {
      await enrollMutation.mutateAsync({
        patientId,
        data: {
          packageId: parseInt(selectedPackageId, 10),
          startDate,
          assignments: filled.map((a) => ({ slotId: a.slotId, doctorId: parseInt(a.doctorId, 10) })),
        },
      });
      onSuccess();
      onClose();
    } catch {
      setError("Erro ao matricular paciente. Verifique os dados e tente novamente.");
    }
  }

  const activePackages = packages.filter((p) => p.active);

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Matricular em Programa</DialogTitle>
          <DialogDescription>
            Escolha o programa, a data de início e atribua um profissional para cada vaga.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label>Programa *</Label>
            <Select value={selectedPackageId} onValueChange={handlePackageChange}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um programa" />
              </SelectTrigger>
              <SelectContent>
                {activePackages.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-muted-foreground">Nenhum programa ativo</div>
                ) : (
                  activePackages.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} — {p.durationDays} dias
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Data de início *</Label>
            <DateInput value={startDate} onValueChange={setStartDate} />
          </div>

          {slots.length > 0 && (
            <div className="space-y-2">
              <Label>Profissionais por vaga *</Label>
              {slots.map((slot) => {
                const eligibleDoctors = doctors.filter((d) => d.specialty === slot.specialty);
                return (
                  <div key={slot.id} className="space-y-1">
                    <p className="text-xs text-muted-foreground font-medium">
                      {SPECIALTY_LABELS_PKG[slot.specialty] ?? slot.specialty}
                    </p>
                    <Select
                      value={getAssignmentDoctor(slot.id)}
                      onValueChange={(v) => setAssignmentDoctor(slot.id, slot.specialty, v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o profissional" />
                      </SelectTrigger>
                      <SelectContent>
                        {eligibleDoctors.length === 0 ? (
                          <div className="px-3 py-2 text-sm text-muted-foreground">
                            Nenhum profissional desta especialidade
                          </div>
                        ) : (
                          eligibleDoctors.map((d) => (
                            <SelectItem key={d.id} value={String(d.id)}>
                              {d.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={enrollMutation.isPending}>
              {enrollMutation.isPending ? "Matriculando..." : "Confirmar matrícula"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProgramsTabContent({ patientId }: { patientId: number }) {
  const [enrollOpen, setEnrollOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: enrollments = [], isLoading } = useListPatientPackages(patientId);
  const { data: packages = [] } = useListPackages();
  const { data: allDoctors = [] } = useListDoctors();
  const updateEnrollment = useUpdatePatientPackage();

  const doctors = allDoctors.map((d) => ({
    id: d.id,
    name: d.name,
    specialty: d.specialty,
  }));

  async function handleCancel(enrollment: PatientPackageDetail) {
    try {
      await updateEnrollment.mutateAsync({
        patientId,
        enrollmentId: enrollment.id,
        data: { status: "cancelled" },
      });
      queryClient.invalidateQueries({ queryKey: getListPatientPackagesQueryKey(patientId) });
      toast({ title: "Matrícula encerrada" });
    } catch {
      toast({ title: "Erro ao encerrar matrícula", variant: "destructive" });
    }
  }

  function getStatusLabel(status: string) {
    if (status === "active") return { label: "Ativo", color: "bg-green-100 text-green-700 border-green-200" };
    if (status === "completed") return { label: "Concluído", color: "bg-blue-100 text-blue-700 border-blue-200" };
    return { label: "Encerrado", color: "bg-gray-100 text-gray-600 border-gray-200" };
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {enrollments.length} {enrollments.length === 1 ? "matrícula" : "matrículas"}
        </p>
        <Button size="sm" className="gap-2" onClick={() => setEnrollOpen(true)}>
          <Plus className="h-4 w-4" />
          Matricular em programa
        </Button>
      </div>

      {enrollments.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
            <Package className="h-10 w-10 opacity-30" />
            <div>
              <p className="font-medium text-foreground">Nenhuma matrícula</p>
              <p className="text-sm mt-1">Matricule este paciente em um programa de atendimento.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {enrollments.map((enrollment) => {
            const statusInfo = getStatusLabel(enrollment.status);
            return (
              <Card key={enrollment.id}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="text-sm font-semibold">{enrollment.packageName}</p>
                        <Badge variant="outline" className={`text-[10px] ${statusInfo.color}`}>
                          {statusInfo.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(enrollment.startDate)} → {formatDate(enrollment.endDate)}
                      </p>
                      {enrollment.doctors.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {enrollment.doctors.map((d) => (
                            <p key={d.slotId} className="text-xs text-muted-foreground">
                              <span className="font-medium">{SPECIALTY_LABELS_PKG[d.specialty] ?? d.specialty}:</span>{" "}
                              {d.doctorName}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                    {enrollment.status === "active" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0"
                        onClick={() => handleCancel(enrollment)}
                        disabled={updateEnrollment.isPending}
                      >
                        Encerrar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {enrollOpen && (
        <EnrollDialog
          patientId={patientId}
          packages={packages}
          doctors={doctors}
          onClose={() => setEnrollOpen(false)}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: getListPatientPackagesQueryKey(patientId) })}
        />
      )}
    </>
  );
}

// ─── FormsTabContent ──────────────────────────────────────────────────────────

function FormsTabContent({ patientId }: { patientId: number }) {
  const { data: forms = [], isLoading } = useListPatientForms(patientId);
  const [viewingForm, setViewingForm] = useState<PatientFormStatus | null>(null);
  const [responseData, setResponseData] = useState<FormResponseDetail | null>(null);
  const [responseLoading, setResponseLoading] = useState(false);

  async function openResponse(form: PatientFormStatus) {
    setViewingForm(form);
    if (form.answered) {
      setResponseLoading(true);
      try {
        setResponseData(await getPatientFormResponse(form.formId, patientId));
      } finally {
        setResponseLoading(false);
      }
    } else {
      setResponseData(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (forms.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
          <ClipboardList className="h-10 w-10 opacity-30" />
          <div>
            <p className="font-medium text-foreground">Nenhum questionário atribuído</p>
            <p className="text-sm mt-1">
              Acesse a página de Questionários para criar formulários e atribuí-los a este paciente.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-sm text-muted-foreground">
          Mostra status administrativo e, quando disponível, a resposta clínica enviada.
        </p>
      </div>
      <div className="space-y-3">
        {forms.map((form) => (
          <div
            key={form.formId}
            className="flex items-start justify-between gap-3 p-4 rounded-lg border transition-colors hover:bg-muted/30"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium text-sm">{form.title}</p>
                {form.isMandatory && (
                  <Badge variant="destructive" className="text-xs">
                    <Lock className="size-3 mr-1" /> Obrigatório
                  </Badge>
                )}
              </div>
              {form.description && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">{form.description}</p>
              )}
              {form.submittedAt && (
                <p className="text-xs text-muted-foreground mt-1">
                  Enviado em{" "}
                  {new Date(form.submittedAt).toLocaleDateString("pt-BR", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-2 flex-shrink-0">
              {form.answered ? (
                <Badge variant="secondary" className="text-xs text-green-700 bg-green-100">
                  <Check className="size-3 mr-1" /> Respondido
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs text-amber-700 border-amber-300 bg-amber-50">
                  Pendente
                </Badge>
              )}
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => openResponse(form)}>
                  Visualizar
                </Button>
                {!form.answered && (
                  <Button type="button" size="sm" onClick={() => openResponse(form)}>
                    Responder
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={viewingForm !== null}
        onOpenChange={(open) => {
          if (!open) { setViewingForm(null); setResponseData(null); }
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewingForm?.title}</DialogTitle>
            {viewingForm?.description && (
              <DialogDescription>{viewingForm.description}</DialogDescription>
            )}
          </DialogHeader>

          {!viewingForm?.answered ? (
            <div className="py-6 flex flex-col items-center gap-3 text-center text-muted-foreground">
              <ClipboardList className="h-10 w-10 opacity-30" />
              <p className="text-sm">Este formulário ainda não foi respondido pelo paciente.</p>
              <Button type="button" onClick={() => setViewingForm(null)}>
                Fechar
              </Button>
            </div>
          ) : responseLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : responseData ? (
            <div className="space-y-4 py-2">
              <p className="text-xs text-muted-foreground">
                Respondido em {new Date(responseData.submittedAt).toLocaleDateString("pt-BR", {
                  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
                })}
              </p>
              {responseData.answers.map((a, idx) => (
                <div key={a.questionId} className="space-y-1">
                  <p className="text-sm font-medium">
                    {idx + 1}. {a.questionText}
                  </p>
                  <p className="text-sm text-muted-foreground bg-muted/40 px-3 py-2 rounded-md">
                    {a.answer || <span className="italic">Sem resposta</span>}
                  </p>
                </div>
              ))}
              <div className="pt-2">
                <Button type="button" variant="outline" onClick={() => setViewingForm(null)}>
                  Fechar
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
