import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

/**
 * Resolves a community post/comment media value into a fetchable URI.
 * - Absolute URLs are returned as-is.
 * - Object storage paths (e.g. "/objects/...") are proxied through the API.
 */
export function resolveMediaUri(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${resolveApiBaseUrl()}/api/storage${url}`;
}
