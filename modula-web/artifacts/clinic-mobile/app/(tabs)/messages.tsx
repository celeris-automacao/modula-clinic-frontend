import React from "react";
import { View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator, Platform, TouchableOpacity, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  useListConversations,
  getListConversationsQueryKey,
  type Conversation,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";

function buildAvatarUri(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) return null;
  return `https://${domain}/api/storage${path}`;
}

function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default function MessagesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const {
    data: conversations = [],
    isLoading,
    isRefetching,
    refetch,
  } = useListConversations({
    query: { queryKey: getListConversationsQueryKey(), refetchInterval: 10_000 },
  });

  function openChat(conversation: Conversation) {
    router.push({
      pathname: "/chat" as any,
      params: { conversationId: String(conversation.id), counterpartName: conversation.otherParticipant.name },
    });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topInset }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Mensagens</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon="message-circle"
          title="Nenhuma conversa ainda"
          description="Você poderá conversar com sua equipe de saúde assim que um profissional iniciar um chat com você."
        />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomInset + 16, gap: 10 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.primary} />
          }
          renderItem={({ item }) => {
            const avatarUri = buildAvatarUri(item.otherParticipant.avatarUrl);
            const unread = item.unreadCount ?? 0;
            return (
              <TouchableOpacity activeOpacity={0.7} onPress={() => openChat(item)}>
                <Card compact style={styles.row}>
                  <View style={[styles.avatar, { backgroundColor: colors.secondary }]}>
                    {avatarUri ? (
                      <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
                    ) : (
                      <Text style={[styles.avatarText, { color: colors.primary }]}>
                        {initials(item.otherParticipant.name)}
                      </Text>
                    )}
                  </View>
                  <View style={styles.rowContent}>
                    <View style={styles.rowTop}>
                      <Text style={[styles.doctorName, { color: colors.foreground }]} numberOfLines={1}>
                        {item.otherParticipant.name}
                      </Text>
                      <Text style={[styles.time, { color: colors.mutedForeground }]}>
                        {timeAgo(item.lastMessageAt)}
                      </Text>
                    </View>
                    <Text style={[styles.preview, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {item.lastMessagePreview ?? "Nenhuma mensagem ainda"}
                    </Text>
                  </View>
                  {unread > 0 && (
                    <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                      <Text style={styles.badgeText}>{unread > 99 ? "99+" : unread}</Text>
                    </View>
                  )}
                  <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                </Card>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  headerTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  avatarText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  rowContent: { flex: 1, minWidth: 0, gap: 2 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  doctorName: { fontSize: 15, fontFamily: "Inter_600SemiBold", flexShrink: 1 },
  time: { fontSize: 11, fontFamily: "Inter_400Regular" },
  preview: { fontSize: 13, fontFamily: "Inter_400Regular" },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 11, fontFamily: "Inter_600SemiBold" },
});
