import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import EventSource from "react-native-sse";
import {
  getListConversationsQueryKey,
  getListMessagesQueryKey,
  getGetUnreadMessageCountQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

type ChatEvent = { type: "message" | "read"; conversationId: number };

/**
 * Subscribes to the server-sent events chat stream so new messages and read
 * receipts show up without waiting for the next poll tick. On any event we
 * simply invalidate the affected queries — React Query re-fetches from the
 * REST endpoints, so we never have to hand-reconstruct server state from the
 * event payload.
 *
 * Uses `react-native-sse` (pure JS, built on XMLHttpRequest) instead of the
 * browser `EventSource` global, which does not exist in React Native.
 */
export function useChatEvents() {
  const { token, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!isSignedIn || !token) return;

    const baseUrl = resolveApiBaseUrl();
    if (!baseUrl) return;

    const url = `${baseUrl}/api/conversations/stream?token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);
    sourceRef.current = source;

    source.addEventListener("message", (event) => {
      if (!event.data) return;
      let parsed: ChatEvent;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetUnreadMessageCountQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(parsed.conversationId) });
    });

    // Transient network blips are expected (backgrounding, connectivity
    // changes); react-native-sse auto-reconnects, so no custom retry needed.
    source.addEventListener("error", () => {});

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [isSignedIn, token, queryClient]);
}
