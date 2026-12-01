import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createCommunityPost,
  createConversation,
  getGetUnreadMessageCountQueryKey,
  getListConversationRecipientsQueryKey,
  getListCommunityPostsQueryKey,
  getListConversationsQueryKey,
  sendMessage,
  useListConversationRecipients,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type PackagePromotionDialogProps = {
  open: boolean;
  onClose: () => void;
  packageId: number;
  name: string;
  description: string | null;
};

function getPromotionMessage(name: string, description: string | null, url: string) {
  const intro = `Conheça o programa ${name.trim().slice(0, 160)}.`;
  const details = description?.trim() || "Veja os detalhes e saiba como participar.";
  const suffix = `\n\nAcesse a página para conhecer e se inscrever:\n${url}`;
  return `${intro}\n\n${details.slice(0, Math.max(0, 3900 - intro.length - suffix.length))}${suffix}`;
}

export function PackagePromotionDialog({
  open,
  onClose,
  packageId,
  name,
  description,
}: PackagePromotionDialogProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [sendToCommunity, setSendToCommunity] = useState(true);
  const [sendToPatients, setSendToPatients] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [communitySent, setCommunitySent] = useState(false);
  const [sentPatientIds, setSentPatientIds] = useState<number[]>([]);
  const [status, setStatus] = useState("");
  const { data: recipients, isLoading: recipientsLoading, isError: recipientsError } =
    useListConversationRecipients({
      query: {
        enabled: open && sendToPatients,
        queryKey: getListConversationRecipientsQueryKey(),
      },
    });
  const patients = recipients?.patients ?? [];

  useEffect(() => {
    if (!open) return;
    setSendToCommunity(true);
    setSendToPatients(false);
    setSelectedIds([]);
    setSearch("");
    setSending(false);
    setCommunitySent(false);
    setSentPatientIds([]);
    setStatus("");
  }, [open, packageId]);

  const visiblePatients = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return query ? patients.filter((patient) => patient.name.toLocaleLowerCase("pt-BR").includes(query)) : patients;
  }, [patients, search]);

  const publicUrl = `${window.location.origin}${BASE}/programa/${packageId}`;

  function togglePatient(userId: number) {
    setSelectedIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast({ title: "Link da página copiado" });
    } catch {
      toast({ title: "Não foi possível copiar o link", variant: "destructive" });
    }
  }

  async function sendPromotion() {
    if ((!sendToCommunity && !sendToPatients) || sending) return;
    const selectedPatients = patients.filter((patient) => selectedIds.includes(patient.userId));
    if (sendToPatients && selectedPatients.length === 0) {
      setStatus("Selecione ao menos um paciente para enviar a mensagem.");
      return;
    }

    setSending(true);
    setStatus("");
    let communityError = "";
    let communityDelivered = communitySent;
    if (sendToCommunity && !communitySent) {
      try {
        await createCommunityPost({ content: getPromotionMessage(name, description, publicUrl) });
        setCommunitySent(true);
        communityDelivered = true;
        queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
      } catch {
        communityError = "Não foi possível publicar na Comunidade.";
      }
    }

    const pendingPatients = selectedPatients.filter((patient) => !sentPatientIds.includes(patient.userId));
    const failedNames: string[] = [];
    let successfulIds = [...sentPatientIds];
    for (let index = 0; index < pendingPatients.length; index += 5) {
      const batch = pendingPatients.slice(index, index + 5);
      const results = await Promise.all(batch.map(async (patient) => {
        try {
          const conversation = await createConversation({ otherUserId: patient.userId });
          await sendMessage(conversation.id, { content: getPromotionMessage(name, description, publicUrl) });
          return { userId: patient.userId, name: patient.name, sent: true };
        } catch {
          return { userId: patient.userId, name: patient.name, sent: false };
        }
      }));
      const batchSuccessfulIds = results.filter((result) => result.sent).map((result) => result.userId);
      successfulIds = [...new Set([...successfulIds, ...batchSuccessfulIds])];
      setSentPatientIds(successfulIds);
      failedNames.push(...results.filter((result) => !result.sent).map((result) => result.name));
    }
    if (successfulIds.length > sentPatientIds.length) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetUnreadMessageCountQueryKey() }),
      ]);
    }
    setSending(false);

    const message = [
      sendToCommunity && communityDelivered ? "Publicado na Comunidade." : "",
      sendToPatients ? `${selectedPatients.filter((patient) => successfulIds.includes(patient.userId)).length} mensagem(ns) enviada(s).` : "",
      communityError,
      failedNames.length > 0
        ? `Falha no envio para ${failedNames.length} paciente(s): ${failedNames.slice(0, 5).join(", ")}${failedNames.length > 5 ? "…" : ""}.`
        : "",
    ].filter(Boolean).join(" ");

    if (communityError || failedNames.length > 0) {
      setStatus(`${message} Você pode tentar novamente para concluir os envios pendentes.`);
      return;
    }
    toast({ title: "Divulgação enviada", description: message });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value && !sending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Divulgar programa</DialogTitle>
          <DialogDescription>
            Publique a página completa na Comunidade ou envie o link por conversa interna aos pacientes.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="rounded-md border bg-muted/30 p-3">
            <p className="break-all text-sm">{publicUrl}</p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={copyLink}>
              Copiar link da página
            </Button>
          </div>

          <fieldset disabled={sending} className="space-y-3">
            <legend className="text-sm font-medium">Canais de divulgação</legend>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={sendToCommunity}
                onChange={(event) => setSendToCommunity(event.target.checked)}
              />
              <span>Publicar na Comunidade da clínica</span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={sendToPatients}
                onChange={(event) => setSendToPatients(event.target.checked)}
              />
              <span>Enviar por conversa interna a pacientes</span>
            </label>
          </fieldset>

          {sendToPatients && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  Pacientes com acesso ao canal ({selectedIds.length}/{patients.length} selecionados)
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedIds(patients.map((patient) => patient.userId))}
                    disabled={recipientsLoading || patients.length === 0 || sending}
                  >
                    Selecionar todos os ativos
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds([])} disabled={sending}>
                    Limpar
                  </Button>
                </div>
              </div>
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar paciente"
                aria-label="Buscar paciente"
              />
              <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3">
                {recipientsLoading ? (
                  <p className="text-sm text-muted-foreground">Carregando pacientes...</p>
                ) : recipientsError ? (
                  <p role="alert" className="text-sm text-destructive">Não foi possível carregar os pacientes.</p>
                ) : visiblePatients.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum paciente disponível neste canal.</p>
                ) : visiblePatients.map((patient) => (
                  <label key={patient.userId} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(patient.userId)}
                      onChange={() => togglePatient(patient.userId)}
                      disabled={sending}
                    />
                    <span>{patient.name}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                O envio em massa alcança os pacientes ativos disponíveis nas conversas internas da clínica.
              </p>
            </section>
          )}

          {status && <p role="status" className="text-sm text-destructive">{status}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={sending}>Cancelar</Button>
            <Button
              type="button"
              onClick={sendPromotion}
              disabled={sending || (!sendToCommunity && !sendToPatients)}
            >
              {sending ? "Enviando..." : "Divulgar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
