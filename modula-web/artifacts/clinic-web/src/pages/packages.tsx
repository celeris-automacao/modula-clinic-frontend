import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import {
  useListPackages,
  useGetPackage,
  useCreatePackage,
  useUpdatePackage,
  useDeletePackage,
  useListDoctors,
  useGetMe,
  ApiError,
  useGetClinicPublicPageLink,
  customFetch,
  getListPackagesQueryKey,
  getGetPackageQueryKey,
  type CarePackageSummary,
  type PublicClinicPage,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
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
import { useToast } from "@/hooks/use-toast";
import { uploadPromotionImage } from "@/utils/uploadFile";
import { StorageImage } from "@/components/StorageImage";
import { Plus, Trash2, Pencil, Package, Users, Clock, DollarSign, X } from "lucide-react";

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

type SlotDraft = { doctorId: string; specialty: string; quantity: number };

const SPECIALTY_LABELS: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

export function PackageFormDialog({
  open,
  onClose,
  editId,
}: {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}) {
  const isEdit = !!editId;
  const { data: existing, isLoading: detailLoading } = useGetPackage(editId ?? 0, {
    query: { enabled: isEdit, queryKey: getGetPackageQueryKey(editId ?? 0) },
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [durationDays, setDurationDays] = useState("30");
  const [priceCents, setPriceCents] = useState("");
  const [originalPriceCents, setOriginalPriceCents] = useState("");
  const [active, setActive] = useState(true);
  const [promotionImages, setPromotionImages] = useState<string[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [slots, setSlots] = useState<SlotDraft[]>([{ doctorId: "", specialty: "", quantity: 1 }]);
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setInitialized(false);
      return;
    }
    if (isEdit) {
      if (!existing) return;
      setName(existing.name);
      setDescription(existing.description ?? "");
      setDurationDays(String(existing.durationDays));
      setPriceCents(String(existing.priceCents / 100));
      setOriginalPriceCents(existing.originalPriceCents == null ? "" : String(existing.originalPriceCents / 100));
      setActive(existing.active);
      setPromotionImages(existing.promotionImages ?? []);
      setSlots(existing.slots.map((s) => ({
        doctorId: s.doctorId == null ? "" : String(s.doctorId),
        specialty: s.specialty,
        quantity: s.quantity,
      })));
    } else {
      setName("");
      setDescription("");
      setDurationDays("30");
      setPriceCents("");
      setOriginalPriceCents("");
      setActive(true);
      setPromotionImages([]);
      setSlots([{ doctorId: "", specialty: "", quantity: 1 }]);
    }
    setError("");
    setInitialized(true);
  }, [open, isEdit, editId, existing]);

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: doctors = [], isLoading: doctorsLoading, isError: doctorsError } = useListDoctors();
  const { data: publicPageLink } = useGetClinicPublicPageLink();
  const { data: publicPage } = useQuery({
    queryKey: ["public-clinic-page", publicPageLink?.slug],
    queryFn: () => customFetch<PublicClinicPage>(`/api/public/clinics/${publicPageLink?.slug}`),
    enabled: Boolean(publicPageLink?.published && publicPageLink.slug),
    retry: false,
  });
  const createMutation = useCreatePackage();
  const updateMutation = useUpdatePackage();
  const isPending = createMutation.isPending || updateMutation.isPending;

  function addSlot() {
    setSlots((prev) => [...prev, { doctorId: "", specialty: "", quantity: 1 }]);
  }

  function removeSlot(idx: number) {
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateSlot(idx: number, field: keyof SlotDraft, value: string | number) {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const priceVal = parseFloat(priceCents.replace(",", "."));
    const originalPriceVal = originalPriceCents.trim()
      ? parseFloat(originalPriceCents.replace(",", "."))
      : null;
    const daysVal = parseInt(durationDays, 10);

    if (!name.trim()) { setError("Nome é obrigatório"); return; }
    if (isNaN(daysVal) || daysVal < 1) { setError("Duração deve ser ao menos 1 dia"); return; }
    if (isNaN(priceVal) || priceVal < 0) { setError("Valor inválido"); return; }
    if (originalPriceVal !== null && (isNaN(originalPriceVal) || originalPriceVal <= priceVal)) {
      setError("O preço antigo deve ser maior que o preço promocional.");
      return;
    }
    if (slots.length === 0) { setError("Adicione ao menos um atendimento ao programa"); return; }
    if (slots.some((s) => !s.doctorId)) { setError("Selecione um profissional para cada atendimento"); return; }

    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      durationDays: daysVal,
      priceCents: Math.round(priceVal * 100),
      originalPriceCents: originalPriceVal === null ? null : Math.round(originalPriceVal * 100),
      active,
      promotionImages,
      slots: slots.map((slot) => ({
        doctorId: Number(slot.doctorId),
        specialty: slot.specialty,
        quantity: slot.quantity,
      })),
    };

    try {
      if (editId) {
        await updateMutation.mutateAsync({ packageId: editId, data: payload });
        toast({ title: "Programa atualizado com sucesso" });
      } else {
        await createMutation.mutateAsync({ data: payload });
        toast({ title: "Programa criado com sucesso" });
      }
      queryClient.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      onClose();
    } catch (saveError) {
      if (saveError instanceof ApiError && typeof saveError.data === "object" && saveError.data !== null
        && "error" in saveError.data && typeof saveError.data.error === "string") {
        setError(saveError.data.error);
      } else {
        setError("Erro ao salvar programa. Tente novamente.");
      }
    }
  }

  async function handlePromotionImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (promotionImages.length + files.length > 5) {
      setError("É possível usar até 5 imagens na página do programa.");
      return;
    }
    setError("");
    setIsUploadingImages(true);
    try {
      for (const file of files) {
        const uploaded = await uploadPromotionImage(file);
        setPromotionImages((current) => [...current, uploaded]);
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Não foi possível enviar a imagem.");
    } finally {
      setIsUploadingImages(false);
    }
  }

  function togglePromotionImage(path: string) {
    setPromotionImages((current) =>
      current.includes(path) ? current.filter((image) => image !== path) : [...current, path],
    );
  }

  const isLoadingContent = (isEdit && detailLoading && !initialized) || (open && !initialized);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="min-w-0 w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar Programa" : "Novo Programa"}</DialogTitle>
          <DialogDescription>
            Associe os atendimentos aos profissionais cadastrados na clínica.
          </DialogDescription>
        </DialogHeader>

        {isLoadingContent ? (
          <div className="space-y-3 mt-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="min-w-0 space-y-4 mt-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="pkg-name">Nome do programa *</Label>
              <Input
                id="pkg-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: EmagreSer — 2 meses"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="pkg-desc">Descrição</Label>
              <Textarea
                id="pkg-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva o que está incluído neste programa..."
                rows={3}
              />
            </div>

            <div className="min-w-0 space-y-2">
              <Label>Imagens da página de divulgação (até 5)</Label>
              <p className="text-xs text-muted-foreground">
                Selecione fotos públicas da clínica ou envie imagens exclusivas para este programa.
              </p>
              {publicPageLink?.published && publicPage && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[...(publicPage.coverImageUrl ? [{ url: publicPage.coverImageUrl, caption: "Capa da clínica" }] : []),
                    ...(publicPage.gallery ?? []).map((photo) => ({ url: photo.url, caption: photo.caption || "Galeria da clínica" }))].map((image) => (
                    <label key={image.url} className="relative cursor-pointer overflow-hidden rounded-md border">
                      <StorageImage
                        src={image.url}
                        alt={image.caption}
                        className="h-24 w-full object-cover"
                        fallback={<div className="h-24 w-full bg-muted" />}
                      />
                      <span className="flex items-center gap-2 p-2 text-xs">
                        <input
                          type="checkbox"
                          checked={promotionImages.includes(image.url)}
                          onChange={() => togglePromotionImage(image.url)}
                          disabled={!promotionImages.includes(image.url) && promotionImages.length >= 5}
                        />
                        <span className="truncate">{image.caption}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {promotionImages.filter((image) => !(publicPage?.gallery ?? []).some((photo) => photo.url === image)
                && publicPage?.coverImageUrl !== image).map((image) => (
                <div key={image} className="flex items-center gap-3 rounded-md border p-2">
                  <StorageImage
                    src={image}
                    alt="Imagem do programa"
                    className="h-16 w-20 rounded object-cover"
                    fallback={<div className="h-16 w-20 rounded bg-muted" />}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">Imagem do programa</span>
                  <Button type="button" variant="ghost" size="icon" aria-label="Remover imagem" onClick={() => togglePromotionImage(image)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={isUploadingImages || promotionImages.length >= 5}
                onChange={handlePromotionImageUpload}
                aria-label="Enviar imagens do programa"
              />
              {isUploadingImages && <p className="text-xs text-muted-foreground">Enviando imagens...</p>}
              {promotionImages.length > 0 && <p className="text-xs text-muted-foreground">{promotionImages.length}/5 imagens selecionadas</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pkg-days">Duração (dias) *</Label>
                <Input
                  id="pkg-days"
                  type="number"
                  min={1}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  placeholder="60"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pkg-price">Valor total (R$) *</Label>
                <Input
                  id="pkg-price"
                  type="number"
                  min={0}
                  step={0.01}
                  value={priceCents}
                  onChange={(e) => setPriceCents(e.target.value)}
                  placeholder="0,00"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pkg-original-price">Preço antigo (R$) — opcional</Label>
              <Input
                id="pkg-original-price"
                type="number"
                min={0}
                step={0.01}
                value={originalPriceCents}
                onChange={(e) => setOriginalPriceCents(e.target.value)}
                placeholder="Preencha para mostrar o desconto"
              />
              <p className="text-xs text-muted-foreground">
                Quando preenchido, este valor aparece riscado ao lado do preço promocional.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Switch id="pkg-active" checked={active} onCheckedChange={setActive} />
              <Label htmlFor="pkg-active">Programa ativo (aceita novas matrículas)</Label>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Profissionais incluídos *</Label>
                <Button type="button" variant="outline" size="sm" onClick={addSlot}>
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Adicionar vaga
                </Button>
              </div>
              {doctorsError && (
                <p role="alert" className="text-sm text-destructive">
                  Não foi possível carregar os profissionais. Tente novamente.
                </p>
              )}
              {!doctorsLoading && !doctorsError && doctors.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Cadastre ao menos um profissional na clínica antes de criar o programa.
                </p>
              )}
              {slots.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-3">
                  Nenhuma vaga adicionada
                </p>
              )}
              {slots.map((slot, idx) => (
                <div key={idx} className="flex min-w-0 flex-col gap-2 rounded-lg bg-muted/40 p-3 sm:flex-row sm:items-center">
                  <select
                    className="w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm sm:flex-1"
                    value={slot.doctorId}
                    disabled={doctorsLoading || doctorsError}
                    onChange={(e) => {
                      const doctorId = e.target.value;
                      const doctor = doctors.find((item) => item.id === Number(doctorId));
                      setSlots((prev) => prev.map((item, index) => index === idx
                        ? { ...item, doctorId, specialty: doctor?.specialty ?? "" }
                        : item));
                    }}
                  >
                    <option value="">
                      {doctorsLoading ? "Carregando profissionais..." : doctorsError ? "Erro ao carregar profissionais" : "Selecione o profissional"}
                    </option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.name} — {SPECIALTY_LABELS[doctor.specialty] ?? doctor.specialty}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between gap-1.5 sm:shrink-0">
                    <Label className="text-xs text-muted-foreground">Atendimentos:</Label>
                    <Input
                      type="number"
                      min={1}
                      className="h-9 w-20 sm:w-16"
                      value={slot.quantity}
                      onChange={(e) => updateSlot(idx, "quantity", parseInt(e.target.value, 10) || 1)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 self-end text-destructive hover:text-destructive sm:self-auto"
                    onClick={() => removeSlot(idx)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending || isUploadingImages}>
                {isPending ? "Salvando..." : isEdit ? "Salvar alterações" : "Criar programa"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PackageCard({
  pkg,
  canManage,
  onEdit,
  onToggleActive,
  onDelete,
  onOpen,
}: {
  pkg: CarePackageSummary;
  canManage: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
  onOpen: () => void;
}) {
  return (
    <Card className={pkg.active ? "cursor-pointer" : "cursor-pointer opacity-60"} onClick={onOpen}>
      <CardContent className="py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-semibold text-sm truncate">{pkg.name}</h3>
              <Badge variant={pkg.active ? "default" : "secondary"} className="text-[10px] shrink-0">
                {pkg.active ? "Ativo" : "Inativo"}
              </Badge>
            </div>
            {pkg.description && (
              <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{pkg.description}</p>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {pkg.durationDays} dias
              </span>
              <span className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5" />
                {pkg.originalPriceCents != null ? (
                  <>
                    <span className="line-through">{formatPrice(pkg.originalPriceCents)}</span>
                    <span className="font-semibold text-foreground">{formatPrice(pkg.priceCents)}</span>
                  </>
                ) : (
                  formatPrice(pkg.priceCents)
                )}
              </span>
              <span className="flex items-center gap-1">
                <Package className="h-3.5 w-3.5" />
                {pkg.slotCount} {pkg.slotCount === 1 ? "atendimento" : "atendimentos"}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {pkg.enrollmentCount} {pkg.enrollmentCount === 1 ? "matrícula" : "matrículas"}
              </span>
            </div>
          </div>
          {canManage && <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); onEdit(); }} title="Editar">
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              onClick={(e) => { e.stopPropagation(); onToggleActive(); }}
              title={pkg.active ? "Inativar" : "Ativar"}
            >
              {pkg.active ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </Button>
            {pkg.enrollmentCount === 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              title="Excluir"
            >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function PackagesPage() {
  const [, setLocation] = useLocation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CarePackageSummary | null>(null);

  const { data: me } = useGetMe();
  const canManage = me?.role === "clinic_owner";
  const { data: packages = [], isLoading } = useListPackages();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateMutation = useUpdatePackage();
  const deleteMutation = useDeletePackage();

  function handleNew() {
    setEditingId(null);
    setDialogOpen(true);
  }

  function handleEdit(pkg: CarePackageSummary) {
    setEditingId(pkg.id);
    setDialogOpen(true);
  }

  async function handleToggleActive(pkg: CarePackageSummary) {
    try {
      await updateMutation.mutateAsync({ packageId: pkg.id, data: { active: !pkg.active } });
      queryClient.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      toast({ title: pkg.active ? "Programa inativado" : "Programa ativado" });
    } catch {
      toast({ title: "Erro ao atualizar programa", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({ packageId: deleteTarget.id });
      queryClient.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      toast({ title: "Programa excluído" });
      setDeleteTarget(null);
    } catch {
      toast({ title: "Não foi possível excluir este programa", variant: "destructive" });
    }
  }

  const active = packages.filter((p) => p.active);
  const inactive = packages.filter((p) => !p.active);

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Programas de Atendimento</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {canManage
                ? "Crie programas com profissionais cadastrados e matricule pacientes neles."
                : "Consulte os programas ativos e divulgue suas páginas aos pacientes pela Comunidade ou por conversa interna."}
            </p>
          </div>
          {canManage && (
            <Button onClick={handleNew} className="gap-2">
              <Plus className="h-4 w-4" />
              Novo programa
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="py-4">
                  <Skeleton className="h-5 w-48 mb-2" />
                  <Skeleton className="h-4 w-72" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : packages.length === 0 ? (
          <Card>
            <CardContent className="py-16 flex flex-col items-center gap-3 text-center text-muted-foreground">
              <Package className="h-12 w-12 opacity-30" />
              <div>
                <p className="font-medium">Nenhum programa criado ainda</p>
                <p className="text-sm mt-1">
                  Crie programas compostos para matricular pacientes com vários profissionais de uma só vez.
                </p>
              </div>
              {canManage && (
                <Button variant="outline" onClick={handleNew} className="mt-2 gap-2">
                  <Plus className="h-4 w-4" />
                  Criar primeiro programa
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {active.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Ativos ({active.length})
                </h2>
                {active.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    canManage={canManage}
                    onEdit={() => handleEdit(pkg)}
                    onToggleActive={() => handleToggleActive(pkg)}
                    onDelete={() => setDeleteTarget(pkg)}
                    onOpen={() => setLocation(`/packages/${pkg.id}`)}
                  />
                ))}
              </div>
            )}
            {inactive.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Inativos ({inactive.length})
                </h2>
                {inactive.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    canManage={canManage}
                    onEdit={() => handleEdit(pkg)}
                    onToggleActive={() => handleToggleActive(pkg)}
                    onDelete={() => setDeleteTarget(pkg)}
                    onOpen={() => setLocation(`/packages/${pkg.id}`)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {dialogOpen && (
        <PackageFormDialog
          open={dialogOpen}
          onClose={() => { setDialogOpen(false); setEditingId(null); }}
          editId={editingId}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir programa?</AlertDialogTitle>
            <AlertDialogDescription>
              O programa <strong>{deleteTarget?.name}</strong> será excluído permanentemente.
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
