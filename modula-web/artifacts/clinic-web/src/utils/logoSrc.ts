const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * Resolves a clinic logo value into a renderable <img src>.
 * - Absolute URLs (legacy, pasted by admins) are returned as-is.
 * - Object storage paths (e.g. "/objects/...") are proxied through the API.
 */
export function logoSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${BASE}/api/storage${url}`;
}
