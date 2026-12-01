import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

/**
 * Resolves a clinic logo value into a fetchable image URI.
 * - Absolute URLs (legacy, pasted by admins) are returned as-is.
 * - Object storage paths (e.g. "/objects/...") are proxied through the API.
 */
export function resolveLogoUri(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${resolveApiBaseUrl()}/api/storage${url}`;
}
