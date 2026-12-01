/**
 * Single source of truth for the mobile app's API base URL.
 *
 * For Expo Go on a physical device, `EXPO_PUBLIC_API_URL` must point to the
 * notebook's LAN IPv4, e.g. `http://192.168.0.10:5000`.
 *
 * `EXPO_PUBLIC_*` variables are embedded in the client bundle, so this helper
 * must never be used for secrets.
 */
export function resolveApiBaseUrl(): string {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (apiUrl) {
    return apiUrl.replace(/\/$/, "");
  }

  if (process.env.EXPO_PUBLIC_DOMAIN) {
    return `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
  }

  return "";
}
