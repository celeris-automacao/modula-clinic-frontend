import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListMessages,
  useSendMessage,
  useMarkConversationRead,
  getListMessagesQueryKey,
  getListConversationsQueryKey,
  getGetUnreadMessageCountQueryKey,
  type Message,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { LogScreenHeader } from "@/components/LogScreenHeader";

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const bottomInset = Platform.OS === "web" ? 24 : insets.bottom;
  const params = useLocalSearchParams<{ conversationId: string; counterpartName?: string }>();
  const conversationId = Number(params.conversationId);
  const counterpartName = params.counterpartName ?? "Conversa";

  const [draft, setDraft] = useState("");
  const listRef = useRef<FlatList<Message>>(null);

  const { data: messages = [], isLoading } = useListMessages(conversationId, undefined, {
    query: {
      enabled: !!conversationId,
      queryKey: getListMessagesQueryKey(conversationId),
      refetchInterval: 5_000,
    },
  });

  const sendMessage = useSendMessage();
  const markRead = useMarkConversationRead();

  useEffect(() => {
    if (!conversationId) return;
    markRead.mutate(
      { conversationId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetUnreadMessageCountQueryKey() });
        },
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  function handleSend() {
    const content = draft.trim();
    if (!content || !conversationId) return;
    setDraft("");
    sendMessage.mutate(
      { conversationId, data: { content } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(conversationId) });
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
        },
      }
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LogScreenHeader title={counterpartName} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top}
      >
        <View style={{ flex: 1 }}>
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : messages.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Feather name="message-circle" size={36} color={colors.border} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                Nenhuma mensagem ainda. Diga olá!
              </Text>
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(m) => String(m.id)}
              contentContainerStyle={{ padding: 16, gap: 8 }}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
              renderItem={({ item }) => {
                const mine = item.senderRole === "patient";
                return (
                  <View style={[styles.bubbleRow, mine ? styles.rowRight : styles.rowLeft]}>
                    <View
                      style={[
                        styles.bubble,
                        mine
                          ? { backgroundColor: colors.primary, borderBottomRightRadius: 4 }
                          : { backgroundColor: colors.secondary, borderBottomLeftRadius: 4 },
                      ]}
                    >
                      <Text style={[styles.bubbleText, { color: mine ? "#fff" : colors.foreground }]}>
                        {item.content}
                      </Text>
                      <Text
                        style={[
                          styles.bubbleTime,
                          { color: mine ? "rgba(255,255,255,0.7)" : colors.mutedForeground },
                        ]}
                      >
                        {formatTime(item.createdAt)}
                      </Text>
                    </View>
                  </View>
                );
              }}
            />
          )}

          <View
            style={[
              styles.inputBar,
              { borderTopColor: colors.border, paddingBottom: bottomInset + 10 },
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Escreva uma mensagem..."
              placeholderTextColor={colors.mutedForeground}
              style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted }]}
              multiline
              maxLength={4000}
            />
            <TouchableOpacity
              onPress={handleSend}
              disabled={!draft.trim() || sendMessage.isPending}
              style={[
                styles.sendBtn,
                { backgroundColor: draft.trim() ? colors.primary : colors.border },
              ]}
              activeOpacity={0.8}
            >
              <Feather name="send" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 30 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  bubbleRow: { flexDirection: "row" },
  rowLeft: { justifyContent: "flex-start" },
  rowRight: { justifyContent: "flex-end" },
  bubble: {
    maxWidth: "78%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 4, textAlign: "right" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
