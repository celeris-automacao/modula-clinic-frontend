import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import {
  useGetClinicBranding,
  useUpdateClinicBranding,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/utils/uploadFile";
import { StorageImage } from "@/components/StorageImage";
import { Building2, ExternalLink, ImageIcon, Info, Loader2, Mail, Save, Upload, X } from "lucide-react";

type EmailFields = {
  senderName: string;
  fromEmail: string;
  replyToEmail: string;
};

type SobreLinks = {
  privacyPolicyUrl: string;
  termsUrl: string;
  copyrightUrl: string;
  contactUrl: string;
  deletionRequestUrl: string;
};

export default function BrandingPage() {
  const { clinicId } = useAuth();
  const { data: branding, refetch } = useGetClinicBranding(
    clinicId === null ? undefined : { clinicId },
    { query: { enabled: clinicId !== null, queryKey: ["clinic-branding", clinicId] } },
  );
  const updateBranding = useUpdateClinicBranding();
  const { toast } = useToast();

  const [clinicName, setClinicName] = useState<string>("");
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Email fields are pre-filled from current branding and tracked independently
  const [emailFields, setEmailFields] = useState<EmailFields>({
    senderName: "",
    fromEmail: "",
    replyToEmail: "",
  });
  const [emailFieldsLoaded, setEmailFieldsLoaded] = useState(false);

  // Sobre / legal links fields
  const [sobreLinks, setSobreLinks] = useState<SobreLinks>({
    privacyPolicyUrl: "",
    termsUrl: "",
    copyrightUrl: "",
    contactUrl: "",
    deletionRequestUrl: "",
  });
  const [sobreLinksLoaded, setSobreLinksLoaded] = useState(false);

  useEffect(() => {
    if (branding && !emailFieldsLoaded) {
      setEmailFields({
        senderName: branding.senderName ?? "",
        fromEmail: branding.fromEmail ?? "",
        replyToEmail: branding.replyToEmail ?? "",
      });
      setEmailFieldsLoaded(true);
    }
  }, [branding, emailFieldsLoaded]);

  useEffect(() => {
    if (branding && !sobreLinksLoaded) {
      setSobreLinks({
        privacyPolicyUrl: branding.privacyPolicyUrl ?? "",
        termsUrl: branding.termsUrl ?? "",
        copyrightUrl: branding.copyrightUrl ?? "",
        contactUrl: branding.contactUrl ?? "",
        deletionRequestUrl: branding.deletionRequestUrl ?? "",
      });
      setSobreLinksLoaded(true);
    }
  }, [branding, sobreLinksLoaded]);


  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast({ title: "Formato inválido", description: "Selecione uma imagem PNG, JPG ou WEBP.", variant: "destructive" });
      return;
    }
    setRemoveLogo(false);
    setPendingLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  function clearPendingLogo() {
    setPendingLogoFile(null);
    setLogoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeCurrentLogo() {
    setPendingLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function validateUrlField(value: string): boolean {
    if (!value.trim()) return true;
    try {
      const parsed = new URL(value.trim());
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  async function handleSave() {
    if (saving || uploading) return;

    const urlFields: Array<{ label: string; value: string }> = [
      { label: "Política de Privacidade", value: sobreLinks.privacyPolicyUrl },
      { label: "Termos de Uso", value: sobreLinks.termsUrl },
      { label: "Direitos Autorais", value: sobreLinks.copyrightUrl },
      { label: "Contato", value: sobreLinks.contactUrl },
      { label: "Exclusão de dados", value: sobreLinks.deletionRequestUrl },
    ];

    for (const field of urlFields) {
      if (!validateUrlField(field.value)) {
        toast({
          title: "URL inválida",
          description: `O campo "${field.label}" contém uma URL inválida. Use o formato https://exemplo.com.br`,
          variant: "destructive",
        });
        return;
      }
    }

    setSaving(true);
    try {
      let logoUrl = branding?.logoUrl ?? null;

      if (pendingLogoFile) {
        setUploading(true);
        logoUrl = await uploadFile(pendingLogoFile);
        setUploading(false);
      }

      const payload: {
        clinicName?: string;
        logoUrl?: string | null;
        senderName?: string | null;
        fromEmail?: string | null;
        replyToEmail?: string | null;
        privacyPolicyUrl?: string | null;
        termsUrl?: string | null;
        copyrightUrl?: string | null;
        contactUrl?: string | null;
        deletionRequestUrl?: string | null;
      } = {};

      const nameValue = clinicName.trim();
      if (nameValue) payload.clinicName = nameValue;
      if (pendingLogoFile) payload.logoUrl = logoUrl;
      else if (removeLogo) payload.logoUrl = null;

      // Only send email fields that differ from current stored values
      const currentSenderName = branding?.senderName ?? "";
      const currentFromEmail = branding?.fromEmail ?? "";
      const currentReplyToEmail = branding?.replyToEmail ?? "";

      if (emailFields.senderName.trim() !== currentSenderName) {
        payload.senderName = emailFields.senderName.trim() || null;
      }
      if (emailFields.fromEmail.trim() !== currentFromEmail) {
        payload.fromEmail = emailFields.fromEmail.trim() || null;
      }
      if (emailFields.replyToEmail.trim() !== currentReplyToEmail) {
        payload.replyToEmail = emailFields.replyToEmail.trim() || null;
      }

      // Only send sobre link fields that differ from current stored values
      const currentPrivacyPolicyUrl = branding?.privacyPolicyUrl ?? "";
      const currentTermsUrl = branding?.termsUrl ?? "";
      const currentCopyrightUrl = branding?.copyrightUrl ?? "";
      const currentContactUrl = branding?.contactUrl ?? "";
      const currentDeletionRequestUrl = branding?.deletionRequestUrl ?? "";

      if (sobreLinks.privacyPolicyUrl.trim() !== currentPrivacyPolicyUrl) {
        payload.privacyPolicyUrl = sobreLinks.privacyPolicyUrl.trim() || null;
      }
      if (sobreLinks.termsUrl.trim() !== currentTermsUrl) {
        payload.termsUrl = sobreLinks.termsUrl.trim() || null;
      }
      if (sobreLinks.copyrightUrl.trim() !== currentCopyrightUrl) {
        payload.copyrightUrl = sobreLinks.copyrightUrl.trim() || null;
      }
      if (sobreLinks.contactUrl.trim() !== currentContactUrl) {
        payload.contactUrl = sobreLinks.contactUrl.trim() || null;
      }
      if (sobreLinks.deletionRequestUrl.trim() !== currentDeletionRequestUrl) {
        payload.deletionRequestUrl = sobreLinks.deletionRequestUrl.trim() || null;
      }

      if (Object.keys(payload).length === 0) {
        toast({ title: "Nenhuma alteração", description: "Faça alguma mudança antes de salvar." });
        return;
      }

      await updateBranding.mutateAsync({ data: payload });
      const updated = await refetch();
      setClinicName("");
      clearPendingLogo();
      setRemoveLogo(false);

      // Re-sync email fields with the freshly fetched values
      if (updated.data) {
        setEmailFields({
          senderName: updated.data.senderName ?? "",
          fromEmail: updated.data.fromEmail ?? "",
          replyToEmail: updated.data.replyToEmail ?? "",
        });
        setSobreLinks({
          privacyPolicyUrl: updated.data.privacyPolicyUrl ?? "",
          termsUrl: updated.data.termsUrl ?? "",
          copyrightUrl: updated.data.copyrightUrl ?? "",
          contactUrl: updated.data.contactUrl ?? "",
          deletionRequestUrl: updated.data.deletionRequestUrl ?? "",
        });
      }

      toast({ title: "Configurações salvas!", description: "O branding da clínica foi atualizado." });
    } catch {
      toast({ title: "Erro ao salvar", description: "Verifique os dados e tente novamente.", variant: "destructive" });
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  const isWorking = saving || uploading;
  const visibleLogo = logoPreview ?? (removeLogo ? null : branding?.logoUrl ?? null);

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Identidade Visual</h1>
          <p className="text-muted-foreground">
            Configure o nome, logo e configurações de e-mail da clínica.
          </p>
        </div>

        {/* Preview */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Pré-visualização
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center gap-3 py-6 bg-secondary rounded-xl">
              {visibleLogo ? (
                <StorageImage
                  src={visibleLogo}
                  alt="Logo da clínica"
                  className="w-20 h-20 rounded-2xl object-cover shadow-md"
                  fallback={<div className="h-20 w-20 rounded-2xl bg-background" />}
                />
              ) : null}
              <p className="text-xl font-bold text-foreground">
                {clinicName.trim() || branding?.clinicName || "Nome da clínica"}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Edit form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Editar informações</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Clinic Name */}
            <div className="space-y-2">
              <Label htmlFor="clinic-name">Nome da clínica</Label>
              <Input
                id="clinic-name"
                placeholder={branding?.clinicName ?? "Ex.: Clínica KLIE"}
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                disabled={isWorking}
              />
            </div>

            {/* Logo Upload */}
            <div className="space-y-2">
              <Label>Logo da empresa (opcional)</Label>
              <div className="flex items-center gap-3">
                {visibleLogo ? (
                  <div className="relative">
                    <StorageImage
                      src={visibleLogo}
                      alt="Logo atual"
                      className="w-14 h-14 rounded-xl object-cover border border-border"
                      fallback={<div className="h-14 w-14 rounded-xl border border-border bg-secondary" />}
                    />
                    {logoPreview && (
                      <button
                        onClick={clearPendingLogo}
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                        title="Remover"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="w-14 h-14 rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-secondary">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isWorking}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    {visibleLogo ? "Trocar logo" : "Enviar logo"}
                  </Button>
                  {branding?.logoUrl && !removeLogo && !logoPreview && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={removeCurrentLogo}
                      disabled={isWorking}
                      className="ml-2"
                    >
                      Remover logo
                    </Button>
                  )}
                  {removeLogo && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRemoveLogo(false)}
                      disabled={isWorking}
                      className="ml-2"
                    >
                      Desfazer remoção
                    </Button>
                  )}
                  <p className="text-xs text-muted-foreground mt-1.5">
                    PNG, JPG ou WEBP. Recomendado: 512×512 px. Sem logo, nenhum ícone padrão será exibido.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Email sender settings */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              Configurações de e-mail
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="sender-name">Nome do remetente</Label>
              <Input
                id="sender-name"
                placeholder={branding?.clinicName ?? "Ex.: Clínica KLIE"}
                value={emailFields.senderName}
                onChange={(e) => setEmailFields((f) => ({ ...f, senderName: e.target.value }))}
                disabled={isWorking}
              />
              <p className="text-xs text-muted-foreground">
                Nome exibido no campo "De:" dos e-mails de convite. Deixe em branco para usar o nome da clínica.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="from-email">E-mail remetente (from)</Label>
              <Input
                id="from-email"
                type="email"
                placeholder="Ex.: noreply@suaclinica.com.br"
                value={emailFields.fromEmail}
                onChange={(e) => setEmailFields((f) => ({ ...f, fromEmail: e.target.value }))}
                disabled={isWorking}
              />
              <p className="text-xs text-muted-foreground">
                Endereço usado no campo "De:" dos e-mails de convite. Requer domínio verificado no Resend. Deixe em branco para usar o endereço padrão da plataforma.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reply-to-email">E-mail de resposta (reply-to)</Label>
              <Input
                id="reply-to-email"
                type="email"
                placeholder="Ex.: contato@suaclinica.com.br"
                value={emailFields.replyToEmail}
                onChange={(e) => setEmailFields((f) => ({ ...f, replyToEmail: e.target.value }))}
                disabled={isWorking}
              />
              <p className="text-xs text-muted-foreground">
                Quando o paciente responder ao e-mail, a resposta vai para este endereço. Requer domínio verificado no Resend.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Sobre / Legal links */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" />
              Sobre / Links Legais
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm text-muted-foreground">
              Configure URLs personalizadas para os links exibidos na tela "Sobre" do app. Se deixado em branco, é usado o link padrão da plataforma.
            </p>

            <div className="space-y-2">
              <Label htmlFor="privacy-policy-url" className="flex items-center gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Política de Privacidade
              </Label>
              <Input
                id="privacy-policy-url"
                type="url"
                placeholder="https://suaclinica.com.br/privacidade"
                value={sobreLinks.privacyPolicyUrl}
                onChange={(e) => setSobreLinks((l) => ({ ...l, privacyPolicyUrl: e.target.value }))}
                disabled={isWorking}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="terms-url" className="flex items-center gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Termos de Uso
              </Label>
              <Input
                id="terms-url"
                type="url"
                placeholder="https://suaclinica.com.br/termos"
                value={sobreLinks.termsUrl}
                onChange={(e) => setSobreLinks((l) => ({ ...l, termsUrl: e.target.value }))}
                disabled={isWorking}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="copyright-url" className="flex items-center gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Direitos Autorais
              </Label>
              <Input
                id="copyright-url"
                type="url"
                placeholder="https://suaclinica.com.br/direitos-autorais"
                value={sobreLinks.copyrightUrl}
                onChange={(e) => setSobreLinks((l) => ({ ...l, copyrightUrl: e.target.value }))}
                disabled={isWorking}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact-url" className="flex items-center gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Contato
              </Label>
              <Input
                id="contact-url"
                type="url"
                placeholder="https://suaclinica.com.br/contato"
                value={sobreLinks.contactUrl}
                onChange={(e) => setSobreLinks((l) => ({ ...l, contactUrl: e.target.value }))}
                disabled={isWorking}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="deletion-request-url" className="flex items-center gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Exclusão de dados (URL personalizada)
              </Label>
              <Input
                id="deletion-request-url"
                type="url"
                placeholder="https://suaclinica.com.br/exclusao-dados"
                value={sobreLinks.deletionRequestUrl}
                onChange={(e) => setSobreLinks((l) => ({ ...l, deletionRequestUrl: e.target.value }))}
                disabled={isWorking}
              />
              <p className="text-xs text-muted-foreground">
                Se preenchido, abre esta URL em vez do formulário de exclusão integrado ao app.
              </p>
            </div>

            <div className="pt-1">
              <Button onClick={handleSave} disabled={isWorking} className="gap-2">
                {isWorking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {uploading ? "Enviando logo…" : "Salvando…"}
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Salvar alterações
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
