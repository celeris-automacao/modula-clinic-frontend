import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  useGetMe,
  useUpdateMe,
  useListDoctors,
  useUpdateDoctor,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { AvatarUpload } from "@/components/AvatarUpload";
import { Loader2, Save, UserRound, DollarSign, Plus, X, ShieldCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCpf, formatDateInput, formatPhone, formatRg, isValidCpf, parseDateInput } from "@/lib/input-masks";
import { z } from "zod/v4";

type InsuranceForm = { name: string; price: string };

export default function ProfilePage() {
  const { data: me, isLoading } = useGetMe();
  const { data: doctors = [] } = useListDoctors({ query: { enabled: me?.role === "profissional_saude", queryKey: ["doctors"] } });
  const updateMe = useUpdateMe();
  const updateDoctor = useUpdateDoctor();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [rg, setRg] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [bio, setBio] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [consultationPrice, setConsultationPrice] = useState("");
  const [acceptsInsurance, setAcceptsInsurance] = useState(false);
  const [insurances, setInsurances] = useState<InsuranceForm[]>([]);
  const [saving, setSaving] = useState(false);
  const [nameLoaded, setNameLoaded] = useState(false);
  const [ownerFieldsLoaded, setOwnerFieldsLoaded] = useState(false);
  const [doctorFieldsLoaded, setDoctorFieldsLoaded] = useState(false);

  if (me && !nameLoaded) {
    setNameLoaded(true);
    setName(me.name ?? "");
  }

  if (me && me.role !== "profissional_saude" && !ownerFieldsLoaded) {
    setOwnerFieldsLoaded(true);
    setEmail(me.email ?? "");
    setCpf(formatCpf(me.cpf ?? ""));
    setRg(formatRg(me.rg ?? ""));
    setPhone(formatPhone(me.phone ?? ""));
    setBirthDate(formatDateInput(me.birthDate ?? ""));
  }

  const myDoctor = me?.role === "profissional_saude"
    ? doctors.find((d) => d.userId === me.id)
    : null;

  if (myDoctor && !doctorFieldsLoaded) {
    setDoctorFieldsLoaded(true);
    setEmail(myDoctor.email ?? me?.email ?? "");
    setSpecialty(myDoctor.specialty ?? "");
    setCpf(formatCpf(myDoctor.cpf ?? ""));
    setRg(formatRg(myDoctor.rg ?? ""));
    setPhone(formatPhone(myDoctor.phone ?? ""));
    setBirthDate(formatDateInput(myDoctor.birthDate ? String(myDoctor.birthDate).slice(0, 10) : ""));
    setBio(myDoctor.bio ?? "");
    setConsultationPrice(myDoctor.consultationPrice != null ? String(myDoctor.consultationPrice) : "");
    setAcceptsInsurance(!!myDoctor.acceptsInsurance);
    setInsurances((myDoctor.insurances ?? []).map((i) => ({ name: i.name, price: String(i.price) })));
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

  async function handleSave() {
    if (!me) return;

    const ownerProfile = me.role !== "profissional_saude";
    const emailValue = email.trim().toLowerCase();
    const parsedBirthDate = birthDate.trim() ? parseDateInput(birthDate) : undefined;

    if (!name.trim()) {
      toast({ title: "Informe seu nome.", variant: "destructive" });
      return;
    }

    if (!z.string().email().safeParse(emailValue).success) {
      toast({ title: "Informe um e-mail válido.", variant: "destructive" });
      return;
    }

    if (cpf.trim() && !isValidCpf(cpf)) {
      toast({ title: "Informe um CPF válido.", variant: "destructive" });
      return;
    }

    const phoneDigits = phone.replace(/\D/g, "");
    if (phone.trim() && phoneDigits.length !== 10 && phoneDigits.length !== 11) {
      toast({ title: "Informe um telefone com DDD válido.", variant: "destructive" });
      return;
    }

    if (birthDate.trim() && !parsedBirthDate) {
      toast({ title: "Informe uma data válida no formato DD/MM/AAAA.", variant: "destructive" });
      return;
    }

    if (me.role === "profissional_saude" && !specialty.trim()) {
      toast({ title: "Informe sua especialidade.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const payload: {
        name?: string;
        email?: string;
        cpf?: string | null;
        rg?: string | null;
        phone?: string | null;
        birthDate?: string | null;
      } = {};
      if (ownerProfile) {
        payload.name = name.trim();
        payload.email = emailValue;
        payload.cpf = cpf.trim() ? cpf.replace(/\D/g, "") : null;
        payload.rg = rg.trim() || null;
        payload.phone = phone.trim() || null;
        payload.birthDate = parsedBirthDate ?? null;
      } else if (name.trim() !== me.name) {
        payload.name = name.trim();
      }
      if (ownerProfile && Object.keys(payload).length > 0) {
        const updatedMe = await updateMe.mutateAsync({ data: payload });
        queryClient.setQueryData(getGetMeQueryKey(), updatedMe);
        await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      }

      if (me.role === "profissional_saude" && myDoctor) {
        const bioValue = bio.trim() || null;
        const priceValue = consultationPrice.trim() ? Number(consultationPrice) : undefined;
        const insurancesPayload = insurances
          .filter((ins) => ins.name.trim() && ins.price.trim())
          .map((ins) => ({ name: ins.name.trim(), price: Number(ins.price) }));

        await updateDoctor.mutateAsync({
          doctorId: myDoctor.id,
          data: {
            name: name.trim(),
            email: emailValue,
            specialty: specialty.trim(),
            phone: phone.trim() || null,
            cpf: cpf.trim() ? cpf.replace(/\D/g, "") : null,
            rg: rg.trim() || null,
            birthDate: parsedBirthDate ? new Date(`${parsedBirthDate}T00:00:00.000Z`) : null,
            bio: bioValue ?? undefined,
            consultationPrice: priceValue,
            acceptsInsurance,
            insurances: insurancesPayload,
          },
        });
      }

      toast({ title: "Perfil atualizado!" });
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["doctors"] });
    } catch (error) {
      toast({
        title: "Erro ao salvar",
        description: error instanceof Error ? error.message : "Não foi possível atualizar o perfil.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-lg">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Meu Perfil</h1>
          <p className="text-muted-foreground">
            Atualize seus dados, foto e contato.
          </p>
        </div>

        {/* Avatar section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <UserRound className="h-4 w-4 text-primary" />
              Foto de perfil
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center gap-4 py-4">
              <AvatarUpload
                name={me?.name}
                avatarUrl={me?.avatarUrl}
                size="xl"
              />
              <p className="text-xs text-muted-foreground text-center">
                Clique na foto para trocar. JPG, PNG ou WEBP (até 10 MB).
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Name + bio */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Informações pessoais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Nome completo *</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={me?.name}
                required
                disabled={saving}
              />
            </div>

            {(
              <>
                <div className="space-y-2">
                  <Label htmlFor="profile-email">E-mail *</Label>
                  <Input
                    id="profile-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-cpf">CPF</Label>
                  <Input
                    id="profile-cpf"
                    inputMode="numeric"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    placeholder="000.000.000-00"
                    disabled={saving}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="profile-rg">RG</Label>
                    <Input
                      id="profile-rg"
                      value={rg}
                      onChange={(e) => setRg(formatRg(e.target.value))}
                      placeholder="00.000.000-0"
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-phone">Telefone</Label>
                    <Input
                      id="profile-phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(formatPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      disabled={saving}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-birth-date">Data de nascimento</Label>
                  <Input
                    id="profile-birth-date"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="DD/MM/AAAA"
                    value={birthDate}
                    onChange={(e) => setBirthDate(formatDateInput(e.target.value))}
                    disabled={saving}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Somente nome e e-mail são obrigatórios.
                </p>
              </>
            )}

            {me?.role === "profissional_saude" && myDoctor && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="profile-specialty">Especialidade</Label>
                  <Input
                    id="profile-specialty"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Ex.: Nutricionista"
                    maxLength={100}
                    disabled={saving}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-bio">Bio / Apresentação</Label>
                  <Textarea
                    id="profile-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Descreva sua experiência e abordagem..."
                    rows={4}
                    disabled={saving}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-price" className="flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                    Valor da consulta particular (R$)
                  </Label>
                  <Input
                    id="profile-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={consultationPrice}
                    onChange={(e) => setConsultationPrice(e.target.value)}
                    placeholder="250.00"
                    disabled={saving}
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
                      disabled={saving}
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
                            disabled={saving}
                          />
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ins.price}
                            onChange={(e) => updateInsuranceRow(idx, "price", e.target.value)}
                            placeholder="Valor"
                            className="w-28"
                            disabled={saving}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => removeInsuranceRow(idx)}
                            disabled={saving}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={addInsuranceRow}
                        disabled={saving}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar convênio
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}

            <Button onClick={handleSave} disabled={saving} className="gap-2 w-full sm:w-auto">
              {saving ? (
                <><Loader2 className="h-4 w-4 animate-spin" />Salvando…</>
              ) : (
                <><Save className="h-4 w-4" />Salvar alterações</>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
