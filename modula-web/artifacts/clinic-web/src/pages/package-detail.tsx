import { useMemo, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { PackagePromotionDialog } from "@/components/PackagePromotionDialog";
import { formatDate } from "@/lib/date";
import { PackageFormDialog } from "@/pages/packages";
import {
  useGetPackage,
  useListPatients,
  listPatientPackages,
  useUpdatePatientPackage,
  useGetMe,
  useListDoctors,
  getGetPackageQueryKey,
  getListPatientsQueryKey,
  getListPatientPackagesQueryKey,
  type PatientPackageDetail,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { StorageImage } from "@/components/StorageImage";
import { Pencil, ArrowLeft, Users, Package, Search, RefreshCw, ExternalLink, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type EnrollmentFilter = "all" | "active" | "completed" | "cancelled";

const SPECIALTY_LABELS: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function statusInfo(status: PatientPackageDetail["status"]) {
  if (status === "active") return { label: "Ativo", className: "bg-green-100 text-green-700 border-green-200" };
  if (status === "completed") return { label: "Concluído", className: "bg-blue-100 text-blue-700 border-blue-200" };
  return { label: "Cancelado", className: "bg-gray-100 text-gray-600 border-gray-200" };
}

export default function PackageDetailPage() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/packages/:packageId");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [promotionOpen, setPromotionOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<EnrollmentFilter>("all");
  const packageId = Number(params?.packageId);
  const { data: me } = useGetMe();
  const canManage = me?.role === "clinic_owner";
  const canPromote = canManage || me?.role === "secretaria";
  const { data: doctors = [] } = useListDoctors({
    query: { enabled: canPromote, queryKey: ["doctors"] },
  });

  const { data: pkg, isLoading, isError } = useGetPackage(packageId, {
    query: { enabled: Number.isFinite(packageId), queryKey: getGetPackageQueryKey(packageId) },
  });

  const { data: patients = [], isLoading: patientsLoading } = useListPatients(
    {},
    { query: { enabled: canManage, queryKey: getListPatientsQueryKey() } }
  );

  const patientPackageQueries = useQueries({
    queries: patients.map((patient) => ({
      queryKey: getListPatientPackagesQueryKey(patient.id),
      queryFn: () => listPatientPackages(patient.id),
      enabled: canManage,
    })),
  });

  const updateEnrollment = useUpdatePatientPackage();

  const enrollments = useMemo(() => {
    return patients.flatMap((patient, index) => {
      const rows = patientPackageQueries[index]?.data ?? [];
      return rows
        .filter((enrollment) => enrollment.packageId === packageId)
        .map((enrollment) => ({
          ...enrollment,
          patientName: patient.name,
          patientEmail: patient.email,
        }));
    });
  }, [patients, patientPackageQueries, packageId]);

  const filteredEnrollments = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return enrollments.filter((enrollment) => {
      if (filter !== "all" && enrollment.status !== filter) return false;
      if (!normalizedSearch) return true;
      return (
        enrollment.patientName.toLowerCase().includes(normalizedSearch) ||
        (enrollment.patientEmail ?? "").toLowerCase().includes(normalizedSearch)
      );
    });
  }, [enrollments, filter, search]);

  async function handleRefresh() {
    await Promise.all(
      patients.map((patient) =>
        queryClient.invalidateQueries({ queryKey: getListPatientPackagesQueryKey(patient.id) })
      )
    );
    queryClient.invalidateQueries({ queryKey: getGetPackageQueryKey(packageId) });
  }

  async function handleStatusChange(enrollment: PatientPackageDetail, status: "completed" | "cancelled") {
    if (!canManage) return;
    try {
      await updateEnrollment.mutateAsync({
        patientId: enrollment.patientId,
        enrollmentId: enrollment.id,
        data: { status },
      });
      await handleRefresh();
      toast({ title: status === "completed" ? "Matrícula concluída" : "Matrícula cancelada" });
    } catch {
      toast({
        title: status === "completed" ? "Erro ao concluir matrícula" : "Erro ao cancelar matrícula",
        variant: "destructive",
      });
    }
  }

  if (!Number.isFinite(packageId)) {
    return (
      <AppShell>
        <div className="px-4 py-8">Programa inválido.</div>
      </AppShell>
    );
  }

  if (isLoading) {
    return (
      <AppShell>
        <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </AppShell>
    );
  }

  if (isError || !pkg) {
    return (
      <AppShell>
        <div className="max-w-5xl mx-auto px-4 py-8 space-y-4">
          <p className="text-lg font-semibold">Programa não encontrado</p>
          <Button variant="outline" onClick={() => setLocation("/packages")} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Button variant="ghost" className="gap-2 px-0 mb-2" onClick={() => setLocation("/packages")}>
              <ArrowLeft className="h-4 w-4" />
              Programas
            </Button>
            <h1 className="text-2xl font-bold">{pkg.name}</h1>
            <p className="text-muted-foreground">{pkg.description || "Sem descrição"}</p>
          </div>
          {(canPromote || canManage) && (
            <div className="flex flex-wrap justify-end gap-2">
              {canPromote && pkg.active && (
                <Button asChild variant="outline" size="icon" aria-label="Visualizar página pública do programa">
                  <a
                    href={`${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/programa/${packageId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              )}
              {canPromote && pkg.active && (
                <Button variant="outline" className="gap-2" onClick={() => setPromotionOpen(true)}>
                  <Send className="h-4 w-4" />
                  Divulgar
                </Button>
              )}
              {canManage && (
                <Button variant="outline" className="gap-2" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" />
                  Editar Programa
                </Button>
              )}
            </div>
          )}
        </div>

        <Card>
          <CardContent className="py-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Clínica</p>
              <p className="font-medium">{pkg.clinicId}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Duração</p>
              <p className="font-medium">{pkg.durationDays} dias</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Preço</p>
              {pkg.originalPriceCents != null && (
                <p className="text-sm text-muted-foreground"><s>{formatPrice(pkg.originalPriceCents)}</s></p>
              )}
              <p className="font-medium">{formatPrice(pkg.priceCents)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <Badge variant={pkg.active ? "default" : "secondary"}>{pkg.active ? "Ativo" : "Inativo"}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5 space-y-4">
            <div>
              <h2 className="font-semibold">Prévia da divulgação</h2>
              <p className="text-sm text-muted-foreground">
                Assim a promoção aparece na página pública do programa.
              </p>
            </div>
            {pkg.promotionImages.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {pkg.promotionImages.map((image, index) => (
                  <StorageImage
                    key={`${image}-${index}`}
                    src={image}
                    alt={`Imagem ${index + 1} da divulgação de ${pkg.name}`}
                    className="max-h-64 w-full rounded-lg border object-cover"
                    fallback={<div className="h-40 rounded-lg bg-muted" />}
                  />
                ))}
              </div>
            )}
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">{pkg.name}</h3>
              <p className="whitespace-pre-line text-sm text-muted-foreground">
                {pkg.description || "Sem descrição para divulgação."}
              </p>
              <div className="flex flex-wrap items-baseline gap-2">
                {pkg.originalPriceCents != null && (
                  <span className="text-lg text-muted-foreground">
                    <s>
                    {formatPrice(pkg.originalPriceCents)}
                    </s>
                  </span>
                )}
                <span className="text-2xl font-bold">{formatPrice(pkg.priceCents)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5 space-y-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              <h2 className="font-semibold">Atendimentos e profissionais</h2>
            </div>
            {pkg.slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem profissionais associados.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Profissional e especialidade</TableHead>
                    <TableHead>Atendimentos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pkg.slots.map((slot) => {
                    const doctor = doctors.find((item) => item.id === slot.doctorId);
                    const specialty = doctor?.specialty ?? slot.specialty;
                    return (
                      <TableRow key={slot.id}>
                        <TableCell>
                          <p className="font-medium">{doctor?.name ?? "Profissional não associado"}</p>
                          <p className="text-sm text-muted-foreground">
                            {SPECIALTY_LABELS[specialty] ?? specialty}
                          </p>
                        </TableCell>
                        <TableCell>{slot.quantity}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                <h2 className="font-semibold">Matrículas</h2>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleRefresh} className="gap-2">
                  <RefreshCw className="h-4 w-4" />
                  Refresh
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nome ou email"
                  className="pl-9"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {(["all", "active", "completed", "cancelled"] as EnrollmentFilter[]).map((item) => (
                  <Button
                    key={item}
                    type="button"
                    variant={filter === item ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter(item)}
                  >
                    {item === "all" ? "Todos" : item === "active" ? "Ativos" : item === "completed" ? "Concluídos" : "Cancelados"}
                  </Button>
                ))}
              </div>
            </div>

            {!canManage ? (
              <p className="text-sm text-muted-foreground">Visão administrativa disponível apenas para o dono da clínica.</p>
            ) : patientsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : filteredEnrollments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem matrículas para os filtros atuais.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Paciente</TableHead>
                    <TableHead>Profissional</TableHead>
                    <TableHead>Especialidade</TableHead>
                    <TableHead>Data início</TableHead>
                    <TableHead>Data término</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEnrollments.map((enrollment) => {
                    const status = statusInfo(enrollment.status);
                    return (
                      <TableRow key={enrollment.id}>
                        <TableCell>
                          <Link href={`/patients/${enrollment.patientId}`}>
                            <a className="font-medium hover:underline">{enrollment.patientName}</a>
                          </Link>
                          <p className="text-xs text-muted-foreground">{enrollment.patientEmail}</p>
                        </TableCell>
                        <TableCell>
                          {enrollment.doctors.length > 0 ? enrollment.doctors.map((doctor) => doctor.doctorName).join(", ") : "—"}
                        </TableCell>
                        <TableCell>
                          {enrollment.doctors.length > 0 ? enrollment.doctors.map((doctor) => doctor.specialty).join(", ") : "—"}
                        </TableCell>
                        <TableCell>{formatDate(enrollment.startDate)}</TableCell>
                        <TableCell>{formatDate(enrollment.endDate)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={status.className}>
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            {enrollment.status === "active" ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusChange(enrollment, "completed")}
                                  disabled={updateEnrollment.isPending}
                                >
                                  Concluir
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusChange(enrollment, "cancelled")}
                                  disabled={updateEnrollment.isPending}
                                >
                                  Cancelar
                                </Button>
                              </>
                            ) : (
                              <span className="text-xs text-muted-foreground">Histórico</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {editOpen && <PackageFormDialog open={editOpen} editId={pkg.id} onClose={() => setEditOpen(false)} />}
      {canPromote && promotionOpen && pkg.active && (
        <PackagePromotionDialog
          open={promotionOpen}
          onClose={() => setPromotionOpen(false)}
          packageId={pkg.id}
          name={pkg.name}
          description={pkg.description ?? null}
        />
      )}
    </AppShell>
  );
}
