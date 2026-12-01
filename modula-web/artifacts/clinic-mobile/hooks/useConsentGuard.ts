import { useEffect } from "react";
import { router } from "expo-router";
import { useGetMyConsent, getGetMyConsentQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";

/**
 * Guards the entire (tabs) group against patients who navigated here without
 * having consented (e.g. cold-start with a stored token, or a direct deep-link
 * to a tab URL).  When the server confirms hasConsent === false the patient is
 * immediately redirected to /lgpd-consent — they cannot interact with any tab.
 *
 * The query is enabled only once isSignedIn is true so it never fires on the
 * unauthenticated splash/welcome screens and never races with token restoration
 * from AsyncStorage.
 */
export function useConsentGuard() {
  const { isSignedIn } = useAuth();
  const { data, isSuccess } = useGetMyConsent({
    query: {
      enabled: isSignedIn,
      staleTime: 60_000,
      queryKey: getGetMyConsentQueryKey(),
    },
  });

  useEffect(() => {
    if (isSuccess && data?.hasConsent === false) {
      router.replace("/lgpd-consent" as any);
    }
  }, [isSuccess, data]);
}
