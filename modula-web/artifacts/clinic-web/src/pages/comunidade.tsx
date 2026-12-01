import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { StorageImage, StorageLink, useStorageObjectUrl } from "@/components/StorageImage";
import {
  customFetch,
  useGetMe,
  useListCommunityPosts,
  useCreateCommunityPost,
  useDeleteCommunityPost,
  useToggleCommunityPostLike,
  useListCommunityComments,
  useCreateCommunityComment,
  useDeleteCommunityComment,
  useGetCommunityNotificationPreferences,
  useUpdateCommunityNotificationPreferences,
  getGetCommunityNotificationPreferencesQueryKey,
  useReportCommunityPost,
  useReportCommunityComment,
  useListCommunityReports,
  useDismissCommunityReport,
  useDeleteCommunityReportContent,
  getListCommunityPostsQueryKey,
  getListCommunityCommentsQueryKey,
  getListCommunityReportsQueryKey,
  type CommunityPost,
  type CommunityComment,
  type CommunityReportItem,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/Avatar";
import { LinkifiedText } from "@/components/LinkifiedText";
import { useCommunityEvents } from "@/hooks/useCommunityEvents";
import { useToast } from "@/hooks/use-toast";
import {
  Heart,
  MessageCircle,
  Image as ImageIcon,
  Video,
  Trash2,
  Pencil,
  Check,
  Loader2,
  Send,
  X,
  Users,
  BellOff,
  Bell,
  Flag,
  ShieldAlert,
  CheckCircle,
  FileText,
  Paperclip,
  ShieldCheck,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const ROLE_LABELS: Record<string, string> = {
  patient: "Paciente",
  profissional_saude: "Profissional de saúde",
  clinic_owner: "Dono da clínica",
  secretaria: "Secretária",
  super_admin: "Admin",
};

const MAX_COMMUNITY_ATTACHMENT_SIZE = 50 * 1024 * 1024;
const COMMUNITY_ATTACHMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
  "application/msword",
  "application/rtf",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
]);

type PendingCommunityMedia = {
  url: string;
  type: "photo" | "video" | "file";
  name: string;
  contentType: string;
  previewUrl: string;
};

async function uploadCommunityMedia(file: File): Promise<PendingCommunityMedia> {
  if (!COMMUNITY_ATTACHMENT_TYPES.has(file.type) || file.name.length > 255) {
    throw new Error("Envie uma foto, vídeo, PDF ou documento compatível com nome de até 255 caracteres.");
  }
  if (file.size <= 0 || file.size > MAX_COMMUNITY_ATTACHMENT_SIZE) {
    throw new Error("O arquivo deve ter até 50 MB.");
  }

  const upload = await customFetch<{
    mediaUrl: string;
    mediaType: "photo" | "video" | "file";
    mediaName: string;
    mediaContentType: string;
  }>("/api/community/uploads", {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "X-File-Name": encodeURIComponent(file.name),
      "X-File-Content-Type": file.type,
    },
    body: file,
    responseType: "json",
  });

  return {
    url: upload.mediaUrl,
    type: upload.mediaType,
    name: upload.mediaName,
    contentType: upload.mediaContentType,
    previewUrl: URL.createObjectURL(file),
  };
}

function Composer() {
  const [content, setContent] = useState("");
  const [pendingMedia, setPendingMedia] = useState<PendingCommunityMedia | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const createPost = useCreateCommunityPost();
  const { toast } = useToast();

  useEffect(
    () => () => {
      if (pendingMedia?.previewUrl) URL.revokeObjectURL(pendingMedia.previewUrl);
    },
    [pendingMedia]
  );

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      setPendingMedia(await uploadCommunityMedia(file));
    } catch (error) {
      toast({
        title: "Erro ao enviar arquivo",
        description: error instanceof Error ? error.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handlePost() {
    const trimmed = content.trim();
    if (!trimmed && !pendingMedia) return;
    createPost.mutate(
      {
        data: {
          content: trimmed || undefined,
          mediaUrl: pendingMedia?.url,
          mediaType: pendingMedia?.type,
          mediaName: pendingMedia?.name,
          mediaContentType: pendingMedia?.contentType,
        },
      },
      {
        onSuccess: () => {
          setContent("");
          setPendingMedia(null);
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
        },
        onError: () => {
          toast({ title: "Não foi possível publicar", variant: "destructive" });
        },
      }
    );
  }

  return (
    <Card className="p-4 space-y-3">
      <Textarea
        placeholder="Compartilhe algo com a clínica..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        maxLength={4000}
        className="min-h-[80px] resize-none"
      />
      {pendingMedia && (
        <div className="relative inline-block">
          {pendingMedia.type === "photo" ? (
            <StorageImage
              src={pendingMedia.previewUrl}
              alt="Anexo"
              className="max-h-48 rounded-lg object-cover"
              fallback={null}
            />
          ) : pendingMedia.type === "video" ? (
            <video src={pendingMedia.previewUrl} className="max-h-48 rounded-lg" controls />
          ) : (
            <StorageLink
              href={pendingMedia.previewUrl}
              download={pendingMedia.name}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm underline"
            >
              <FileText className="h-4 w-4" />
              {pendingMedia.name}
            </StorageLink>
          )}
          <button
            onClick={() => setPendingMedia(null)}
            className="absolute -top-2 -right-2 bg-foreground text-white rounded-full p-1 shadow"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || !!pendingMedia}
            aria-label="Anexar foto, vídeo ou arquivo"
            title="Anexar foto, vídeo ou arquivo"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImageIcon className="h-4 w-4" />
            )}
            {uploading ? "Enviando..." : "Anexar arquivo"}
          </Button>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Foto, vídeo ou documento
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.rtf"
            className="hidden"
            onChange={handleFile}
            disabled={uploading}
          />
        </div>
        <Button
          onClick={handlePost}
          disabled={(!content.trim() && !pendingMedia) || createPost.isPending || uploading}
          size="sm"
        >
          Publicar
        </Button>
      </div>
    </Card>
  );
}

function ReportDialog({
  open,
  onClose,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isPending: boolean;
}) {
  const [reason, setReason] = useState("");

  function handleSubmit() {
    onSubmit(reason.trim());
    setReason("");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { setReason(""); onClose(); } }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-destructive" />
            Denunciar conteúdo
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Descreva o motivo da denúncia (opcional). A equipe da clínica irá revisar.
          </p>
          <Textarea
            placeholder="Ex: conteúdo ofensivo, spam..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            className="min-h-[80px] resize-none"
          />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { setReason(""); onClose(); }} disabled={isPending}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Flag className="h-4 w-4 mr-2" />}
            Denunciar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InlineEditor({
  initial,
  saving,
  onSave,
  onCancel,
}: {
  initial: string;
  saving: boolean;
  onSave: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div className="space-y-2">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={4000}
        autoFocus
        className="text-sm min-h-[60px]"
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
        }}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="button" size="sm" onClick={() => onSave(value)} disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5 mr-1" />}
          Salvar
        </Button>
      </div>
    </div>
  );
}

function CommentsSection({ postId, myUserId }: { postId: number; myUserId?: number }) {
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [draft, setDraft] = useState("");
  const [pendingMedia, setPendingMedia] = useState<PendingCommunityMedia | null>(null);
  const [uploading, setUploading] = useState(false);
  const [reportingCommentId, setReportingCommentId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { data: me } = useGetMe();
  const { data: comments = [], isLoading } = useListCommunityComments(postId, {
    query: { queryKey: getListCommunityCommentsQueryKey(postId) },
  });
  const createComment = useCreateCommunityComment();
  const deleteComment = useDeleteCommunityComment();
  const reportComment = useReportCommunityComment();
  const { toast } = useToast();

  useEffect(
    () => () => {
      if (pendingMedia?.previewUrl) URL.revokeObjectURL(pendingMedia.previewUrl);
    },
    [pendingMedia]
  );

  async function handleAttachment(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      setPendingMedia(await uploadCommunityMedia(file));
    } catch (error) {
      toast({
        title: "Erro ao anexar arquivo",
        description: error instanceof Error ? error.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed && !pendingMedia) return;
    createComment.mutate(
      {
        postId,
        data: {
          content: trimmed || undefined,
          mediaUrl: pendingMedia?.url,
          mediaType: pendingMedia?.type,
          mediaName: pendingMedia?.name,
          mediaContentType: pendingMedia?.contentType,
        },
      },
      {
        onSuccess: () => {
          setDraft("");
          setPendingMedia(null);
          queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(postId) });
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
        },
        onError: (error) => {
          toast({
            title: "Não foi possível enviar o comentário",
            description: error instanceof Error ? error.message : "Tente novamente.",
            variant: "destructive",
          });
        },
      }
    );
  }

  async function handleSaveEdit(commentId: number, content: string) {
    setSavingEdit(true);
    try {
      await customFetch(`/api/community/comments/${commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        responseType: "json",
      });
      setEditingCommentId(null);
      queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(postId) });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast({ title: msg ?? "Não foi possível editar o comentário", variant: "destructive" });
    } finally {
      setSavingEdit(false);
    }
  }

  function handleDelete(commentId: number, authorUserId: number) {
    deleteComment.mutate(
      { commentId },
      {
        onSuccess: (result) => {
          queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(postId) });
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
          if (authorUserId !== me?.id) {
            toast({
              title: "Comentário removido",
              description: result.authorNotified
                ? "O autor foi avisado por e-mail."
                : "O aviso ao autor não foi enviado. Verifique a configuração de e-mail.",
            });
          }
        },
      }
    );
  }

  function handleReport(reason: string) {
    if (!reportingCommentId) return;
    const id = reportingCommentId;
    reportComment.mutate(
      { commentId: id, data: { reason: reason || undefined } },
      {
        onSuccess: () => {
          setReportingCommentId(null);
          queryClient.invalidateQueries({ queryKey: getListCommunityReportsQueryKey() });
          toast({
            title: "Denúncia enviada",
            description: "A moderação da clínica irá revisar. O owner e a secretaria também foram avisados por mensagem.",
          });
        },
        onError: (err: unknown) => {
          const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
          toast({ title: msg ?? "Não foi possível enviar a denúncia", variant: "destructive" });
          setReportingCommentId(null);
        },
      }
    );
  }

  return (
    <div className="border-t border-border pt-3 space-y-3">
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-8 w-1/2" />
        </div>
      ) : (
        comments.map((c: CommunityComment) => (
          <div key={c.id} className="flex items-start gap-2 group">
            <UserAvatar name={c.authorName} avatarUrl={c.authorAvatarUrl} size="sm" />
            <div className="flex-1 min-w-0 bg-secondary rounded-lg px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-foreground">{c.authorName}</p>
                <span className="text-[10px] text-muted-foreground flex-shrink-0">
                  {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true, locale: ptBR })}
                  {c.editedAt && " · editado"}
                </span>
              </div>
              {editingCommentId === c.id ? (
                <InlineEditor
                  initial={c.content}
                  saving={savingEdit}
                  onSave={(value) => handleSaveEdit(c.id, value)}
                  onCancel={() => setEditingCommentId(null)}
                />
              ) : (
                c.content && <LinkifiedText text={c.content} className="text-sm text-foreground" />
              )}
              {c.mediaUrl && <CommunityCommentAttachment comment={c} />}
            </div>
            <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              {c.canEdit && editingCommentId !== c.id && (
                <button
                  onClick={() => setEditingCommentId(c.id)}
                  className="text-muted-foreground hover:text-primary transition-colors p-1"
                  title="Editar comentário"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {c.canDelete && (
                <button
                  onClick={() => handleDelete(c.id, c.authorUserId)}
                  className="text-muted-foreground hover:text-destructive transition-colors p-1"
                  title="Excluir comentário"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              {c.authorUserId !== myUserId && (
                <button
                  onClick={() => setReportingCommentId(c.id)}
                  className="text-muted-foreground hover:text-amber-500 transition-colors p-1"
                  title="Denunciar comentário"
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))
      )}
      {pendingMedia && (
        <div className="ml-10 flex items-center gap-2 rounded-md border bg-background p-2">
          <CommunityMediaPreview media={pendingMedia} />
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{pendingMedia.name}</span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Remover anexo"
            onClick={() => setPendingMedia(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <UserAvatar name={me?.name} avatarUrl={me?.avatarUrl} size="sm" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Escreva um comentário..."
          maxLength={2000}
          disabled={uploading || createComment.isPending}
          className="min-w-0 flex-1 rounded-full border border-input bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0 gap-1.5 px-2.5"
          aria-label="Anexar foto, vídeo ou documento"
          title="Anexar foto, vídeo ou documento"
          onClick={() => fileRef.current?.click()}
          disabled={uploading || createComment.isPending || !!pendingMedia}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
          {uploading ? "Enviando..." : "Anexar"}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.rtf"
          className="hidden"
          onChange={handleAttachment}
          disabled={uploading || createComment.isPending}
        />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={handleSend}
          disabled={(!draft.trim() && !pendingMedia) || createComment.isPending || uploading}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>

      <ReportDialog
        open={reportingCommentId !== null}
        onClose={() => setReportingCommentId(null)}
        onSubmit={handleReport}
        isPending={reportComment.isPending}
      />
    </div>
  );
}

function CommunityCommentAttachment({ comment }: { comment: CommunityComment }) {
  if (comment.mediaUrl?.startsWith("/local-community-media/")) {
    return <LocalCommunityCommentAttachment comment={comment} />;
  }
  return <StoredCommunityCommentAttachment comment={comment} />;
}

function LocalCommunityCommentAttachment({ comment }: { comment: CommunityComment }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (!comment.mediaUrl) return;
    customFetch<Blob>(`/api/community/media?path=${encodeURIComponent(comment.mediaUrl)}`, {
      responseType: "blob",
    })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [comment.mediaUrl]);

  if (failed) return <p className="text-xs text-muted-foreground">Não foi possível carregar o anexo.</p>;
  return url ? <CommunityCommentMediaPreview comment={comment} url={url} /> : null;
}

function StoredCommunityCommentAttachment({ comment }: { comment: CommunityComment }) {
  const { url } = useStorageObjectUrl(comment.mediaUrl);
  return url ? <CommunityCommentMediaPreview comment={comment} url={url} /> : null;
}

function CommunityCommentMediaPreview({ comment, url }: { comment: CommunityComment; url: string }) {
  if (!comment.mediaType || !comment.mediaName) return null;
  return (
    <CommunityMediaPreview
      media={{
        url,
        type: comment.mediaType,
        name: comment.mediaName,
      }}
    />
  );
}

function CommunityMediaPreview({
  media,
}: {
  media: Pick<PendingCommunityMedia, "url" | "type" | "name">;
}) {
  if (media.type === "photo") {
    return (
      <img
        src={media.url}
        alt={media.name}
        className="max-h-48 max-w-full rounded-lg object-cover"
      />
    );
  }
  if (media.type === "video") {
    return <video src={media.url} className="max-h-48 max-w-full rounded-lg" controls preload="metadata" />;
  }
  return (
    <StorageLink
      href={media.url}
      download={media.name}
      target="_blank"
      rel="noreferrer"
      className="flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-sm underline"
    >
      <FileText className="h-4 w-4 shrink-0" />
      <span className="truncate">{media.name}</span>
    </StorageLink>
  );
}

function CommunityPostMediaContent({ post, url }: { post: CommunityPost; url: string }) {
  if (post.mediaType === "photo") {
    return (
      <img
        src={url}
        alt={post.mediaName ?? "Imagem da publicação"}
        className="w-full max-h-[480px] rounded-lg object-cover"
      />
    );
  }
  if (post.mediaType === "video") {
    return <video src={url} className="w-full max-h-[480px] rounded-lg" controls preload="metadata" />;
  }
  if (post.mediaType === "file") {
    return (
      <a
        href={url}
        download={post.mediaName ?? "arquivo"}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-md border border-border px-3 py-3 text-sm text-primary hover:bg-secondary"
      >
        <FileText className="h-5 w-5 shrink-0" />
        <span className="truncate">{post.mediaName ?? "Baixar arquivo"}</span>
      </a>
    );
  }
  return null;
}

function LocalCommunityPostMedia({ post }: { post: CommunityPost }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (!post.mediaUrl) return;
    customFetch<Blob>(`/api/community/media?path=${encodeURIComponent(post.mediaUrl)}`, {
      responseType: "blob",
    })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [post.mediaUrl]);

  if (failed) return <p className="text-sm text-muted-foreground">Não foi possível carregar o anexo.</p>;
  return url ? <CommunityPostMediaContent post={post} url={url} /> : null;
}

function StoredCommunityPostMedia({ post }: { post: CommunityPost }) {
  const { url } = useStorageObjectUrl(post.mediaUrl);
  return url ? <CommunityPostMediaContent post={post} url={url} /> : null;
}

function CommunityPostMedia({ post }: { post: CommunityPost }) {
  if (post.mediaUrl?.startsWith("/local-community-media/")) {
    return <LocalCommunityPostMedia post={post} />;
  }
  return <StoredCommunityPostMedia post={post} />;
}

function PostCard({ post, myUserId }: { post: CommunityPost; myUserId?: number }) {
  const [showComments, setShowComments] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const queryClient = useQueryClient();
  const toggleLike = useToggleCommunityPostLike();
  const deletePost = useDeleteCommunityPost();
  const reportPost = useReportCommunityPost();
  const { toast } = useToast();

  async function handleSaveEdit(content: string) {
    setSavingEdit(true);
    try {
      await customFetch(`/api/community/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        responseType: "json",
      });
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast({ title: msg ?? "Não foi possível editar a publicação", variant: "destructive" });
    } finally {
      setSavingEdit(false);
    }
  }

  function handleLike() {
    toggleLike.mutate(
      { postId: post.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
        },
      }
    );
  }

  function handleDelete() {
    deletePost.mutate(
      { postId: post.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
        },
        onError: () => {
          toast({ title: "Não foi possível excluir a publicação", variant: "destructive" });
        },
      }
    );
  }

  function handleReport(reason: string) {
    reportPost.mutate(
      { postId: post.id, data: { reason: reason || undefined } },
      {
        onSuccess: () => {
          setShowReportDialog(false);
          queryClient.invalidateQueries({ queryKey: getListCommunityReportsQueryKey() });
          toast({
            title: "Denúncia enviada",
            description: "A moderação da clínica irá revisar. O owner e a secretaria também foram avisados por mensagem.",
          });
        },
        onError: (err: unknown) => {
          const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
          toast({ title: msg ?? "Não foi possível enviar a denúncia", variant: "destructive" });
          setShowReportDialog(false);
        },
      }
    );
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <UserAvatar name={post.authorName} avatarUrl={post.authorAvatarUrl} size="md" />
          <div>
            <p className="text-sm font-semibold text-foreground">{post.authorName}</p>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">{ROLE_LABELS[post.authorRole] ?? post.authorRole}</span>
              <span className="text-[11px] text-muted-foreground">·</span>
              <span className="text-[11px] text-muted-foreground">
                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true, locale: ptBR })}
                {post.editedAt && " · editado"}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {post.authorUserId !== myUserId && (
            <button
              onClick={() => setShowReportDialog(true)}
              className="text-muted-foreground hover:text-amber-500 transition-colors p-1"
              title="Denunciar publicação"
            >
              <Flag className="h-4 w-4" />
            </button>
          )}
          {post.canEdit && !editing && (
            <button
              onClick={() => setEditing(true)}
              className="text-muted-foreground hover:text-primary transition-colors p-1"
              title="Editar publicação"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {post.canDelete && (
            <button
              onClick={handleDelete}
              disabled={deletePost.isPending}
              className="text-muted-foreground hover:text-destructive transition-colors p-1"
              title="Excluir publicação"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <InlineEditor
          initial={post.content ?? ""}
          saving={savingEdit}
          onSave={handleSaveEdit}
          onCancel={() => setEditing(false)}
        />
      ) : (
        post.content && <LinkifiedText text={post.content} className="text-sm text-foreground" />
      )}

      {post.mediaUrl && <CommunityPostMedia post={post} />}

      <div className="flex items-center gap-4 pt-1 border-t border-border">
        <button
          onClick={handleLike}
          disabled={toggleLike.isPending}
          className={`flex items-center gap-1.5 text-sm pt-2 transition-colors ${
            post.likedByMe ? "text-red-500" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Heart className={`h-4 w-4 ${post.likedByMe ? "fill-current" : ""}`} />
          {post.likeCount > 0 && post.likeCount}
        </button>
        <button
          onClick={() => setShowComments((v) => !v)}
          className="flex items-center gap-1.5 text-sm pt-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          {post.commentCount > 0 && post.commentCount}
        </button>
      </div>

      {showComments && <CommentsSection postId={post.id} myUserId={myUserId} />}

      <ReportDialog
        open={showReportDialog}
        onClose={() => setShowReportDialog(false)}
        onSubmit={handleReport}
        isPending={reportPost.isPending}
      />
    </Card>
  );
}

function MuteToggle() {
  const queryClient = useQueryClient();
  const { data: prefs } = useGetCommunityNotificationPreferences({
    query: { queryKey: getGetCommunityNotificationPreferencesQueryKey() },
  });
  const { mutate, isPending } = useUpdateCommunityNotificationPreferences();
  const { toast } = useToast();
  const muted = prefs?.muted ?? false;

  function toggle() {
    const next = !muted;
    mutate(
      { data: { muted: next } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetCommunityNotificationPreferencesQueryKey(), data);
          toast({
            title: next ? "Notificações silenciadas" : "Notificações ativadas",
            description: next
              ? "O feed continua acessível, mas sem atualizações em tempo real."
              : "Você voltará a receber atualizações em tempo real.",
          });
        },
      }
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      disabled={isPending}
      title={muted ? "Ativar notificações em tempo real" : "Silenciar notificações em tempo real"}
      className="text-muted-foreground hover:text-foreground"
    >
      {muted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
      <span className="sr-only">{muted ? "Ativar notificações" : "Silenciar notificações"}</span>
    </Button>
  );
}

function ModerationPanel() {
  const queryClient = useQueryClient();
  const { data: reports = [], isLoading } = useListCommunityReports({
    query: { queryKey: getListCommunityReportsQueryKey() },
  });
  const dismiss = useDismissCommunityReport();
  const deleteContent = useDeleteCommunityReportContent();
  const { toast } = useToast();

  function handleDismiss(reportId: number) {
    dismiss.mutate(
      { reportId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityReportsQueryKey() });
          toast({ title: "Denúncia dispensada" });
        },
        onError: () => toast({ title: "Erro ao dispensar denúncia", variant: "destructive" }),
      }
    );
  }

  function handleDeleteContent(report: CommunityReportItem) {
    deleteContent.mutate(
      { reportId: report.id },
      {
        onSuccess: (result) => {
          queryClient.invalidateQueries({ queryKey: getListCommunityReportsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
          toast({
            title: "Conteúdo removido e denúncia fechada",
            description:
              report.targetType === "comment"
                ? result.authorNotified
                  ? "O autor foi avisado por e-mail."
                  : "O aviso ao autor não foi enviado. Verifique a configuração de e-mail."
                : undefined,
          });
        },
        onError: () => toast({ title: "Erro ao remover conteúdo", variant: "destructive" }),
      }
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-5 w-5 text-amber-500" />
        <h2 className="text-lg font-semibold text-foreground">Denúncias abertas</h2>
        {reports.length > 0 && (
          <Badge variant="destructive" className="text-xs">{reports.length}</Badge>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Card key={i} className="p-4 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
          <CheckCircle className="h-4 w-4 text-green-500" />
          Nenhuma denúncia aberta. Tudo certo!
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report: CommunityReportItem) => (
            <Card key={report.id} className="p-4 space-y-3 border-amber-200 dark:border-amber-800">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {report.targetType === "post" ? "Publicação" : "Comentário"}
                    </Badge>
                    <span>por <span className="font-medium text-foreground">{report.targetAuthorName}</span></span>
                    <span>·</span>
                    <span>denunciado por <span className="font-medium text-foreground">{report.reporterName}</span></span>
                  </div>
                  {report.targetExists ? (
                    report.targetContent ? (
                      <p className="text-sm text-foreground bg-secondary rounded-md px-3 py-2 break-words line-clamp-3">
                        {report.targetContent}
                      </p>
                    ) : report.targetMediaType ? (
                      <p className="text-sm text-muted-foreground italic">
                        {report.targetMediaType === "photo"
                          ? `📷 ${report.targetType === "post" ? "Publicação" : "Comentário"} com foto`
                          : report.targetMediaType === "video"
                            ? `🎥 ${report.targetType === "post" ? "Publicação" : "Comentário"} com vídeo`
                            : `📎 ${report.targetType === "post" ? "Publicação" : "Comentário"} com arquivo`}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Publicação sem texto</p>
                    )
                  ) : (
                    <p className="text-sm text-muted-foreground italic">Conteúdo já foi excluído</p>
                  )}
                  {report.reason && (
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium">Motivo: </span>{report.reason}
                    </p>
                  )}
                  <p className="text-[10px] text-muted-foreground">
                    {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true, locale: ptBR })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDismiss(report.id)}
                  disabled={dismiss.isPending || deleteContent.isPending}
                >
                  <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
                  Dispensar
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDeleteContent(report)}
                  disabled={dismiss.isPending || deleteContent.isPending || !report.targetExists}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  Remover conteúdo
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ComunidadePage() {
  useCommunityEvents();
  const { data: me } = useGetMe();
  const { data: posts = [], isLoading } = useListCommunityPosts(undefined, {
    query: { queryKey: getListCommunityPostsQueryKey(), refetchInterval: 30_000 },
  });

  const canModerate = me?.role === "clinic_owner" || me?.role === "secretaria";

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl mx-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Comunidade</h1>
            <p className="text-muted-foreground">Compartilhe novidades e conquistas com toda a clínica</p>
          </div>
          <MuteToggle />
        </div>

        <Card className="border-primary/20 bg-primary/5 p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">Código de conduta</h2>
              <p className="text-sm text-muted-foreground">
                Trate todos com respeito, proteja a privacidade e compartilhe conteúdo relevante. Ofensas,
                assédio, discriminação, spam e exposição de dados pessoais não são permitidos. Comentários
                denunciados serão revisados pela moderação; se considerados inadequados, serão removidos e
                o autor será avisado por e-mail.
              </p>
            </div>
          </div>
        </Card>

        {canModerate && <ModerationPanel />}

        <Composer />

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-16 w-full" />
              </Card>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground gap-2">
            <Users className="h-10 w-10 opacity-30" />
            <p className="text-sm">Nenhuma publicação ainda. Seja o primeiro a compartilhar algo!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} myUserId={me?.id} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
