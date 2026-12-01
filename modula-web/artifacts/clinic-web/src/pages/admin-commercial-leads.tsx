import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Building2, Mail, Phone, RefreshCw } from "lucide-react";

type CommercialLeadStatus = "novo" | "contatado" | "convertido" | "perdido";
type CommercialLeadType = "new_prospect" | "enterprise_upgrade";
interface CommercialLead {
  id: number;
  type: CommercialLeadType;
  clinicId: number | null;
  clinicName: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  status: CommercialLeadStatus;
  createdAt: string;
}

const STATUS_LABELS: Record<CommercialLeadStatus, string> = {
  novo: "Novo",
  contatado: "Contatado",
  convertido: "Convertido",
  perdido: "Perdido",
};

const STATUS_COLORS: Record<CommercialLeadStatus, string> = {
  novo: "bg-blue-100 text-blue-700",
  contatado: "bg-amber-100 text-amber-700",
  convertido: "bg-emerald-100 text-emerald-700",
  perdido: "bg-slate-100 text-slate-700",
};

function formatCreatedAt(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

export default function AdminCommercialLeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const leadsQuery = useQuery({
    queryKey: ["admin-commercial-leads"],
    queryFn: () => customFetch<CommercialLead[]>("/api/admin/commercial-leads"),
  });
  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: CommercialLeadStatus }) =>
      customFetch(`/api/admin/commercial-leads/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-commercial-leads"] }),
    onError: () => toast({ title: "Não foi possível atualizar o lead.", variant: "destructive" }),
  });

  const leads = leadsQuery.data ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Leads Comerciais</h1>
            <p className="text-sm text-muted-foreground">Interessados Enterprise e pedidos de upgrade.</p>
          </div>
          <Button variant="outline" onClick={() => leadsQuery.refetch()} disabled={leadsQuery.isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${leadsQuery.isFetching ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>

        {leadsQuery.isError ? (
          <div role="alert" className="space-y-3 rounded-lg border border-destructive/30 p-4">
            <p>Não foi possível carregar os leads comerciais.</p>
            <Button variant="outline" onClick={() => leadsQuery.refetch()}>Tentar novamente</Button>
          </div>
        ) : leadsQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando leads...</p>
        ) : leads.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-muted-foreground">
              <Building2 className="mx-auto mb-3 h-10 w-10 opacity-40" />
              <p>Nenhum lead comercial recebido.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Interessado</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Necessidade</TableHead>
                  <TableHead>Recebido</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell className="min-w-40 align-top">
                      <p className="font-medium">{lead.name}</p>
                      {lead.clinicName && <p className="text-xs text-muted-foreground">{lead.clinicName}</p>}
                    </TableCell>
                    <TableCell className="min-w-36 align-top">
                      <Badge variant="secondary">
                        {lead.type === "new_prospect" ? "Novo interessado" : "Upgrade de cliente"}
                      </Badge>
                    </TableCell>
                    <TableCell className="min-w-48 space-y-1 align-top">
                      <a className="flex items-center gap-1.5 text-sm text-primary hover:underline" href={`mailto:${lead.email}`}>
                        <Mail className="h-3.5 w-3.5 shrink-0" />{lead.email}
                      </a>
                      {lead.phone && (
                        <a className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                          href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>
                          <Phone className="h-3.5 w-3.5 shrink-0" />{lead.phone}
                        </a>
                      )}
                    </TableCell>
                    <TableCell className="min-w-52 max-w-sm whitespace-pre-wrap break-words align-top text-sm">
                      {lead.message || <span className="text-muted-foreground">Não informada</span>}
                    </TableCell>
                    <TableCell className="min-w-32 align-top text-sm">{formatCreatedAt(lead.createdAt)}</TableCell>
                    <TableCell className="min-w-40 align-top">
                      <Select
                        value={lead.status}
                        onValueChange={(status) => updateStatus.mutate({ id: lead.id, status: status as CommercialLeadStatus })}
                        disabled={updateStatus.isPending}
                      >
                        <SelectTrigger aria-label={`Status de ${lead.name}`}>
                          <SelectValue>
                            <span className={`rounded px-2 py-1 text-xs font-medium ${STATUS_COLORS[lead.status]}`}>
                              {STATUS_LABELS[lead.status]}
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(STATUS_LABELS).map(([status, label]) => (
                            <SelectItem key={status} value={status}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
