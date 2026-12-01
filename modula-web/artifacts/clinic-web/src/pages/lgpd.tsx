import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Shield, Trash2, CheckCircle, XCircle, Eye, User, Calendar, RefreshCw, AlertTriangle, Mail } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import {
  useListDeletionRequests,
  getListDeletionRequestsQueryKey,
  useProcessDeletionRequest,
  useGetAccessLogs,
  useGetAuditFailures,
  useResolveAuditFailure,
  type DeletionRequestItem,
  type AuditFailureItem,
} from "@workspace/api-client-react";

function StatusBadge({ status }: { status: string }) {
  if (status === "pending") return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Pendente</Badge>;
  if (status === "approved") return <Badge className="bg-red-100 text-red-800 border-red-200">Aprovado</Badge>;
  if (status === "cancelled") return <Badge className="bg-gray-100 text-gray-800 border-gray-200">Cancelado</Badge>;
  return <Badge>{status}</Badge>;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fieldLabel(field: string) {
  const labels: Record<string, string> = {
    cpf: "CPF",
    rg: "RG",
    phone: "Telefone",
    medicalConditions: "Condições Médicas",
    psychologyNotes: "Notas de Psicologia",
    physicalActivityNotes: "Notas de Atividade Física",
    endocrinologyNotes: "Notas de Endocrinologia",
  };
  return labels[field] ?? field;
}

export default function LgpdPage() {
  const { token } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    requestId: number;
    action: "approve" | "cancel";
    userName: string;
  } | null>(null);
  const [confirmNotes, setConfirmNotes] = useState("");

  const { data: deletionRequests = [], isLoading: loadingRequests } = useListDeletionRequests({
    query: {
      enabled: !!token,
      queryKey: getListDeletionRequestsQueryKey(),
    },
  });

  const { data: accessLogs = [], isLoading: loadingLogs } = useGetAccessLogs(
    { limit: 200 },
    { query: { enabled: !!token, queryKey: ["access-logs"] } },
  );

  const { data: auditFailures } = useGetAuditFailures(undefined, {
    query: { enabled: !!token, queryKey: ["audit-failures"] },
  });

  const resolveMutation = useResolveAuditFailure({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["audit-failures"] });
        toast({
          title: "Falha investigada",
          description: "A falha de auditoria foi marcada como investigada e removida do painel.",
        });
      },
      onError: (err: Error) => {
        toast({ title: "Erro", description: err.message, variant: "destructive" });
      },
    },
  });

  const processMutation = useProcessDeletionRequest({
    mutation: {
      onSuccess: (_, { data: { action } }) => {
        queryClient.invalidateQueries({ queryKey: getListDeletionRequestsQueryKey() });
        toast({
          title: action === "approve" ? "Solicitação aprovada" : "Solicitação cancelada",
          description: action === "approve"
            ? "Os dados do paciente foram anonimizados com sucesso."
            : "A solicitação foi cancelada.",
        });
        setConfirmDialog(null);
        setConfirmNotes("");
      },
      onError: (err: Error) => {
        toast({ title: "Erro", description: err.message, variant: "destructive" });
      },
    },
  });

  const pendingCount = (deletionRequests as DeletionRequestItem[]).filter((r) => r.status === "pending").length;

  const sortedRequests = [...(deletionRequests as DeletionRequestItem[])].sort(
    (a, b) => new Date(a.requestedAt).getTime() - new Date(b.requestedAt).getTime()
  );
  const resubmissionIds = new Set<number>();
  const cancelledByUser = new Set<number>();
  for (const req of sortedRequests) {
    if (cancelledByUser.has(req.userId)) {
      resubmissionIds.add(req.id);
    }
    if (req.status === "cancelled") {
      cancelledByUser.add(req.userId);
    }
  }

  const displayRequests = [...(deletionRequests as DeletionRequestItem[])].sort(
    (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
  );

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto py-8 px-4 space-y-6">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-50 border border-blue-100">
            <Shield className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Privacidade & LGPD</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Gerencie solicitações de exclusão de dados e acompanhe acessos a informações sensíveis dos pacientes.
            </p>
          </div>
        </div>

        <Tabs defaultValue="deletion-requests">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="deletion-requests" className="relative">
              Exclusão de Dados
              {pendingCount > 0 && (
                <span className="ml-2 inline-flex items-center justify-center rounded-full bg-red-500 text-white text-xs w-5 h-5">
                  {pendingCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="access-logs">Log de Acesso</TabsTrigger>
          </TabsList>

          {/* ── Deletion Requests Tab ── */}
          <TabsContent value="deletion-requests" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Trash2 className="h-4 w-4 text-red-500" />
                  Solicitações de Exclusão de Dados (Art. 18 LGPD)
                </CardTitle>
                <CardDescription>
                  Pacientes têm o direito de solicitar a exclusão de seus dados pessoais. Você tem 30 dias para processar cada solicitação.
                  O histórico completo de todas as solicitações (incluindo canceladas) é exibido abaixo.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingRequests ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">Carregando...</div>
                ) : displayRequests.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">
                    Nenhuma solicitação de exclusão encontrada.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {displayRequests.map((req) => {
                      const isResub = resubmissionIds.has(req.id);
                      return (
                        <div
                          key={req.id}
                          className={`flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/30 transition-colors ${isResub ? "border-amber-300 bg-amber-50/40" : ""}`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <User className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium text-sm">{req.userName}</span>
                              <span className="text-xs text-muted-foreground">{req.userEmail}</span>
                              {isResub && (
                                <Badge className="bg-amber-100 text-amber-800 border-amber-300 gap-1">
                                  <RefreshCw className="h-3 w-3" />
                                  Re-solicitação
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                              <Calendar className="h-3 w-3" />
                              <span>Solicitado em {formatDate(req.requestedAt)}</span>
                              {req.approvedAt && <span>· Aprovado em {formatDate(req.approvedAt)}</span>}
                              {req.cancelledAt && <span>· Cancelado em {formatDate(req.cancelledAt)}</span>}
                            </div>
                            {req.notes && (
                              <p className="text-xs text-muted-foreground italic mt-1">Notas: {req.notes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                            <StatusBadge status={req.status} />
                            {req.status === "pending" && (
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setConfirmNotes("");
                                    setConfirmDialog({ open: true, requestId: req.id, action: "cancel", userName: req.userName });
                                  }}
                                >
                                  <XCircle className="h-4 w-4 mr-1 text-muted-foreground" />
                                  Cancelar
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => {
                                    setConfirmNotes("");
                                    setConfirmDialog({ open: true, requestId: req.id, action: "approve", userName: req.userName });
                                  }}
                                >
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                  Aprovar exclusão
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Access Logs Tab ── */}
          <TabsContent value="access-logs" className="mt-4 space-y-4">
            {auditFailures && auditFailures.count > 0 && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-red-800">
                      {auditFailures.count === 1
                        ? "1 falha de auditoria não investigada"
                        : `${auditFailures.count} falhas de auditoria não investigadas`}
                    </p>
                    <p className="text-sm text-red-700 mt-1">
                      O sistema não conseguiu registrar {auditFailures.count === 1 ? "um acesso" : "alguns acessos"} a dados sensíveis de pacientes (LGPD Art. 37).
                      Isso representa uma lacuna no registro de conformidade. Investigue e marque cada ocorrência como investigada.
                    </p>
                  </div>
                </div>
                {auditFailures.recent.length > 0 && (
                  <div className="space-y-2">
                    {auditFailures.recent.map((f: AuditFailureItem) => (
                      <div key={f.id} className="rounded-md bg-red-100/60 border border-red-200 px-3 py-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs text-red-700 flex items-center gap-2 flex-wrap min-w-0">
                            <span className="font-mono text-red-500 shrink-0">{new Date(f.failedAt).toLocaleString("pt-BR")}</span>
                            {f.accessorName && <span>· por {f.accessorName}</span>}
                            {f.accessorRole && <span>({f.accessorRole.replace(/_/g, " ")})</span>}
                            {f.fieldsAccessed.length > 0 && (
                              <span>· campos: {f.fieldsAccessed.join(", ")}</span>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="shrink-0 border-red-300 text-red-700 hover:bg-red-200 hover:text-red-900 text-xs h-7 px-2"
                            disabled={resolveMutation.isPending}
                            onClick={() => resolveMutation.mutate({ id: f.id })}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Marcar como investigado
                          </Button>
                        </div>
                        {f.ownerNotifiedAt && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3 text-amber-600 shrink-0" />
                            <span className="text-xs text-amber-700 font-medium">
                              Notificado por email em {new Date(f.ownerNotifiedAt).toLocaleString("pt-BR")}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Eye className="h-4 w-4 text-blue-500" />
                  Log de Acesso a Dados Sensíveis
                </CardTitle>
                <CardDescription>
                  Registro de todos os acessos a informações sensíveis de pacientes (CPF, RG, prontuários).
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingLogs ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">Carregando...</div>
                ) : accessLogs.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">
                    Nenhum acesso a dados sensíveis registrado ainda.
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-[1fr_1fr_1fr_1fr] gap-2 px-3 py-2 text-xs font-medium text-muted-foreground border-b">
                      <span>Profissional</span>
                      <span>Paciente</span>
                      <span>Campos acessados</span>
                      <span>Data/hora</span>
                    </div>
                    {accessLogs.map((log) => (
                      <div
                        key={log.id}
                        className="grid grid-cols-[1fr_1fr_1fr_1fr] gap-2 px-3 py-3 text-sm rounded-lg border bg-card hover:bg-muted/30 transition-colors items-start"
                      >
                        <div>
                          <div className="font-medium">{log.accessorName}</div>
                          <div className="text-xs text-muted-foreground capitalize">{log.accessorRole.replace("_", " ")}</div>
                        </div>
                        <div className="font-medium">{log.patientName}</div>
                        <div className="flex flex-wrap gap-1">
                          {log.fieldsAccessed.length === 0 ? (
                            <span className="text-xs text-muted-foreground italic">Nenhum campo sensível</span>
                          ) : (
                            log.fieldsAccessed.map((f) => (
                              <Badge key={f} variant="outline" className="text-xs px-1.5 py-0">
                                {fieldLabel(f)}
                              </Badge>
                            ))
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">{formatDate(log.accessedAt)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Confirm dialog */}
      <Dialog
        open={!!confirmDialog?.open}
        onOpenChange={(open) => { if (!open) { setConfirmDialog(null); setConfirmNotes(""); } }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmDialog?.action === "approve" ? "Aprovar exclusão de dados" : "Cancelar solicitação"}
            </DialogTitle>
            <DialogDescription>
              {confirmDialog?.action === "approve"
                ? `Esta ação irá anonimizar permanentemente todos os dados pessoais de "${confirmDialog?.userName}". Esta ação não pode ser desfeita.`
                : `Confirmar cancelamento da solicitação de exclusão de "${confirmDialog?.userName}".`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 mt-2">
            <Label htmlFor="confirm-notes" className="text-sm font-medium">
              Nota interna <span className="text-muted-foreground font-normal">(opcional)</span>
            </Label>
            <Textarea
              id="confirm-notes"
              placeholder="Adicione uma observação para o registro de auditoria..."
              value={confirmNotes}
              onChange={(e) => setConfirmNotes(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => { setConfirmDialog(null); setConfirmNotes(""); }}>
              Voltar
            </Button>
            <Button
              variant={confirmDialog?.action === "approve" ? "destructive" : "default"}
              disabled={processMutation.isPending}
              onClick={() => {
                if (!confirmDialog) return;
                processMutation.mutate({
                  id: confirmDialog.requestId,
                  data: {
                    action: confirmDialog.action,
                    ...(confirmNotes.trim() ? { notes: confirmNotes.trim() } : {}),
                  },
                });
              }}
            >
              {processMutation.isPending
                ? "Processando..."
                : confirmDialog?.action === "approve"
                  ? "Confirmar exclusão"
                  : "Cancelar solicitação"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
