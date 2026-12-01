import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import {
  useListSecretaries,
  useCreateSecretary,
  useDeleteSecretary,
  useUpdateSecretary,
  getListSecretariesQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/Avatar";
import { LocalPhotoInput } from "@/components/LocalPhotoInput";
import { uploadFile } from "@/utils/uploadFile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { formatCpf, formatPhone, formatRg, getCpfError, getPhoneError } from "@/lib/input-masks";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Users, Headset, Plus, Copy, Check, Trash2, Pencil } from "lucide-react";

type Secretary = {
  id: number;
  userId: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  createdAt: string;
  status: "active" | "inactive";
};

export default function SecretariesPage() {
  const queryClient = useQueryClient();
  const { data: secretaries = [], isLoading } = useListSecretaries();
  const createMutation = useCreateSecretary();
  const deleteMutation = useDeleteSecretary();
  const updateMutation = useUpdateSecretary();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [rg, setRg] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [salary, setSalary] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<{ id: number; name: string } | null>(null);

  const [editTarget, setEditTarget] = useState<Secretary | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "inactive">("active");
  const [editPhone, setEditPhone] = useState("");
  const [editCpf, setEditCpf] = useState("");
  const [editRg, setEditRg] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editSalary, setEditSalary] = useState("");
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);

  function resetForm() {
    setName("");
    setEmail("");
    setPhone("");
    setCpf("");
    setRg("");
    setBirthDate("");
    setSalary("");
    setPhotoFile(null);
  }

  function handleOpenDialog() {
    resetForm();
    setTempPassword(null);
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast({ title: "Preencha nome e email", variant: "destructive" });
      return;
    }
    const contactError = getCpfError(cpf) ?? getPhoneError(phone);
    if (contactError) {
      toast({ title: "Dados inválidos", description: contactError, variant: "destructive" });
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const avatarUrl = photoFile ? await uploadFile(photoFile) : undefined;
      const data = await createMutation.mutateAsync({
        data: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          avatarUrl,
          phone: phone.trim() || undefined,
          cpf: cpf.trim() || undefined,
          rg: rg.trim() || undefined,
          birthDate: birthDate || undefined,
          salary: salary.trim() ? Number(salary) : undefined,
        },
      });
      if (data.temporaryPassword) setTempPassword(data.temporaryPassword);
      queryClient.invalidateQueries({ queryKey: getListSecretariesQueryKey() });
      toast({ title: "Secretária cadastrada com sucesso!" });
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || "Tente novamente.";
      toast({ title: "Erro ao cadastrar secretária", description: msg, variant: "destructive" });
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

  function handleCloseDialog() {
    setDialogOpen(false);
    setTempPassword(null);
    resetForm();
  }

  function handleConfirmRemove() {
    if (!removeTarget) return;
    deleteMutation.mutate(
      { secretaryId: removeTarget.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSecretariesQueryKey() });
          toast({ title: `${removeTarget.name} foi removida da equipe.` });
          setRemoveTarget(null);
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error || "Tente novamente.";
          toast({ title: "Erro ao remover secretária", description: msg, variant: "destructive" });
          setRemoveTarget(null);
        },
      }
    );
  }

  function handleOpenEdit(secretary: Secretary & { phone?: string | null; cpf?: string | null; rg?: string | null; birthDate?: string | null; salary?: number | null }) {
    setEditTarget(secretary);
    setEditName(secretary.name);
    setEditEmail(secretary.email);
    setEditPassword("");
    setEditStatus(secretary.status);
    setEditPhone(formatPhone(secretary.phone ?? ""));
    setEditCpf(formatCpf(secretary.cpf ?? ""));
    setEditRg(formatRg(secretary.rg ?? ""));
    setEditBirthDate(secretary.birthDate ?? "");
    setEditSalary(secretary.salary != null ? String(secretary.salary) : "");
    setEditPhotoFile(null);
  }

  function handleCloseEdit() {
    setEditTarget(null);
    setEditName("");
    setEditEmail("");
    setEditPassword("");
    setEditStatus("active");
    setEditPhone("");
    setEditCpf("");
    setEditRg("");
    setEditBirthDate("");
    setEditSalary("");
    setEditPhotoFile(null);
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    if (!editName.trim() || !editEmail.trim()) {
      toast({ title: "Preencha nome e email", variant: "destructive" });
      return;
    }
    const editContactError = getCpfError(editCpf) ?? getPhoneError(editPhone);
    if (editContactError) {
      toast({ title: "Dados inválidos", description: editContactError, variant: "destructive" });
      return;
    }

    const data: Record<string, unknown> = {
      name: editName.trim(),
      email: editEmail.trim().toLowerCase(),
      status: editStatus,
      phone: editPhone.trim() || undefined,
      cpf: editCpf.trim() || undefined,
      rg: editRg.trim() || undefined,
      birthDate: editBirthDate || undefined,
      salary: editSalary.trim() ? Number(editSalary) : undefined,
    };
    if (editPassword.trim()) {
      data.password = editPassword.trim();
    }

    setIsUploadingPhoto(true);
    try {
      const uploadedAvatarUrl = editPhotoFile
        ? await uploadFile(editPhotoFile)
        : undefined;
      if (uploadedAvatarUrl) data.avatarUrl = uploadedAvatarUrl;
      const updatedSecretary = await updateMutation.mutateAsync({
        secretaryId: editTarget.id,
        data: data as any,
      });
      if (uploadedAvatarUrl && updatedSecretary.avatarUrl !== uploadedAvatarUrl) {
        throw new Error("O servidor não confirmou a atualização da foto. Atualize a API e tente novamente.");
      }
      queryClient.setQueryData<Secretary[]>(
        getListSecretariesQueryKey(),
        (current) => current?.map((secretary) =>
          secretary.id === updatedSecretary.id
            ? { ...secretary, ...updatedSecretary }
            : secretary
        ),
      );
      await queryClient.invalidateQueries({ queryKey: getListSecretariesQueryKey() });
      toast({ title: "Dados da secretária atualizados com sucesso!" });
      handleCloseEdit();
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || "Tente novamente.";
      toast({ title: "Erro ao atualizar secretária", description: msg, variant: "destructive" });
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  const active = (secretaries as Secretary[]).filter((s) => s.status === "active");
  const inactive = (secretaries as Secretary[]).filter((s) => s.status === "inactive");

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Secretárias</h1>
            <p className="text-muted-foreground">
              {active.length} ativa{active.length !== 1 ? "s" : ""}
              {inactive.length > 0 && `, ${inactive.length} inativa${inactive.length !== 1 ? "s" : ""}`}
            </p>
          </div>
          <Button onClick={handleOpenDialog} className="gap-2">
            <Plus className="h-4 w-4" />
            Adicionar Secretária
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : secretaries.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Headset className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhuma secretária cadastrada ainda.</p>
              <Button variant="outline" className="mt-4 gap-2" onClick={handleOpenDialog}>
                <Plus className="h-4 w-4" />
                Adicionar a primeira secretária
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {active.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {active.map((secretary) => (
                  <SecretaryCard
                    key={secretary.id}
                    secretary={secretary}
                    onEdit={() => handleOpenEdit(secretary)}
                    onRemove={() => setRemoveTarget({ id: secretary.id, name: secretary.name })}
                  />
                ))}
              </div>
            )}

            {inactive.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Inativas
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {inactive.map((secretary) => (
                    <SecretaryCard
                      key={secretary.id}
                      secretary={secretary}
                      onEdit={() => handleOpenEdit(secretary)}
                      onRemove={() => setRemoveTarget({ id: secretary.id, name: secretary.name })}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) handleCloseDialog();
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar Secretária</DialogTitle>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Secretária cadastrada com sucesso. Compartilhe a senha temporária abaixo para o primeiro acesso.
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
              <Button className="w-full" onClick={handleCloseDialog}>
                Fechar
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="sec-name">Nome completo *</Label>
                <Input
                  id="sec-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Joana Souza"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sec-email">Email *</Label>
                <Input
                  id="sec-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="joana@clinica.com"
                  required
                />
              </div>

              <LocalPhotoInput id="sec-photo" name={name} file={photoFile} onChange={setPhotoFile} disabled={isUploadingPhoto || createMutation.isPending} />

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="sec-phone">Telefone</Label>
                  <Input id="sec-phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(11) 98765-4321" inputMode="tel" maxLength={15} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sec-birthdate">Nascimento</Label>
                  <DateInput id="sec-birthdate" value={birthDate} onValueChange={setBirthDate} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="sec-cpf">CPF</Label>
                  <Input id="sec-cpf" value={cpf} onChange={(e) => setCpf(formatCpf(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sec-rg">RG</Label>
                  <Input id="sec-rg" value={rg} onChange={(e) => setRg(formatRg(e.target.value))} placeholder="00.000.000-0" inputMode="numeric" maxLength={12} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sec-salary">Salário (R$)</Label>
                <Input id="sec-salary" type="number" min="0" step="0.01" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="3000.00" />
              </div>

              <p className="text-xs text-muted-foreground">
                Uma senha temporária será gerada. Compartilhe-a com a secretária para o primeiro acesso.
              </p>

              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={handleCloseDialog}>
                  Cancelar
                </Button>
                <Button type="submit" className="flex-1" disabled={isUploadingPhoto || createMutation.isPending}>
                  {isUploadingPhoto || createMutation.isPending ? "Cadastrando..." : "Cadastrar"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) handleCloseEdit();
        }}
      >
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Secretária</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome completo *</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Joana Souza"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-email">Email *</Label>
              <Input
                id="edit-email"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="joana@clinica.com"
                required
              />
            </div>

            <LocalPhotoInput id="edit-photo" name={editName} avatarUrl={editTarget?.avatarUrl} file={editPhotoFile} onChange={setEditPhotoFile} disabled={isUploadingPhoto || updateMutation.isPending} />

            <div className="space-y-2">
              <Label htmlFor="edit-password">Nova senha</Label>
              <Input
                id="edit-password"
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Deixar em branco para não alterar"
              />
              <p className="text-xs text-muted-foreground">
                Deixe em branco para manter a senha atual.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-status">Status</Label>
              <Select value={editStatus} onValueChange={(v) => setEditStatus(v as "active" | "inactive")}>
                <SelectTrigger id="edit-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Ativa</SelectItem>
                  <SelectItem value="inactive">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="edit-phone">Telefone</Label>
                <Input id="edit-phone" value={editPhone} onChange={(e) => setEditPhone(formatPhone(e.target.value))} placeholder="(11) 98765-4321" inputMode="tel" maxLength={15} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-birthdate">Nascimento</Label>
                <DateInput id="edit-birthdate" value={editBirthDate} onValueChange={setEditBirthDate} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="edit-cpf">CPF</Label>
                <Input id="edit-cpf" value={editCpf} onChange={(e) => setEditCpf(formatCpf(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-rg">RG</Label>
                <Input id="edit-rg" value={editRg} onChange={(e) => setEditRg(formatRg(e.target.value))} placeholder="00.000.000-0" inputMode="numeric" maxLength={12} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-salary">Salário (R$)</Label>
              <Input id="edit-salary" type="number" min="0" step="0.01" value={editSalary} onChange={(e) => setEditSalary(e.target.value)} placeholder="3000.00" />
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={handleCloseEdit}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" disabled={isUploadingPhoto || updateMutation.isPending}>
                {isUploadingPhoto || updateMutation.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!removeTarget}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover secretária?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{removeTarget?.name}</strong> será removida da equipe e perderá acesso à plataforma
              imediatamente. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmRemove}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Removendo..." : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function SecretaryCard({
  secretary,
  onEdit,
  onRemove,
}: {
  secretary: Secretary;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const isActive = secretary.status === "active";
  return (
    <Card className="hover:border-primary/50 transition-colors">
      <CardContent className="pt-6 pb-5">
        <div className="flex items-start gap-4">
          <UserAvatar
            name={secretary.name}
            avatarUrl={secretary.avatarUrl}
            size="md"
            colorClass={isActive ? "bg-violet-100 text-violet-600" : "bg-gray-100 text-gray-400"}
          />
          <div className="min-w-0 flex-1">
            <p className={`font-semibold truncate ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
              {secretary.name}
            </p>
            <p className="text-sm text-muted-foreground truncate">{secretary.email}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge variant="secondary">Secretária</Badge>
              {isActive ? (
                <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0 font-normal">
                  Ativa
                </Badge>
              ) : (
                <Badge className="bg-gray-100 text-gray-500 hover:bg-gray-100 border-0 font-normal">
                  Inativa
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground hover:bg-muted"
              onClick={onEdit}
              title="Editar secretária"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={onRemove}
              title="Remover secretária"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
