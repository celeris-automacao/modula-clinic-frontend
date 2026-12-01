import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

/**
 * Resolves a patient/doctor avatar value into a fetchable image URI.
 * - Absolute URLs are returned as-is.
 * - Object storage paths (e.g. "/objects/...") are proxied through the API.
 *
 * Cache-busting note: the server issues a brand-new random `objectPath` for
 * every upload (see `POST /api/storage/uploads/request-url`), so the
 * resolved URI already changes on every avatar change — no extra query
 * param is needed here as long as callers always read the latest
 * `avatarUrl` from a freshly-invalidated query instead of a stale value.
 */
export function resolveAvatarUri(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${resolveApiBaseUrl()}/api/storage${url}`;
}
