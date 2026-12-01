import { useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  useListDoctors,
  useCreateDoctor,
  useUpdateDoctor,
  useDeleteDoctor,
  useReassignDoctorPatients,
  useGetDoctorReviews,
  useGetMe,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/Avatar";
import { uploadFile } from "@/utils/uploadFile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { formatCpf, formatPhone, formatRg, getCpfError, getPhoneError } from "@/lib/input-masks";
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
import { Users, Stethoscope, Plus, Copy, Check, Trash2, AlertTriangle, ArrowRightLeft, Star, MessageSquare, Pencil, DollarSign, X } from "lucide-react";

const specialtyLabels: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

type InsuranceForm = { name: string; price: string };

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "—";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function DoctorsPage() {
  const { data: me } = useGetMe();
  const isOwner = me?.role === "clinic_owner";
  const { data: doctors = [], isLoading, refetch } = useListDoctors();
  const createMutation = useCreateDoctor();
  const updateMutation = useUpdateDoctor();
  const deleteMutation = useDeleteDoctor();
  const reassignMutation = useReassignDoctorPatients();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<{ id: number } | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("general");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [consultationPrice, setConsultationPrice] = useState("");
  const [acceptsInsurance, setAcceptsInsurance] = useState(false);
  const [showOnPublicPage, setShowOnPublicPage] = useState(false);
  const [insurances, setInsurances] = useState<InsuranceForm[]>([]);
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [rg, setRg] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [salary, setSalary] = useState("");
  const [commissionPercent, setCommissionPercent] = useState("");
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<{ id: number; name: string; patientCount: number } | null>(null);
  const [reassignTargetDoctorId, setReassignTargetDoctorId] = useState<number | "">("");
  const [reviewsTarget, setReviewsTarget] = useState<{ id: number; name: string } | null>(null);
  const { data: reviewsData, isLoading: reviewsLoading } = useGetDoctorReviews(reviewsTarget?.id ?? 0, {
    query: { enabled: !!reviewsTarget, queryKey: ["doctor-reviews", reviewsTarget?.id] },
  });

  function resetForm() {
    setName("");
    setEmail("");
    setSpecialty("general");
    setBio("");
    setAvatarUrl("");
    setPhotoFile(null);
    setConsultationPrice("");
    setAcceptsInsurance(false);
    setShowOnPublicPage(false);
    setInsurances([]);
    setPhone("");
    setCpf("");
    setRg("");
    setBirthDate("");
    setSalary("");
    setCommissionPercent("");
  }

  function handleOpenDialog() {
    resetForm();
    setEditingDoctor(null);
    setTempPassword(null);
    setDialogOpen(true);
  }

  function handleOpenEditDialog(doctor: {
    id: number;
    name: string;
    email: string;
    specialty: string;
    bio?: string | null;
    consultationPrice?: number | null;
    acceptsInsurance?: boolean;
    insurances?: { name: string; price: number }[];
    phone?: string | null;
    cpf?: string | null;
    rg?: string | null;
    birthDate?: string | null;
    salary?: number | null;
    commissionPercent?: number | null;
    showOnPublicPage?: boolean;
    avatarUrl?: string | null;
  }) {
    setEditingDoctor({ id: doctor.id });
    setName(doctor.name);
    setEmail(doctor.email);
    setSpecialty(doctor.specialty);
    setBio(doctor.bio ?? "");
    setAvatarUrl(doctor.avatarUrl ?? "");
    setPhotoFile(null);
    setConsultationPrice(doctor.consultationPrice != null ? String(doctor.consultationPrice) : "");
    setAcceptsInsurance(!!doctor.acceptsInsurance);
    setShowOnPublicPage(!!doctor.showOnPublicPage);
    setInsurances((doctor.insurances ?? []).map((i) => ({ name: i.name, price: String(i.price) })));
    setPhone(formatPhone(doctor.phone ?? ""));
    setCpf(formatCpf(doctor.cpf ?? ""));
    setRg(formatRg(doctor.rg ?? ""));
    setBirthDate(doctor.birthDate ?? "");
    setSalary(doctor.salary != null ? String(doctor.salary) : "");
    setCommissionPercent(doctor.commissionPercent != null ? String(doctor.commissionPercent) : "");
    setTempPassword(null);
    setDialogOpen(true);
  }

  function addInsuranceRow() {
    setInsurances((prev) => [...prev, { name: "", price: "" }]);
  }

  function updateInsuranceRow(index: number, field: "name" | "price", value: string) {
    setInsurances((prev) => prev.map((ins, i) => (i === index ? { ...ins, [field]: value } : ins)));
  }

  function removeInsuranceRow(index: number) {
    setInsurances((prev) => prev.filter((_, i) => i !== index));
  }

  function buildInsurancesPayload() {
    return insurances
      .filter((ins) => ins.name.trim() && ins.price.trim())
      .map((ins) => ({ name: ins.name.trim(), price: Number(ins.price) }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !specialty.trim()) {
      toast({ title: "Preencha nome, email e especialidade", variant: "destructive" });
      return;
    }
    const contactError = getCpfError(cpf) ?? getPhoneError(phone);
    if (contactError) {
      toast({ title: "Dados inválidos", description: contactError, variant: "destructive" });
      return;
    }

    const priceValue = consultationPrice.trim() ? Number(consultationPrice) : undefined;
    const insurancesPayload = buildInsurancesPayload();
    let savedAvatarUrl = avatarUrl.trim() || undefined;
    if (photoFile) {
      setUploadingPhoto(true);
      try {
        savedAvatarUrl = await uploadFile(photoFile);
      } catch (error) {
        toast({
          title: "Erro ao enviar foto",
          description: error instanceof Error ? error.message : "Tente novamente.",
          variant: "destructive",
        });
        setUploadingPhoto(false);
        return;
      }
      setUploadingPhoto(false);
    }

    if (editingDoctor) {
      updateMutation.mutate(
        {
          doctorId: editingDoctor.id,
          data: {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            specialty: specialty.trim(),
            ...(savedAvatarUrl !== undefined ? { avatarUrl: savedAvatarUrl } : {}),
            bio: bio.trim(),
            consultationPrice: priceValue ?? null,
            acceptsInsurance,
            showOnPublicPage,
            insurances: insurancesPayload,
            phone: phone.trim() || null,
            cpf: cpf.trim() || null,
            rg: rg.trim() || null,
            birthDate: birthDate || null,
            ...(isOwner ? {
              salary: salary.trim() ? Number(salary) : null,
              commissionPercent: commissionPercent.trim() ? Number(commissionPercent) : null,
            } : {}),
          },
        },
        {
          onSuccess: () => {
            refetch();
            toast({ title: "Profissional atualizado com sucesso!" });
            handleCloseDialog();
          },
          onError: (err: any) => {
            const msg = err?.response?.data?.error || "Tente novamente.";
            toast({ title: "Erro ao atualizar profissional", description: msg, variant: "destructive" });
          },
        }
      );
      return;
    }

    createMutation.mutate(
      {
        data: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          specialty: specialty.trim(),
          ...(savedAvatarUrl !== undefined ? { avatarUrl: savedAvatarUrl } : {}),
          bio: bio.trim() || undefined,
          consultationPrice: priceValue,
          acceptsInsurance,
          showOnPublicPage,
          ...(isOwner && commissionPercent.trim() ? { commissionPercent: Number(commissionPercent) } : {}),
          insurances: insurancesPayload,
          phone: phone.trim() || undefined,
          cpf: cpf.trim() || undefined,
          rg: rg.trim() || undefined,
          birthDate: birthDate || undefined,
          ...(isOwner && salary.trim() ? { salary: Number(salary) } : {}),
        },
      },
      {
        onSuccess: (data: any) => {
          if (data.temporaryPassword) {
            setTempPassword(data.temporaryPassword);
          }
          refetch();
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

  function handleCloseDialog() {
    setDialogOpen(false);
    setEditingDoctor(null);
    setTempPassword(null);
    resetForm();
  }

  function handleCloseRemoveDialog() {
    setRemoveTarget(null);
    setReassignTargetDoctorId("");
  }

  function handleConfirmRemove() {
    if (!removeTarget) return;
    const needsForce = removeTarget.patientCount > 0;
    deleteMutation.mutate(
      { doctorId: removeTarget.id, params: needsForce ? { force: true } : undefined },
      {
        onSuccess: () => {
          refetch();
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
          deleteMutation.mutate(
            { doctorId: removeTarget.id },
            {
              onSuccess: () => {
                refetch();
                toast({ title: `${removeTarget.name} foi removido da equipe.` });
                handleCloseRemoveDialog();
              },
              onError: (err: any) => {
                refetch();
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
  const isBusy = deleteMutation.isPending || reassignMutation.isPending;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Equipe de Saúde</h1>
            <p className="text-muted-foreground">{doctors.length} profissional{doctors.length !== 1 ? "is" : ""}</p>
          </div>
          <Button onClick={handleOpenDialog} className="gap-2">
            <Plus className="h-4 w-4" />
            Adicionar Profissional
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : doctors.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Stethoscope className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhum profissional cadastrado ainda.</p>
              <Button variant="outline" className="mt-4 gap-2" onClick={handleOpenDialog}>
                <Plus className="h-4 w-4" />
                Adicionar o primeiro profissional
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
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
                        <Badge variant="secondary">
                          {specialtyLabels[doctor.specialty] ?? doctor.specialty}
                        </Badge>
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0 font-normal">
                          Ativo
                        </Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {doctor.patientCount} paciente{doctor.patientCount !== 1 ? "s" : ""}
                        </span>
                        {doctor.reviewCount ? (
                          <button
                            type="button"
                            onClick={() => setReviewsTarget({ id: doctor.id, name: doctor.name })}
                            className="text-xs flex items-center gap-1 text-amber-600 hover:underline"
                          >
                            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                            {doctor.avgRating?.toFixed(1)} ({doctor.reviewCount})
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sem avaliações</span>
                        )}
                      </div>
                      {doctor.bio && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{doctor.bio}</p>
                      )}
                      <div className="mt-2 flex items-center gap-2 flex-wrap text-xs">
                        <span className="flex items-center gap-1 text-foreground font-medium">
                          <DollarSign className="h-3 w-3 text-emerald-600" />
                          Particular: {formatCurrency(doctor.consultationPrice)}
                        </span>
                        {doctor.acceptsInsurance ? (
                          <Badge variant="outline" className="font-normal">
                            {doctor.insurances && doctor.insurances.length > 0
                              ? `${doctor.insurances.length} convênio${doctor.insurances.length !== 1 ? "s" : ""}`
                              : "Aceita convênio"}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Sem convênio</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                        onClick={() => handleOpenEditDialog(doctor)}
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

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) handleCloseDialog(); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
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
              <Button className="w-full" onClick={handleCloseDialog}>Fechar</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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
                  required
                />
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
                <Label htmlFor="prof-avatar">Foto do profissional (opcional)</Label>
                <div className="flex items-center gap-3">
                  <UserAvatar name={name} avatarUrl={avatarUrl} size="lg" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <Input
                      ref={photoInputRef}
                      id="prof-avatar"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                      disabled={uploadingPhoto}
                    />
                    <p className="text-xs text-muted-foreground">
                      {photoFile ? photoFile.name : "Selecione uma imagem JPG, PNG ou WEBP de até 10 MB."}
                    </p>
                  </div>
                </div>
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

              <div className="space-y-2">
                <Label htmlFor="prof-price">Valor da consulta particular (R$)</Label>
                <Input
                  id="prof-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={consultationPrice}
                  onChange={(e) => setConsultationPrice(e.target.value)}
                  placeholder="250.00"
                />
              </div>

              <div className="space-y-3 rounded-lg border border-border p-3">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptsInsurance}
                    onChange={(e) => {
                      setAcceptsInsurance(e.target.checked);
                      if (!e.target.checked) setInsurances([]);
                    }}
                    className="h-4 w-4 rounded border-input"
                  />
                  Aceita convênio
                </label>

                {acceptsInsurance && (
                  <div className="space-y-2">
                    {insurances.map((ins, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Input
                          value={ins.name}
                          onChange={(e) => updateInsuranceRow(idx, "name", e.target.value)}
                          placeholder="Nome do convênio"
                          className="flex-1"
                        />
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={ins.price}
                          onChange={(e) => updateInsuranceRow(idx, "price", e.target.value)}
                          placeholder="Valor"
                          className="w-28"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => removeInsuranceRow(idx)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addInsuranceRow}>
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar convênio
                    </Button>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer rounded-lg border border-border p-3">
                <input
                  type="checkbox"
                  checked={showOnPublicPage}
                  onChange={(e) => setShowOnPublicPage(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                Exibir profissional na página pública da clínica
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="prof-phone">Telefone</Label>
                  <Input id="prof-phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(11) 98765-4321" inputMode="tel" maxLength={15} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="prof-birthdate">Nascimento</Label>
                  <DateInput id="prof-birthdate" value={birthDate} onValueChange={setBirthDate} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="prof-cpf">CPF</Label>
                  <Input id="prof-cpf" value={cpf} onChange={(e) => setCpf(formatCpf(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="prof-rg">RG</Label>
                  <Input id="prof-rg" value={rg} onChange={(e) => setRg(formatRg(e.target.value))} placeholder="00.000.000-0" inputMode="numeric" maxLength={12} />
                </div>
              </div>

              {isOwner && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="prof-salary">Salário (R$)</Label>
                    <Input id="prof-salary" type="number" min="0" step="0.01" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="3000.00" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="prof-commission">Comissão (%)</Label>
                    <Input id="prof-commission" type="number" min="0" max="100" step="0.01" value={commissionPercent} onChange={(e) => setCommissionPercent(e.target.value)} placeholder="0 a 100" />
                  </div>
                </div>
              )}

              {!editingDoctor && (
                <p className="text-xs text-muted-foreground">
                  Uma senha temporária será gerada. Compartilhe-a com o profissional para o primeiro acesso.
                </p>
              )}

              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={handleCloseDialog}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={uploadingPhoto || (editingDoctor ? updateMutation.isPending : createMutation.isPending)}
                >
                  {uploadingPhoto
                    ? "Enviando foto..."
                    : editingDoctor
                    ? updateMutation.isPending ? "Salvando..." : "Salvar alterações"
                    : createMutation.isPending ? "Cadastrando..." : "Cadastrar"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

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
            <AlertDialogCancel disabled={isBusy}>Cancelar</AlertDialogCancel>
            {removeTarget && removeTarget.patientCount > 0 && reassignTargetDoctorId && (
              <Button
                onClick={handleReassignAndRemove}
                disabled={isBusy}
                className="gap-1.5"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                {isBusy ? "Processando..." : "Reatribuir e Remover"}
              </Button>
            )}
            <AlertDialogAction
              onClick={handleConfirmRemove}
              disabled={isBusy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isBusy ? "Removendo..." : removeTarget && removeTarget.patientCount > 0 ? "Remover mesmo assim" : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!reviewsTarget} onOpenChange={(open) => { if (!open) setReviewsTarget(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Avaliações de {reviewsTarget?.name}</DialogTitle>
          </DialogHeader>
          {reviewsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : !reviewsData || reviewsData.reviews.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
              Nenhuma avaliação recebida ainda.
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              <div className="flex items-center gap-2 pb-2 border-b">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                <span className="font-semibold">{reviewsData.avgRating?.toFixed(1)}</span>
                <span className="text-sm text-muted-foreground">
                  ({reviewsData.reviewCount} avaliaç{reviewsData.reviewCount !== 1 ? "ões" : "ão"})
                </span>
              </div>
              {reviewsData.reviews.map((r) => (
                <div key={r.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{r.patientName}</span>
                    <span className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${i < r.rating ? "fill-amber-500 text-amber-500" : "text-muted-foreground/30"}`}
                        />
                      ))}
                    </span>
                  </div>
                  {r.comment && <p className="text-sm text-muted-foreground mt-1.5">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
