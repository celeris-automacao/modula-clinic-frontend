import { useEffect, useRef, useState } from "react";
import { useRoute, Link } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { StorageImage } from "@/components/StorageImage";
import { useAuth } from "@/context/AuthContext";
import {
  useListMyClinics,
  useUpdateClinic,
  useSelectClinic,
  useListDoctors,
  useCreateDoctor,
  useUpdateDoctor,
  useDeleteDoctor,
  useReassignDoctorPatients,
  useGetClinicSettings,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/utils/uploadFile";
import { formatCpf, formatPhone, getCpfError, getPhoneError } from "@/lib/input-masks";
import {
  Building2,
  Users,
  Stethoscope,
  Plus,
  Copy,
  Check,
  Trash2,
  AlertTriangle,
  ArrowRightLeft,
  ArrowLeft,
  Pencil,
  Loader2,
  Upload,
  CreditCard,
  ArrowRight,
} from "lucide-react";

const DEFAULT_COLOR = "#16a34a";

const specialtyLabels: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

export default function ClinicDetailPage() {
  const [, params] = useRoute("/clinics/:id");
  const clinicId = Number(params?.id ?? 0);
  const { clinicId: activeClinicId, setClinic } = useAuth();
  const { toast } = useToast();

  const { data: clinics = [], isLoading: clinicsLoading, refetch: refetchClinics } = useListMyClinics();
  const clinic = clinics.find((c) => c.id === clinicId);

  const selectClinicMutation = useSelectClinic();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState(false);

  useEffect(() => {
    if (!clinicId || !clinic) return;
    if (activeClinicId === clinicId) return;
    setSwitching(true);
    setSwitchError(false);
    selectClinicMutation.mutate(
      { data: { clinicId } },
      {
        onSuccess: (data) => {
          setClinic(clinicId, clinic.name, data.token);
          setSwitching(false);
        },
        onError: () => {
          setSwitching(false);
          setSwitchError(true);
        },
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, clinic?.id, activeClinicId]);

  const contextReady = activeClinicId === clinicId;

  const updateMutation = useUpdateClinic();
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", primaryColor: DEFAULT_COLOR, logoUrl: null as string | null });
  const [logoChanged, setLogoChanged] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleOpenEdit() {
    if (!clinic) return;
    setEditForm({
      name: clinic.name,
      primaryColor: clinic.primaryColor ?? DEFAULT_COLOR,
      logoUrl: clinic.logoUrl ?? null,
    });
    setLogoChanged(false);
    setEditOpen(true);
  }

  async function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Formato inválido", description: "Selecione uma imagem (PNG, JPG, SVG).", variant: "destructive" });
      return;
    }
    setUploadingLogo(true);
    try {
      const objectPath = await uploadFile(file);
      setEditForm((f) => ({ ...f, logoUrl: objectPath }));
      setLogoChanged(true);
    } catch {
      toast({ title: "Erro ao enviar logo", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleSubmitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editForm.name.trim() || !clinic) {
      toast({ title: "Informe o nome da clínica", variant: "destructive" });
      return;
    }
    updateMutation.mutate(
      {
        id: clinic.id,
        data: {
          name: editForm.name.trim(),
          primaryColor: editForm.primaryColor,
          ...(logoChanged ? { logoUrl: editForm.logoUrl } : {}),
        },
      },
      {
        onSuccess: () => {
          refetchClinics();
          toast({ title: "Clínica atualizada com sucesso!" });
          setEditOpen(false);
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error || "Tente novamente.";
          toast({ title: "Erro ao atualizar clínica", description: msg, variant: "destructive" });
        },
      }
    );
  }

  const { data: doctors = [], isLoading: doctorsLoading, refetch: refetchDoctors } = useListDoctors({
    query: { enabled: contextReady, queryKey: ["clinic-detail-doctors", clinicId] },
  });
  const createDoctorMutation = useCreateDoctor();
  const updateDoctorMutation = useUpdateDoctor();
  const deleteDoctorMutation = useDeleteDoctor();
  const reassignMutation = useReassignDoctorPatients();

  const [doctorDialogOpen, setDoctorDialogOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<{ id: number } | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("general");
  const [bio, setBio] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<{ id: number; name: string; patientCount: number } | null>(null);
  const [reassignTargetDoctorId, setReassignTargetDoctorId] = useState<number | "">("");

  function resetDoctorForm() {
    setName("");
    setEmail("");
    setSpecialty("general");
    setBio("");
    setCpf("");
    setPhone("");
  }

  function handleOpenDoctorDialog() {
    resetDoctorForm();
    setEditingDoctor(null);
    setTempPassword(null);
    setDoctorDialogOpen(true);
  }

  function handleOpenEditDoctorDialog(doctor: {
    id: number;
    name: string;
    email: string;
    specialty: string;
    bio?: string | null;
    cpf?: string | null;
    phone?: string | null;
  }) {
    setEditingDoctor({ id: doctor.id });
    setName(doctor.name);
    setEmail(doctor.email);
    setSpecialty(doctor.specialty ?? "general");
    setBio(doctor.bio ?? "");
    setCpf(formatCpf(doctor.cpf ?? ""));
    setPhone(formatPhone(doctor.phone ?? ""));
    setTempPassword(null);
    setDoctorDialogOpen(true);
  }

  function handleCloseDoctorDialog() {
    setDoctorDialogOpen(false);
    setEditingDoctor(null);
    setTempPassword(null);
    resetDoctorForm();
  }

  function handleSubmitDoctor(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !specialty.trim() || (!editingDoctor && !email.trim())) {
      toast({ title: editingDoctor ? "Preencha nome e especialidade" : "Preencha nome, email e especialidade", variant: "destructive" });
      return;
    }
    const contactError = getCpfError(cpf) ?? getPhoneError(phone);
    if (contactError) {
      toast({ title: "Dados inválidos", description: contactError, variant: "destructive" });
      return;
    }

    if (editingDoctor) {
      updateDoctorMutation.mutate(
        {
          doctorId: editingDoctor.id,
          data: {
            name: name.trim(),
            specialty: specialty.trim(),
            bio: bio.trim() || undefined,
            cpf: cpf.trim() || null,
            phone: phone.trim() || null,
          },
        },
        {
          onSuccess: () => {
            refetchDoctors();
            toast({ title: "Profissional atualizado com sucesso!" });
            handleCloseDoctorDialog();
          },
          onError: (err: any) => {
            const msg = err?.response?.data?.error || "Tente novamente.";
            toast({ title: "Erro ao atualizar profissional", description: msg, variant: "destructive" });
          },
        }
      );
      return;
    }

    createDoctorMutation.mutate(
      {
        data: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          specialty: specialty.trim(),
          bio: bio.trim() || undefined,
          cpf: cpf.trim() || undefined,
          phone: phone.trim() || undefined,
        },
      },
      {
        onSuccess: (data: any) => {
          if (data.temporaryPassword) setTempPassword(data.temporaryPassword);
          refetchDoctors();
          refetchClinics();
          toast({ title: "Profissional cadastrado com sucesso!" });
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error || "Tente novamente.";
          toast({ title: "Erro ao cadastrar profissional", description: msg, variant: "destructive" });
        },
      }
    );
  }

  function copyPassword() {
    if (tempPassword) {
      navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleCloseRemoveDialog() {
    setRemoveTarget(null);
    setReassignTargetDoctorId("");
  }

  function handleConfirmRemove() {
    if (!removeTarget) return;
    const needsForce = removeTarget.patientCount > 0;
    deleteDoctorMutation.mutate(
      { doctorId: removeTarget.id, params: needsForce ? { force: true } : undefined },
      {
        onSuccess: () => {
          refetchDoctors();
          refetchClinics();
          toast({ title: `${removeTarget.name} foi removido da equipe.` });
          handleCloseRemoveDialog();
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error || "Tente novamente.";
          toast({ title: "Erro ao remover profissional", description: msg, variant: "destructive" });
          handleCloseRemoveDialog();
        },
      }
    );
  }

  function handleReassignAndRemove() {
    if (!removeTarget || !reassignTargetDoctorId) return;
    reassignMutation.mutate(
      { doctorId: removeTarget.id, data: { targetDoctorId: Number(reassignTargetDoctorId) } },
      {
        onSuccess: (data: any) => {
          const count = data?.reassignedCount ?? 0;
          toast({
            title: `${count} paciente${count !== 1 ? "s" : ""} reatribuído${count !== 1 ? "s" : ""} com sucesso.`,
          });
          deleteDoctorMutation.mutate(
            { doctorId: removeTarget.id },
            {
              onSuccess: () => {
                refetchDoctors();
                refetchClinics();
                toast({ title: `${removeTarget.name} foi removido da equipe.` });
                handleCloseRemoveDialog();
              },
              onError: (err: any) => {
                refetchDoctors();
                const msg = err?.response?.data?.error || "Tente novamente.";
                toast({ title: "Erro ao remover profissional", description: msg, variant: "destructive" });
                handleCloseRemoveDialog();
              },
            }
          );
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error || "Tente novamente.";
          toast({ title: "Erro ao reatribuir pacientes", description: msg, variant: "destructive" });
        },
      }
    );
  }

  const availableDoctorsForReassign = doctors.filter((d) => d.id !== removeTarget?.id);
  const isDoctorActionBusy = deleteDoctorMutation.isPending || reassignMutation.isPending;

  const { data: settings } = useGetClinicSettings({
    query: { enabled: contextReady, queryKey: ["clinic-detail-settings", clinicId] },
  });
  const doctorCount = settings?.doctorCount ?? doctors.length;
  const doctorLimit = settings?.doctorLimit ?? null;
  const usagePct = doctorLimit ? Math.min((doctorCount / doctorLimit) * 100, 100) : 0;
  const usageColor = usagePct >= 90 ? "bg-red-500" : usagePct >= 70 ? "bg-amber-500" : "bg-emerald-500";

  if (clinicsLoading) {
    return (
      <AppShell>
        <div className="space-y-3">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </AppShell>
    );
  }

  if (!clinic) {
    return (
      <AppShell>
        <div className="text-center py-16">
          <p className="text-muted-foreground">Clínica não encontrada.</p>
          <Link href="/clinics">
            <Button variant="outline" className="mt-4 gap-2">
              <ArrowLeft className="h-4 w-4" />
              Voltar para clínicas
            </Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  if (switching || !contextReady) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">
            {switchError ? "Não foi possível abrir esta clínica." : "Carregando clínica..."}
          </p>
          {switchError && (
            <Link href="/clinics">
              <Button variant="outline" size="sm" className="gap-2 mt-2">
                <ArrowLeft className="h-4 w-4" />
                Voltar para clínicas
              </Button>
            </Link>
          )}
        </div>
      </AppShell>
    );
  }

  const logo = clinic.logoUrl;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back */}
        <Link href="/clinics">
          <Button variant="ghost" size="sm" className="gap-1.5 -ml-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Voltar para clínicas
          </Button>
        </Link>

        {/* Header */}
        <Card>
          <CardContent className="pt-6 pb-5">
            <div className="flex items-start gap-4">
              <div
                className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
                style={{ backgroundColor: `${clinic.primaryColor ?? DEFAULT_COLOR}22` }}
              >
                {logo ? (
                  <StorageImage
                    src={logo}
                    alt={clinic.name}
                    className="h-full w-full object-cover"
                    fallback={<Building2 className="h-6 w-6" style={{ color: clinic.primaryColor ?? DEFAULT_COLOR }} />}
                  />
                ) : (
                  <Building2 className="h-6 w-6" style={{ color: clinic.primaryColor ?? DEFAULT_COLOR }} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold text-foreground truncate">{clinic.name}</h1>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-full border border-black/10"
                      style={{ backgroundColor: clinic.primaryColor ?? DEFAULT_COLOR }}
                    />
                    <span className="text-xs text-muted-foreground">{clinic.primaryColor ?? DEFAULT_COLOR}</span>
                  </span>
                  <Badge variant="secondary" className="gap-1">
                    <Stethoscope className="h-3 w-3" />
                    {doctorCount} profissional{doctorCount !== 1 ? "is" : ""}
                  </Badge>
                  <Badge>{settings?.planLabel ?? "—"}</Badge>
                </div>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5 shrink-0" onClick={handleOpenEdit}>
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Team */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Equipe de Profissionais</h2>
            <Button onClick={handleOpenDoctorDialog} size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              Adicionar Profissional
            </Button>
          </div>

          {doctorsLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
            </div>
          ) : doctors.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Stethoscope className="h-9 w-9 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Nenhum profissional cadastrado nesta clínica ainda.</p>
                <Button variant="outline" className="mt-4 gap-2" onClick={handleOpenDoctorDialog}>
                  <Plus className="h-4 w-4" />
                  Adicionar o primeiro profissional
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {doctors.map((doctor) => (
                <Card key={doctor.id} className="hover:border-primary/50 transition-colors">
                  <CardContent className="pt-6 pb-5">
                    <div className="flex items-start gap-4">
                      <UserAvatar
                        name={doctor.name}
                        avatarUrl={doctor.avatarUrl}
                        size="md"
                        colorClass="bg-blue-100 text-blue-600"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground truncate">{doctor.name}</p>
                        <p className="text-sm text-muted-foreground truncate">{doctor.email}</p>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <Badge variant="secondary">{specialtyLabels[doctor.specialty] ?? doctor.specialty}</Badge>
                          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0 font-normal">
                            Ativo
                          </Badge>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {doctor.patientCount} paciente{doctor.patientCount !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                          onClick={() => handleOpenEditDoctorDialog(doctor)}
                          title="Editar profissional"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setRemoveTarget({ id: doctor.id, name: doctor.name, patientCount: doctor.patientCount ?? 0 })}
                          title="Remover profissional"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Plan */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">Plano Contratado</h2>
          <Card className="border-2 border-primary/20 bg-primary/5">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <span className="font-semibold text-foreground">
                    Plano {settings?.planLabel ?? "—"}
                  </span>
                  {settings?.planPrice && <Badge>{settings.planPrice}</Badge>}
                </div>
                <Link href="/billing">
                  <Button variant="outline" size="sm" className="gap-1.5">
                    Gerenciar plano
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Profissionais cadastrados</span>
                  <span className="font-semibold">
                    {doctorCount} / {doctorLimit ?? "∞"}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${usageColor}`}
                    style={{ width: doctorLimit ? `${usagePct}%` : "30%" }}
                  />
                </div>
                {doctorLimit && usagePct >= 90 && (
                  <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Você está próximo do limite. Considere fazer upgrade.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit clinic dialog */}
      <Dialog open={editOpen} onOpenChange={(open) => { if (!open) setEditOpen(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Clínica</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clinic-name">Nome da clínica *</Label>
              <Input
                id="clinic-name"
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="clinic-color">Cor principal</Label>
              <div className="flex items-center gap-3">
                <input
                  id="clinic-color"
                  type="color"
                  value={editForm.primaryColor}
                  onChange={(e) => setEditForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="h-10 w-14 rounded-md border border-input cursor-pointer"
                />
                <Input
                  value={editForm.primaryColor}
                  onChange={(e) => setEditForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="flex-1"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Logo da clínica</Label>
              <div className="flex items-center gap-3">
                <div
                  className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden border border-input cursor-pointer"
                  style={{ backgroundColor: `${editForm.primaryColor}22` }}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploadingLogo ? (
                    <Loader2 className="h-5 w-5 animate-spin" style={{ color: editForm.primaryColor }} />
                  ) : editForm.logoUrl ? (
                    <StorageImage
                      src={editForm.logoUrl}
                      alt="Logo"
                      className="h-full w-full object-cover"
                      fallback={<Building2 className="h-6 w-6" style={{ color: editForm.primaryColor }} />}
                    />
                  ) : (
                    <Building2 className="h-6 w-6" style={{ color: editForm.primaryColor }} />
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadingLogo}
                >
                  <Upload className="h-4 w-4" />
                  {editForm.logoUrl ? "Trocar logo" : "Enviar logo"}
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoFile}
                  disabled={uploadingLogo}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setEditOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" disabled={updateMutation.isPending || uploadingLogo}>
                {updateMutation.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add/edit doctor dialog */}
      <Dialog open={doctorDialogOpen} onOpenChange={(open) => { if (!open) handleCloseDoctorDialog(); }}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingDoctor ? "Editar Profissional de Saúde" : "Adicionar Profissional de Saúde"}</DialogTitle>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Profissional cadastrado com sucesso. Compartilhe a senha temporária abaixo para o primeiro acesso.
              </p>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                <p className="text-xs font-medium text-emerald-800">Senha temporária</p>
                <div className="flex items-center gap-2 bg-white border border-emerald-200 rounded-md px-3 py-2">
                  <code className="text-base font-mono text-emerald-700 flex-1">{tempPassword}</code>
                  <Button variant="ghost" size="sm" onClick={copyPassword} className="gap-1 shrink-0">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                </div>
                <p className="text-xs text-emerald-700">
                  Esta senha só é exibida agora. Salve-a antes de fechar.
                </p>
              </div>
              <Button className="w-full" onClick={handleCloseDoctorDialog}>Fechar</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmitDoctor} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="prof-name">Nome completo *</Label>
                <Input
                  id="prof-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dra. Ana Costa"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prof-email">Email {editingDoctor ? "" : "*"}</Label>
                <Input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ana@clinica.com"
                  required={!editingDoctor}
                  disabled={!!editingDoctor}
                  title={editingDoctor ? "O email não pode ser alterado" : undefined}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="prof-cpf">CPF (opcional)</Label>
                  <Input
                    id="prof-cpf"
                    inputMode="numeric"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    placeholder="000.000.000-00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="prof-phone">Telefone (opcional)</Label>
                  <Input
                    id="prof-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="prof-specialty">Especialidade *</Label>
                <Input
                  id="prof-specialty"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="Ex.: Cardiologista"
                  maxLength={100}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prof-bio">Bio (opcional)</Label>
                <Input
                  id="prof-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Especialista em emagrecimento saudável..."
                />
              </div>
              {!editingDoctor && (
                <p className="text-xs text-muted-foreground">
                  Uma senha temporária será gerada. Compartilhe-a com o profissional para o primeiro acesso.
                </p>
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={handleCloseDoctorDialog}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={editingDoctor ? updateDoctorMutation.isPending : createDoctorMutation.isPending}
                >
                  {editingDoctor
                    ? updateDoctorMutation.isPending ? "Salvando..." : "Salvar alterações"
                    : createDoctorMutation.isPending ? "Cadastrando..." : "Cadastrar"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Remove doctor dialog */}
      <AlertDialog open={!!removeTarget} onOpenChange={(open) => { if (!open) handleCloseRemoveDialog(); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover profissional?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  <strong>{removeTarget?.name}</strong> será removido da equipe e perderá acesso à plataforma imediatamente. Esta ação não pode ser desfeita.
                </p>

                {removeTarget && removeTarget.patientCount > 0 && (
                  <>
                    <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <span>
                        Este profissional tem <strong>{removeTarget.patientCount} paciente{removeTarget.patientCount !== 1 ? "s" : ""}</strong> atribuído{removeTarget.patientCount !== 1 ? "s" : ""}. Reatribua-os antes de remover ou eles ficarão sem médico responsável.
                      </span>
                    </div>

                    {availableDoctorsForReassign.length > 0 && (
                      <div className="rounded-md border border-border bg-muted/30 px-3 py-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          Reatribuir pacientes para
                        </div>
                        <select
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                          value={reassignTargetDoctorId}
                          onChange={(e) => setReassignTargetDoctorId(e.target.value ? Number(e.target.value) : "")}
                        >
                          <option value="">— Selecionar profissional —</option>
                          {availableDoctorsForReassign.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({specialtyLabels[d.specialty] ?? d.specialty})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel disabled={isDoctorActionBusy}>Cancelar</AlertDialogCancel>
            {removeTarget && removeTarget.patientCount > 0 && reassignTargetDoctorId && (
              <Button onClick={handleReassignAndRemove} disabled={isDoctorActionBusy} className="gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                {isDoctorActionBusy ? "Processando..." : "Reatribuir e Remover"}
              </Button>
            )}
            <AlertDialogAction
              onClick={handleConfirmRemove}
              disabled={isDoctorActionBusy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDoctorActionBusy ? "Removendo..." : removeTarget && removeTarget.patientCount > 0 ? "Remover mesmo assim" : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
