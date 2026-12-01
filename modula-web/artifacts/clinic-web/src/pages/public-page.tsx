import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import {
  useGetClinicPublicPage,
  useUpdateClinicPublicPage,
  useListClinicPublicServices,
  useCreateClinicPublicService,
  useUpdateClinicPublicService,
  useDeleteClinicPublicService,
  useReorderClinicPublicServices,
  useListClinicGalleryPhotos,
  useAddClinicGalleryPhoto,
  useDeleteClinicGalleryPhoto,
  useReorderClinicGalleryPhotos,
  useUpdateClinicGalleryPhoto,
  useUpdateClinicPublicTeamMember,
  useListDoctors,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { formatPhone } from "@/lib/input-masks";
import { uploadFile } from "@/utils/uploadFile";
import { StorageImage } from "@/components/StorageImage";
import {
  Globe,
  ImageIcon,
  Loader2,
  Save,
  Upload,
  X,
  Plus,
  Trash2,
  GripVertical,
  ExternalLink,
  Copy,
  Users,
  Camera,
} from "lucide-react";

const SOCIAL_PLATFORMS: { key: string; label: string; placeholder: string }[] = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/suaclinica" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/suaclinica" },
  { key: "whatsapp", label: "WhatsApp", placeholder: "https://wa.me/5511999999999" },
  { key: "website", label: "Site", placeholder: "https://suaclinica.com.br" },
];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type HoursRow = { day: string; hours: string };

type TeamMemberEdit = {
  bio: string;
  showOnPublicPage: boolean;
  avatarPreview: string | null;
  pendingFile: File | null;
};

export default function PublicPagePage() {
  const queryClient = useQueryClient();
  const { data: page, refetch } = useGetClinicPublicPage();
  const { data: services, refetch: refetchServices } = useListClinicPublicServices();
  const { data: galleryPhotos, refetch: refetchGallery } = useListClinicGalleryPhotos();
  const { data: doctors } = useListDoctors({});
  const updatePage = useUpdateClinicPublicPage();
  const createService = useCreateClinicPublicService();
  const updateService = useUpdateClinicPublicService();
  const deleteService = useDeleteClinicPublicService();
  const reorderServices = useReorderClinicPublicServices();
  const addPhoto = useAddClinicGalleryPhoto();
  const deletePhoto = useDeleteClinicGalleryPhoto();
  const reorderPhotos = useReorderClinicGalleryPhotos();
  const updatePhoto = useUpdateClinicGalleryPhoto();
  const updateTeamMember = useUpdateClinicPublicTeamMember();
  const { toast } = useToast();

  const [slug, setSlug] = useState("");
  const [published, setPublished] = useState(false);
  const [tagline, setTagline] = useState("");
  const [about, setAbout] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [social, setSocial] = useState<Record<string, string>>({});
  const [hours, setHours] = useState<HoursRow[]>([]);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newServiceTitle, setNewServiceTitle] = useState("");
  const [newServiceDescription, setNewServiceDescription] = useState("");
  const [addingService, setAddingService] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [dragId, setDragId] = useState<number | null>(null);

  const [galleryDragId, setGalleryDragId] = useState<number | null>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [captionEdits, setCaptionEdits] = useState<Record<number, string>>({});
  const [savingCaption, setSavingCaption] = useState<Record<number, boolean>>({});

  const [teamEdits, setTeamEdits] = useState<Record<number, TeamMemberEdit>>({});
  const [teamInitialized, setTeamInitialized] = useState(false);
  const [savingTeam, setSavingTeam] = useState<Record<number, boolean>>({});
  const teamFileRefs = useRef<Record<number, HTMLInputElement | null>>({});

  useEffect(() => {
    if (page && !loaded) {
      setSlug(page.slug);
      setPublished(page.published);
      setTagline(page.tagline ?? "");
      setAbout(page.about ?? "");
      setAddress(page.address ?? "");
      setPhone(formatPhone(page.phone ?? ""));
      setContactEmail(page.contactEmail ?? "");
      setSocial(page.socialLinks ?? {});
      const entries = Object.entries(page.businessHours ?? {});
      setHours(entries.length > 0 ? entries.map(([day, h]) => ({ day, hours: h })) : []);
      setLoaded(true);
    }
  }, [page, loaded]);

  useEffect(() => {
    if (galleryPhotos) {
      setCaptionEdits((prev) => {
        const next = { ...prev };
        for (const p of galleryPhotos) {
          if (!(p.id in next)) next[p.id] = p.caption ?? "";
        }
        return next;
      });
    }
  }, [galleryPhotos]);

  async function handleSaveCaption(photoId: number) {
    setSavingCaption((prev) => ({ ...prev, [photoId]: true }));
    try {
      await updatePhoto.mutateAsync({ photoId, data: { caption: captionEdits[photoId] ?? null } });
      await refetchGallery();
      toast({ title: "Legenda salva" });
    } catch {
      toast({ title: "Erro ao salvar legenda", variant: "destructive" });
    } finally {
      setSavingCaption((prev) => ({ ...prev, [photoId]: false }));
    }
  }

  useEffect(() => {
    if (doctors && !teamInitialized) {
      const edits: Record<number, TeamMemberEdit> = {};
      for (const doc of doctors) {
        const id = (doc as any).doctorId ?? (doc as any).id;
        if (id) {
          edits[id] = {
            bio: (doc as any).bio ?? "",
            showOnPublicPage: (doc as any).showOnPublicPage ?? false,
            avatarPreview: null,
            pendingFile: null,
          };
        }
      }
      setTeamEdits(edits);
      setTeamInitialized(true);
    }
  }, [doctors, teamInitialized]);

  const currentCoverUrl = page?.coverImageUrl ?? null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Formato inválido", description: "Selecione uma imagem.", variant: "destructive" });
      return;
    }
    setPendingCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  }

  function clearPendingCover() {
    setPendingCoverFile(null);
    setCoverPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function addHoursRow() {
    setHours((rows) => [...rows, { day: "", hours: "" }]);
  }

  function updateHoursRow(index: number, field: "day" | "hours", value: string) {
    setHours((rows) => rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  function removeHoursRow(index: number) {
    setHours((rows) => rows.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (saving || uploading) return;
    setSaving(true);
    try {
      let coverImageUrl = page?.coverImageUrl ?? null;
      if (pendingCoverFile) {
        setUploading(true);
        coverImageUrl = await uploadFile(pendingCoverFile);
        setUploading(false);
      }

      const businessHours: Record<string, string> = {};
      for (const row of hours) {
        if (row.day.trim() && row.hours.trim()) businessHours[row.day.trim()] = row.hours.trim();
      }

      const socialLinks: Record<string, string> = {};
      for (const [key, value] of Object.entries(social)) {
        if (value.trim()) socialLinks[key] = value.trim();
      }

      await updatePage.mutateAsync({
        data: {
          slug: slug.trim() || undefined,
          published,
          tagline: tagline.trim() || null,
          about: about.trim() || null,
          coverImageUrl,
          address: address.trim() || null,
          phone: phone.trim() || null,
          contactEmail: contactEmail.trim() || null,
          socialLinks: Object.keys(socialLinks).length > 0 ? socialLinks : null,
          businessHours: Object.keys(businessHours).length > 0 ? businessHours : null,
        },
      });
      clearPendingCover();
      await refetch();
      queryClient.invalidateQueries({ queryKey: ["clinic-public-page-link"] });
      toast({ title: "Página salva!", description: "A página pública da clínica foi atualizada." });
    } catch (err: any) {
      toast({
        title: "Erro ao salvar",
        description: err?.response?.data?.error ?? "Verifique os dados e tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  async function handleAddService() {
    if (!newServiceTitle.trim() || addingService) return;
    setAddingService(true);
    try {
      await createService.mutateAsync({
        data: { title: newServiceTitle.trim(), description: newServiceDescription.trim() || null },
      });
      setNewServiceTitle("");
      setNewServiceDescription("");
      await refetchServices();
    } catch {
      toast({ title: "Erro ao adicionar serviço", variant: "destructive" });
    } finally {
      setAddingService(false);
    }
  }

  function startEditService(id: number, title: string, description: string | null) {
    setEditingServiceId(id);
    setEditTitle(title);
    setEditDescription(description ?? "");
  }

  async function saveEditService() {
    if (editingServiceId == null || !editTitle.trim()) return;
    try {
      await updateService.mutateAsync({
        serviceId: editingServiceId,
        data: { title: editTitle.trim(), description: editDescription.trim() || null },
      });
      setEditingServiceId(null);
      await refetchServices();
    } catch {
      toast({ title: "Erro ao salvar serviço", variant: "destructive" });
    }
  }

  async function handleDeleteService(id: number) {
    try {
      await deleteService.mutateAsync({ serviceId: id });
      await refetchServices();
    } catch {
      toast({ title: "Erro ao remover serviço", variant: "destructive" });
    }
  }

  async function handleDrop(targetId: number) {
    if (dragId == null || dragId === targetId || !services) return;
    const ids = services.map((s) => s.id);
    const fromIdx = ids.indexOf(dragId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(toIdx, 0, ids.splice(fromIdx, 1)[0]);
    setDragId(null);
    try {
      await reorderServices.mutateAsync({ data: { serviceIds: ids } });
      await refetchServices();
    } catch {
      toast({ title: "Erro ao reordenar serviços", variant: "destructive" });
    }
  }

  async function handleGalleryFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const invalid = files.filter((f) => !f.type.startsWith("image/"));
    if (invalid.length > 0) {
      toast({ title: "Formato inválido", description: "Selecione apenas imagens.", variant: "destructive" });
      return;
    }
    setUploadingGallery(true);
    try {
      for (const file of files) {
        const url = await uploadFile(file);
        await addPhoto.mutateAsync({ data: { url, caption: null } });
      }
      await refetchGallery();
      if (galleryFileRef.current) galleryFileRef.current.value = "";
    } catch {
      toast({ title: "Erro ao enviar foto", variant: "destructive" });
    } finally {
      setUploadingGallery(false);
    }
  }

  async function handleDeletePhoto(id: number) {
    try {
      await deletePhoto.mutateAsync({ photoId: id });
      await refetchGallery();
    } catch {
      toast({ title: "Erro ao remover foto", variant: "destructive" });
    }
  }

  async function handleGalleryDrop(targetId: number) {
    if (galleryDragId == null || galleryDragId === targetId || !galleryPhotos) return;
    const ids = galleryPhotos.map((p) => p.id);
    const fromIdx = ids.indexOf(galleryDragId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(toIdx, 0, ids.splice(fromIdx, 1)[0]);
    setGalleryDragId(null);
    try {
      await reorderPhotos.mutateAsync({ data: { photoIds: ids } });
      await refetchGallery();
    } catch {
      toast({ title: "Erro ao reordenar fotos", variant: "destructive" });
    }
  }

  function updateTeamEdit(doctorId: number, field: keyof TeamMemberEdit, value: string | boolean | File | null) {
    setTeamEdits((prev) => ({
      ...prev,
      [doctorId]: { ...(prev[doctorId] ?? { bio: "", showOnPublicPage: false, avatarPreview: null, pendingFile: null }), [field]: value },
    }));
  }

  function handleTeamFileChange(doctorId: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Formato inválido", description: "Selecione uma imagem.", variant: "destructive" });
      return;
    }
    setTeamEdits((prev) => ({
      ...prev,
      [doctorId]: {
        ...(prev[doctorId] ?? { bio: "", showOnPublicPage: false, avatarPreview: null, pendingFile: null }),
        pendingFile: file,
        avatarPreview: URL.createObjectURL(file),
      },
    }));
  }

  async function saveTeamMember(doctorId: number) {
    if (savingTeam[doctorId]) return;
    const edit = teamEdits[doctorId];
    if (!edit) return;
    setSavingTeam((prev) => ({ ...prev, [doctorId]: true }));
    try {
      let avatarUrl: string | null | undefined = undefined;
      if (edit.pendingFile) {
        avatarUrl = await uploadFile(edit.pendingFile);
      }
      await updateTeamMember.mutateAsync({
        doctorId,
        data: {
          bio: edit.bio.trim() || null,
          showOnPublicPage: edit.showOnPublicPage,
          ...(avatarUrl !== undefined ? { avatarUrl } : {}),
        },
      });
      setTeamEdits((prev) => ({
        ...prev,
        [doctorId]: { ...prev[doctorId]!, pendingFile: null },
      }));
      toast({ title: "Profissional atualizado!" });
    } catch {
      toast({ title: "Erro ao salvar profissional", variant: "destructive" });
    } finally {
      setSavingTeam((prev) => ({ ...prev, [doctorId]: false }));
    }
  }

  const publicUrl = `${window.location.origin}${BASE}/p/${slug || page?.slug || ""}`;
  const isWorking = saving || uploading;

  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Página Pública</h1>
            <p className="text-muted-foreground">
              Configure a página de divulgação da sua clínica, visível para qualquer pessoa na internet.
            </p>
          </div>
        </div>

        {/* Publish status + link */}
        <Card>
          <CardContent className="py-4 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <Switch
                checked={published}
                onCheckedChange={setPublished}
                disabled={isWorking}
                data-testid="switch-published"
              />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {published ? "Página publicada" : "Página não publicada"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {published ? "Qualquer pessoa com o link pode ver esta página." : "Ative para tornar a página visível ao público."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl);
                  toast({ title: "Link copiado!" });
                }}
              >
                <Copy className="h-3.5 w-3.5 mr-1.5" />
                Copiar link
              </Button>
              <a href={`${BASE}/p/${slug || page?.slug || ""}`} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                  Visualizar
                </Button>
              </a>
            </div>
          </CardContent>
        </Card>

        {/* Basic info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              Informações gerais
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="slug">Endereço da página (slug)</Label>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="truncate">{window.location.origin}{BASE}/p/</span>
                <Input
                  id="slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  disabled={isWorking}
                  className="flex-1"
                  data-testid="input-slug"
                />
              </div>
              <p className="text-xs text-muted-foreground">Apenas letras minúsculas, números e hifens.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tagline">Slogan / tagline</Label>
              <Input
                id="tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                disabled={isWorking}
                placeholder="Ex.: Cuidando de você com ciência e carinho"
                data-testid="input-tagline"
              />
              <p className="text-xs text-muted-foreground">Aparece como subtítulo no topo da página pública.</p>
            </div>

            <div className="space-y-2">
              <Label>Imagem de capa</Label>
              <div className="flex items-center gap-3">
                {(coverPreview || currentCoverUrl) ? (
                  <div className="relative">
                    <StorageImage
                      src={coverPreview ?? page?.coverImageUrl}
                      alt="Capa"
                      className="w-24 h-16 rounded-lg object-cover border border-border"
                      fallback={null}
                    />
                    {coverPreview && (
                      <button
                        onClick={clearPendingCover}
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="w-24 h-16 rounded-lg border-2 border-dashed border-border flex items-center justify-center bg-secondary">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileChange} />
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isWorking}>
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    {currentCoverUrl ? "Trocar imagem" : "Enviar imagem"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="about">Sobre a clínica / Missão</Label>
              <Textarea
                id="about"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                disabled={isWorking}
                rows={4}
                placeholder="Conte a história e a missão da sua clínica…"
                data-testid="textarea-about"
              />
            </div>
          </CardContent>
        </Card>

        {/* Contact */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Contato</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone / WhatsApp</Label>
                <Input id="phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} disabled={isWorking} placeholder="(11) 99999-9999" inputMode="tel" maxLength={15} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-email">E-mail de contato</Label>
                <Input
                  id="contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  disabled={isWorking}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Endereço</Label>
              <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} disabled={isWorking} />
            </div>

            <div className="space-y-3">
              <Label>Redes sociais</Label>
              {SOCIAL_PLATFORMS.map((p) => (
                <div key={p.key} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-20 flex-shrink-0">{p.label}</span>
                  <Input
                    value={social[p.key] ?? ""}
                    onChange={(e) => setSocial((s) => ({ ...s, [p.key]: e.target.value }))}
                    placeholder={p.placeholder}
                    disabled={isWorking}
                  />
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Horário de funcionamento</Label>
                <Button variant="ghost" size="sm" onClick={addHoursRow} disabled={isWorking}>
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Adicionar linha
                </Button>
              </div>
              {hours.map((row, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={row.day}
                    onChange={(e) => updateHoursRow(i, "day", e.target.value)}
                    placeholder="Seg a Sex"
                    disabled={isWorking}
                    className="flex-1"
                  />
                  <Input
                    value={row.hours}
                    onChange={(e) => updateHoursRow(i, "hours", e.target.value)}
                    placeholder="08:00–18:00"
                    disabled={isWorking}
                    className="flex-1"
                  />
                  <Button variant="ghost" size="icon" onClick={() => removeHoursRow(i)} disabled={isWorking}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <Button onClick={handleSave} disabled={isWorking} className="gap-2" data-testid="button-save-page">
                {isWorking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {uploading ? "Enviando imagem…" : "Salvando…"}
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

        {/* Services */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Serviços oferecidos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(services ?? []).map((service) => (
              <div
                key={service.id}
                draggable
                onDragStart={() => setDragId(service.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(service.id)}
                className="flex items-start gap-2 border border-border rounded-lg p-3"
              >
                <GripVertical className="h-4 w-4 text-muted-foreground mt-1 cursor-grab flex-shrink-0" />
                {editingServiceId === service.id ? (
                  <div className="flex-1 space-y-2">
                    <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Título" />
                    <Textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Descrição"
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveEditService}>Salvar</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingServiceId(null)}>Cancelar</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{service.title}</p>
                    {service.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{service.description}</p>
                    )}
                    <div className="flex gap-3 mt-1.5">
                      <button
                        className="text-xs text-primary hover:underline"
                        onClick={() => startEditService(service.id, service.title, service.description ?? null)}
                      >
                        Editar
                      </button>
                      <button
                        className="text-xs text-destructive hover:underline"
                        onClick={() => handleDeleteService(service.id)}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            <div className="border border-dashed border-border rounded-lg p-3 space-y-2">
              <Input
                value={newServiceTitle}
                onChange={(e) => setNewServiceTitle(e.target.value)}
                placeholder="Nome do serviço"
                data-testid="input-new-service-title"
              />
              <Textarea
                value={newServiceDescription}
                onChange={(e) => setNewServiceDescription(e.target.value)}
                placeholder="Descrição (opcional)"
                rows={2}
              />
              <Button
                size="sm"
                onClick={handleAddService}
                disabled={!newServiceTitle.trim() || addingService}
                data-testid="button-add-service"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Adicionar serviço
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Gallery */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Camera className="h-4 w-4 text-primary" />
              Galeria de fotos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              As fotos aparecem como carrossel logo abaixo do hero da página pública.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {(galleryPhotos ?? []).map((photo) => {
                return (
                  <div
                    key={photo.id}
                    draggable
                    onDragStart={() => setGalleryDragId(photo.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleGalleryDrop(photo.id)}
                    className="flex flex-col gap-1.5 cursor-grab"
                  >
                    <div className="relative group rounded-lg overflow-hidden border border-border aspect-video bg-secondary">
                      {photo.url && (
                        <StorageImage
                          src={photo.url}
                          alt={photo.caption ?? ""}
                          className="w-full h-full object-cover"
                          fallback={null}
                        />
                      )}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                        <button
                          onClick={() => handleDeletePhoto(photo.id)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 rounded-full bg-destructive text-white flex items-center justify-center shadow"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="absolute top-1 left-1">
                        <GripVertical className="h-4 w-4 text-white drop-shadow" />
                      </div>
                    </div>
                    <div className="flex gap-1.5 items-center" onClick={(e) => e.stopPropagation()}>
                      <Input
                        placeholder="Legenda (opcional)"
                        value={captionEdits[photo.id] ?? ""}
                        onChange={(e) => setCaptionEdits((prev) => ({ ...prev, [photo.id]: e.target.value }))}
                        className="h-7 text-xs"
                        draggable={false}
                        onDragStart={(e) => e.stopPropagation()}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs shrink-0"
                        disabled={savingCaption[photo.id]}
                        onClick={() => handleSaveCaption(photo.id)}
                      >
                        {savingCaption[photo.id] ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <input
              ref={galleryFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={handleGalleryFileChange}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => galleryFileRef.current?.click()}
              disabled={uploadingGallery}
              className="gap-2"
            >
              {uploadingGallery ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" />Enviando…</>
              ) : (
                <><Upload className="h-3.5 w-3.5" />Adicionar fotos</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Team */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Equipe visível na página
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-xs text-muted-foreground">
              Ative o toggle para exibir o profissional na página pública. Edite a bio e a foto diretamente aqui.
            </p>
            {(doctors ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum profissional cadastrado.</p>
            )}
            {(doctors ?? []).map((doc) => {
              const doctorId = (doc as any).doctorId ?? (doc as any).id;
              if (!doctorId) return null;
              const edit = teamEdits[doctorId] ?? { bio: "", showOnPublicPage: false, avatarPreview: null, pendingFile: null };
              const currentAvatar = (doc as any).avatarUrl as string | null | undefined;
              const displayAvatar = edit.avatarPreview ?? currentAvatar;
              const isSaving = savingTeam[doctorId] ?? false;
              return (
                <div key={doctorId} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {displayAvatar ? (
                        <StorageImage
                          src={displayAvatar}
                          alt={(doc as any).name ?? ""}
                          className="h-10 w-10 rounded-full object-cover flex-shrink-0 border border-border"
                          fallback={<span className="text-sm font-semibold text-primary">{((doc as any).name ?? "?").charAt(0).toUpperCase()}</span>}
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 font-semibold text-sm">
                          {((doc as any).name ?? "?").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{(doc as any).name ?? "Profissional"}</p>
                        <p className="text-xs text-muted-foreground capitalize">{(doc as any).specialty ?? ""}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs text-muted-foreground">Mostrar</span>
                      <Switch
                        checked={edit.showOnPublicPage}
                        onCheckedChange={(v) => updateTeamEdit(doctorId, "showOnPublicPage", v)}
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs">Bio / apresentação</Label>
                    <Textarea
                      value={edit.bio}
                      onChange={(e) => updateTeamEdit(doctorId, "bio", e.target.value)}
                      placeholder="Apresentação breve do profissional…"
                      rows={2}
                      disabled={isSaving}
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      ref={(el) => { teamFileRefs.current[doctorId] = el; }}
                      onChange={(e) => handleTeamFileChange(doctorId, e)}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => teamFileRefs.current[doctorId]?.click()}
                      disabled={isSaving}
                    >
                      <Upload className="h-3.5 w-3.5 mr-1.5" />
                      {displayAvatar ? "Trocar foto" : "Adicionar foto"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveTeamMember(doctorId)}
                      disabled={isSaving}
                    >
                      {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                      {isSaving ? "Salvando…" : "Salvar"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
