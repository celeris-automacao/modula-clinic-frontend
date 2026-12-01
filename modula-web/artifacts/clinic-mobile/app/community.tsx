import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Linking,
  Platform,
  Modal,
} from "react-native";
import { Image as _Image, type ImageProps } from "expo-image";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMe,
  useListCommunityPosts,
  useCreateCommunityPost,
  useDeleteCommunityPost,
  useToggleCommunityPostLike,
  useListCommunityComments,
  useCreateCommunityComment,
  useDeleteCommunityComment,
  useReportCommunityPost,
  useReportCommunityComment,
  getListCommunityPostsQueryKey,
  getListCommunityCommentsQueryKey,
  getGetCommunityNotificationPreferencesQueryKey,
  type CommunityPost,
  type CommunityComment,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { LogScreenHeader } from "@/components/LogScreenHeader";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { resolveAvatarUri } from "@/utils/avatarUrl";
import { resolveMediaUri } from "@/utils/mediaUrl";
import { uploadMedia, type UploadedCommunityMedia } from "@/utils/uploadMedia";
import { useCommunityEvents } from "@/hooks/useCommunityEvents";
import {
  useGetCommunityNotificationPreferences,
  useUpdateCommunityNotificationPreferences,
} from "@workspace/api-client-react";

const Image = _Image as unknown as React.FC<ImageProps>;

const ROLE_LABELS: Record<string, string> = {
  patient: "Paciente",
  profissional_saude: "Profissional de saúde",
  clinic_owner: "Dono da clínica",
  secretaria: "Secretária",
  super_admin: "Admin",
};

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `há ${days} d`;
}

function Avatar({ uri, name, size = 36 }: { uri: string | null; name?: string; size?: number }) {
  const colors = useColors();
  const initial = (name ?? "?").trim().charAt(0).toUpperCase();
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.muted }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: size * 0.4 }}>{initial}</Text>
    </View>
  );
}

function ReportModal({
  visible,
  onClose,
  onSubmit,
  isPending,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isPending: boolean;
}) {
  const colors = useColors();
  const [reason, setReason] = useState("");

  function handleSubmit() {
    onSubmit(reason.trim());
    setReason("");
  }

  function handleClose() {
    setReason("");
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={reportModalStyles.overlay}>
        <View style={[reportModalStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={reportModalStyles.header}>
            <Feather name="flag" size={18} color="#EF4444" />
            <Text style={[reportModalStyles.title, { color: colors.foreground }]}>Denunciar conteúdo</Text>
          </View>
          <Text style={[reportModalStyles.description, { color: colors.mutedForeground }]}>
            Descreva o motivo (opcional). A equipe da clínica irá revisar.
          </Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Ex: conteúdo ofensivo, spam..."
            placeholderTextColor={colors.mutedForeground}
            style={[reportModalStyles.input, { color: colors.foreground, backgroundColor: colors.muted, borderColor: colors.border }]}
            multiline
            maxLength={500}
          />
          <View style={reportModalStyles.buttons}>
            <TouchableOpacity
              style={[reportModalStyles.btn, reportModalStyles.cancelBtn, { borderColor: colors.border }]}
              onPress={handleClose}
              disabled={isPending}
            >
              <Text style={[reportModalStyles.btnText, { color: colors.foreground }]}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[reportModalStyles.btn, reportModalStyles.reportBtn]}
              onPress={handleSubmit}
              disabled={isPending}
            >
              {isPending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={[reportModalStyles.btnText, { color: "#fff" }]}>Denunciar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const reportModalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  description: { fontSize: 13, fontFamily: "Inter_400Regular" },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    minHeight: 80,
    textAlignVertical: "top",
  },
  buttons: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cancelBtn: { borderWidth: 1 },
  reportBtn: { backgroundColor: "#EF4444" },
  btnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});

function Composer() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const [pendingMedia, setPendingMedia] = useState<UploadedCommunityMedia | null>(null);
  const [uploading, setUploading] = useState(false);
  const createPost = useCreateCommunityPost();
  const s = styles(colors);

  async function handleAttach() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso às fotos/vídeos para anexar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      setPendingMedia(await uploadMedia(asset));
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "Não foi possível enviar o arquivo.";
      Alert.alert("Erro ao enviar", message);
    } finally {
      setUploading(false);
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
        onError: () => Alert.alert("Erro", "Não foi possível publicar. Tente novamente."),
      }
    );
  }

  const mediaUri = pendingMedia ? resolveMediaUri(pendingMedia.url) : null;
  const canPost = (!!content.trim() || !!pendingMedia) && !createPost.isPending && !uploading;

  return (
    <Card style={s.composer}>
      <TextInput
        value={content}
        onChangeText={setContent}
        placeholder="Compartilhe algo com a clínica..."
        placeholderTextColor={colors.mutedForeground}
        style={[s.composerInput, { color: colors.foreground, backgroundColor: colors.muted }]}
        multiline
        maxLength={4000}
      />
      {pendingMedia && mediaUri && (
        <View style={s.pendingMediaWrap}>
          {pendingMedia.type === "photo" ? (
            <Image source={{ uri: mediaUri }} style={s.pendingMediaPreview} contentFit="cover" />
          ) : (
            <View style={[s.pendingMediaPreview, s.videoPlaceholder, { backgroundColor: colors.muted }]}>
              <Feather name="video" size={28} color={colors.mutedForeground} />
              <Text style={[s.videoPlaceholderText, { color: colors.mutedForeground }]}>Vídeo anexado</Text>
            </View>
          )}
          <TouchableOpacity
            style={s.removeMediaBtn}
            onPress={() => setPendingMedia(null)}
            activeOpacity={0.8}
          >
            <Feather name="x" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
      <View style={s.composerFooter}>
        <TouchableOpacity
          onPress={handleAttach}
          disabled={uploading || !!pendingMedia}
          style={s.attachBtn}
          activeOpacity={0.7}
          testID="button-attach-media"
        >
          {uploading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Feather name="image" size={20} color={colors.primary} />
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handlePost}
          disabled={!canPost}
          style={[s.postBtn, { backgroundColor: canPost ? colors.primary : colors.border }]}
          activeOpacity={0.8}
          testID="button-publish-post"
        >
          {createPost.isPending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={s.postBtnText}>Publicar</Text>
          )}
        </TouchableOpacity>
      </View>
    </Card>
  );
}

function CommentsSection({ postId, myUserId }: { postId: number; myUserId?: number }) {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [pendingMedia, setPendingMedia] = useState<UploadedCommunityMedia | null>(null);
  const [uploading, setUploading] = useState(false);
  const [reportingCommentId, setReportingCommentId] = useState<number | null>(null);
  const { data: me } = useGetMe();
  const { data: comments = [], isLoading } = useListCommunityComments(postId, {
    query: { queryKey: getListCommunityCommentsQueryKey(postId) },
  });
  const createComment = useCreateCommunityComment();
  const deleteComment = useDeleteCommunityComment();
  const reportComment = useReportCommunityComment();
  const s = styles(colors);

  async function handleAttach() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso às fotos/vídeos para anexar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;

    setUploading(true);
    try {
      setPendingMedia(await uploadMedia(result.assets[0]));
    } catch (error) {
      Alert.alert("Erro ao anexar", error instanceof Error ? error.message : "Não foi possível enviar o arquivo.");
    } finally {
      setUploading(false);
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
        onError: () => Alert.alert("Erro", "Não foi possível enviar o comentário. Tente novamente."),
      }
    );
  }

  function handleDelete(commentId: number) {
    deleteComment.mutate(
      { commentId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(postId) });
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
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
          Alert.alert(
            "Denúncia enviada",
            "A moderação da clínica irá revisar. O owner e a secretaria também foram avisados por mensagem."
          );
        },
        onError: () => {
          Alert.alert("Erro", "Não foi possível enviar a denúncia.");
          setReportingCommentId(null);
        },
      }
    );
  }

  return (
    <View style={[s.commentsSection, { borderTopColor: colors.border }]}>
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 8 }} />
      ) : (
        comments.map((c: CommunityComment) => (
          <View key={c.id} style={s.commentRow}>
            <Avatar uri={resolveAvatarUri(c.authorAvatarUrl)} name={c.authorName} size={28} />
            <View style={[s.commentBubble, { backgroundColor: colors.muted }]}>
              <View style={s.commentHeader}>
                <Text style={[s.commentAuthor, { color: colors.foreground }]}>{c.authorName}</Text>
                <Text style={[s.commentTime, { color: colors.mutedForeground }]}>{formatRelative(c.createdAt)}</Text>
              </View>
              {!!c.content && <Text style={[s.commentContent, { color: colors.foreground }]}>{c.content}</Text>}
              {!!c.mediaUrl && c.mediaType === "photo" && (
                <Image
                  source={{ uri: resolveMediaUri(c.mediaUrl) ?? undefined }}
                  style={s.commentMedia}
                  contentFit="cover"
                />
              )}
              {!!c.mediaUrl && c.mediaType === "video" && (
                <TouchableOpacity
                  onPress={() => {
                    const uri = resolveMediaUri(c.mediaUrl);
                    if (uri) void Linking.openURL(uri);
                  }}
                  style={[s.commentFileBtn, { borderColor: colors.border }]}
                >
                  <Feather name="play-circle" size={16} color={colors.primary} />
                  <Text style={{ color: colors.primary }}>Abrir vídeo</Text>
                </TouchableOpacity>
              )}
              {!!c.mediaUrl && c.mediaType === "file" && (
                <TouchableOpacity
                  onPress={() => {
                    const uri = resolveMediaUri(c.mediaUrl);
                    if (uri) void Linking.openURL(uri);
                  }}
                  style={[s.commentFileBtn, { borderColor: colors.border }]}
                >
                  <Feather name="file-text" size={16} color={colors.primary} />
                  <Text style={{ color: colors.primary }}>{c.mediaName ?? "Abrir arquivo"}</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={s.commentActions}>
              {c.canDelete && (
                <TouchableOpacity onPress={() => handleDelete(c.id)} style={s.commentActionBtn}>
                  <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}
              {c.authorUserId !== myUserId && (
                <TouchableOpacity
                  onPress={() => setReportingCommentId(c.id)}
                  style={s.commentActionBtn}
                  testID={`button-report-comment-${c.id}`}
                >
                  <Feather name="flag" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      )}
      <View style={s.commentInputRow}>
        <Avatar uri={resolveAvatarUri(me?.avatarUrl)} name={me?.name} size={28} />
        {pendingMedia && (
          <TouchableOpacity onPress={() => setPendingMedia(null)} style={s.commentPendingMedia}>
            <Feather name={pendingMedia.type === "photo" ? "image" : "video"} size={14} color={colors.primary} />
            <Text numberOfLines={1} style={{ color: colors.foreground, maxWidth: 100 }}>{pendingMedia.name}</Text>
            <Feather name="x" size={14} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Escreva um comentário..."
          placeholderTextColor={colors.mutedForeground}
          style={[s.commentInput, { color: colors.foreground, backgroundColor: colors.muted }]}
          maxLength={2000}
          editable={!uploading && !createComment.isPending}
          testID={`input-comment-${postId}`}
        />
        <TouchableOpacity
          onPress={handleAttach}
          disabled={uploading || createComment.isPending || !!pendingMedia}
          style={s.commentSendBtn}
          testID={`button-attach-comment-${postId}`}
        >
          {uploading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Feather name="image" size={17} color={colors.primary} />
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleSend}
          disabled={(!draft.trim() && !pendingMedia) || createComment.isPending || uploading}
          style={s.commentSendBtn}
          testID={`button-send-comment-${postId}`}
        >
          <Feather name="send" size={16} color={draft.trim() || pendingMedia ? colors.primary : colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <ReportModal
        visible={reportingCommentId !== null}
        onClose={() => setReportingCommentId(null)}
        onSubmit={handleReport}
        isPending={reportComment.isPending}
      />
    </View>
  );
}

function PostCard({ post, myUserId }: { post: CommunityPost; myUserId?: number }) {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [showComments, setShowComments] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const toggleLike = useToggleCommunityPostLike();
  const deletePost = useDeleteCommunityPost();
  const reportPost = useReportCommunityPost();
  const s = styles(colors);

  function handleLike() {
    toggleLike.mutate(
      { postId: post.id },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() }) }
    );
  }

  function handleDelete() {
    Alert.alert("Excluir publicação", "Tem certeza que deseja excluir esta publicação?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: () =>
          deletePost.mutate(
            { postId: post.id },
            { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() }) }
          ),
      },
    ]);
  }

  function handleReport(reason: string) {
    reportPost.mutate(
      { postId: post.id, data: { reason: reason || undefined } },
      {
        onSuccess: () => {
          setShowReportModal(false);
          Alert.alert(
            "Denúncia enviada",
            "A moderação da clínica irá revisar. O owner e a secretaria também foram avisados por mensagem."
          );
        },
        onError: () => {
          Alert.alert("Erro", "Não foi possível enviar a denúncia.");
          setShowReportModal(false);
        },
      }
    );
  }

  const mediaUri = resolveMediaUri(post.mediaUrl);

  return (
    <Card style={s.postCard} testID={`card-post-${post.id}`}>
      <View style={s.postHeader}>
        <View style={s.postHeaderLeft}>
          <Avatar uri={resolveAvatarUri(post.authorAvatarUrl)} name={post.authorName} size={36} />
          <View>
            <Text style={[s.postAuthor, { color: colors.foreground }]}>{post.authorName}</Text>
            <Text style={[s.postMeta, { color: colors.mutedForeground }]}>
              {ROLE_LABELS[post.authorRole] ?? post.authorRole} · {formatRelative(post.createdAt)}
            </Text>
          </View>
        </View>
        <View style={s.postHeaderActions}>
          {post.authorUserId !== myUserId && (
            <TouchableOpacity
              onPress={() => setShowReportModal(true)}
              style={s.postHeaderActionBtn}
              testID={`button-report-post-${post.id}`}
            >
              <Feather name="flag" size={15} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
          {post.canDelete && (
            <TouchableOpacity
              onPress={handleDelete}
              style={s.postHeaderActionBtn}
              testID={`button-delete-post-${post.id}`}
            >
              <Feather name="trash-2" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {post.content && <Text style={[s.postContent, { color: colors.foreground }]}>{post.content}</Text>}

      {mediaUri && post.mediaType === "photo" && (
        <Image source={{ uri: mediaUri }} style={s.postMedia} contentFit="cover" />
      )}
      {mediaUri && post.mediaType === "video" && (
        <TouchableOpacity
          style={[s.postMedia, s.videoPlaceholder, { backgroundColor: colors.muted }]}
          onPress={() => Linking.openURL(mediaUri)}
          activeOpacity={0.8}
        >
          <Feather name="play-circle" size={36} color={colors.primary} />
          <Text style={[s.videoPlaceholderText, { color: colors.mutedForeground }]}>Tocar vídeo</Text>
        </TouchableOpacity>
      )}

      <View style={[s.postActions, { borderTopColor: colors.border }]}>
        <TouchableOpacity onPress={handleLike} style={s.actionBtn} testID={`button-like-post-${post.id}`}>
          <Feather
            name="heart"
            size={18}
            color={post.likedByMe ? "#EF4444" : colors.mutedForeground}
            style={post.likedByMe ? { transform: [{ scale: 1.05 }] } : undefined}
          />
          <Text style={[s.actionText, { color: post.likedByMe ? "#EF4444" : colors.mutedForeground }]}>
            {post.likeCount > 0 ? post.likeCount : ""}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowComments((v) => !v)}
          style={s.actionBtn}
          testID={`button-toggle-comments-${post.id}`}
        >
          <Feather name="message-circle" size={18} color={colors.mutedForeground} />
          <Text style={[s.actionText, { color: colors.mutedForeground }]}>
            {post.commentCount > 0 ? post.commentCount : ""}
          </Text>
        </TouchableOpacity>
      </View>

      {showComments && <CommentsSection postId={post.id} myUserId={myUserId} />}

      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        onSubmit={handleReport}
        isPending={reportPost.isPending}
      />
    </Card>
  );
}

export default function CommunityScreen() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const { data: me } = useGetMe();
  useCommunityEvents();
  const { data: posts = [], isLoading } = useListCommunityPosts(undefined, {
    query: { queryKey: getListCommunityPostsQueryKey(), refetchInterval: 30_000 },
  });
  const { data: prefs } = useGetCommunityNotificationPreferences({
    query: { queryKey: getGetCommunityNotificationPreferencesQueryKey() },
  });
  const { mutate: updatePrefs, isPending: isUpdatingPrefs } = useUpdateCommunityNotificationPreferences();
  const muted = prefs?.muted ?? false;
  const s = styles(colors);

  function toggleMute() {
    const next = !muted;
    updatePrefs(
      { data: { muted: next } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetCommunityNotificationPreferencesQueryKey(), data);
        },
      }
    );
  }

  async function onRefresh() {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
    setRefreshing(false);
  }

  const muteButton = (
    <TouchableOpacity
      onPress={toggleMute}
      disabled={isUpdatingPrefs}
      style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
      activeOpacity={0.7}
    >
      <Feather name={muted ? "bell-off" : "bell"} size={20} color={colors.mutedForeground} />
    </TouchableOpacity>
  );

  return (
    <View style={[s.container, { backgroundColor: colors.background }]}>
      <LogScreenHeader title="Comunidade" rightSlot={muteButton} />
      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Composer />
        {isLoading ? (
          <ActivityIndicator style={{ marginTop: 24 }} color={colors.primary} />
        ) : posts.length === 0 ? (
          <EmptyState
            icon="users"
            description="Nenhuma publicação ainda. Seja o primeiro a compartilhar algo!"
            size="tight"
          />
        ) : (
          posts.map((post) => <PostCard key={post.id} post={post} myUserId={me?.id} />)
        )}
      </ScrollView>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { padding: 16, gap: 12, paddingBottom: Platform.OS === "web" ? 40 : 24 },
    composer: { gap: 10 },
    composerInput: {
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      minHeight: 70,
      textAlignVertical: "top",
    },
    pendingMediaWrap: { position: "relative", alignSelf: "flex-start" },
    pendingMediaPreview: { width: 160, height: 120, borderRadius: 10 },
    videoPlaceholder: { alignItems: "center", justifyContent: "center", gap: 6 },
    videoPlaceholderText: { fontSize: 11, fontFamily: "Inter_500Medium" },
    removeMediaBtn: {
      position: "absolute",
      top: -6,
      right: -6,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
    },
    composerFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    attachBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    postBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 10 },
    postBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
    postCard: { gap: 10 },
    postHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    postHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
    postHeaderActions: { flexDirection: "row", alignItems: "center", gap: 2 },
    postHeaderActionBtn: { padding: 4 },
    postAuthor: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    postMeta: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
    postContent: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
    postMedia: { width: "100%", height: 220, borderRadius: 12 },
    postActions: { flexDirection: "row", gap: 20, paddingTop: 8, borderTopWidth: 1 },
    actionBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
    actionText: { fontSize: 12, fontFamily: "Inter_500Medium" },
    commentsSection: { borderTopWidth: 1, paddingTop: 10, gap: 10 },
    commentRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    commentBubble: { flex: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
    commentHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
    commentAuthor: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    commentTime: { fontSize: 10, fontFamily: "Inter_400Regular" },
    commentContent: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 1 },
    commentMedia: { width: 220, height: 160, borderRadius: 8, marginTop: 6 },
    commentFileBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 6,
      marginTop: 6,
    },
    commentActions: { flexDirection: "column", alignItems: "center", gap: 2 },
    commentActionBtn: { padding: 4 },
    commentInputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    commentPendingMedia: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 6,
      paddingVertical: 4,
    },
    commentInput: { flex: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontFamily: "Inter_400Regular" },
    commentSendBtn: { padding: 6 },
  });
}
