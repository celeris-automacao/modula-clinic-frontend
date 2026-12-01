import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { StorageImage } from "@/components/StorageImage";
import { useAuth } from "@/context/AuthContext";
import { useListMyClinics, useCreateClinic, useUpdateClinic, useSelectClinic } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/utils/uploadFile";
import { Building2, Plus, Pencil, Loader2, Upload, Stethoscope } from "lucide-react";

interface ClinicFormState {
  id: number | null;
  name: string;
  primaryColor: string;
  logoUrl: string | null;
}

const DEFAULT_COLOR = "#16a34a";

function emptyForm(): ClinicFormState {
  return { id: null, name: "", primaryColor: DEFAULT_COLOR, logoUrl: null };
}

export default function ClinicsPage() {
  const { data: clinics = [], isLoading, refetch } = useListMyClinics();
  const createMutation = useCreateClinic();
  const updateMutation = useUpdateClinic();
  const selectClinicMutation = useSelectClinic();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { clinicId: activeClinicId, setClinic } = useAuth();
  const [navigatingId, setNavigatingId] = useState<number | null>(null);

  function handleOpenClinic(clinic: { id: number; name: string }) {
    if (clinic.id === activeClinicId) {
      navigate(`/clinics/${clinic.id}`);
      return;
    }
    setNavigatingId(clinic.id);
    selectClinicMutation.mutate(
      { data: { clinicId: clinic.id } },
      {
        onSuccess: (data) => {
          setClinic(clinic.id, clinic.name, data.token);
          setNavigatingId(null);
          navigate(`/clinics/${clinic.id}`);
        },
        onError: () => {
          setNavigatingId(null);
          toast({ title: "Não foi possível abrir esta clínica.", variant: "destructive" });
        },
      }
    );
  }

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<ClinicFormState>(emptyForm());
  const [logoChanged, setLogoChanged] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => { if (logoPreview) URL.revokeObjectURL(logoPreview); };
  }, [logoPreview]);

  const isEditing = form.id !== null;
  const isBusy = createMutation.isPending || updateMutation.isPending;

  async function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast({ title: "Formato inválido", description: "Selecione uma imagem PNG, JPG ou WEBP.", variant: "destructive" });
      return;
    }
    setUploadingLogo(true);
    try {
      const objectPath = await uploadFile(file);
      setForm((f) => ({ ...f, logoUrl: objectPath }));
      setLogoPreview(URL.createObjectURL(file));
      setLogoChanged(true);
    } catch (error) {
      toast({ title: "Erro ao enviar logo", description: error instanceof Error ? error.message : "Tente novamente.", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleOpenCreate() {
    setLogoPreview(null);
    setForm(emptyForm());
    setLogoChanged(false);
    setDialogOpen(true);
  }

  function handleOpenEdit(clinic: { id: number; name: string; primaryColor?: string | null; logoUrl?: string | null }) {
    setLogoPreview(null);
    setForm({
      id: clinic.id,
      name: clinic.name,
      primaryColor: clinic.primaryColor ?? DEFAULT_COLOR,
      logoUrl: clinic.logoUrl ?? null,
    });
    setLogoChanged(false);
    setDialogOpen(true);
  }

  function handleClose() {
    setLogoPreview(null);
    setDialogOpen(false);
    setForm(emptyForm());
    setLogoChanged(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast({ title: "Informe o nome da clínica", variant: "destructive" });
      return;
    }

    if (isEditing && form.id !== null) {
      updateMutation.mutate(
        {
          id: form.id,
          data: {
            name: form.name.trim(),
            primaryColor: form.primaryColor,
            ...(logoChanged ? { logoUrl: form.logoUrl } : {}),
          },
        },
        {
          onSuccess: () => {
            refetch();
            toast({ title: "Clínica atualizada com sucesso!" });
            handleClose();
          },
          onError: (err: any) => {
            const msg = err?.response?.data?.error || "Tente novamente.";
            toast({ title: "Erro ao atualizar clínica", description: msg, variant: "destructive" });
          },
        }
      );
    } else {
      createMutation.mutate(
        { data: { name: form.name.trim(), primaryColor: form.primaryColor, logoUrl: form.logoUrl ?? undefined } },
        {
          onSuccess: () => {
            refetch();
            toast({ title: "Clínica criada com sucesso!" });
            handleClose();
          },
          onError: (err: any) => {
            const msg = err?.response?.data?.error || "Tente novamente.";
            toast({ title: "Erro ao criar clínica", description: msg, variant: "destructive" });
          },
        }
      );
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Clínicas</h1>
            <p className="text-muted-foreground">
              {clinics.length} clínica{clinics.length !== 1 ? "s" : ""}
            </p>
          </div>
          <Button onClick={handleOpenCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            Nova Clínica
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : clinics.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhuma clínica cadastrada ainda.</p>
              <Button variant="outline" className="mt-4 gap-2" onClick={handleOpenCreate}>
                <Plus className="h-4 w-4" />
                Criar a primeira clínica
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {clinics.map((clinic) => {
              const logo = clinic.logoUrl;
              const isNavigating = navigatingId === clinic.id;
              return (
                <Card
                  key={clinic.id}
                  className="hover:border-primary/50 transition-colors cursor-pointer"
                  onClick={() => handleOpenClinic(clinic)}
                >
                  <CardContent className="pt-6 pb-5">
                    <div className="flex items-start gap-4">
                      <div
                        className="h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
                        style={{ backgroundColor: `${clinic.primaryColor ?? DEFAULT_COLOR}22` }}
                      >
                        {isNavigating ? (
                          <Loader2 className="h-5 w-5 animate-spin" style={{ color: clinic.primaryColor ?? DEFAULT_COLOR }} />
                        ) : logo ? (
                          <StorageImage
                            src={logo}
                            alt={clinic.name}
                            className="h-full w-full object-cover"
                            fallback={<Building2 className="h-5 w-5" style={{ color: clinic.primaryColor ?? DEFAULT_COLOR }} />}
                          />
                        ) : (
                          <Building2 className="h-5 w-5" style={{ color: clinic.primaryColor ?? DEFAULT_COLOR }} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground truncate">{clinic.name}</p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span
                            className="h-3 w-3 rounded-full border border-black/10"
                            style={{ backgroundColor: clinic.primaryColor ?? DEFAULT_COLOR }}
                          />
                          <span className="text-xs text-muted-foreground">{clinic.primaryColor ?? DEFAULT_COLOR}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          {clinic.doctorCount !== undefined && (
                            <Badge variant="secondary" className="gap-1 font-normal">
                              <Stethoscope className="h-3 w-3" />
                              {clinic.doctorCount} profissional{clinic.doctorCount !== 1 ? "is" : ""}
                            </Badge>
                          )}
                          {clinic.planLabel && (
                            <Badge className="font-normal">{clinic.planLabel}</Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={(e) => { e.stopPropagation(); handleOpenEdit(clinic); }}
                        title="Editar clínica"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open && !uploadingLogo && !isBusy) handleClose(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Editar Clínica" : "Nova Clínica"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clinic-name">Nome da clínica *</Label>
              <Input
                id="clinic-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Clínica Vida Saudável"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="clinic-color">Cor principal</Label>
              <div className="flex items-center gap-3">
                <input
                  id="clinic-color"
                  type="color"
                  value={form.primaryColor}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="h-10 w-14 rounded-md border border-input cursor-pointer"
                />
                <Input
                  value={form.primaryColor}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  placeholder="#16a34a"
                  className="flex-1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Logo da clínica</Label>
              <div className="flex items-center gap-3">
                <div
                  className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden border border-input cursor-pointer"
                  style={{ backgroundColor: `${form.primaryColor}22` }}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploadingLogo ? (
                    <Loader2 className="h-5 w-5 animate-spin" style={{ color: form.primaryColor }} />
                  ) : form.logoUrl ? (
                    <StorageImage
                      src={logoPreview ?? form.logoUrl}
                      alt="Logo"
                      className="h-full w-full object-cover"
                      fallback={<Building2 className="h-6 w-6" style={{ color: form.primaryColor }} />}
                    />
                  ) : (
                    <Building2 className="h-6 w-6" style={{ color: form.primaryColor }} />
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
                  {form.logoUrl ? "Trocar logo" : "Enviar logo"}
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleLogoFile}
                  disabled={uploadingLogo}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={handleClose} disabled={uploadingLogo || isBusy}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" disabled={isBusy || uploadingLogo}>
                {isBusy ? "Salvando..." : isEditing ? "Salvar" : "Criar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
