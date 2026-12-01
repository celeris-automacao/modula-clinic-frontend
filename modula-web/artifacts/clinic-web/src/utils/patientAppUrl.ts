/**
 * Resolves the URL of the patient (mobile) app for the current environment.
 *
 * - In development, the Expo app is served on its own dev domain (router = "expo-domain"),
 *   exposed to the client bundle via VITE_EXPO_DEV_DOMAIN (set from REPLIT_EXPO_DEV_DOMAIN
 *   in vite.config.ts).
 * - In production, the Expo static build is served through the shared proxy under the
 *   /clinic-mobile/ path on the same domain, so a relative path works and never hardcodes
 *   a preview domain.
 */
export function getPatientAppUrl(): string {
  const expoDevDomain = import.meta.env.VITE_EXPO_DEV_DOMAIN;
  if (expoDevDomain) {
    return `https://${expoDevDomain}/`;
  }
  return "/clinic-mobile/";
}
