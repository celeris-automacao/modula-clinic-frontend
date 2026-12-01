const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * Returns a fully-qualified src URL for media (photo/video) stored in object
 * storage. Accepts either an object-storage path (/objects/…) or a full
 * http(s) URL.
 */
export function mediaSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${BASE}/api/storage${url}`;
}
