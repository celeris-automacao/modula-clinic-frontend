import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
  Linking,
  Alert,
  Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useListPatientMaterials, useGetMe } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import type { PatientMaterial } from "@workspace/api-client-react";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { MaterialPreviewModal, type PreviewKind } from "@/components/MaterialPreviewModal";

type MaterialType = "video" | "pdf" | "prescription" | "meal_plan" | "other";

// Guard against a storage host that accepts the connection but never
// responds (or a very slow network) so the busy spinner never spins forever.
const DOWNLOAD_TIMEOUT_MS = 30000;

const TYPE_CONFIG: Record<MaterialType, { label: string; icon: string; color: string; bg: string; darkBg: string }> = {
  video: { label: "Vídeo", icon: "play-circle", color: "#ef4444", bg: "#fef2f2", darkBg: "#3f1515" },
  pdf: { label: "PDF", icon: "file-text", color: "#3b82f6", bg: "#eff6ff", darkBg: "#0f1f3f" },
  prescription: { label: "Receita", icon: "clipboard", color: "#8b5cf6", bg: "#f5f3ff", darkBg: "#1e1530" },
  meal_plan: { label: "Cardápio", icon: "list", color: "#f59e0b", bg: "#fffbeb", darkBg: "#2d1f05" },
  other: { label: "Arquivo", icon: "paperclip", color: "#6b7280", bg: "#f9fafb", darkBg: "#1a1f27" },
};

const ROLE_LABELS: Record<string, string> = {
  profissional_saude: "Profissional de saúde",
  clinic_owner: "Gestor da clínica",
  patient: "Paciente",
};

interface SenderFolder {
  key: string;
  senderName: string | null;
  senderRole: string | null;
  materials: PatientMaterial[];
  latestAt: string;
}

function roleLabel(role: string | null | undefined) {
  if (!role) return "Equipe médica";
  return ROLE_LABELS[role] ?? role;
}

function groupBySender(materials: PatientMaterial[] | undefined): SenderFolder[] {
  if (!materials || materials.length === 0) return [];
  const map = new Map<string, SenderFolder>();
  for (const mat of materials) {
    const key = mat.senderId != null ? String(mat.senderId) : `${mat.senderName ?? "?"}-${mat.senderRole ?? "?"}`;
    const existing = map.get(key);
    if (existing) {
      existing.materials.push(mat);
    } else {
      map.set(key, {
        key,
        senderName: mat.senderName ?? null,
        senderRole: mat.senderRole ?? null,
        materials: [mat],
        latestAt: mat.createdAt,
      });
    }
  }
  // Materials arrive most-recent-first from the server, so the first item
  // per group is already the latest. Sort the folders themselves by that.
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime()
  );
}

export default function MaterialsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<SenderFolder | null>(null);
  const [busyAction, setBusyAction] = useState<{ id: number; action: "share" | "download" } | null>(
    null
  );
  const [previewMaterial, setPreviewMaterial] = useState<PatientMaterial | null>(null);

  const { data: me } = useGetMe();
  const patientId = me?.patientId ?? null;

  const { data: materials, isLoading } = useListPatientMaterials(patientId ?? 0);

  const folders = useMemo(() => groupBySender(materials), [materials]);

  // Keep the selected folder's contents in sync after refetches (e.g. pull-to-refresh).
  const activeFolder = selectedFolder
    ? folders.find((f) => f.key === selectedFolder.key) ?? null
    : null;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  function resolveMaterialUrl(mat: PatientMaterial): string | null {
    if (mat.fileUrl) {
      return `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/storage${mat.fileUrl}`;
    }
    if (mat.externalUrl) {
      return mat.externalUrl;
    }
    return null;
  }

  function previewKindFor(mat: PatientMaterial, url: string): PreviewKind | null {
    // Video and link-only materials keep opening externally; only files we
    // can render inline (PDF, common images) get the lightweight preview.
    if (!mat.fileUrl || mat.type === "video") return null;
    const cleanUrl = url.split("?")[0].toLowerCase();
    if (cleanUrl.endsWith(".pdf")) return "pdf";
    if (/\.(jpe?g|png|gif|webp|heic|bmp)$/.test(cleanUrl)) return "image";
    return null;
  }

  async function openMaterial(mat: PatientMaterial) {
    const url = resolveMaterialUrl(mat);
    if (!url) return;
    const kind = previewKindFor(mat, url);
    if (kind) {
      setPreviewMaterial(mat);
      return;
    }
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        throw new Error("Não foi possível abrir este link.");
      }
      await Linking.openURL(url);
    } catch (error) {
      // Previously this failed silently (no-op) when the URL couldn't be
      // opened or the OS rejected it — patients would just see nothing happen.
      Alert.alert(
        "Erro ao abrir material",
        error instanceof Error ? error.message : "Não foi possível abrir este material."
      );
    }
  }

  function fileNameFor(mat: PatientMaterial, url: string): string {
    const urlName = url.split("/").pop()?.split("?")[0] ?? "";
    const extMatch = urlName.match(/\.[a-zA-Z0-9]+$/);
    const ext = extMatch ? extMatch[0] : mat.type === "pdf" ? ".pdf" : mat.type === "video" ? ".mp4" : "";
    const safeTitle = mat.title.replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "material";
    return `${safeTitle}${ext}`;
  }

  async function downloadMaterialToCache(mat: PatientMaterial): Promise<string> {
    const remoteUrl = mat.fileUrl ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/storage${mat.fileUrl}` : null;
    if (!remoteUrl) {
      throw new Error("Este material não possui um arquivo para baixar");
    }
    const fileName = fileNameFor(mat, remoteUrl);
    const localUri = `${FileSystem.cacheDirectory}${fileName}`;

    // FileSystem.downloadAsync has no built-in timeout, so a slow/flaky
    // connection (or a storage host that accepts the connection but never
    // responds) would otherwise leave the caller awaiting forever and the
    // spinner spinning indefinitely. Race it against a timeout that cancels
    // the in-flight request and surfaces a clear error instead.
    const downloadResumable = FileSystem.createDownloadResumable(remoteUrl, localUri);
    let timedOut = false;
    let timeoutHandle: ReturnType<typeof setTimeout>;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        timedOut = true;
        downloadResumable.cancelAsync().catch(() => {});
        reject(
          new Error("Tempo esgotado ao baixar o arquivo. Verifique sua conexão e tente novamente.")
        );
      }, DOWNLOAD_TIMEOUT_MS);
    });

    try {
      const result = await Promise.race([downloadResumable.downloadAsync(), timeoutPromise]);
      clearTimeout(timeoutHandle!);
      if (!result) {
        throw new Error("Não foi possível baixar este arquivo. Tente novamente mais tarde.");
      }
      const { uri, status } = result;
      if (status < 200 || status >= 300) {
        // FileSystem.downloadAsync resolves (does not throw) for non-2xx HTTP
        // responses, writing the error body to disk as if it were the file.
        // Delete it so we never save/share corrupt content, then surface a clear error.
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
        throw new Error(
          "Este arquivo não está mais disponível. Peça à sua equipe médica para reenviá-lo."
        );
      }
      return uri;
    } catch (error) {
      clearTimeout(timeoutHandle!);
      if (timedOut) {
        // The cancelled download may still have written a partial file; clean it up
        // so a later retry doesn't accidentally pick up truncated bytes.
        await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
      }
      throw error;
    }
  }

  async function shareMaterial(mat: PatientMaterial) {
    setBusyAction({ id: mat.id, action: "share" });
    try {
      if (!mat.fileUrl && mat.externalUrl) {
        const supported = await Linking.canOpenURL(mat.externalUrl);
        if (!supported) throw new Error("Não foi possível abrir o link");
        await Share.share({ message: mat.externalUrl, url: mat.externalUrl, title: mat.title });
        return;
      }
      const localUri = await downloadMaterialToCache(mat);
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert("Indisponível", "O compartilhamento não está disponível neste dispositivo.");
        return;
      }
      await Sharing.shareAsync(localUri, { dialogTitle: mat.title });
    } catch (error) {
      Alert.alert(
        "Erro ao compartilhar",
        error instanceof Error ? error.message : "Não foi possível compartilhar este material."
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function downloadMaterial(mat: PatientMaterial) {
    if (!mat.fileUrl) {
      // Link-only materials have nothing to save locally.
      return;
    }
    setBusyAction({ id: mat.id, action: "download" });
    try {
      const localUri = await downloadMaterialToCache(mat);
      const type = (mat.type ?? "other") as MaterialType;
      const isMediaAsset = type === "video";

      if (isMediaAsset && Platform.OS !== "web") {
        const MediaLibrary = await import("expo-media-library");
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Permissão necessária",
            "Precisamos de permissão para salvar o arquivo na sua galeria."
          );
          return;
        }
        await MediaLibrary.saveToLibraryAsync(localUri);
        Alert.alert("Salvo", "Arquivo salvo na galeria do dispositivo.");
        return;
      }

      if (Platform.OS === "android") {
        const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permissions.granted) {
          // Fall back to the native share sheet so the user can still choose where to save.
          const canShare = await Sharing.isAvailableAsync();
          if (canShare) await Sharing.shareAsync(localUri, { dialogTitle: mat.title });
          return;
        }
        const fileName = fileNameFor(mat, localUri);
        const base64 = await FileSystem.readAsStringAsync(localUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          fileName,
          mimeTypeFor(fileName)
        );
        await FileSystem.writeAsStringAsync(destUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        Alert.alert("Salvo", "Arquivo salvo na pasta selecionada.");
        return;
      }

      // iOS has no public "Downloads" folder; hand off to the share sheet so the
      // user can pick "Save to Files" or another destination.
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(localUri, { dialogTitle: mat.title });
      } else {
        Alert.alert("Indisponível", "Não foi possível salvar este arquivo neste dispositivo.");
      }
    } catch (error) {
      Alert.alert(
        "Erro ao baixar",
        error instanceof Error ? error.message : "Não foi possível baixar este material."
      );
    } finally {
      setBusyAction(null);
    }
  }

  const isDark = colors.background === "#0f1a12" || colors.background === "#0d1117";
  const s = styles(colors);

  const renderMaterialItem = useCallback(
    ({ item }: { item: PatientMaterial }) => {
      const type = (item.type ?? "other") as MaterialType;
      const cfg = TYPE_CONFIG[type];
      const iconBg = isDark ? cfg.darkBg : cfg.bg;
      const hasFile = !!item.fileUrl;
      const isSharing = busyAction?.id === item.id && busyAction.action === "share";
      const isDownloading = busyAction?.id === item.id && busyAction.action === "download";
      const actionsDisabled = busyAction != null && busyAction.id !== item.id;
      const url = resolveMaterialUrl(item);
      const isPreviewable = url ? previewKindFor(item, url) != null : false;

      return (
        <Card style={s.card} compact>
          <TouchableOpacity
            onPress={() => openMaterial(item)}
            activeOpacity={0.7}
            style={{ flexDirection: "row", gap: 12, flex: 1 }}
            testID={`open-material-${item.id}`}
          >
            <View style={[s.iconBox, { backgroundColor: iconBg }]}>
              <Feather name={cfg.icon as any} size={22} color={cfg.color} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={s.cardTop}>
                <View style={[s.typeBadge, { backgroundColor: iconBg }]}>
                  <Text style={[s.typeBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                </View>
                {isPreviewable ? (
                  <View style={s.previewHint}>
                    <Feather name="eye" size={12} color={colors.primary} />
                    <Text style={[s.previewHintText, { color: colors.primary }]}>Visualizar</Text>
                  </View>
                ) : (
                  <Feather name="external-link" size={14} color={colors.mutedForeground} />
                )}
              </View>
              <Text style={[s.cardTitle, { color: colors.foreground }]} numberOfLines={2}>
                {item.title}
              </Text>
              {item.description ? (
                <Text style={[s.cardDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
              <Text style={[s.cardMeta, { color: colors.mutedForeground }]}>
                {formatDate(item.createdAt)}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={s.actionsRow}>
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: isDark ? "#1a1f27" : "#f3f4f6" }]}
              onPress={() => shareMaterial(item)}
              disabled={actionsDisabled || isSharing}
              activeOpacity={0.7}
              testID={`share-material-${item.id}`}
            >
              {isSharing ? (
                <ActivityIndicator size="small" color={colors.foreground} />
              ) : (
                <Feather name="share-2" size={16} color={colors.foreground} />
              )}
              <Text style={[s.actionBtnText, { color: colors.foreground }]}>Compartilhar</Text>
            </TouchableOpacity>

            {hasFile ? (
              <TouchableOpacity
                style={[s.actionBtn, { backgroundColor: isDark ? "#1a1f27" : "#f3f4f6" }]}
                onPress={() => downloadMaterial(item)}
                disabled={actionsDisabled || isDownloading}
                activeOpacity={0.7}
                testID={`download-material-${item.id}`}
              >
                {isDownloading ? (
                  <ActivityIndicator size="small" color={colors.foreground} />
                ) : (
                  <Feather name="download" size={16} color={colors.foreground} />
                )}
                <Text style={[s.actionBtnText, { color: colors.foreground }]}>Baixar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </Card>
      );
    },
    [colors, isDark, busyAction]
  );

  const renderFolderItem = useCallback(
    ({ item }: { item: SenderFolder }) => {
      const count = item.materials.length;
      return (
        <TouchableOpacity onPress={() => setSelectedFolder(item)} activeOpacity={0.7}>
          <Card style={s.card} compact>
            <View style={[s.iconBox, { backgroundColor: isDark ? "#1a1f27" : "#f0fdf4" }]}>
              <Feather name="folder" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: colors.foreground }]} numberOfLines={1}>
                {item.senderName ?? "Equipe médica"}
              </Text>
              <Text style={[s.cardDesc, { color: colors.mutedForeground }]} numberOfLines={1}>
                {roleLabel(item.senderRole)}
              </Text>
              <Text style={[s.cardMeta, { color: colors.mutedForeground }]}>
                {count} {count === 1 ? "item" : "itens"} · atualizado em {formatDate(item.latestAt)}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </Card>
        </TouchableOpacity>
      );
    },
    [colors, isDark]
  );

  const showingFolder = !!activeFolder;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[s.header, { paddingTop: topInset + 16 }]}>
        {showingFolder ? (
          <TouchableOpacity
            style={s.backRow}
            onPress={() => setSelectedFolder(null)}
            activeOpacity={0.7}
          >
            <Feather name="chevron-left" size={20} color={colors.foreground} />
            <View>
              <Text style={s.title}>{activeFolder!.senderName ?? "Equipe médica"}</Text>
              <Text style={[s.sub, { color: colors.mutedForeground }]}>
                {roleLabel(activeFolder!.senderRole)}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <>
            <Text style={s.title}>Materiais</Text>
            <Text style={[s.sub, { color: colors.mutedForeground }]}>
              Enviados pela sua equipe médica
            </Text>
          </>
        )}
      </View>

      {isLoading ? (
        <View style={s.loadingContainer}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : showingFolder ? (
        <FlatList
          data={activeFolder!.materials}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderMaterialItem}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: bottomInset + 100,
            gap: 10,
          }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <FlatList
          data={folders}
          keyExtractor={(item) => item.key}
          renderItem={renderFolderItem}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: bottomInset + 100,
            gap: 10,
            ...(folders.length === 0 ? { flex: 1 } : {}),
          }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="inbox"
              title="Nenhum material ainda"
              description="Quando sua equipe médica enviar vídeos, PDFs ou receitas, eles aparecerão aqui."
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {previewMaterial ? (
        <MaterialPreviewModal
          visible={!!previewMaterial}
          title={previewMaterial.title}
          url={resolveMaterialUrl(previewMaterial)}
          kind={previewKindFor(previewMaterial, resolveMaterialUrl(previewMaterial) ?? "")}
          onClose={() => setPreviewMaterial(null)}
          onShare={() => shareMaterial(previewMaterial)}
          onDownload={() => downloadMaterial(previewMaterial)}
          isSharing={busyAction?.id === previewMaterial.id && busyAction.action === "share"}
          isDownloading={busyAction?.id === previewMaterial.id && busyAction.action === "download"}
        />
      ) : null}
    </View>
  );
}

function mimeTypeFor(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "pdf":
      return "application/pdf";
    case "mp4":
      return "video/mp4";
    case "mov":
      return "video/quicktime";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "doc":
      return "application/msword";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    default:
      return "application/octet-stream";
  }
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
    header: { paddingHorizontal: 20, paddingBottom: 16 },
    backRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },
    sub: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 2 },
    card: {
      flexDirection: "column",
      alignItems: "stretch",
      gap: 10,
    },
    actionsRow: {
      flexDirection: "row",
      gap: 8,
    },
    actionBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 8,
      borderRadius: 10,
    },
    actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    iconBox: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    typeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    typeBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
    previewHint: { flexDirection: "row", alignItems: "center", gap: 4 },
    previewHintText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
    cardTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", lineHeight: 20, marginBottom: 3 },
    cardDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 16, marginBottom: 6 },
    cardMeta: { fontSize: 11, fontFamily: "Inter_400Regular" },
  });
}
