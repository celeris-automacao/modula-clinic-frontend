import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import {
  getListLeadsQueryKey,
  useCreatePatient,
  useGetLead,
  useListDoctors,
  useUpdateLeadStage,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/date";
import { formatCpf, formatDateInput, formatDecimalInput, formatPhone, formatRg, formatZipCode, isValidCpf, parseDecimalInput } from "@/lib/input-masks";
import { Label } from "@/components/ui/label";
import { EDUCATION_OPTIONS, GENDER_OPTIONS, MARITAL_STATUS_OPTIONS, NATIVE_SELECT_CLASS, SKIN_COLOR_OPTIONS } from "@/lib/patient-intake";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { LocalPhotoInput } from "@/components/LocalPhotoInput";
import { uploadFile } from "@/utils/uploadFile";
import { ArrowLeft, Copy, Check, ShieldAlert } from "lucide-react";

const specialtyLabels: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

function getApiErrorDetails(error: unknown): { status?: number; message?: string } {
  if (!error || typeof error !== "object") return {};
  const record = error as Record<string, unknown>;
  const response = record.response && typeof record.response === "object"
    ? record.response as Record<string, unknown>
    : undefined;
  const body = record.data && typeof record.data === "object"
    ? record.data as Record<string, unknown>
    : response?.data && typeof response.data === "object"
      ? response.data as Record<string, unknown>
      : undefined;
  const apiError = body?.error;
  const message = typeof apiError === "string"
    ? apiError
    : apiError && typeof apiError === "object" && "message" in apiError
      && typeof apiError.message === "string"
      ? apiError.message
      : typeof record.message === "string"
        ? record.message
        : undefined;
  const status = typeof record.status === "number"
    ? record.status
    : typeof response?.status === "number"
      ? response.status
      : undefined;
  return { status, message };
}

function normalizeBirthDate(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return undefined;
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return undefined;
  return `${year}-${month}-${day}`;
}

export default function PatientNewPage() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const searchParams = new URLSearchParams(search);
  const requestedLeadId = Number(searchParams.get("leadId"));
  const schedulingLeadId = Number.isInteger(requestedLeadId) && requestedLeadId > 0
    ? requestedLeadId
    : null;
  const { data: schedulingLead } = useGetLead(schedulingLeadId ?? 0, {
    query: { enabled: schedulingLeadId !== null, queryKey: ["schedule-lead", schedulingLeadId] },
  });
  const queryClient = useQueryClient();
  const createMutation = useCreatePatient();
  const updateLeadStageMutation = useUpdateLeadStage();
  const { data: doctors = [] } = useListDoctors();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [insuranceName, setInsuranceName] = useState("");
  const [startWeight, setStartWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [cpf, setCpf] = useState("");
  const [rg, setRg] = useState("");
  const [addressStreet, setAddressStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [addressComplement, setAddressComplement] = useState("");
  const [addressNeighborhood, setAddressNeighborhood] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressState, setAddressState] = useState("");
  const [addressZip, setAddressZip] = useState("");
  const [gender, setGender] = useState("");
  const [maritalStatus, setMaritalStatus] = useState("");
  const [partnerInfo, setPartnerInfo] = useState("");
  const [skinColor, setSkinColor] = useState("");
  const [birthplace, setBirthplace] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [profession, setProfession] = useState("");
  const [referralSource, setReferralSource] = useState("");
  const [additionalDoctorIds, setAdditionalDoctorIds] = useState<number[]>([]);
  const [cpfError, setCpfError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reviewRequiredOpen, setReviewRequiredOpen] = useState(false);
  const [linkedPatientId, setLinkedPatientId] = useState<number | null>(null);
  const [identityPreview, setIdentityPreview] = useState<{
    match: "created" | "found";
    linkedToCurrentClinic?: boolean;
    existingPatientId?: number | null;
    preview: { name: string; cpf: string; birthDate: string | null; email: string; phone: string | null };
  } | null>(null);
  const [pendingPayload, setPendingPayload] = useState<any>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [prefilledLeadId, setPrefilledLeadId] = useState<number | null>(null);

  useEffect(() => {
    if (!schedulingLead || prefilledLeadId === schedulingLead.id) return;

    setName((current) => current || schedulingLead.name);
    const contact = schedulingLead.contact?.trim() ?? "";
    if (contact.includes("@")) {
      setEmail((current) => current || contact);
    } else if (contact.replace(/\D/g, "").length >= 8) {
      setPhone((current) => current || formatPhone(contact));
    }
    setInsuranceName((current) => current || schedulingLead.insuranceName || "");
    setPrefilledLeadId(schedulingLead.id);
  }, [prefilledLeadId, schedulingLead]);

  async function linkPatientToSchedulingLead(patientId: number): Promise<boolean> {
    if (!schedulingLeadId) return true;

    try {
      await updateLeadStageMutation.mutateAsync({
        leadId: schedulingLeadId,
        data: { status: "agendado", convertedPatientId: patientId },
      });
      await queryClient.invalidateQueries({ queryKey: getListLeadsQueryKey() });
      toast({ title: "Paciente vinculado ao lead para agendamento." });
      return true;
    } catch (error: unknown) {
      const { message } = getApiErrorDetails(error);
      toast({
        title: "Paciente cadastrado, mas não foi possível vinculá-lo ao lead",
        description: message || "Volte aos leads e tente selecionar este paciente novamente.",
        variant: "destructive",
      });
      return false;
    }
  }

  async function handleSelectExistingPatient() {
    if (!linkedPatientId || !schedulingLeadId) return;
    const linked = await linkPatientToSchedulingLead(linkedPatientId);
    if (linked) setLocation("/leads");
  }

  function toggleDoctor(id: number) {
    setAdditionalDoctorIds((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const startWeightValue = parseDecimalInput(startWeight);
    const targetWeightValue = parseDecimalInput(targetWeight);
    const requiredFields = [
      name,
      email,
      phone,
      rg,
      addressStreet,
      addressNumber,
      addressNeighborhood,
      addressCity,
      addressState,
      addressZip,
    ];
    if (requiredFields.some((value) => !value.trim()) || !dateOfBirth.trim() || !startWeight.trim() || !targetWeight.trim()) {
      toast({ title: "Preencha todos os campos obrigatórios", description: "Apenas o complemento do endereço é opcional.", variant: "destructive" });
      return;
    }
    if (cpf.replace(/\D/g, "").length !== 11) {
      setCpfError("Informe um CPF com 11 dígitos.");
      return;
    }
    if (!isValidCpf(cpf)) {
      setCpfError("CPF inválido. Confira os dígitos verificadores.");
      return;
    }
    if (!normalizeBirthDate(dateOfBirth)) {
      toast({ title: "Data de nascimento inválida", description: "Use o formato DD/MM/AAAA.", variant: "destructive" });
      return;
    }
    if (startWeightValue === undefined || startWeightValue <= 0 || targetWeightValue === undefined || targetWeightValue <= 0) {
      toast({ title: "Peso inválido", description: "Informe valores maiores que zero para o peso inicial e a meta.", variant: "destructive" });
      return;
    }
    if (![10, 11].includes(phone.replace(/\D/g, "").length)) {
      toast({ title: "Telefone inválido", description: "Informe um telefone com DDD.", variant: "destructive" });
      return;
    }
    if (addressZip.replace(/\D/g, "").length !== 8) {
      toast({ title: "CEP inválido", description: "Informe os 8 dígitos do CEP.", variant: "destructive" });
      return;
    }
    if (!/^[a-zA-Z]{2}$/.test(addressState.trim())) {
      toast({ title: "Estado inválido", description: "Informe a sigla do estado com 2 letras.", variant: "destructive" });
      return;
    }
    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      startWeight: startWeightValue,
      targetWeight: targetWeightValue,
      dateOfBirth: normalizeBirthDate(dateOfBirth),
      cpf: cpf.trim() || undefined,
      rg: rg.trim() || undefined,
      addressStreet: addressStreet.trim() || undefined,
      addressNumber: addressNumber.trim() || undefined,
      addressComplement: addressComplement.trim() || undefined,
      addressNeighborhood: addressNeighborhood.trim() || undefined,
      addressCity: addressCity.trim() || undefined,
      addressState: addressState.trim() || undefined,
      addressZip: addressZip.trim() || undefined,
      gender: gender || undefined,
      maritalStatus: maritalStatus || undefined,
      partnerInfo: maritalStatus === "Casado(a)" ? partnerInfo.trim() || undefined : undefined,
      skinColor: skinColor || undefined,
      birthplace: birthplace.trim() || undefined,
      educationLevel: educationLevel || undefined,
      profession: profession.trim() || undefined,
      referralSource: referralSource.trim() || undefined,
      ...(insuranceName.trim()
        ? { paymentType: "convenio" as const, insuranceName: insuranceName.trim() }
        : {}),
      additionalDoctorIds: additionalDoctorIds.length > 0 ? additionalDoctorIds : undefined,
    };

    try {
      if (payload.cpf) {
        setPendingPayload(payload);
        const preview = await createMutation.mutateAsync({ data: { ...payload, previewIdentity: true } as any } as any);
        setIdentityPreview(preview as any);
        if ((preview as any)?.reviewRequired) {
          setReviewRequiredOpen(true);
          return;
        }
        if ((preview as any)?.linkedToCurrentClinic) {
          setLinkedPatientId((preview as any).existingPatientId ?? null);
        } else {
          setLinkedPatientId(null);
        }
        setPreviewOpen(true);
        return;
      }

      const created = await createMutation.mutateAsync({ data: payload as any } as any);
      if (schedulingLeadId) {
        const patientId = Number((created as any)?.id);
        if (Number.isInteger(patientId) && patientId > 0) {
          await linkPatientToSchedulingLead(patientId);
        } else {
          toast({
            title: "Paciente cadastrado, mas não foi possível identificá-lo para o agendamento",
            variant: "destructive",
          });
        }
      }
      if ((created as any)?.temporaryPassword) setTempPassword((created as any).temporaryPassword);
      else if (schedulingLeadId) setLocation("/leads");
      toast({ title: "Paciente cadastrado! Email de convite enviado." });
    } catch (err: unknown) {
      const { status, message } = getApiErrorDetails(err);
      if ((status === 400 || status === 409) && message?.toLowerCase().includes("cpf")) {
        const msg = message;
        setCpfError(msg);
      } else {
        toast({ title: "Erro ao cadastrar", description: message || "Tente novamente.", variant: "destructive" });
      }
    }
  }

  async function confirmIdentityUse() {
    if (!pendingPayload) return;
    setIsUploadingPhoto(true);
    try {
      const avatarUrl = photoFile ? await uploadFile(photoFile) : undefined;
      const created = await createMutation.mutateAsync({ data: { ...pendingPayload, avatarUrl, confirmIdentity: true } as any } as any);
      if (schedulingLeadId) {
        const patientId = Number((created as any)?.id);
        if (Number.isInteger(patientId) && patientId > 0) {
          await linkPatientToSchedulingLead(patientId);
        } else {
          toast({
            title: "Paciente cadastrado, mas não foi possível identificá-lo para o agendamento",
            variant: "destructive",
          });
        }
      }
      if ((created as any)?.temporaryPassword) {
        setTempPassword((created as any).temporaryPassword);
        toast({ title: "Paciente cadastrado! Email de convite enviado." });
      } else {
        if (schedulingLeadId) setLocation("/leads");
        toast({
          title: "Paciente vinculado à clínica",
          description: "A identidade existente foi reutilizada. Nenhum convite foi enviado.",
        });
      }
      setPreviewOpen(false);
    } catch (err: unknown) {
      const { status, message } = getApiErrorDetails(err);
      if ((status === 400 || status === 409) && message?.toLowerCase().includes("cpf")) {
        setCpfError(message);
      } else {
        toast({ title: "Erro ao cadastrar", description: message || "Tente novamente.", variant: "destructive" });
      }
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  function copyPassword() {
    if (tempPassword) {
      navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (tempPassword) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto space-y-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" asChild>
              <Link href={schedulingLeadId ? "/leads" : "/patients"}>
                <a><ArrowLeft className="h-4 w-4" /></a>
              </Link>
            </Button>
            <h1 className="text-2xl font-bold text-foreground">Paciente Criado</h1>
          </div>

          <Card className="border-emerald-200 bg-emerald-50">
            <CardContent className="py-6 space-y-4">
              <p className="text-sm text-emerald-800">
                O paciente foi cadastrado com sucesso. Compartilhe a senha temporária abaixo com ele para primeiro acesso.
              </p>
              <div className="flex items-center gap-2 bg-white border border-emerald-200 rounded-lg px-4 py-3">
                <code className="text-lg font-mono text-emerald-700 flex-1">{tempPassword}</code>
                <Button variant="ghost" size="sm" onClick={copyPassword} className="gap-1">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              </div>
              <p className="text-xs text-emerald-700">
                A senha temporária só será exibida agora. Salve-a ou copie antes de sair.
              </p>
              <Button className="w-full" onClick={() => setLocation(schedulingLeadId ? "/leads" : "/patients")}>
                {schedulingLeadId ? "Voltar para Leads" : "Voltar para Pacientes"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" asChild>
            <Link href={schedulingLeadId ? "/leads" : "/patients"}>
              <a><ArrowLeft className="h-4 w-4" /></a>
            </Link>
          </Button>
          <h1 className="text-2xl font-bold text-foreground">
            {schedulingLeadId ? "Cadastrar paciente para agendamento" : "Novo Paciente"}
          </h1>
        </div>

        {schedulingLead && (
          <p className="text-sm text-muted-foreground">
            Complete a ficha de <strong>{schedulingLead.name}</strong> para vinculá-la ao lead e continuar o agendamento.
          </p>
        )}

        <Card>
          <CardContent className="py-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome completo *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Maria Silva"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maria@email.com"
                  required
                />
              </div>

              <LocalPhotoInput id="patient-photo" name={name} file={photoFile} onChange={setPhotoFile} disabled={createMutation.isPending || isUploadingPhoto} />

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startWeight">Peso inicial (kg) *</Label>
                  <Input
                    id="startWeight"
                    type="text"
                    inputMode="decimal"
                    value={startWeight}
                    onChange={(e) => setStartWeight(formatDecimalInput(e.target.value, 1))}
                    placeholder="80,5"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="targetWeight">Meta (kg) *</Label>
                  <Input
                    id="targetWeight"
                    type="text"
                    inputMode="decimal"
                    value={targetWeight}
                    onChange={(e) => setTargetWeight(formatDecimalInput(e.target.value, 1))}
                    placeholder="65,0"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dob">Data de nascimento *</Label>
                <Input
                  id="dob"
                  type="text"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(formatDateInput(e.target.value))}
                  placeholder="DD/MM/AAAA"
                  inputMode="numeric"
                  maxLength={10}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cpf">CPF *</Label>
                  <Input
                    id="cpf"
                    value={cpf}
                    onChange={(e) => { setCpf(formatCpf(e.target.value)); setCpfError(null); }}
                    placeholder="000.000.000-00"
                    inputMode="numeric"
                    maxLength={14}
                    className={cpfError ? "border-destructive focus-visible:ring-destructive" : ""}
                    required
                  />
                  {cpfError && (
                    <p className="text-xs text-destructive">{cpfError}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefone *</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                    placeholder="(11) 99999-9999"
                    inputMode="tel"
                    maxLength={15}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rg">RG *</Label>
                  <Input
                    id="rg"
                    value={rg}
                    onChange={(e) => setRg(formatRg(e.target.value))}
                    placeholder="00.000.000-0"
                    inputMode="numeric"
                    maxLength={12}
                    required
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-border p-3" data-testid="patient-intake-section">
                <p className="text-sm font-medium">Dados pessoais</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="gender">Identidade de gênero</Label>
                    <select id="gender" className={NATIVE_SELECT_CLASS} value={gender} onChange={(e) => setGender(e.target.value)}>
                      <option value="">Selecione</option>
                      {GENDER_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="maritalStatus">Estado civil</Label>
                    <select id="maritalStatus" className={NATIVE_SELECT_CLASS} value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)}>
                      <option value="">Selecione</option>
                      {MARITAL_STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>
                {maritalStatus === "Casado(a)" && (
                  <div className="space-y-2">
                    <Label htmlFor="partnerInfo">Nome completo e idade do parceiro(a)</Label>
                    <Input id="partnerInfo" value={partnerInfo} onChange={(e) => setPartnerInfo(e.target.value)} placeholder="João Silva, 38 anos" maxLength={200} />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="skinColor">Cor da pele</Label>
                    <select id="skinColor" className={NATIVE_SELECT_CLASS} value={skinColor} onChange={(e) => setSkinColor(e.target.value)}>
                      <option value="">Selecione</option>
                      {SKIN_COLOR_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="educationLevel">Grau de instrução</Label>
                    <select id="educationLevel" className={NATIVE_SELECT_CLASS} value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)}>
                      <option value="">Selecione</option>
                      {EDUCATION_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="birthplace">Naturalidade</Label>
                    <Input id="birthplace" value={birthplace} onChange={(e) => setBirthplace(e.target.value)} placeholder="Ex.: Recife - PE" maxLength={120} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profession">Profissão</Label>
                    <Input id="profession" value={profession} onChange={(e) => setProfession(e.target.value)} placeholder="Ex.: Advogada" maxLength={120} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="referralSource">Quem indicou ou onde nos localizou</Label>
                  <Input id="referralSource" value={referralSource} onChange={(e) => setReferralSource(e.target.value)} placeholder="Ex.: Indicação da Maria, Instagram" maxLength={200} />
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-border p-3">
                <Label htmlFor="insuranceName">Convênio (opcional)</Label>
                <Input
                  id="insuranceName"
                  value={insuranceName}
                  onChange={(e) => setInsuranceName(e.target.value)}
                  placeholder="Ex.: Unimed"
                  maxLength={255}
                  data-testid="patient-insurance-name"
                />
              </div>

              <div className="space-y-3 rounded-lg border border-border p-3">
                <p className="text-sm font-medium">Endereço</p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="addressStreet">Logradouro *</Label>
                    <Input
                      id="addressStreet"
                      value={addressStreet}
                      onChange={(e) => setAddressStreet(e.target.value)}
                      placeholder="Rua das Flores"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="addressNumber">Número *</Label>
                    <Input
                      id="addressNumber"
                      value={addressNumber}
                      onChange={(e) => setAddressNumber(e.target.value)}
                      placeholder="123"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="addressComplement">Complemento</Label>
                    <Input
                      id="addressComplement"
                      value={addressComplement}
                      onChange={(e) => setAddressComplement(e.target.value)}
                      placeholder="Apto 4"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="addressNeighborhood">Bairro *</Label>
                    <Input
                      id="addressNeighborhood"
                      value={addressNeighborhood}
                      onChange={(e) => setAddressNeighborhood(e.target.value)}
                      placeholder="Centro"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="addressCity">Cidade *</Label>
                    <Input
                      id="addressCity"
                      value={addressCity}
                      onChange={(e) => setAddressCity(e.target.value)}
                      placeholder="São Paulo"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="addressState">Estado *</Label>
                    <Input
                      id="addressState"
                      value={addressState}
                      onChange={(e) => setAddressState(e.target.value)}
                      placeholder="SP"
                      maxLength={2}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addressZip">CEP *</Label>
                  <Input
                    id="addressZip"
                    value={addressZip}
                    onChange={(e) => setAddressZip(formatZipCode(e.target.value))}
                    placeholder="00000-000"
                    inputMode="numeric"
                    maxLength={9}
                    className="w-40"
                    required
                  />
                </div>
              </div>

              {doctors.length > 0 && (
                <div className="space-y-2">
                  <Label>Atribuir outros profissionais (opcional)</Label>
                  <p className="text-xs text-muted-foreground">
                    Você será atribuído automaticamente como responsável. Selecione outros profissionais para atribuir também.
                  </p>
                  <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                    {doctors.map((doctor) => {
                      const selected = additionalDoctorIds.includes(doctor.id);
                      return (
                        <button
                          key={doctor.id}
                          type="button"
                          onClick={() => toggleDoctor(doctor.id)}
                          className={`flex items-center justify-between rounded-lg border-2 px-3 py-2 text-left transition-colors ${
                            selected
                              ? "border-primary bg-primary/5 text-primary"
                              : "border-border hover:border-muted-foreground"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{doctor.name}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {specialtyLabels[doctor.specialty] ?? doctor.specialty}
                            </p>
                          </div>
                          {selected && <Check className="h-4 w-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                {createMutation.isPending
                  ? "Cadastrando..."
                  : schedulingLeadId
                    ? "Cadastrar e vincular ao agendamento"
                    : "Cadastrar Paciente"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {identityPreview?.match === "created" ? "Novo cadastro de paciente" : "Usar identidade existente?"}
            </DialogTitle>
            <DialogDescription>
              {identityPreview?.match === "created"
                ? "Não encontramos um cadastro para este CPF. Confirme para criar um novo cadastro de paciente."
                : "Encontramos uma identidade que pode ser reutilizada para este CPF."}
            </DialogDescription>
          </DialogHeader>
          {identityPreview && (
            <div className="space-y-3 rounded-lg border p-4">
              <p className="font-medium">{identityPreview.preview.name}</p>
              <p className="text-sm text-muted-foreground">{identityPreview.preview.cpf}</p>
              <p className="text-sm text-muted-foreground">{formatDate(identityPreview.preview.birthDate)}</p>
              <p className="text-sm text-muted-foreground">{identityPreview.preview.email}</p>
              <p className="text-sm text-muted-foreground">{identityPreview.preview.phone}</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewOpen(false)} disabled={isUploadingPhoto}>Cancelar</Button>
            {linkedPatientId ? (
              <Button
                onClick={() => schedulingLeadId
                  ? handleSelectExistingPatient()
                  : setLocation(`/patients/${linkedPatientId}`)}
              >
                {schedulingLeadId ? "Vincular ao agendamento" : "Abrir cadastro existente"}
              </Button>
            ) : (
              <Button onClick={confirmIdentityUse} disabled={createMutation.isPending || isUploadingPhoto}>
                {isUploadingPhoto || createMutation.isPending ? "Salvando..." : identityPreview?.match === "created" ? "Criar cadastro" : "Confirmar"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={reviewRequiredOpen} onOpenChange={setReviewRequiredOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Revisão necessária</DialogTitle>
            <DialogDescription>Encontramos divergência nos dados informados. Esta identidade precisa de revisão antes da vinculação.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setReviewRequiredOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
