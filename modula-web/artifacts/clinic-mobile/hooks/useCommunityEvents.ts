import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import EventSource from "react-native-sse";
import {
  getListCommunityPostsQueryKey,
  getListCommunityCommentsQueryKey,
  useGetCommunityNotificationPreferences,
  getGetCommunityNotificationPreferencesQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

type CommunityEvent =
  | { type: "post" }
  | { type: "post-deleted"; postId: number }
  | { type: "like"; postId: number }
  | { type: "comment"; postId: number }
  | { type: "comment-deleted"; postId: number };

/**
 * Subscribes to the server-sent events community stream so new posts,
 * likes, and comments show up without waiting for the next poll tick.
 * Mirrors `useChatEvents` — uses `react-native-sse` since the browser
 * `EventSource` global does not exist in React Native.
 *
 * If the user has muted community notifications the SSE connection is
 * intentionally skipped — the feed remains accessible via 30-second polling.
 */
export function useCommunityEvents() {
  const { token, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const sourceRef = useRef<EventSource | null>(null);

  const { data: prefs } = useGetCommunityNotificationPreferences({
    query: { queryKey: getGetCommunityNotificationPreferencesQueryKey(), enabled: isSignedIn, staleTime: 60_000 },
  });
  const muted = prefs?.muted ?? false;

  useEffect(() => {
    if (!isSignedIn || !token || muted) return;

    const baseUrl = resolveApiBaseUrl();
    if (!baseUrl) return;

    const url = `${baseUrl}/api/community/stream?token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);
    sourceRef.current = source;

    source.addEventListener("message", (event) => {
      if (!event.data) return;
      let parsed: CommunityEvent;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }
      queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
      if ("postId" in parsed) {
        queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(parsed.postId) });
      }
    });

    source.addEventListener("error", () => {});

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [isSignedIn, token, muted, queryClient]);
}
