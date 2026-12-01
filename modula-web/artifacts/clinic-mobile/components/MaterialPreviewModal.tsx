import React from "react";
import { View, Text, Modal, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Image as _Image, type ImageProps } from "expo-image";
import { WebView as _WebView, type WebViewProps } from "react-native-webview";
import { useColors } from "@/hooks/useColors";

const Image = _Image as unknown as React.FC<ImageProps>;
const WebView = _WebView as unknown as React.FC<WebViewProps>;

export type PreviewKind = "pdf" | "image";

interface MaterialPreviewModalProps {
  visible: boolean;
  title: string;
  url: string | null;
  kind: PreviewKind | null;
  onClose: () => void;
  onShare: () => void;
  onDownload: () => void;
  isSharing: boolean;
  isDownloading: boolean;
}

export function MaterialPreviewModal({
  visible,
  title,
  url,
  kind,
  onClose,
  onShare,
  onDownload,
  isSharing,
  isDownloading,
}: MaterialPreviewModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 24 : insets.top;
  const bottomInset = Platform.OS === "web" ? 24 : insets.bottom;
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    if (visible) {
      setLoading(true);
      setFailed(false);
    }
  }, [visible, url]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topInset + 12 }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7} style={styles.closeBtn} testID="close-preview">
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
            {title}
          </Text>
          <View style={{ width: 22 }} />
        </View>

        <View style={styles.content}>
          {!url || !kind ? null : failed ? (
            <View style={styles.centered}>
              <Feather name="alert-circle" size={32} color={colors.mutedForeground} />
              <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                Não foi possível pré-visualizar este arquivo.
              </Text>
            </View>
          ) : kind === "image" ? (
            <>
              <Image
                source={{ uri: url }}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                onLoadEnd={() => setLoading(false)}
                onError={() => {
                  setLoading(false);
                  setFailed(true);
                }}
                testID="preview-image"
              />
              {loading ? (
                <View style={styles.centered}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : null}
            </>
          ) : (
            <>
              <WebView
                source={{ uri: url }}
                style={{ flex: 1, backgroundColor: "transparent" }}
                onLoadEnd={() => setLoading(false)}
                onError={() => {
                  setLoading(false);
                  setFailed(true);
                }}
                testID="preview-pdf"
              />
              {loading ? (
                <View style={styles.centered}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : null}
            </>
          )}
        </View>

        <View style={[styles.actionsRow, { paddingBottom: bottomInset + 16, borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.secondary }]}
            onPress={onShare}
            disabled={isSharing || isDownloading}
            activeOpacity={0.7}
            testID="preview-share"
          >
            {isSharing ? (
              <ActivityIndicator size="small" color={colors.foreground} />
            ) : (
              <Feather name="share-2" size={16} color={colors.foreground} />
            )}
            <Text style={[styles.actionBtnText, { color: colors.foreground }]}>Compartilhar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={onDownload}
            disabled={isSharing || isDownloading}
            activeOpacity={0.7}
            testID="preview-download"
          >
            {isDownloading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="download" size={16} color="#fff" />
            )}
            <Text style={[styles.actionBtnText, { color: "#fff" }]}>Baixar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  closeBtn: { padding: 4 },
  title: { flex: 1, textAlign: "center", fontSize: 15, fontFamily: "Inter_600SemiBold", marginHorizontal: 8 },
  content: { flex: 1, position: "relative" },
  centered: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 32,
  },
  errorText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  actionBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
