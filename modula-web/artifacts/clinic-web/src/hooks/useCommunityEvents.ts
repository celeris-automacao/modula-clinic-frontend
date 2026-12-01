import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListCommunityPostsQueryKey,
  getListCommunityCommentsQueryKey,
  useGetCommunityNotificationPreferences,
  getGetCommunityNotificationPreferencesQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type CommunityEvent =
  | { type: "post" }
  | { type: "post-deleted"; postId: number }
  | { type: "like"; postId: number }
  | { type: "comment"; postId: number }
  | { type: "comment-deleted"; postId: number };

/**
 * Subscribes to the server-sent events community stream so new posts,
 * likes, and comments show up without waiting for a poll tick. On any
 * event we simply invalidate the affected queries — React Query re-fetches
 * from the REST endpoints, so we never hand-reconstruct server state from
 * the event payload.
 *
 * If the user has muted community notifications the SSE connection is
 * intentionally skipped — the feed stays accessible via the 30-second
 * polling interval that the page sets up independently.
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

    const url = `${BASE}/api/community/stream?token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);
    sourceRef.current = source;

    source.onmessage = (event) => {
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
    };

    source.onerror = () => {};

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [isSignedIn, token, muted, queryClient]);
}
