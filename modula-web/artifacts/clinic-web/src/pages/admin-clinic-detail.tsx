import { useState } from "react";
import { useRoute, Link } from "wouter";
import { AppShell } from "@/components/layout/AppShell";
import { StorageImage } from "@/components/StorageImage";
import {
  useAdminGetClinic,
  useAdminUpdateClinic,
  useAdminListClinicOwners,
  useAdminAssignClinicOwner,
  useAdminRemoveClinicOwner,
  useAdminListClinicPatients,
  useAdminEnrollPatient,
  useAdminUnenrollPatient,
  useAdminListClinicDoctors,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import {
  Building2,
  ArrowLeft,
  Paintbrush,
  CreditCard,
  Shield,
  Users,
  Stethoscope,
  UserPlus,
  Trash2,
  Save,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UserAvatar } from "@/components/Avatar";

const PLAN_STYLES: Record<string, { label: string; color: string }> = {
  basic: { label: "Basic", color: "bg-blue-100 text-blue-700" },
  pro: { label: "Pro", color: "bg-emerald-100 text-emerald-700" },
  professional: { label: "Professional", color: "bg-violet-100 text-violet-700" },
  enterprise: { label: "Enterprise", color: "bg-slate-100 text-slate-700" },
};

type Tab = "branding" | "plan" | "owners" | "patients" | "doctors";

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "branding", label: "Identidade Visual", icon: Paintbrush },
  { id: "plan", label: "Plano", icon: CreditCard },
  { id: "owners", label: "Proprietários", icon: Shield },
  { id: "patients", label: "Pacientes", icon: Users },
  { id: "doctors", label: "Profissionais", icon: Stethoscope },
];

export default function AdminClinicDetailPage() {
  const [, params] = useRoute("/admin/clinics/:id");
  const clinicId = parseInt(params?.id ?? "0", 10);
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<Tab>("branding");
  const [removeTarget, setRemoveTarget] = useState<{ type: "owner" | "patient"; id: number; name: string } | null>(null);

  const { data: clinic, isLoading, refetch: refetchClinic } = useAdminGetClinic(clinicId, {
    query: { enabled: clinicId > 0, queryKey: ["admin-clinic", clinicId] },
  });

  const { data: owners, refetch: refetchOwners } = useAdminListClinicOwners(clinicId, {
    query: { enabled: clinicId > 0 && activeTab === "owners", queryKey: ["admin-clinic-owners", clinicId] },
  });
  const { data: patients, refetch: refetchPatients } = useAdminListClinicPatients(clinicId, {
    query: { enabled: clinicId > 0 && activeTab === "patients", queryKey: ["admin-clinic-patients", clinicId] },
  });
  const { data: doctors } = useAdminListClinicDoctors(clinicId, {
    query: { enabled: clinicId > 0 && activeTab === "doctors", queryKey: ["admin-clinic-doctors", clinicId] },
  });

  const updateClinic = useAdminUpdateClinic();
  const assignOwner = useAdminAssignClinicOwner();
  const removeOwner = useAdminRemoveClinicOwner();
  const enrollPatient = useAdminEnrollPatient();
  const unenrollPatient = useAdminUnenrollPatient();

  // Branding form
  const [brandingForm, setBrandingForm] = useState({ name: "", logoUrl: "", primaryColor: "" });
  const [brandingInited, setBrandingInited] = useState(false);
  if (clinic && !brandingInited) {
    setBrandingForm({ name: clinic.name ?? "", logoUrl: clinic.logoUrl ?? "", primaryColor: clinic.primaryColor ?? "#16a34a" });
    setBrandingInited(true);
  }

  // Plan form
  const [selectedPlan, setSelectedPlan] = useState<string>("");
  const [planInited, setPlanInited] = useState(false);
  if (clinic && !planInited) {
    setSelectedPlan(clinic.plan ?? "basic");
    setPlanInited(true);
  }

  // Enroll inputs
  const [ownerEmail, setOwnerEmail] = useState("");
  const [patientEmail, setPatientEmail] = useState("");

  async function saveBranding() {
    try {
      await updateClinic.mutateAsync({
        clinicId,
        data: {
          name: brandingForm.name.trim() || undefined,
          logoUrl: brandingForm.logoUrl.trim() || null,
          primaryColor: brandingForm.primaryColor || undefined,
        },
      });
      toast({ title: "Identidade visual atualizada." });
      refetchClinic();
    } catch {
      toast({ title: "Erro ao salvar.", variant: "destructive" });
    }
  }

  async function savePlan() {
    try {
      await updateClinic.mutateAsync({
        clinicId,
        data: { plan: selectedPlan as "basic" | "pro" | "professional" | "enterprise" },
      });
      toast({ title: "Plano atualizado." });
      refetchClinic();
    } catch {
      toast({ title: "Erro ao salvar.", variant: "destructive" });
    }
  }

  async function handleAssignOwner() {
    if (!ownerEmail.trim()) return;
    try {
      await assignOwner.mutateAsync({ clinicId, data: { email: ownerEmail.trim() } });
      toast({ title: "Proprietário atribuído com sucesso." });
      setOwnerEmail("");
      refetchOwners();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Erro ao atribuir proprietário.";
      toast({ title: msg, variant: "destructive" });
    }
  }

  async function handleEnrollPatient() {
    if (!patientEmail.trim()) return;
    try {
      await enrollPatient.mutateAsync({ clinicId, data: { email: patientEmail.trim() } });
      toast({ title: "Paciente matriculado com sucesso." });
      setPatientEmail("");
      refetchPatients();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Erro ao matricular paciente.";
      toast({ title: msg, variant: "destructive" });
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    try {
      if (removeTarget.type === "owner") {
        await removeOwner.mutateAsync({ clinicId, userId: removeTarget.id });
        refetchOwners();
      } else {
        await unenrollPatient.mutateAsync({ clinicId, patientId: removeTarget.id });
        refetchPatients();
      }
      toast({ title: "Removido com sucesso." });
    } catch {
      toast({ title: "Erro ao remover.", variant: "destructive" });
    } finally {
      setRemoveTarget(null);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </AppShell>
    );
  }

  if (!clinic) {
    return (
      <AppShell>
        <div className="text-center py-16 text-muted-foreground">Clínica não encontrada.</div>
      </AppShell>
    );
  }

  const planStyle = PLAN_STYLES[clinic.plan ?? "basic"] ?? PLAN_STYLES.basic;

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link href="/admin/clinics">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3 min-w-0">
            {clinic.logoUrl ? (
              <StorageImage
                src={clinic.logoUrl}
                alt="Logo"
                className="h-10 w-10 rounded-xl object-cover flex-shrink-0"
                fallback={<Building2 className="h-5 w-5 text-muted-foreground" />}
              />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-secondary flex items-center justify-center flex-shrink-0">
                <Building2 className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-foreground truncate">{clinic.name}</h1>
              <Badge className={`${planStyle.color} border-0 text-xs font-semibold mt-0.5`}>{planStyle.label}</Badge>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab: Branding */}
        {activeTab === "branding" && (
          <div className="rounded-xl border border-border bg-card p-6 space-y-5 max-w-lg">
            <h2 className="font-semibold text-foreground">Identidade Visual</h2>
            <div className="space-y-2">
              <Label>Nome exibido</Label>
              <Input
                value={brandingForm.name}
                onChange={(e) => setBrandingForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>URL do logo</Label>
              <Input
                placeholder="https://..."
                value={brandingForm.logoUrl}
                onChange={(e) => setBrandingForm((f) => ({ ...f, logoUrl: e.target.value }))}
              />
              {brandingForm.logoUrl && (
                <StorageImage
                  src={brandingForm.logoUrl}
                  alt="Preview"
                  className="h-12 rounded-lg object-contain border border-border mt-1"
                  fallback={null}
                />
              )}
            </div>
            <div className="space-y-2">
              <Label>Cor primária</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={brandingForm.primaryColor}
                  onChange={(e) => setBrandingForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="h-9 w-14 rounded border border-input cursor-pointer"
                />
                <Input
                  value={brandingForm.primaryColor}
                  onChange={(e) => setBrandingForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="flex-1"
                />
              </div>
            </div>
            <Button onClick={saveBranding} disabled={updateClinic.isPending}>
              <Save className="h-4 w-4 mr-2" />
              {updateClinic.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        )}

        {/* Tab: Plan */}
        {activeTab === "plan" && (
          <div className="rounded-xl border border-border bg-card p-6 space-y-5 max-w-sm">
            <h2 className="font-semibold text-foreground">Plano da Clínica</h2>
            <div className="space-y-2">
              <Label>Plano atual</Label>
              <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic — até 2 médicos</SelectItem>
                  <SelectItem value="pro">Pro — até 5 médicos</SelectItem>
                  <SelectItem value="professional">Professional — até 10 médicos</SelectItem>
                  <SelectItem value="enterprise">Enterprise — ilimitado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={savePlan} disabled={updateClinic.isPending}>
              <Save className="h-4 w-4 mr-2" />
              {updateClinic.isPending ? "Salvando..." : "Salvar Plano"}
            </Button>
          </div>
        )}

        {/* Tab: Owners */}
        {activeTab === "owners" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 max-w-lg">
              <Input
                placeholder="E-mail do proprietário"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAssignOwner()}
              />
              <Button onClick={handleAssignOwner} disabled={!ownerEmail.trim() || assignOwner.isPending}>
                <UserPlus className="h-4 w-4 mr-2" />
                Atribuir
              </Button>
            </div>
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proprietário</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead className="w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!owners?.length ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                        Nenhum proprietário atribuído.
                      </TableCell>
                    </TableRow>
                  ) : owners.map((o) => (
                    <TableRow key={o.userId}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <UserAvatar name={o.name} avatarUrl={o.avatarUrl} size="sm" colorClass="bg-primary/10 text-primary" />
                          <span className="font-medium text-foreground">{o.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{o.email}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setRemoveTarget({ type: "owner", id: o.userId!, name: o.name! })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Tab: Patients */}
        {activeTab === "patients" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 max-w-lg">
              <Input
                placeholder="E-mail do paciente"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleEnrollPatient()}
              />
              <Button onClick={handleEnrollPatient} disabled={!patientEmail.trim() || enrollPatient.isPending}>
                <UserPlus className="h-4 w-4 mr-2" />
                Matricular
              </Button>
            </div>
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Paciente</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Matriculado em</TableHead>
                    <TableHead className="w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!patients?.length ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        Nenhum paciente matriculado.
                      </TableCell>
                    </TableRow>
                  ) : patients.map((p) => (
                    <TableRow key={p.patientId}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <UserAvatar name={p.name} avatarUrl={p.avatarUrl} size="sm" colorClass="bg-secondary text-foreground" />
                          <span className="font-medium text-foreground">{p.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{p.email}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {p.enrolledAt ? new Date(p.enrolledAt).toLocaleDateString("pt-BR") : "—"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setRemoveTarget({ type: "patient", id: p.patientId!, name: p.name! })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Tab: Doctors */}
        {activeTab === "doctors" && (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Profissional</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Especialidade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!doctors?.length ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                      Nenhum profissional de saúde na clínica.
                    </TableCell>
                  </TableRow>
                ) : doctors.map((d) => (
                  <TableRow key={d.doctorId}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <UserAvatar name={d.name} avatarUrl={d.avatarUrl} size="sm" colorClass="bg-secondary text-foreground" />
                        <span className="font-medium text-foreground">{d.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{d.email}</TableCell>
                    <TableCell className="text-muted-foreground capitalize">{d.specialty}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Remove confirmation */}
      <AlertDialog open={!!removeTarget} onOpenChange={(open) => !open && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar remoção</AlertDialogTitle>
            <AlertDialogDescription>
              {removeTarget?.type === "owner"
                ? `Remover ${removeTarget?.name} como proprietário desta clínica?`
                : `Desmatricular ${removeTarget?.name} desta clínica?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemove} className="bg-destructive hover:bg-destructive/90">
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
