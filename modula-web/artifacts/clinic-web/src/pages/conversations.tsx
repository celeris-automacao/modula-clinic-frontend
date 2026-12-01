import { useEffect, useRef, useState } from "react";
import { useSearch, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import {
  useGetMe,
  useListConversations,
  useListConversationRecipients,
  useListMessages,
  useSendMessage,
  useMarkConversationRead,
  useCreateConversation,
  getListConversationsQueryKey,
  getListMessagesQueryKey,
  getGetUnreadMessageCountQueryKey,
  customFetch,
  type Conversation,
  type ConversationRecipient,
  type MessageAttachment,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/Avatar";
import { LinkifiedText } from "@/components/LinkifiedText";
import { Check, FileText, Image, MessageCircle, Paperclip, Pencil, Plus, Send, Trash2, Video, X } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { ptBR } from "date-fns/locale";

const ROLE_LABELS: Record<string, string> = {
  patient: "Paciente",
  profissional_saude: "Profissional de saúde",
  clinic_owner: "Dono da clínica",
  secretaria: "Secretária",
  super_admin: "Admin",
};

const MAX_MESSAGE_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE = 50 * 1024 * 1024;

type PendingAttachment = {
  id: string;
  file: File;
};

function getAttachmentError(error: unknown): string {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = error.data;
    if (typeof data === "object" && data !== null && "error" in data && typeof data.error === "string") {
      return data.error;
    }
  }
  return error instanceof Error ? error.message : "Não foi possível enviar o arquivo.";
}

function MessageAttachmentView({
  attachment,
  conversationId,
  messageId,
  index,
}: {
  attachment: MessageAttachment;
  conversationId: number;
  messageId: number;
  index: number;
}) {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    customFetch<Blob>(
      `/api/conversations/${conversationId}/messages/${messageId}/attachments/${index}`,
      { responseType: "blob" },
    )
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setFileUrl(objectUrl);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [conversationId, index, messageId]);

  if (loadError) {
    return <p className="text-xs opacity-80">Não foi possível carregar {attachment.name}.</p>;
  }

  if (attachment.contentType.startsWith("image/")) {
    return fileUrl ? (
      <a href={fileUrl} target="_blank" rel="noreferrer" aria-label={`Abrir ${attachment.name}`}>
        <img src={fileUrl} alt={attachment.name} className="max-h-64 max-w-full rounded-lg object-contain" />
      </a>
    ) : (
      <p className="text-xs opacity-80">Carregando imagem...</p>
    );
  }

  if (attachment.contentType.startsWith("video/")) {
    return fileUrl ? (
      <video src={fileUrl} controls preload="metadata" className="max-h-64 max-w-full rounded-lg" aria-label={attachment.name} />
    ) : (
      <p className="text-xs opacity-80">Carregando vídeo...</p>
    );
  }

  return fileUrl ? (
    <a
      href={fileUrl}
      download={attachment.name}
      className="flex items-center gap-2 rounded-md border border-current/20 px-2 py-2 underline"
    >
      <FileText className="h-4 w-4 shrink-0" />
      <span className="truncate">{attachment.name}</span>
      <span className="shrink-0 text-[10px] opacity-70">{(attachment.size / (1024 * 1024)).toFixed(1)} MB</span>
    </a>
  ) : (
    <p className="text-xs opacity-80">Carregando arquivo...</p>
  );
}

function ConversationListItem({
  conversation,
  active,
  onClick,
}: {
  conversation: Conversation;
  active: boolean;
  onClick: () => void;
}) {
  const other = conversation.otherParticipant;
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left border-b border-border transition-colors ${
        active ? "bg-primary/5" : "hover:bg-secondary"
      }`}
    >
      <UserAvatar name={other.name} avatarUrl={other.avatarUrl} size="md" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-foreground truncate">{other.name}</p>
          <span className="text-[11px] text-muted-foreground flex-shrink-0">
            {formatDistanceToNow(new Date(conversation.lastMessageAt), { addSuffix: true, locale: ptBR })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground truncate">
            {conversation.lastMessagePreview ?? "Nenhuma mensagem ainda"}
          </p>
          <span className="text-[10px] text-muted-foreground flex-shrink-0">
            {ROLE_LABELS[other.role] ?? other.role}
          </span>
        </div>
      </div>
      {conversation.unreadCount > 0 && (
        <span className="flex-shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-white text-[11px] font-semibold flex items-center justify-center">
          {conversation.unreadCount}
        </span>
      )}
    </button>
  );
}

function NewConversationDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (conversationId: number) => void;
}) {
  const { data: recipients, isLoading } = useListConversationRecipients({
    query: { enabled: open, queryKey: ["conversation-recipients"] },
  });
  const createConversation = useCreateConversation();
  const [search, setSearch] = useState("");

  const groups: { label: string; items: ConversationRecipient[] }[] = recipients
    ? [
        { label: "Profissionais de saúde", items: recipients.doctors },
        { label: "Donos da clínica", items: recipients.owners },
        { label: "Pacientes", items: recipients.patients },
      ]
    : [];

  const normalizedSearch = search.trim().toLowerCase();
  const filteredGroups = groups
    .map((g) => ({
      ...g,
      items: normalizedSearch
        ? g.items.filter((item) => item.name.toLowerCase().includes(normalizedSearch))
        : g.items,
    }))
    .filter((g) => g.items.length > 0);

  function handlePick(userId: number) {
    createConversation.mutate(
      { data: { otherUserId: userId } },
      {
        onSuccess: (conversation) => {
          onOpenChange(false);
          setSearch("");
          onCreated(conversation.id);
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Nova conversa</DialogTitle>
        </DialogHeader>
        <Input
          placeholder="Buscar por nome..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-2"
        />
        <div className="flex-1 overflow-y-auto space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : filteredGroups.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Nenhum resultado encontrado.</p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.label}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => (
                    <button
                      key={item.userId}
                      onClick={() => handlePick(item.userId)}
                      disabled={createConversation.isPending}
                      className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-secondary text-left transition-colors disabled:opacity-50"
                    >
                      <UserAvatar name={item.name} avatarUrl={item.avatarUrl} size="sm" />
                      <span className="text-sm text-foreground truncate">{item.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function ConversationsPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: me } = useGetMe();

  const selectedId = new URLSearchParams(search).get("id");
  const selectedConversationId = selectedId ? Number(selectedId) : null;

  const { data: conversations = [], isLoading: conversationsLoading } = useListConversations({
    query: { queryKey: getListConversationsQueryKey(), refetchInterval: 10_000 },
  });

  const { data: messages = [], isLoading: messagesLoading } = useListMessages(
    selectedConversationId ?? 0,
    undefined,
    {
      query: {
        enabled: !!selectedConversationId,
        queryKey: getListMessagesQueryKey(selectedConversationId ?? 0),
        refetchInterval: 5_000,
      },
    }
  );

  const sendMessage = useSendMessage();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");

  function refreshMessages(conversationId: number) {
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(conversationId) });
    queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
  }

  async function saveEdit(conversationId: number, messageId: number) {
    const content = editDraft.trim();
    try {
      await customFetch(`/api/conversations/${conversationId}/messages/${messageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        responseType: "json",
      });
      setEditingId(null);
      refreshMessages(conversationId);
    } catch (error) {
      setAttachmentError(getAttachmentError(error));
    }
  }

  async function deleteMessage(conversationId: number, messageId: number) {
    if (!window.confirm("Excluir esta mensagem?")) return;
    try {
      await customFetch(`/api/conversations/${conversationId}/messages/${messageId}`, {
        method: "DELETE",
      });
      refreshMessages(conversationId);
    } catch (error) {
      setAttachmentError(getAttachmentError(error));
    }
  }
  const markRead = useMarkConversationRead();

  const selectedConversation = conversations.find((c) => c.id === selectedConversationId) ?? null;
  const canStartConversation =
    me?.role === "secretaria" || me?.role === "profissional_saude" || me?.role === "clinic_owner";

  useEffect(() => {
    if (!selectedConversationId) return;
    markRead.mutate(
      { conversationId: selectedConversationId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetUnreadMessageCountQueryKey() });
        },
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function handleSelect(id: number) {
    navigate(`/conversations?id=${id}`);
  }

  function handleSend() {
    const content = draft.trim();
    if ((!content && pendingAttachments.length === 0) || !selectedConversationId || isUploadingAttachments || sendMessage.isPending) return;
    setAttachmentError(null);
    setIsUploadingAttachments(true);

    void (async () => {
      try {
        const uploadedAttachments: MessageAttachment[] = [];
        for (const pending of pendingAttachments) {
          const attachment = await customFetch<MessageAttachment>(
            `/api/conversations/${selectedConversationId}/attachments`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/octet-stream",
                "X-File-Name": encodeURIComponent(pending.file.name),
                "X-File-Content-Type": pending.file.type || "application/octet-stream",
              },
              body: pending.file,
              responseType: "json",
            },
          );
          uploadedAttachments.push(attachment);
        }

        sendMessage.mutate(
          { conversationId: selectedConversationId, data: { content, attachments: uploadedAttachments } },
          {
            onSuccess: () => {
              setDraft("");
              setPendingAttachments([]);
              queryClient.invalidateQueries({
                queryKey: getListMessagesQueryKey(selectedConversationId),
              });
              queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
            },
            onError: (error) => setAttachmentError(getAttachmentError(error)),
            onSettled: () => setIsUploadingAttachments(false),
          },
        );
      } catch (error) {
        setAttachmentError(getAttachmentError(error));
        setIsUploadingAttachments(false);
      }
    })();
  }

  function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selectedFiles.length === 0) return;

    const availableSlots = MAX_MESSAGE_ATTACHMENTS - pendingAttachments.length;
    const validFiles: PendingAttachment[] = [];
    for (const file of selectedFiles) {
      if (validFiles.length >= availableSlots) {
        setAttachmentError("É permitido anexar até 5 arquivos por mensagem.");
        break;
      }
      if (file.size <= 0 || file.size > MAX_ATTACHMENT_SIZE) {
        setAttachmentError(`${file.name}: o arquivo deve ter até 50 MB.`);
        continue;
      }
      validFiles.push({ id: crypto.randomUUID(), file });
    }
    if (validFiles.length > 0) {
      setAttachmentError(null);
      setPendingAttachments((current) => [...current, ...validFiles]);
    }
  }

  function removePendingAttachment(id: string) {
    setPendingAttachments((current) => current.filter((attachment) => attachment.id !== id));
  }

  function handleCreated(conversationId: number) {
    queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
    navigate(`/conversations?id=${conversationId}`);
  }

  return (
    <AppShell>
      <div className="space-y-6 h-full flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Mensagens</h1>
            <p className="text-muted-foreground">
              {canStartConversation
                ? "Converse com profissionais, pacientes e a direção da clínica"
                : "Converse diretamente com seus pacientes"}
            </p>
          </div>
          {canStartConversation && (
            <Button onClick={() => setNewConversationOpen(true)} size="sm" className="gap-1.5 flex-shrink-0">
              <Plus className="h-4 w-4" />
              Nova conversa
            </Button>
          )}
        </div>

        <Card className="flex-1 min-h-[520px] overflow-hidden p-0">
          <div className="flex h-[70vh]">
            {/* Conversation list */}
            <div className={`w-full sm:w-80 flex-shrink-0 border-r border-border overflow-y-auto ${selectedConversationId ? "hidden sm:block" : ""}`}>
              {conversationsLoading ? (
                <div className="space-y-3 p-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-48" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">
                  {canStartConversation
                    ? "Nenhuma conversa ainda. Clique em \"Nova conversa\" para começar."
                    : "Nenhuma conversa ainda. Seus pacientes podem iniciar um chat com você pelo app."}
                </div>
              ) : (
                conversations.map((c) => (
                  <ConversationListItem
                    key={c.id}
                    conversation={c}
                    active={c.id === selectedConversationId}
                    onClick={() => handleSelect(c.id)}
                  />
                ))
              )}
            </div>

            {/* Thread */}
            <div className={`flex-1 flex flex-col min-w-0 ${selectedConversationId ? "" : "hidden sm:flex"}`}>
              {!selectedConversationId ? (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <MessageCircle className="h-10 w-10 opacity-30" />
                  <p className="text-sm">Selecione uma conversa para começar</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
                    <button className="sm:hidden text-sm text-primary" onClick={() => navigate("/conversations")}>
                      ←
                    </button>
                    <UserAvatar
                      name={selectedConversation?.otherParticipant.name}
                      avatarUrl={selectedConversation?.otherParticipant.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {selectedConversation?.otherParticipant.name}
                      </p>
                      {selectedConversation && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          {ROLE_LABELS[selectedConversation.otherParticipant.role] ??
                            selectedConversation.otherParticipant.role}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                    {messagesLoading ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                          <Skeleton key={i} className="h-10 w-2/3" />
                        ))}
                      </div>
                    ) : messages.length === 0 ? (
                      <p className="text-center text-sm text-muted-foreground py-8">
                        Nenhuma mensagem ainda. Diga olá!
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.senderId === me?.id;
                        const canManage = mine;
                        const editing = editingId === m.id;
                        const editedAt = (m as { editedAt?: string | null }).editedAt;
                        return (
                          <div key={m.id} className={`group flex items-center gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                            {canManage && !editing && (
                              <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                                {m.content && (
                                  <button
                                    type="button"
                                    className="rounded p-1 text-muted-foreground hover:bg-secondary"
                                    aria-label="Editar mensagem"
                                    title="Editar"
                                    onClick={() => { setEditingId(m.id); setEditDraft(m.content); }}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="rounded p-1 text-destructive hover:bg-secondary"
                                  aria-label="Excluir mensagem"
                                  title="Excluir"
                                  onClick={() => void deleteMessage(m.conversationId, m.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                            <div
                              className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                                mine
                                  ? "bg-primary text-white rounded-br-sm"
                                  : "bg-secondary text-foreground rounded-bl-sm"
                              }`}
                            >
                              {editing ? (
                                <div className="flex items-center gap-2">
                                  <Input
                                    autoFocus
                                    value={editDraft}
                                    maxLength={4000}
                                    className="h-8 bg-white text-foreground"
                                    onChange={(e) => setEditDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") void saveEdit(m.conversationId, m.id);
                                      if (e.key === "Escape") setEditingId(null);
                                    }}
                                  />
                                  <button type="button" aria-label="Salvar edição" onClick={() => void saveEdit(m.conversationId, m.id)}>
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button type="button" aria-label="Cancelar edição" onClick={() => setEditingId(null)}>
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              ) : (
                                m.content && <LinkifiedText text={m.content} />
                              )}
                              {m.attachments.map((attachment, index) => (
                                <MessageAttachmentView
                                  key={`${m.id}-${index}`}
                                  attachment={attachment}
                                  conversationId={m.conversationId}
                                  messageId={m.id}
                                  index={index}
                                />
                              ))}
                              <p className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-muted-foreground"}`}>
                                {format(new Date(m.createdAt), "HH:mm")}{editedAt ? " · editada" : ""}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="border-t border-border px-4 py-3">
                    {pendingAttachments.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-2" aria-label="Arquivos anexados">
                        {pendingAttachments.map(({ id, file }) => {
                          const Icon = file.type.startsWith("image/")
                            ? Image
                            : file.type.startsWith("video/")
                              ? Video
                              : FileText;
                          return (
                            <div key={id} className="flex max-w-full items-center gap-2 rounded-md border px-2 py-1 text-xs">
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="max-w-48 truncate">{file.name}</span>
                              <button
                                type="button"
                                onClick={() => removePendingAttachment(id)}
                                disabled={isUploadingAttachments}
                                aria-label={`Remover ${file.name}`}
                                className="rounded p-0.5 hover:bg-secondary"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {attachmentError && (
                      <p role="alert" className="mb-2 text-xs text-destructive">{attachmentError}</p>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      aria-label="Selecionar arquivos"
                      onChange={handleFilesSelected}
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingAttachments || sendMessage.isPending || pendingAttachments.length >= MAX_MESSAGE_ATTACHMENTS}
                        aria-label="Anexar arquivos"
                        title="Anexar arquivos, imagens ou vídeos (até 50 MB cada)"
                      >
                        <Paperclip className="h-4 w-4" />
                      </Button>
                      <Input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                          }
                        }}
                        placeholder="Escreva uma mensagem..."
                        maxLength={4000}
                        disabled={isUploadingAttachments || sendMessage.isPending}
                      />
                      <Button
                        size="icon"
                        onClick={handleSend}
                        disabled={(!draft.trim() && pendingAttachments.length === 0) || isUploadingAttachments || sendMessage.isPending}
                        aria-label="Enviar mensagem"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </Card>
      </div>

      {canStartConversation && (
        <NewConversationDialog
          open={newConversationOpen}
          onOpenChange={setNewConversationOpen}
          onCreated={handleCreated}
        />
      )}
    </AppShell>
  );
}
