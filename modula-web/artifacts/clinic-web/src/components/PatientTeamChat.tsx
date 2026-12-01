import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { customFetch } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Pencil, Trash2, Send } from "lucide-react";

interface TeamMessage {
  id: number;
  authorName: string;
  authorRole: string;
  text: string;
  createdAt: string;
  editedAt: string | null;
  isMine: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  profissional_saude: "Profissional de saúde",
  clinic_owner: "Administrador",
};

export function PatientTeamChat({ patientId }: { patientId: number }) {
  const queryClient = useQueryClient();
  const queryKey = ["patient-team-messages", patientId];
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const { data: messages = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => customFetch<TeamMessage[]>(`/api/patients/${patientId}/team-messages`),
    refetchInterval: 15000,
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const send = useMutation({
    mutationFn: (value: string) =>
      customFetch(`/api/patients/${patientId}/team-messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value }),
      }),
    onSuccess: () => {
      setText("");
      refresh();
    },
  });
  const edit = useMutation({
    mutationFn: ({ id, value }: { id: number; value: string }) =>
      customFetch(`/api/team-messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value }),
      }),
    onSuccess: () => {
      setEditingId(null);
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => customFetch(`/api/team-messages/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });

  return (
    <div className="space-y-3" data-testid="team-chat">
      <p className="text-sm text-muted-foreground">
        Conversa privada entre os profissionais que cuidam deste paciente. O paciente e a secretária não veem estas mensagens.
      </p>
      <Card>
        <CardContent className="py-4 space-y-3 max-h-[420px] overflow-y-auto">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Nenhuma mensagem ainda. Comece a conversa com a equipe.
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex ${m.isMine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                    m.isMine ? "bg-primary/10" : "bg-muted"
                  }`}
                >
                  <p className="text-xs font-medium text-muted-foreground">
                    {m.authorName} · {ROLE_LABELS[m.authorRole] ?? m.authorRole}
                  </p>
                  {editingId === m.id ? (
                    <div className="space-y-2 mt-1">
                      <Textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={2} />
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                          Cancelar
                        </Button>
                        <Button
                          size="sm"
                          disabled={!editingText.trim() || edit.isPending}
                          onClick={() => edit.mutate({ id: m.id, value: editingText.trim() })}
                        >
                          Salvar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap mt-0.5">{m.text}</p>
                  )}
                  <div className="flex items-center justify-between gap-3 mt-1">
                    <span className="text-[11px] text-muted-foreground">
                      {format(new Date(m.createdAt), "dd/MM 'às' HH:mm", { locale: ptBR })}
                      {m.editedAt && " (editada)"}
                    </span>
                    {m.isMine && editingId !== m.id && (
                      <span className="flex gap-1">
                        <button
                          type="button"
                          title="Editar"
                          className="text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditingText(m.text);
                          }}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Apagar"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => remove.mutate(m.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={endRef} />
        </CardContent>
      </Card>
      <div className="flex gap-2 items-end">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva para a equipe deste paciente…"
          rows={2}
          data-testid="team-chat-input"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && text.trim() && !send.isPending) {
              e.preventDefault();
              send.mutate(text.trim());
            }
          }}
        />
        <Button
          className="gap-2"
          disabled={!text.trim() || send.isPending}
          onClick={() => send.mutate(text.trim())}
          data-testid="team-chat-send"
        >
          <Send className="h-4 w-4" />
          Enviar
        </Button>
      </div>
    </div>
  );
}
