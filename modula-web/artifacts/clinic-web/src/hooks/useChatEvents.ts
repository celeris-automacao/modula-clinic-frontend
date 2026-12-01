import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListConversationsQueryKey,
  getListMessagesQueryKey,
  getGetUnreadMessageCountQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ChatEvent = { type: "message" | "read"; conversationId: number };

/**
 * Subscribes to the server-sent events chat stream so new messages and read
 * receipts show up without waiting for the next poll tick. On any event we
 * simply invalidate the affected queries — React Query re-fetches from the
 * REST endpoints, so we never have to hand-reconstruct server state from the
 * event payload.
 */
export function useChatEvents() {
  const { token, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!isSignedIn || !token) return;

    const url = `${BASE}/api/conversations/stream?token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);
    sourceRef.current = source;

    source.onmessage = (event) => {
      let parsed: ChatEvent;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetUnreadMessageCountQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(parsed.conversationId) });
    };

    // Errors are typically transient network blips; the browser's EventSource
    // auto-reconnects on its own, so we don't need custom retry logic here.
    source.onerror = () => {};

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [isSignedIn, token, queryClient]);
}
