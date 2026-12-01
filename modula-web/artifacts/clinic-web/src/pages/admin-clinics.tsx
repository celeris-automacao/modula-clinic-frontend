import { useState } from "react";
import { Link } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { StorageImage } from "@/components/StorageImage";
import {
  useAdminListClinics,
  useAdminCreateClinic,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Building2, Plus, Users, Stethoscope, ChevronRight, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const PLAN_STYLES: Record<string, { label: string; color: string }> = {
  basic: { label: "Basic", color: "bg-blue-100 text-blue-700" },
  pro: { label: "Pro", color: "bg-emerald-100 text-emerald-700" },
  professional: { label: "Professional", color: "bg-violet-100 text-violet-700" },
  enterprise: { label: "Enterprise", color: "bg-slate-100 text-slate-700" },
};

export default function AdminClinicsPage() {
  const { data: clinics, isLoading, refetch } = useAdminListClinics();
  const createClinic = useAdminCreateClinic();
  const { toast } = useToast();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", logoUrl: "", primaryColor: "#16a34a", plan: "basic" });

  async function handleCreate() {
    if (!form.name.trim()) return;
    try {
      await createClinic.mutateAsync({
        data: {
          name: form.name.trim(),
          logoUrl: form.logoUrl.trim() || undefined,
          primaryColor: form.primaryColor || undefined,
          plan: form.plan as "basic" | "pro" | "professional" | "enterprise",
        },
      });
      toast({ title: "Clínica criada com sucesso." });
      setShowCreate(false);
      setForm({ name: "", logoUrl: "", primaryColor: "#16a34a", plan: "basic" });
      refetch();
    } catch {
      toast({ title: "Erro ao criar clínica.", variant: "destructive" });
    }
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Building2 className="h-7 w-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">Gerenciar Clínicas</h1>
              <p className="text-sm text-muted-foreground">Painel de super administrador</p>
            </div>
          </div>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Clínica
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : !clinics?.length ? (
          <div className="text-center py-16 text-muted-foreground">
            <Building2 className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p className="font-medium">Nenhuma clínica cadastrada.</p>
            <p className="text-sm mt-1">Crie a primeira clínica para começar.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Clínica</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Stethoscope className="h-3.5 w-3.5" />
                      Médicos
                    </div>
                  </TableHead>
                  <TableHead className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      Pacientes
                    </div>
                  </TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clinics.map((clinic) => {
                  const planStyle = PLAN_STYLES[clinic.plan ?? "basic"] ?? PLAN_STYLES.basic;
                  const isNearLimit = clinic.isNearPlanLimit ?? false;
                  const isAtLimit = clinic.doctorLimit != null && (clinic.doctorCount ?? 0) >= clinic.doctorLimit;
                  return (
                    <TableRow key={clinic.id} className={isNearLimit ? "bg-amber-50/60 hover:bg-amber-50" : undefined}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {clinic.logoUrl ? (
                            <StorageImage
                              src={clinic.logoUrl}
                              alt="Logo"
                              className="h-8 w-8 rounded-lg object-cover flex-shrink-0"
                              fallback={<Building2 className="h-4 w-4 text-muted-foreground" />}
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                            </div>
                          )}
                          <span className="font-medium text-foreground">{clinic.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${planStyle.color} border-0 text-xs font-semibold`}>
                          {planStyle.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-medium">{clinic.doctorCount ?? 0}</span>
                          {isNearLimit && (
                            <Badge
                              className={`gap-1 border-0 text-[10px] font-semibold px-1.5 py-0 ${
                                isAtLimit ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                              }`}
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {isAtLimit ? "No limite" : "Perto do limite"}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center font-medium">{clinic.patientCount ?? 0}</TableCell>
                      <TableCell className="text-right">
                        <Link href={`/admin/clinics/${clinic.id}`}>
                          <Button variant="ghost" size="sm">
                            Detalhes
                            <ChevronRight className="h-4 w-4 ml-1" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Clínica</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label>Nome da clínica *</Label>
              <Input
                placeholder="Ex: Clínica Saúde Total"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>URL do logo (opcional)</Label>
              <Input
                placeholder="https://..."
                value={form.logoUrl}
                onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Cor primária</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.primaryColor}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="h-9 w-14 rounded border border-input cursor-pointer"
                />
                <Input
                  value={form.primaryColor}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="flex-1"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Plano</Label>
              <Select value={form.plan} onValueChange={(v) => setForm((f) => ({ ...f, plan: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={!form.name.trim() || createClinic.isPending}>
                {createClinic.isPending ? "Criando..." : "Criar Clínica"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
