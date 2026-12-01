import { useEffect, useRef, useState } from "react";
import { useListMyClinics, useSelectClinic, useCreateClinic } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { PortalBrandMark, PORTAL_NAME } from "@/components/PortalBrandMark";
import { Building2, ChevronRight, LogOut, Plus, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/utils/uploadFile";
import { logoSrc } from "@/utils/logoSrc";
import { StorageImage } from "@/components/StorageImage";

const DEFAULT_COLOR = "#16a34a";

export default function SelectClinicPage() {
  const { setClinic, signOut } = useAuth();
  const { data: clinics, isLoading, isError } = useListMyClinics();
  const selectMutation = useSelectClinic();
  const createMutation = useCreateClinic();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_COLOR);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleSelect(clinicId: number, clinicName: string) {
    selectMutation.mutate(
      { data: { clinicId } },
      {
        onSuccess: (data) => {
          setClinic(clinicId, clinicName, data.token);
          window.location.href = "/dashboard";
        },
      }
    );
  }

  useEffect(() => {
    if (!isLoading && clinics && clinics.length === 1) {
      handleSelect(clinics[0].id, clinics[0].name);
    }
  }, [isLoading, clinics]);

  const busy = isLoading || selectMutation.isPending || (clinics?.length === 1);

  function handleOpenCreate() {
    setName("");
    setPrimaryColor(DEFAULT_COLOR);
    setLogoUrl(null);
    setDialogOpen(true);
  }

  function handleCloseCreate() {
    if (creating) return;
    setDialogOpen(false);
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
      setLogoUrl(objectPath);
    } catch {
      toast({ title: "Erro ao enviar logo", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast({ title: "Informe o nome da clínica", variant: "destructive" });
      return;
    }

    setCreating(true);
    createMutation.mutate(
      { data: { name: name.trim(), primaryColor, logoUrl: logoUrl ?? undefined } },
      {
        onSuccess: (clinic) => {
          setDialogOpen(false);
          selectMutation.mutate(
            { data: { clinicId: clinic.id } },
            {
              onSuccess: (data) => {
                setClinic(clinic.id, clinic.name, data.token);
                window.location.href = "/dashboard";
              },
              onError: () => {
                setCreating(false);
                toast({ title: "Clínica criada, mas não foi possível entrar automaticamente.", description: "Tente selecioná-la na lista.", variant: "destructive" });
              },
            }
          );
        },
        onError: (err: any) => {
          setCreating(false);
          const msg = err?.response?.data?.error || "Tente novamente.";
          toast({ title: "Erro ao criar clínica", description: msg, variant: "destructive" });
        },
      }
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#f5f6fa]">
      <header className="bg-[#1a1a2e] px-6 py-4 flex items-center gap-3 shadow-lg">
        <PortalBrandMark size={32} />
        <span className="text-sm font-semibold text-white">{PORTAL_NAME}</span>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-green-500 to-emerald-400" />

            <div className="px-8 py-8">
              <div className="mb-7">
                <h2 className="text-2xl font-bold text-gray-900 leading-tight">
                  Selecionar clínica
                </h2>
                <p className="mt-1.5 text-sm text-gray-500">
                  Escolha a clínica que deseja gerenciar nesta sessão.
                </p>
              </div>

              {busy && (
                <div className="flex justify-center py-10">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
                </div>
              )}

              {isError && !busy && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 mb-4">
                  Não foi possível carregar as clínicas. Tente novamente.
                </div>
              )}

              {!busy && clinics && clinics.length === 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700 mb-4">
                  Nenhuma clínica encontrada para este usuário.
                </div>
              )}

              {!busy && clinics && clinics.length > 1 && (
                <ul className="space-y-3">
                  {clinics.map((clinic) => (
                    <li key={clinic.id}>
                      <button
                        onClick={() => handleSelect(clinic.id, clinic.name)}
                        disabled={selectMutation.isPending}
                        className="w-full flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-5 py-4 text-left shadow-sm hover:border-green-400 hover:shadow-md transition-all duration-150 group disabled:opacity-50"
                      >
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600 group-hover:bg-green-100 transition-colors">
                          {logoSrc(clinic.logoUrl) ? (
                            <StorageImage
                              src={clinic.logoUrl}
                              alt={clinic.name}
                              className="h-8 w-8 rounded-full object-cover"
                              fallback={<Building2 className="h-5 w-5" />}
                            />
                          ) : (
                            <Building2 className="h-5 w-5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {clinic.name}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-green-500 transition-colors flex-shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {!busy && clinics && (
                <button
                  onClick={handleOpenCreate}
                  className="w-full flex items-center gap-4 rounded-xl border border-dashed border-green-300 bg-green-50/50 px-5 py-4 text-left hover:border-green-400 hover:bg-green-50 transition-all duration-150 group mt-3"
                >
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white text-green-600 border border-green-200 group-hover:bg-green-100 transition-colors">
                    <Plus className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-green-700">
                      Criar nova clínica
                    </p>
                  </div>
                </button>
              )}

              <div className="mt-8 pt-6 border-t border-gray-100">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-gray-500 hover:text-gray-700 gap-2"
                  onClick={() => signOut()}
                >
                  <LogOut className="h-4 w-4" />
                  Sair da conta
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) handleCloseCreate(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova Clínica</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-clinic-name">Nome da clínica *</Label>
              <Input
                id="new-clinic-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Clínica Vida Saudável"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-clinic-color">Cor principal</Label>
              <div className="flex items-center gap-3">
                <input
                  id="new-clinic-color"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-14 rounded-md border border-input cursor-pointer"
                />
                <Input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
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
                  style={{ backgroundColor: `${primaryColor}22` }}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploadingLogo ? (
                    <Loader2 className="h-5 w-5 animate-spin" style={{ color: primaryColor }} />
                  ) : logoSrc(logoUrl) ? (
                    <StorageImage
                      src={logoUrl}
                      alt="Logo"
                      className="h-full w-full object-cover"
                      fallback={<Building2 className="h-5 w-5" />}
                    />
                  ) : (
                    <Building2 className="h-6 w-6" style={{ color: primaryColor }} />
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
                  {logoUrl ? "Trocar logo" : "Enviar logo"}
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
              <Button type="button" variant="outline" className="flex-1" onClick={handleCloseCreate} disabled={creating}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" disabled={creating || uploadingLogo}>
                {creating ? "Criando..." : "Criar e entrar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
