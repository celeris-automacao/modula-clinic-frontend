import { useEffect, useMemo, useRef, useState } from "react";
import { formatCpf, getCpfError } from "@/lib/input-masks";
import { useSearch } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { StorageLink } from "@/components/StorageImage";
import {
  useGetMe,
  useListDoctors,
  useListPatients,
  useGetDoctorAvailability,
  useSetDoctorAvailability,
  useGetDoctorSlots,
  useListAppointments,
  useCancelAppointment,
  useCreateAppointment,
  useUpdateAppointment,
  getListAppointmentsQueryKey,
  getListPatientsQueryKey,
  type Appointment,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  User,
  X,
  History,
  Star,
  List,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
  ChevronDown,
  Pencil,
  CircleDollarSign,
  Upload,
  ExternalLink,
} from "lucide-react";
import { PatientStatusBadge } from "@/pages/patients";
import { uploadFile } from "@/utils/uploadFile";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";

const appointmentStatusLabels: Record<string, string> = {
  scheduled: "Agendada",
  completed: "Concluída",
  cancelled: "Cancelada",
};

const appointmentModalityLabels: Record<string, string> = {
  presencial: "Presencial",
  teleconsulta: "Teleconsulta",
};

function formatCurrencyBRL(value: number | null | undefined): string {
  if (value == null) return "—";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDateLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const specialtyLabels: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

type Weekday = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

const WEEKDAYS: { value: Weekday; label: string }[] = [
  { value: "monday", label: "Segunda" },
  { value: "tuesday", label: "Terça" },
  { value: "wednesday", label: "Quarta" },
  { value: "thursday", label: "Quinta" },
  { value: "friday", label: "Sexta" },
  { value: "saturday", label: "Sábado" },
  { value: "sunday", label: "Domingo" },
];

type WindowRow = {
  dayOfWeek: Weekday;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
};

type LunchBreakRow = {
  dayOfWeek: Weekday;
  startTime: string;
  endTime: string;
};

function oneHourAfter(time: string): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "";
  const [hours, minutes] = time.split(":").map(Number);
  const totalMinutes = hours * 60 + minutes + 60;
  return `${Math.floor(totalMinutes / 60).toString().padStart(2, "0")}:${(totalMinutes % 60).toString().padStart(2, "0")}`;
}

function minutesFromTime(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function excludeLunchBreakSlots<T extends { startTime: string; endTime: string }>(
  slots: T[],
  lunchBreaks: LunchBreakRow[],
): T[] {
  return slots.filter((slot) =>
    !lunchBreaks.some(
      (breakTime) =>
        minutesFromTime(slot.startTime) < minutesFromTime(breakTime.endTime) &&
        minutesFromTime(slot.endTime) > minutesFromTime(breakTime.startTime),
    )
  );
}

function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

const DOCTOR_COLOR_PALETTE = [
  { bg: "bg-blue-100", text: "text-blue-700", dot: "bg-blue-500", border: "border-l-blue-500" },
  { bg: "bg-purple-100", text: "text-purple-700", dot: "bg-purple-500", border: "border-l-purple-500" },
  { bg: "bg-amber-100", text: "text-amber-700", dot: "bg-amber-500", border: "border-l-amber-500" },
  { bg: "bg-pink-100", text: "text-pink-700", dot: "bg-pink-500", border: "border-l-pink-500" },
  { bg: "bg-teal-100", text: "text-teal-700", dot: "bg-teal-500", border: "border-l-teal-500" },
  { bg: "bg-orange-100", text: "text-orange-700", dot: "bg-orange-500", border: "border-l-orange-500" },
  { bg: "bg-indigo-100", text: "text-indigo-700", dot: "bg-indigo-500", border: "border-l-indigo-500" },
  { bg: "bg-lime-100", text: "text-lime-700", dot: "bg-lime-500", border: "border-l-lime-500" },
  { bg: "bg-rose-100", text: "text-rose-700", dot: "bg-rose-500", border: "border-l-rose-500" },
  { bg: "bg-cyan-100", text: "text-cyan-700", dot: "bg-cyan-500", border: "border-l-cyan-500" },
];

function hashToIndex(id: string | number, modulo: number): number {
  const str = String(id);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % modulo;
}

function getDoctorColor(doctorId: number | string) {
  return DOCTOR_COLOR_PALETTE[hashToIndex(doctorId, DOCTOR_COLOR_PALETTE.length)];
}

function useDoctorLegend(appointments: Appointment[], enabled?: boolean) {
  return useMemo(() => {
    if (!enabled) return [];
    const seen = new Map<string, string>();
    for (const appt of appointments) {
      const key = appt.doctorId != null ? String(appt.doctorId) : appt.doctorName;
      if (!seen.has(key)) seen.set(key, appt.doctorName);
    }
    return Array.from(seen.entries())
      .map(([key, name]) => ({ key, name, color: getDoctorColor(key) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [appointments, enabled]);
}

function DoctorLegend({ appointments, testId }: { appointments: Appointment[]; testId?: string }) {
  const doctorLegend = useDoctorLegend(appointments, true);
  if (doctorLegend.length < 2) return null;
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
      data-testid={testId ?? "doctor-legend"}
    >
      {doctorLegend.map((d) => (
        <span key={d.key} className="flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${d.color.dot}`} />
          {d.name}
        </span>
      ))}
    </div>
  );
}

function DoctorMultiSelect({
  doctors,
  selected,
  onChange,
}: {
  doctors: { id: number; name: string }[];
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const allSelected = selected.length === 0;
  const label = allSelected
    ? "Todos os profissionais"
    : selected.length === 1
      ? (doctors.find((d) => d.id === selected[0])?.name ?? "1 profissional")
      : `${selected.length} profissionais`;

  function toggleDoctor(id: number) {
    onChange(selected.includes(id) ? selected.filter((d) => d !== id) : [...selected, id]);
  }

  return (
    <div className="relative" ref={containerRef}>
      <Button
        size="sm"
        variant="outline"
        className="h-8 gap-1.5 justify-between font-normal"
        onClick={() => setOpen((o) => !o)}
        data-testid="doctor-multiselect-trigger"
      >
        {label}
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </Button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-64 rounded-md border bg-popover shadow-md p-1">
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
            onClick={() => onChange([])}
            data-testid="doctor-multiselect-all"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-sm border">
              {allSelected && <Check className="h-3 w-3" />}
            </span>
            Todos os profissionais
          </button>
          <div className="my-1 border-t" />
          {doctors.map((d) => {
            const isChecked = selected.includes(d.id);
            const color = getDoctorColor(d.id);
            return (
              <button
                key={d.id}
                type="button"
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                onClick={() => toggleDoctor(d.id)}
                data-testid={`doctor-multiselect-option-${d.id}`}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-sm border">
                  {isChecked && <Check className="h-3 w-3" />}
                </span>
                <span className={`h-2 w-2 rounded-full shrink-0 ${color.dot}`} />
                {d.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AgendaPage() {
  const search = useSearch();
  const { data: me } = useGetMe();
  const { data: doctors = [], isLoading: doctorsLoading } = useListDoctors();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const myDoctorEntry = useMemo(
    () => (me?.role === "profissional_saude" ? doctors.find((d) => d.userId === me.id) : undefined),
    [doctors, me]
  );

  const isClinicOwner = me?.role === "clinic_owner";
  const isSecretary = me?.role === "secretaria";
  const canManageAnyAgenda = isClinicOwner || isSecretary;
  const canViewClinicAgenda = canManageAnyAgenda || me?.role === "profissional_saude";

  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const effectiveDoctorId = selectedDoctorId ?? myDoctorEntry?.id ?? doctors[0]?.id ?? null;
  const isViewingSelf = !!myDoctorEntry && effectiveDoctorId === myDoctorEntry.id;
  const canEditEffectiveDoctor = isViewingSelf || canManageAnyAgenda;

  const [date, setDate] = useState(() => {
    const requestedDate = new URLSearchParams(search).get("date");
    return requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : todayIso();
  });

  // Empty array = "todos os profissionais" (shortcut for all). Otherwise, only
  // appointments for the selected professionals are shown.
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<number[]>([]);
  const [myAppointmentsView, setMyAppointmentsView] = useState<"list" | "calendar">("list");
  const [clinicAppointmentsView, setClinicAppointmentsView] = useState<"list" | "calendar">("list");

  const myAppointmentsParams = myDoctorEntry ? { doctorId: myDoctorEntry.id } : undefined;
  const { data: myAppointments = [], isLoading: myAppointmentsLoading } = useListAppointments(
    myAppointmentsParams,
    {
      query: {
        enabled: me?.role === "profissional_saude" && !!myDoctorEntry,
        queryKey: getListAppointmentsQueryKey(myAppointmentsParams),
      },
    }
  );

  // The list endpoint only supports a single doctorId filter server-side, so
  // when more than one professional is selected we fetch the full clinic
  // agenda and filter client-side.
  const singleDoctorFilter = selectedDoctorIds.length === 1 ? selectedDoctorIds[0] : undefined;
  const clinicAppointmentsParams = singleDoctorFilter !== undefined ? { doctorId: singleDoctorFilter } : undefined;
  const { data: allClinicAppointments = [], isLoading: clinicAppointmentsLoading } = useListAppointments(
    clinicAppointmentsParams,
    { query: { enabled: canViewClinicAgenda, queryKey: getListAppointmentsQueryKey(clinicAppointmentsParams) } }
  );
  const clinicAppointments = useMemo(() => {
    if (selectedDoctorIds.length === 0 || selectedDoctorIds.length === 1) return allClinicAppointments;
    const idSet = new Set(selectedDoctorIds);
    return allClinicAppointments.filter((a) => idSet.has(a.doctorId));
  }, [allClinicAppointments, selectedDoctorIds]);

  // Time-slot conflicts: same doctor with 2+ distinct patients at exactly the
  // same date + startTime. Different doctors serving different patients at the
  // same time is normal and not a conflict.
  const conflictAppointmentIds = useMemo(() => {
    const conflicting = new Set<number>();
    const active = clinicAppointments.filter((a) => a.status !== "cancelled");
    const byKey = new Map<string, Appointment[]>();
    for (const appt of active) {
      const key = `${appt.date}|${appt.startTime}|${appt.doctorId}`;
      const list = byKey.get(key) ?? [];
      list.push(appt);
      byKey.set(key, list);
    }
    for (const list of byKey.values()) {
      const distinctPatients = new Set(list.map((a) => a.patientId));
      if (distinctPatients.size >= 2) {
        for (const a of list) conflicting.add(a.id);
      }
    }
    return conflicting;
  }, [clinicAppointments]);

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [bookingDoctorId, setBookingDoctorId] = useState<number | null>(null);
  const [bookingPatientId, setBookingPatientId] = useState<number | null>(null);
  const [bookingDate, setBookingDate] = useState(todayIso());
  const [bookingStartTime, setBookingStartTime] = useState<string | null>(null);
  const [bookingModality, setBookingModality] = useState<"presencial" | "teleconsulta">("presencial");
  const [bookingMeetingLink, setBookingMeetingLink] = useState("");
  const [bookingPriceType, setBookingPriceType] = useState<"particular" | "convenio" | null>(null);

  const bookingDoctor = useMemo(() => doctors.find((d) => d.id === bookingDoctorId) ?? null, [doctors, bookingDoctorId]);

  const { data: bookingPatients = [], isLoading: bookingPatientsLoading } = useListPatients(undefined, {
    query: { enabled: isBookingOpen || !!editingAppointment, queryKey: getListPatientsQueryKey() },
  });
  const bookingPatient = bookingPatients.find((patient) => patient.id === bookingPatientId);
  const bookingInsuranceName = bookingPatient?.insuranceName?.trim() ?? "";
  const editPatient = bookingPatients.find((patient) => patient.id === editingAppointment?.patientId);
  const editInsuranceName = editPatient?.insuranceName?.trim() || editingAppointment?.insuranceName?.trim() || "";
  const bookingInsurance = (bookingDoctor?.insurances ?? []).find(
    (insurance) => insurance.name.trim().toLowerCase() === bookingInsuranceName.toLowerCase(),
  );
  const { data: bookingSlots = [], isLoading: bookingSlotsLoading } = useGetDoctorSlots(
    bookingDoctorId ?? 0,
    { date: bookingDate },
    { query: { enabled: isBookingOpen && !!bookingDoctorId, queryKey: ["booking-slots", bookingDoctorId, bookingDate] } }
  );
  const { data: bookingAvailabilityData } = useGetDoctorAvailability(bookingDoctorId ?? 0, {
    query: {
      enabled: isBookingOpen && !!bookingDoctorId,
      queryKey: ["booking-doctor-availability", bookingDoctorId],
    },
  });
  const bookingDayOfWeek = (
    ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const
  )[new Date(`${bookingDate}T12:00:00`).getDay()];
  const bookingLunchBreaks =
    bookingAvailabilityData && !Array.isArray(bookingAvailabilityData)
      ? [
          bookingAvailabilityData.lunchBreaks.find((breakTime) => breakTime.dayOfWeek === bookingDayOfWeek) ?? {
            dayOfWeek: bookingDayOfWeek,
            startTime: "12:00",
            endTime: "13:00",
          },
        ]
      : [{ dayOfWeek: bookingDayOfWeek, startTime: "12:00", endTime: "13:00" }];
  const availableBookingSlots = excludeLunchBreakSlots(bookingSlots, bookingLunchBreaks);
  const createAppointmentMutation = useCreateAppointment();

  function openBookingDialog(slot?: { date: string; startTime: string }) {
    setBookingDoctorId(effectiveDoctorId ?? doctors[0]?.id ?? null);
    setBookingPatientId(null);
    setBookingDate(slot?.date ?? todayIso());
    setBookingStartTime(slot?.startTime ?? null);
    setBookingModality("presencial");
    setBookingMeetingLink("");
    setBookingPriceType(null);
    setIsBookingOpen(true);
  }

  function refreshAppointmentQueries() {
    for (const queryKey of [
      getListAppointmentsQueryKey(),
      ["doctor-slots"],
      ["booking-slots"],
      ["edit-appointment-slots"],
      ["my-appointments"],
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }

  function submitBooking() {
    if (!bookingDoctorId || !bookingPatientId || !bookingStartTime) return;
    createAppointmentMutation.mutate(
      {
        data: {
          doctorId: bookingDoctorId,
          patientId: bookingPatientId,
          date: bookingDate,
          startTime: bookingStartTime,
          modality: bookingModality,
          meetingLink: bookingModality === "teleconsulta" ? bookingMeetingLink.trim() || undefined : undefined,
          ...(bookingPriceType
            ? {
                priceType: bookingPriceType,
                ...(bookingPriceType === "convenio"
                  ? bookingInsurance
                    ? { doctorInsuranceId: bookingInsurance.id }
                    : { insuranceName: bookingInsuranceName.trim() }
                  : {}),
              }
            : {}),
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Consulta marcada com sucesso." });
          setIsBookingOpen(false);
          refreshAppointmentQueries();
        },
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : "Não foi possível marcar a consulta.";
          toast({ title: "Erro ao marcar consulta", description: message, variant: "destructive" });
        },
      }
    );
  }

  const cancelAppointmentMutation = useCancelAppointment();

  function cancelAppointment(appointmentId: number) {
    cancelAppointmentMutation.mutate(
      { appointmentId },
      {
        onSuccess: () => {
          toast({ title: "Consulta cancelada com sucesso." });
          refreshAppointmentQueries();
        },
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : "Não foi possível cancelar a consulta.";
          toast({ title: "Erro ao cancelar consulta", description: message, variant: "destructive" });
        },
      }
    );
  }

  // ── Edit appointment (click-to-edit) ────────────────────────────────────────
  const [editDoctorId, setEditDoctorId] = useState<number | null>(null);
  const [editDate, setEditDate] = useState(todayIso());
  const [editStartTime, setEditStartTime] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<"scheduled" | "completed" | "cancelled">("scheduled");
  const [editModality, setEditModality] = useState<"presencial" | "teleconsulta">("presencial");
  const [editMeetingLink, setEditMeetingLink] = useState("");

  // ── Payment tracking (secretaria / clinic_owner / assigned professional) ──
  const [editIsPaid, setEditIsPaid] = useState(false);
  const [editPaymentMethod, setEditPaymentMethod] = useState<"" | "dinheiro" | "cartao" | "pix" | "convenio" | "outro">("");
  const [editPaidBy, setEditPaidBy] = useState("");
  const [editPayerCpf, setEditPayerCpf] = useState("");
  const [editStaffNote, setEditStaffNote] = useState("");
  const [editPaymentNotes, setEditPaymentNotes] = useState("");
  const [editPaymentProofUrl, setEditPaymentProofUrl] = useState<string | null>(null);
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [paymentProofUploading, setPaymentProofUploading] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const paymentFileInputRef = useRef<HTMLInputElement>(null);

  const [editPriceType, setEditPriceType] = useState<"particular" | "convenio" | null>(null);

  const editDoctor = useMemo(() => doctors.find((d) => d.id === editDoctorId) ?? null, [doctors, editDoctorId]);
  const editInsurance = (editDoctor?.insurances ?? []).find(
    (insurance) => insurance.name.trim().toLowerCase() === editInsuranceName.trim().toLowerCase(),
  );

  const canEditAppointment = (appt: Appointment) => {
    if (canManageAnyAgenda) return true;
    if (me?.role === "profissional_saude" && myDoctorEntry) return myDoctorEntry.id === appt.doctorId;
    return false;
  };

  const { data: editSlots = [], isLoading: editSlotsLoading } = useGetDoctorSlots(
    editDoctorId ?? 0,
    { date: editDate },
    {
      query: {
        enabled: !!editingAppointment && !!editDoctorId,
        queryKey: ["edit-appointment-slots", editDoctorId, editDate],
      },
    }
  );
  const updateAppointmentMutation = useUpdateAppointment();

  function openEditDialog(appt: Appointment) {
    if (!canEditAppointment(appt)) return;
    setEditingAppointment(appt);
    setEditDoctorId(appt.doctorId);
    setEditDate(appt.date);
    setEditStartTime(appt.startTime);
    setEditStatus(appt.status as "scheduled" | "completed" | "cancelled");
    setEditIsPaid(appt.isPaid);
    setEditPaymentMethod((appt.paymentMethod as typeof editPaymentMethod) ?? "");
    setEditPaidBy(appt.paidBy ?? "");
    setEditPayerCpf(formatCpf(appt.payerCpf ?? ""));
    setEditStaffNote(appt.staffNote ?? "");
    setEditPaymentNotes(appt.paymentNotes ?? "");
    setEditPaymentProofUrl(appt.paymentProofUrl ?? null);
    setPaymentProofFile(null);
    setPaymentError("");
    setEditModality((appt.modality as "presencial" | "teleconsulta") ?? "presencial");
    setEditMeetingLink(appt.meetingLink ?? "");
    setEditPriceType((appt.priceType as "particular" | "convenio" | null) ?? null);
  }

  async function handlePaymentProofUpload(file: File) {
    setPaymentProofFile(file);
    setPaymentError("");
    setPaymentProofUploading(true);
    try {
      const objectPath = await uploadFile(file);
      setEditPaymentProofUrl(objectPath);
    } catch {
      setPaymentError("Erro ao enviar comprovante. Tente novamente.");
      setPaymentProofFile(null);
    } finally {
      setPaymentProofUploading(false);
    }
  }

  function submitEdit() {
    if (!editingAppointment || !editDoctorId || !editStartTime) return;
    const payerCpfError = getCpfError(editPayerCpf, "CPF do pagador");
    if (payerCpfError) {
      setPaymentError(payerCpfError);
      return;
    }
    setPaymentError("");
    updateAppointmentMutation.mutate(
      {
        appointmentId: editingAppointment.id,
        data: {
          doctorId: editDoctorId,
          date: editDate,
          startTime: editStartTime,
          status: editStatus,
          isPaid: editIsPaid,
          paymentMethod: editPaymentMethod || null,
          paidBy: editPaidBy.trim() || null,
          payerCpf: editPayerCpf.replace(/\D/g, "") || null,
          staffNote: editStaffNote.trim() || null,
          paymentNotes: editPaymentNotes.trim() || null,
          paymentProofUrl: editPaymentProofUrl,
          modality: editModality,
          meetingLink: editModality === "teleconsulta" ? editMeetingLink.trim() || null : null,
          ...(editPriceType
            ? {
                priceType: editPriceType,
                ...(editPriceType === "convenio"
                  ? editInsurance
                    ? { doctorInsuranceId: editInsurance.id }
                    : { insuranceName: editInsuranceName.trim() }
                  : {}),
              }
            : {}),
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Consulta atualizada com sucesso." });
          setEditingAppointment(null);
          refreshAppointmentQueries();
        },
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : "Não foi possível atualizar a consulta.";
          toast({ title: "Erro ao atualizar consulta", description: message, variant: "destructive" });
        },
      }
    );
  }

  // ── Day detail panel (calendar "+N mais" replacement) ───────────────────────
  const [dayDetail, setDayDetail] = useState<{ date: string; appointments: Appointment[]; showDoctor?: boolean } | null>(
    null
  );


  function AppointmentsCalendar({
    appointments,
    showDoctor,
    conflictIds,
  }: {
    appointments: Appointment[];
    showDoctor?: boolean;
    conflictIds?: Set<number>;
  }) {
    const [monthCursor, setMonthCursor] = useState(() => new Date());

    const appointmentsByDate = useMemo(() => {
      const map = new Map<string, Appointment[]>();
      for (const appt of appointments) {
        const list = map.get(appt.date) ?? [];
        list.push(appt);
        map.set(appt.date, list);
      }
      for (const list of map.values()) {
        list.sort((a, b) => a.startTime.localeCompare(b.startTime));
      }
      return map;
    }, [appointments]);

    const monthStart = startOfMonth(monthCursor);
    const monthEnd = endOfMonth(monthCursor);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
    const todayStr = todayIso();

    const doctorLegend = useDoctorLegend(appointments, showDoctor);

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setMonthCursor((prev) => subMonths(prev, 1))}
            data-testid="calendar-prev-month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium capitalize">
            {format(monthCursor, "MMMM 'de' yyyy", { locale: ptBR })}
          </span>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setMonthCursor((prev) => addMonths(prev, 1))}
            data-testid="calendar-next-month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {doctorLegend.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
            data-testid="calendar-doctor-legend"
          >
            {doctorLegend.map((d) => (
              <span key={d.key} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${d.color.dot}`} />
                {d.name}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-7 gap-1">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
            <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const iso = format(day, "yyyy-MM-dd");
            const dayAppointments = appointmentsByDate.get(iso) ?? [];
            const isCurrentMonth = isSameMonth(day, monthCursor);
            const isToday = iso === todayStr;
            const hasConflict = conflictIds && dayAppointments.some((a) => conflictIds.has(a.id));
            return (
              <div
                key={iso}
                data-testid={`calendar-day-${iso}`}
                className={`min-h-[132px] rounded-md border p-1 text-xs flex flex-col gap-1 ${
                  isCurrentMonth ? "bg-background" : "bg-muted/30"
                } ${isToday ? "border-primary ring-1 ring-primary" : ""}`}
              >
                <button
                  type="button"
                  className="flex items-center gap-1 self-start rounded px-1 hover:bg-accent disabled:cursor-default disabled:hover:bg-transparent"
                  disabled={dayAppointments.length === 0}
                  onClick={() => setDayDetail({ date: iso, appointments: dayAppointments, showDoctor })}
                  data-testid={`calendar-day-number-${iso}`}
                >
                  <span
                    className={`font-medium ${
                      isCurrentMonth ? "" : "text-muted-foreground"
                    } ${isToday ? "text-primary" : ""}`}
                  >
                    {format(day, "d")}
                  </span>
                  {hasConflict && (
                    <AlertTriangle
                      className="h-3 w-3 text-amber-500"
                      data-testid={`calendar-day-conflict-${iso}`}
                    />
                  )}
                </button>
                <div className="flex-1 space-y-0.5 overflow-y-auto max-h-[104px]">
                  {dayAppointments.slice(0, 4).map((appt) => {
                    const isCancelled = appt.status === "cancelled";
                    const isConflict = conflictIds?.has(appt.id);
                    const doctorColor = showDoctor ? getDoctorColor(appt.doctorId) : null;
                    const colorClass = doctorColor
                      ? `${doctorColor.bg} ${doctorColor.text}`
                      : appt.status === "completed"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-blue-100 text-blue-700";
                    return (
                      <button
                        key={appt.id}
                        type="button"
                        title={`${appt.startTime} · ${appt.patientName}${
                          showDoctor ? " · " + appt.doctorName : ""
                        }${isCancelled ? " · Cancelada" : ""}${isConflict ? " · Conflito de horário" : ""}${
                          appt.isPaid ? " · Pago" : " · Não pago"
                        }`}
                        onClick={() => openEditDialog(appt)}
                        data-testid={`calendar-appointment-${appt.id}`}
                        className={`flex w-full items-center gap-1 truncate rounded px-1 py-0.5 leading-tight text-left ${
                          isConflict ? "ring-1 ring-amber-500" : ""
                        } ${
                          isCancelled
                            ? doctorColor
                              ? `${colorClass} opacity-50 line-through`
                              : "bg-muted text-muted-foreground line-through"
                            : colorClass
                        }`}
                      >
                        {isConflict && <AlertTriangle className="h-2.5 w-2.5 shrink-0 text-amber-600" />}
                        <CircleDollarSign
                          className={`h-2.5 w-2.5 shrink-0 ${appt.isPaid ? "text-emerald-600" : "text-red-500"}`}
                          data-testid={`calendar-payment-indicator-${appt.id}`}
                        />
                        {appt.modality === "teleconsulta" && (
                          <span title="Teleconsulta" className="shrink-0">🖥️</span>
                        )}
                        <span className="truncate">
                          {appt.startTime} {appt.patientName}
                        </span>
                      </button>
                    );
                  })}
                  {dayAppointments.length > 4 && (
                    <button
                      type="button"
                      className="text-[10px] text-muted-foreground px-1 hover:underline"
                      onClick={() => setDayDetail({ date: iso, appointments: dayAppointments, showDoctor })}
                      data-testid={`calendar-day-more-${iso}`}
                    >
                      +{dayAppointments.length - 4} mais
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function AppointmentRow({
    appt,
    showDoctor,
    isConflict,
  }: {
    appt: Appointment;
    showDoctor?: boolean;
    isConflict?: boolean;
  }) {
    const isUpcoming = appt.status === "scheduled";
    const doctorColor = showDoctor ? getDoctorColor(appt.doctorId) : null;
    const editable = canEditAppointment(appt);
    return (
      <div
        key={appt.id}
        data-testid={`appointment-row-${appt.id}`}
        role={editable ? "button" : undefined}
        tabIndex={editable ? 0 : undefined}
        onClick={editable ? () => openEditDialog(appt) : undefined}
        className={`flex flex-wrap items-center gap-3 text-sm border rounded-md p-3 ${
          doctorColor ? `border-l-4 ${doctorColor.border}` : ""
        } ${editable ? "cursor-pointer hover:bg-accent/50" : ""} ${
          isConflict ? "border-amber-400 bg-amber-50/60" : ""
        }`}
      >
        <div className="flex-1 min-w-[180px]">
          <p className="font-medium flex items-center gap-1.5">
            {appt.patientName}
            {appt.patientStatus && <PatientStatusBadge status={appt.patientStatus} />}
            {isConflict && (
              <span
                className="inline-flex items-center gap-1 text-amber-700 text-xs font-normal"
                title="Conflito de horário: mesmo profissional com mais de um paciente no mesmo horário"
                data-testid={`conflict-badge-${appt.id}`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Conflito
              </span>
            )}
          </p>
          {showDoctor && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <span
                className={`inline-block h-2 w-2 rounded-full shrink-0 ${doctorColor?.dot}`}
                data-testid={`doctor-color-dot-${appt.id}`}
              />
              com {appt.doctorName}
            </p>
          )}
        </div>
        <span className="text-muted-foreground">
          {formatDateLabel(appt.date)} às {appt.startTime}
        </span>
        {appt.priceType && (
          <Badge variant="outline" data-testid={`appointment-price-${appt.id}`}>
            {appt.priceType === "convenio" ? appt.insuranceName ?? "Convênio" : "Particular"}
            {appt.priceAmount != null ? ` · ${formatCurrencyBRL(appt.priceAmount)}` : ""}
          </Badge>
        )}
        <Badge
          variant={appt.status === "cancelled" ? "outline" : appt.status === "completed" ? "secondary" : "default"}
        >
          {appointmentStatusLabels[appt.status] ?? appt.status}
        </Badge>
        {appt.status === "scheduled" && appt.confirmationStatus && (
          <Badge
            variant="outline"
            className={
              appt.confirmationStatus === "confirmed"
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : "border-amber-300 bg-amber-50 text-amber-700"
            }
            data-testid={`confirmation-status-${appt.id}`}
          >
            {appt.confirmationStatus === "confirmed" ? "Confirmada pelo paciente" : "Aguardando confirmação"}
          </Badge>
        )}
        <Badge
          className={`border-0 font-normal gap-1 ${
            appt.isPaid ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-red-100 text-red-700 hover:bg-red-100"
          }`}
          data-testid={`payment-badge-${appt.id}`}
        >
          <CircleDollarSign className="h-3 w-3" />
          {appt.isPaid ? "Pago" : "Não pago"}
        </Badge>
        <Badge
          variant="outline"
          className={appt.modality === "teleconsulta" ? "border-sky-400 text-sky-700 bg-sky-50" : ""}
          data-testid={`modality-badge-${appt.id}`}
        >
          {appointmentModalityLabels[appt.modality] ?? appt.modality}
        </Badge>
        {editable && (
          <Pencil className="h-3.5 w-3.5 text-muted-foreground" data-testid={`edit-appointment-${appt.id}`} />
        )}
        {appt.staffNote && (
          <p
            className="basis-full text-xs rounded-md border border-amber-300 bg-amber-50 text-amber-800 px-2 py-1 whitespace-pre-wrap"
            data-testid={`staff-note-${appt.id}`}
          >
            <span className="font-medium">Recado:</span> {appt.staffNote}
          </p>
        )}
        {isUpcoming && (canManageAnyAgenda || !showDoctor) && (
          <Button
            size="icon"
            variant="ghost"
            className="text-destructive"
            disabled={cancelAppointmentMutation.isPending}
            onClick={(e) => {
              e.stopPropagation();
              cancelAppointment(appt.id);
            }}
            data-testid={`cancel-appointment-${appt.id}`}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    );
  }

  const { data: availabilityData, isLoading: availLoading } = useGetDoctorAvailability(
    effectiveDoctorId ?? 0,
    { query: { enabled: !!effectiveDoctorId, queryKey: ["doctor-availability", effectiveDoctorId] } }
  );
  const availability = Array.isArray(availabilityData)
    ? {
        windows: availabilityData,
        lunchBreaks: Array.from(new Set(availabilityData.map((window) => window.dayOfWeek))).map((dayOfWeek) => ({
          dayOfWeek,
          startTime: "12:00",
          endTime: "13:00",
        })),
      }
    : {
        windows: availabilityData?.windows ?? [],
        lunchBreaks: Array.from(new Set(availabilityData?.windows.map((window) => window.dayOfWeek) ?? [])).map(
          (dayOfWeek) =>
            availabilityData?.lunchBreaks.find((breakTime) => breakTime.dayOfWeek === dayOfWeek) ?? {
              dayOfWeek,
              startTime: "12:00",
              endTime: "13:00",
            },
        ),
      };
  const { data: slots = [], isLoading: slotsLoading } = useGetDoctorSlots(
    effectiveDoctorId ?? 0,
    { date },
    { query: { enabled: !!effectiveDoctorId, queryKey: ["doctor-slots", effectiveDoctorId, date] } }
  );

  const setAvailabilityMutation = useSetDoctorAvailability();

  const { data: myAppointmentHistory = [], isLoading: appointmentsLoading } = useListAppointments(undefined, {
    query: { enabled: isViewingSelf, queryKey: ["my-appointments"] },
  });
  const todayStr = todayIso();
  const pastAppointments = useMemo(
    () =>
      myAppointmentHistory
        .filter((a) => a.date < todayStr || a.status === "completed" || a.status === "cancelled")
        .sort((a, b) => (a.date === b.date ? b.startTime.localeCompare(a.startTime) : b.date.localeCompare(a.date))),
    [myAppointmentHistory, todayStr]
  );
  const upcomingAppointments = useMemo(
    () =>
      myAppointmentHistory
        .filter((a) => a.date >= todayStr && a.status === "scheduled")
        .sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date))),
    [myAppointmentHistory, todayStr]
  );

  const [draftWindows, setDraftWindows] = useState<WindowRow[] | null>(null);
  const [draftLunchBreaks, setDraftLunchBreaks] = useState<LunchBreakRow[] | null>(null);
  const editableWindows = draftWindows ?? availability.windows;
  const editableLunchBreaks = draftLunchBreaks ?? availability.lunchBreaks;
  const selectedWeekday = (["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const)[
    new Date(`${date}T12:00:00`).getDay()
  ];
  const selectedWeekdayName = WEEKDAYS.find((day) => day.value === selectedWeekday)?.label ?? "";
  const selectedWeekdayLabel =
    selectedWeekdayName === "Sábado" || selectedWeekdayName === "Domingo"
      ? selectedWeekdayName.toLowerCase()
      : `${selectedWeekdayName.toLowerCase()}-feira`;
  const configuredWeekdays = Array.from(new Set(editableWindows.map((window) => window.dayOfWeek)))
    .map((day) => WEEKDAYS.find((weekday) => weekday.value === day)?.label)
    .filter((day): day is string => !!day);
  const visibleSlots = excludeLunchBreakSlots(
    slots,
    editableLunchBreaks.filter((breakTime) => breakTime.dayOfWeek === selectedWeekday),
  );

  function startEditing() {
    const windows = availability.windows.map((w) => ({
      dayOfWeek: w.dayOfWeek,
      startTime: w.startTime,
      endTime: w.endTime,
      slotDurationMinutes: w.slotDurationMinutes,
    }));
    const savedBreaks = new Map(availability.lunchBreaks.map((breakTime) => [breakTime.dayOfWeek, breakTime]));
    const workingDays = Array.from(new Set(windows.map((window) => window.dayOfWeek)));
    setDraftWindows(windows);
    setDraftLunchBreaks(
      workingDays.map((dayOfWeek) =>
        savedBreaks.get(dayOfWeek) ?? { dayOfWeek, startTime: "12:00", endTime: "13:00" }
      )
    );
  }

  function cancelEditing() {
    setDraftWindows(null);
    setDraftLunchBreaks(null);
  }

  function addWindow() {
    const dayOfWeek: Weekday = "monday";
    setDraftWindows((prev) => [
      ...(prev ?? []),
      { dayOfWeek, startTime: "09:00", endTime: "12:00", slotDurationMinutes: 30 },
    ]);
    setDraftLunchBreaks((prev) =>
      (prev ?? []).some((breakTime) => breakTime.dayOfWeek === dayOfWeek)
        ? prev
        : [...(prev ?? []), { dayOfWeek, startTime: "12:00", endTime: "13:00" }]
    );
  }

  function updateWindow(idx: number, patch: Partial<WindowRow>) {
    if (patch.dayOfWeek) {
      const updatedWindows = editableWindows.map((window, i) => (i === idx ? { ...window, ...patch } : window));
      const workingDays = new Set(updatedWindows.map((window) => window.dayOfWeek));
      setDraftWindows(updatedWindows);
      setDraftLunchBreaks((prev) => {
        const updatedBreaks = (prev ?? []).filter((breakTime) => workingDays.has(breakTime.dayOfWeek));
        for (const dayOfWeek of workingDays) {
          if (!updatedBreaks.some((breakTime) => breakTime.dayOfWeek === dayOfWeek)) {
            updatedBreaks.push({ dayOfWeek, startTime: "12:00", endTime: "13:00" });
          }
        }
        return updatedBreaks;
      });
      return;
    }
    setDraftWindows((prev) => (prev ?? []).map((w, i) => (i === idx ? { ...w, ...patch } : w)));
  }

  function removeWindow(idx: number) {
    const remaining = editableWindows.filter((_, i) => i !== idx);
    const workingDays = new Set(remaining.map((window) => window.dayOfWeek));
    setDraftWindows(remaining);
    setDraftLunchBreaks((breaks) => (breaks ?? []).filter((breakTime) => workingDays.has(breakTime.dayOfWeek)));
  }

  function updateLunchStart(dayOfWeek: Weekday, startTime: string) {
    setDraftLunchBreaks((prev) =>
      (prev ?? []).map((breakTime) =>
        breakTime.dayOfWeek === dayOfWeek
          ? { ...breakTime, startTime, endTime: oneHourAfter(startTime) }
          : breakTime
      )
    );
  }

  function saveWindows() {
    if (!effectiveDoctorId || !draftWindows) return;
    setAvailabilityMutation.mutate(
      {
        doctorId: effectiveDoctorId,
        data: {
          windows: draftWindows,
          lunchBreaks: (draftLunchBreaks ?? []).filter((breakTime) =>
            draftWindows.some((window) => window.dayOfWeek === breakTime.dayOfWeek)
          ),
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Agenda atualizada com sucesso." });
          setDraftWindows(null);
          setDraftLunchBreaks(null);
          void queryClient.invalidateQueries({ queryKey: ["doctor-availability", effectiveDoctorId] });
          void queryClient.invalidateQueries({ queryKey: ["doctor-slots", effectiveDoctorId] });
        },
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : "Não foi possível salvar a agenda.";
          toast({ title: "Erro ao salvar agenda", description: message, variant: "destructive" });
        },
      }
    );
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Agenda</h1>
          <p className="text-muted-foreground text-sm">
            Configure sua disponibilidade semanal e consulte a agenda de colegas da clínica.
          </p>
        </div>

        {me?.role === "profissional_saude" && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarDays className="h-4 w-4" /> Minhas consultas agendadas
              </CardTitle>
              <Tabs value={myAppointmentsView} onValueChange={(v) => setMyAppointmentsView(v as "list" | "calendar")}>
                <TabsList>
                  <TabsTrigger value="list" data-testid="my-appointments-view-list">
                    <List className="h-3.5 w-3.5 mr-1" /> Lista
                  </TabsTrigger>
                  <TabsTrigger value="calendar" data-testid="my-appointments-view-calendar">
                    <CalendarDays className="h-3.5 w-3.5 mr-1" /> Calendário
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>
            <CardContent>
              {myAppointmentsLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : myAppointments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Você não tem consultas agendadas.</p>
              ) : myAppointmentsView === "calendar" ? (
                <AppointmentsCalendar appointments={myAppointments} />
              ) : (
                <div className="space-y-2">
                  {myAppointments.map((appt) => (
                    <AppointmentRow key={appt.id} appt={appt} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card data-testid="professional-agenda-card">
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" /> Agenda do profissional
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Confira os dias e horários de atendimento e a disponibilidade na data selecionada.
              </p>
            </div>
            {doctorsLoading ? (
              <Skeleton className="h-9 w-full sm:w-72" />
            ) : (
              <select
                className="border rounded-md h-9 px-3 text-sm bg-background w-full sm:w-72"
                value={effectiveDoctorId ?? ""}
                onChange={(e) => {
                  setSelectedDoctorId(Number(e.target.value));
                  setDraftWindows(null);
                  setDraftLunchBreaks(null);
                }}
                aria-label="Profissional da agenda"
                data-testid="professional-agenda-select"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({specialtyLabels[d.specialty] ?? d.specialty})
                    {myDoctorEntry?.id === d.id ? " — você" : ""}
                  </option>
                ))}
              </select>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            <section aria-labelledby="weekly-availability-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="weekly-availability-heading" className="text-sm font-semibold flex items-center gap-2">
                  <Clock className="h-4 w-4" /> Disponibilidade semanal
                </h2>
                {canEditEffectiveDoctor && !draftWindows && (
                  <Button size="sm" variant="outline" onClick={startEditing}>
                    Editar horários
                  </Button>
                )}
              </div>
              {availLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : editableWindows.length === 0 && !draftWindows ? (
                <p className="text-sm text-muted-foreground rounded-md border border-dashed p-3">
                  {isViewingSelf
                    ? "Você ainda não configurou seus dias e horários de atendimento."
                    : "Esta profissional ainda não configurou dias e horários de atendimento."}
                </p>
              ) : (
                <div className="space-y-2">
                  {editableWindows.map((w, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center gap-2 text-sm border rounded-md p-2"
                      data-testid={`availability-row-${idx}`}
                    >
                      {draftWindows ? (
                        <>
                          <select
                            className="border rounded-md h-8 px-2 text-sm bg-background"
                            value={w.dayOfWeek}
                            onChange={(e) => updateWindow(idx, { dayOfWeek: e.target.value as Weekday })}
                            aria-label={`Dia da janela ${idx + 1}`}
                          >
                            {WEEKDAYS.map((d) => (
                              <option key={d.value} value={d.value}>
                                {d.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="time"
                            className="border rounded-md h-8 px-2 text-sm bg-background"
                            value={w.startTime}
                            onChange={(e) => updateWindow(idx, { startTime: e.target.value })}
                            aria-label={`Início da janela ${idx + 1}`}
                          />
                          <span>até</span>
                          <input
                            type="time"
                            className="border rounded-md h-8 px-2 text-sm bg-background"
                            value={w.endTime}
                            onChange={(e) => updateWindow(idx, { endTime: e.target.value })}
                            aria-label={`Fim da janela ${idx + 1}`}
                          />
                          <span>duração</span>
                          <select
                            className="border rounded-md h-8 px-2 text-sm bg-background"
                            value={w.slotDurationMinutes}
                            onChange={(e) => updateWindow(idx, { slotDurationMinutes: Number(e.target.value) })}
                            aria-label={`Duração da consulta na janela ${idx + 1}`}
                          >
                            {[15, 20, 30, 45, 60].map((m) => (
                              <option key={m} value={m}>
                                {m} min
                              </option>
                            ))}
                          </select>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="ml-auto text-destructive"
                            onClick={() => removeWindow(idx)}
                            aria-label={`Remover janela ${idx + 1}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Badge variant="secondary">
                            {WEEKDAYS.find((d) => d.value === w.dayOfWeek)?.label ?? w.dayOfWeek}
                          </Badge>
                          <span>
                            {w.startTime} – {w.endTime}
                          </span>
                          <span className="text-muted-foreground">({w.slotDurationMinutes} min por consulta)</span>
                          {editableWindows.findIndex((window) => window.dayOfWeek === w.dayOfWeek) === idx &&
                            editableLunchBreaks.find((breakTime) => breakTime.dayOfWeek === w.dayOfWeek) && (
                              <span className="text-muted-foreground">
                                · Almoço{" "}
                                {editableLunchBreaks.find((breakTime) => breakTime.dayOfWeek === w.dayOfWeek)?.startTime}–
                                {editableLunchBreaks.find((breakTime) => breakTime.dayOfWeek === w.dayOfWeek)?.endTime}
                              </span>
                            )}
                        </>
                      )}
                    </div>
                  ))}
                  {draftWindows && (
                    <>
                      <div className="space-y-2 rounded-md border p-3">
                        <p className="text-sm font-medium">Intervalo para almoço (1 hora)</p>
                        {editableLunchBreaks.map((breakTime) => (
                          <div key={breakTime.dayOfWeek} className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="w-20">
                              {WEEKDAYS.find((day) => day.value === breakTime.dayOfWeek)?.label}
                            </span>
                            <input
                              type="time"
                              max="22:59"
                              className="border rounded-md h-8 px-2 text-sm bg-background"
                              value={breakTime.startTime}
                              onChange={(e) => updateLunchStart(breakTime.dayOfWeek, e.target.value)}
                              aria-label={`Início do almoço de ${WEEKDAYS.find((day) => day.value === breakTime.dayOfWeek)?.label}`}
                            />
                            <span>até</span>
                            <span className="min-w-16 rounded-md bg-muted px-2 py-1 text-center">
                              {breakTime.endTime}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button size="sm" variant="outline" onClick={addWindow} className="gap-1.5">
                          <Plus className="h-3.5 w-3.5" /> Adicionar horário
                        </Button>
                        <Button
                          size="sm"
                          onClick={saveWindows}
                          disabled={
                            setAvailabilityMutation.isPending ||
                            editableLunchBreaks.some((breakTime) => !breakTime.startTime || !breakTime.endTime)
                          }
                        >
                          {setAvailabilityMutation.isPending ? "Salvando..." : "Salvar disponibilidade"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={cancelEditing}>
                          Cancelar
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>

            <section aria-labelledby="daily-schedule-heading" className="space-y-3 border-t pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="daily-schedule-heading" className="text-sm font-semibold flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" /> Horários Disponíveis
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    {canManageAnyAgenda
                      ? "Selecione uma data e clique em um horário livre para agendar uma consulta."
                      : "Selecione uma data para ver os horários livres e ocupados da profissional."}
                  </p>
                </div>
                <DateInput
                  className="border rounded-md h-8 px-2 text-sm bg-background"
                  value={date}
                  onValueChange={setDate}
                  required
                  aria-label="Data para consultar horários"
                />
              </div>
              {slotsLoading || availLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : visibleSlots.length === 0 ? (
                <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                  {editableWindows.length === 0 ? (
                    <p>Configure a disponibilidade semanal acima para ver os horários deste dia.</p>
                  ) : !editableWindows.some((window) => window.dayOfWeek === selectedWeekday) ? (
                    <>
                      <p>Esta profissional não atende na {selectedWeekdayLabel}.</p>
                      {configuredWeekdays.length > 0 && (
                        <p className="mt-1">Dias de atendimento: {configuredWeekdays.join(", ")}.</p>
                      )}
                    </>
                  ) : (
                    <p>Não há horários disponíveis para esta data.</p>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {visibleSlots.map((s) => (
                    <button
                      key={s.startTime}
                      type="button"
                      disabled={!s.available || !canManageAnyAgenda || !!draftWindows}
                      onClick={() => openBookingDialog({ date, startTime: s.startTime })}
                      data-testid={`slot-${s.startTime}`}
                      className={`text-xs px-2.5 py-1.5 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed ${
                        s.available
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700 enabled:hover:bg-emerald-100"
                          : "bg-muted text-muted-foreground line-through"
                      }`}
                    >
                      {s.startTime} · {s.available ? "Livre" : "Ocupado"}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Verde = livre; cinza = ocupado. Os horários exibidos não incluem dados clínicos dos pacientes.
                {draftWindows && " Salve as alterações acima para atualizar os horários desta data."}
              </p>
            </section>
          </CardContent>
        </Card>

        {canViewClinicAgenda && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarDays className="h-4 w-4" /> Consultas da clínica
                {!canManageAnyAgenda && (
                  <Badge variant="outline" className="font-normal">
                    Somente leitura
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                {canManageAnyAgenda && (
                  <Button size="sm" onClick={() => openBookingDialog()} className="gap-1.5" data-testid="new-appointment-button">
                    <Plus className="h-3.5 w-3.5" /> Nova consulta
                  </Button>
                )}
                {doctorsLoading ? (
                  <Skeleton className="h-8 w-48" />
                ) : (
                  <DoctorMultiSelect doctors={doctors} selected={selectedDoctorIds} onChange={setSelectedDoctorIds} />
                )}
                <Tabs
                  value={clinicAppointmentsView}
                  onValueChange={(v) => setClinicAppointmentsView(v as "list" | "calendar")}
                >
                  <TabsList>
                    <TabsTrigger value="list" data-testid="clinic-appointments-view-list">
                      <List className="h-3.5 w-3.5 mr-1" /> Lista
                    </TabsTrigger>
                    <TabsTrigger value="calendar" data-testid="clinic-appointments-view-calendar">
                      <CalendarDays className="h-3.5 w-3.5 mr-1" /> Calendário
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </CardHeader>
            <CardContent>
              {clinicAppointmentsLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : clinicAppointments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma consulta encontrada.</p>
              ) : clinicAppointmentsView === "calendar" ? (
                <AppointmentsCalendar
                  appointments={clinicAppointments}
                  showDoctor
                  conflictIds={conflictAppointmentIds}
                />
              ) : (
                <div className="space-y-3">
                  {selectedDoctorIds.length === 0 && (
                    <DoctorLegend appointments={clinicAppointments} testId="list-doctor-legend" />
                  )}
                  {conflictAppointmentIds.size > 0 && (
                    <div
                      className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
                      data-testid="conflict-summary"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {conflictAppointmentIds.size} consulta(s) com conflito: mesmo profissional, mais de um paciente no mesmo horário.
                    </div>
                  )}
                  <div className="space-y-2">
                    {clinicAppointments.map((appt) => (
                      <AppointmentRow
                        key={appt.id}
                        appt={appt}
                        showDoctor
                        isConflict={conflictAppointmentIds.has(appt.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {isViewingSelf && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-4 w-4" /> Histórico de Consultas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {appointmentsLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <>
                  <div>
                    <h3 className="text-sm font-medium mb-2">
                      Próximas ({upcomingAppointments.length})
                    </h3>
                    {upcomingAppointments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhuma consulta futura agendada.</p>
                    ) : (
                      <div className="space-y-2">
                        {upcomingAppointments.map((a) => (
                          <div
                            key={a.id}
                            data-testid={`appointment-upcoming-${a.id}`}
                            className="flex flex-wrap items-center gap-2 text-sm border rounded-md p-2"
                          >
                            <Badge variant="secondary">{formatDateLabel(a.date)}</Badge>
                            <span>{a.startTime}</span>
                            <span className="text-muted-foreground">com</span>
                            <span className="font-medium">{a.patientName}</span>
                            <Badge className="ml-auto bg-blue-100 text-blue-700 hover:bg-blue-100 border-0 font-normal">
                              {appointmentStatusLabels[a.status] ?? a.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-medium mb-2">
                      Passadas ({pastAppointments.length})
                    </h3>
                    {pastAppointments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhuma consulta anterior.</p>
                    ) : (
                      <div className="space-y-2">
                        {pastAppointments.map((a) => (
                          <div
                            key={a.id}
                            data-testid={`appointment-past-${a.id}`}
                            className="border rounded-md p-2 text-sm space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="secondary">{formatDateLabel(a.date)}</Badge>
                              <span>{a.startTime}</span>
                              <span className="text-muted-foreground">com</span>
                              <span className="font-medium">{a.patientName}</span>
                              <Badge
                                className={`ml-auto border-0 font-normal ${
                                  a.status === "completed"
                                    ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                                    : "bg-red-100 text-red-700 hover:bg-red-100"
                                }`}
                              >
                                {appointmentStatusLabels[a.status] ?? a.status}
                              </Badge>
                            </div>
                            {a.review && (
                              <div className="flex items-start gap-1.5 pl-1 pt-1 border-t">
                                <span className="flex items-center gap-0.5 shrink-0">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`h-3 w-3 ${
                                        i < a.review!.rating
                                          ? "fill-amber-500 text-amber-500"
                                          : "text-muted-foreground/30"
                                      }`}
                                    />
                                  ))}
                                </span>
                                {a.review.comment && (
                                  <span className="text-muted-foreground text-xs">{a.review.comment}</span>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
        <DialogContent data-testid="new-appointment-dialog">
          <DialogHeader>
            <DialogTitle>Nova consulta</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium mb-1 block">Profissional</label>
              <select
                className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                value={bookingDoctorId ?? ""}
                onChange={(e) => {
                  setBookingDoctorId(Number(e.target.value));
                  setBookingStartTime(null);
                }}
                data-testid="booking-doctor-select"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({specialtyLabels[d.specialty] ?? d.specialty})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Paciente</label>
              {bookingPatientsLoading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <select
                  className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                  value={bookingPatientId ?? ""}
                  onChange={(e) => {
                    const patientId = Number(e.target.value);
                    const selectedPatient = bookingPatients.find((patient) => patient.id === patientId);
                    const insuranceName = selectedPatient?.insuranceName?.trim() ?? "";
                    setBookingPatientId(patientId);
                    if (insuranceName || selectedPatient?.paymentType === "convenio") {
                      setBookingPriceType("convenio");
                    } else {
                      setBookingPriceType(null);
                    }
                  }}
                  data-testid="booking-patient-select"
                >
                  <option value="" disabled>
                    Selecione um paciente
                  </option>
                  {bookingPatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Data</label>
              <DateInput
                className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                value={bookingDate}
                required
                onValueChange={(value) => {
                  setBookingDate(value);
                  setBookingStartTime(null);
                }}
                data-testid="booking-date-input"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Horário</label>
              {bookingSlotsLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : availableBookingSlots.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma janela de atendimento neste dia.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {availableBookingSlots.map((s) => (
                    <button
                      key={s.startTime}
                      type="button"
                      disabled={!s.available}
                      onClick={() => setBookingStartTime(s.startTime)}
                      data-testid={`booking-slot-${s.startTime}`}
                      className={`text-xs px-2.5 py-1.5 rounded-md border ${
                        !s.available
                          ? "bg-muted text-muted-foreground line-through cursor-not-allowed"
                          : bookingStartTime === s.startTime
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-emerald-50 border-emerald-200 text-emerald-700"
                      }`}
                    >
                      {s.startTime}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Modalidade</label>
              {/* TODO (negócio): definir se o agendamento sem pagamento antecipado será permitido e por clínica/profissional. */}
              <select
                className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                value={bookingModality}
                onChange={(e) => setBookingModality(e.target.value as "presencial" | "teleconsulta")}
                data-testid="booking-modality-select"
              >
                <option value="presencial">Presencial</option>
                <option value="teleconsulta">Teleconsulta</option>
              </select>
            </div>
            {bookingModality === "teleconsulta" && (
              <div>
                <label className="text-sm font-medium mb-1 block">Link da reunião</label>
                <input
                  type="url"
                  className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                  placeholder="https://meet.google.com/..."
                  value={bookingMeetingLink}
                  onChange={(e) => setBookingMeetingLink(e.target.value)}
                  data-testid="booking-meeting-link-input"
                />
              </div>
            )}
            {bookingDoctor && (
              <div className="space-y-2">
                <div>
                  <label className="text-sm font-medium mb-1 block">Tipo de consulta</label>
                  <select
                    className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                    value={bookingPriceType ?? ""}
                    onChange={(e) => {
                      const value = e.target.value;
                      setBookingPriceType(value === "particular" || value === "convenio" ? value : null);
                    }}
                    data-testid="booking-price-type-select"
                  >
                    <option value="">Não informado</option>
                    <option value="particular">
                      Particular
                      {bookingDoctor.consultationPrice != null ? ` — ${formatCurrencyBRL(bookingDoctor.consultationPrice)}` : ""}
                    </option>
                    <option value="convenio">
                      Convênio{bookingInsuranceName ? ` — ${bookingInsuranceName}` : ""}
                    </option>
                  </select>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsBookingOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={submitBooking}
              disabled={
                !bookingDoctorId ||
                !bookingPatientId ||
                !bookingStartTime ||
                createAppointmentMutation.isPending ||
                (bookingPriceType === "convenio" && !bookingInsuranceName.trim())
              }
              data-testid="submit-new-appointment"
            >
              {createAppointmentMutation.isPending ? "Marcando..." : "Marcar consulta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!dayDetail} onOpenChange={(open) => !open && setDayDetail(null)}>
        <DialogContent data-testid="day-detail-dialog">
          <DialogHeader>
            <DialogTitle>
              {dayDetail ? formatDateLabel(dayDetail.date) : ""} · {dayDetail?.appointments.length ?? 0} consulta(s)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {dayDetail?.appointments
              .slice()
              .sort((a, b) => a.startTime.localeCompare(b.startTime))
              .map((appt) => (
                <AppointmentRow
                  key={appt.id}
                  appt={appt}
                  showDoctor={dayDetail.showDoctor}
                  isConflict={conflictAppointmentIds.has(appt.id)}
                />
              ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDayDetail(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingAppointment} onOpenChange={(open) => !open && setEditingAppointment(null)}>
        <DialogContent data-testid="edit-appointment-dialog" className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar consulta</DialogTitle>
          </DialogHeader>
          {editingAppointment && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Paciente: {editingAppointment.patientName}</p>
              <div>
                <label className="text-sm font-medium mb-1 block">Profissional</label>
                <select
                  className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                  value={editDoctorId ?? ""}
                  onChange={(e) => {
                    setEditDoctorId(Number(e.target.value));
                    setEditStartTime(null);
                  }}
                  disabled={!canManageAnyAgenda}
                  data-testid="edit-doctor-select"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({specialtyLabels[d.specialty] ?? d.specialty})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Data</label>
                <DateInput
                  className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                  value={editDate}
                  required
                  onValueChange={(value) => {
                    setEditDate(value);
                    setEditStartTime(null);
                  }}
                  data-testid="edit-date-input"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Horário</label>
                {editSlotsLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : editSlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma janela de atendimento neste dia.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {editSlots.map((s) => {
                      const isCurrentSlot =
                        editingAppointment.date === editDate &&
                        editingAppointment.startTime === s.startTime &&
                        editingAppointment.doctorId === editDoctorId;
                      const isSelectable = s.available || isCurrentSlot;
                      return (
                        <button
                          key={s.startTime}
                          type="button"
                          disabled={!isSelectable}
                          onClick={() => setEditStartTime(s.startTime)}
                          data-testid={`edit-slot-${s.startTime}`}
                          className={`text-xs px-2.5 py-1.5 rounded-md border ${
                            !isSelectable
                              ? "bg-muted text-muted-foreground line-through cursor-not-allowed"
                              : editStartTime === s.startTime
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-emerald-50 border-emerald-200 text-emerald-700"
                          }`}
                        >
                          {s.startTime}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Anotação / recado <span className="text-muted-foreground font-normal">(opcional)</span></label>
                <textarea
                  className="border rounded-md px-3 py-2 text-sm bg-background w-full min-h-[70px]"
                  placeholder="Deixe um recado importante sobre esta consulta"
                  maxLength={1000}
                  value={editStaffNote}
                  onChange={(e) => setEditStaffNote(e.target.value)}
                  data-testid="edit-staff-note"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Status</label>
                <select
                  className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as "scheduled" | "completed" | "cancelled")}
                  data-testid="edit-status-select"
                >
                  <option value="scheduled">{appointmentStatusLabels.scheduled}</option>
                  <option value="completed">{appointmentStatusLabels.completed}</option>
                  <option value="cancelled">{appointmentStatusLabels.cancelled}</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Modalidade</label>
                <select
                  className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                  value={editModality}
                  onChange={(e) => setEditModality(e.target.value as "presencial" | "teleconsulta")}
                  data-testid="edit-modality-select"
                >
                  <option value="presencial">Presencial</option>
                  <option value="teleconsulta">Teleconsulta</option>
                </select>
              </div>
              {editModality === "teleconsulta" && (
                <div>
                  <label className="text-sm font-medium mb-1 block">Link da reunião</label>
                  <input
                    type="url"
                    className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                    placeholder="https://meet.google.com/..."
                    value={editMeetingLink}
                    onChange={(e) => setEditMeetingLink(e.target.value)}
                    data-testid="edit-meeting-link-input"
                  />
                </div>
              )}

              <div className="border-t pt-3 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <CircleDollarSign className="h-4 w-4" /> Pagamento
                </h3>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={editIsPaid}
                    onChange={(e) => setEditIsPaid(e.target.checked)}
                    data-testid="edit-payment-is-paid"
                  />
                  Consulta paga
                </label>
                <div>
                  <label className="text-sm font-medium mb-1 block">Forma de pagamento</label>
                  <select
                    className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value as typeof editPaymentMethod)}
                    data-testid="edit-payment-method-select"
                  >
                    <option value="">Não informado</option>
                    <option value="dinheiro">Dinheiro</option>
                    <option value="cartao">Cartão</option>
                    <option value="pix">Pix</option>
                    <option value="convenio">
                      Convênio{editInsuranceName.trim() ? ` — ${editInsuranceName.trim()}` : ""}
                    </option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Pago por</label>
                  <input
                    type="text"
                    className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                    placeholder="Nome de quem efetuou o pagamento"
                    value={editPaidBy}
                    onChange={(e) => setEditPaidBy(e.target.value)}
                    data-testid="edit-payment-paid-by"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">CPF do pagador <span className="text-muted-foreground font-normal">(opcional)</span></label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                    placeholder="000.000.000-00"
                    value={editPayerCpf}
                    onChange={(e) => { setEditPayerCpf(formatCpf(e.target.value)); setPaymentError(""); }}
                    data-testid="edit-payment-payer-cpf"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Observações</label>
                  <textarea
                    className="border rounded-md px-3 py-2 text-sm bg-background w-full min-h-[60px]"
                    placeholder="Observações sobre o pagamento"
                    value={editPaymentNotes}
                    onChange={(e) => setEditPaymentNotes(e.target.value)}
                    data-testid="edit-payment-notes"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Comprovante</label>
                  {editPaymentProofUrl ? (
                    <div className="flex items-center gap-2 text-sm">
                      <StorageLink
                        href={editPaymentProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline flex items-center gap-1"
                        data-testid="payment-proof-link"
                      >
                        Ver comprovante <ExternalLink className="h-3 w-3" />
                      </StorageLink>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditPaymentProofUrl(null);
                          setPaymentProofFile(null);
                        }}
                        data-testid="remove-payment-proof"
                      >
                        Remover
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={paymentProofUploading}
                      onClick={() => paymentFileInputRef.current?.click()}
                      data-testid="upload-payment-proof"
                    >
                      <Upload className="h-3.5 w-3.5 mr-1.5" />
                      {paymentProofUploading ? "Enviando..." : "Enviar foto do comprovante"}
                    </Button>
                  )}
                  <input
                    ref={paymentFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handlePaymentProofUpload(file);
                      e.target.value = "";
                    }}
                    data-testid="payment-proof-input"
                  />
                  {paymentError && <p className="text-xs text-destructive mt-1">{paymentError}</p>}
                </div>
              </div>

              {editDoctor && (
                <div className="space-y-2">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Tipo de consulta</label>
                    <select
                      className="border rounded-md h-9 px-3 text-sm bg-background w-full"
                      value={editPriceType ?? ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        setEditPriceType(value === "particular" || value === "convenio" ? value : null);
                      }}
                      data-testid="edit-price-type-select"
                    >
                      <option value="">Não informado</option>
                      <option value="particular">
                        Particular
                        {editDoctor.consultationPrice != null ? ` — ${formatCurrencyBRL(editDoctor.consultationPrice)}` : ""}
                      </option>
                      <option value="convenio">Convênio{editInsuranceName ? ` — ${editInsuranceName}` : ""}</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditingAppointment(null)}>
              Cancelar
            </Button>
            <Button
              onClick={submitEdit}
              disabled={
                !editDoctorId ||
                !editStartTime ||
                updateAppointmentMutation.isPending ||
                (editPriceType === "convenio" && !editInsuranceName.trim())
              }
              data-testid="submit-edit-appointment"
            >
              {updateAppointmentMutation.isPending ? "Salvando..." : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
