import { useCallback, useRef } from "react";
import { Platform } from "react-native";
import { useUpdateMyPushToken } from "@workspace/api-client-react";
import { ensureRemindersChannel, requestReminderPermission } from "./reminders";
import { loadNativeNotifications, supportsNativeNotifications } from "@/hooks/nativeNotifications";

/**
 * Registers this device's Expo push token with the server, so appointment
 * reminders can still be delivered via server-side push (see
 * appointmentReminderJob.ts on the API) even if the app has been closed for
 * a long time and its locally-scheduled notification was lost (OS restart,
 * reinstall, or the reminder window passing before the app was ever reopened
 * again to re-sync it).
 *
 * No-ops (skips silently) when running on web, or when the project has no
 * EAS project id configured yet — remote push requires one. Local reminders
 * (scheduleAppointmentReminder) keep working regardless.
 */
export function usePushTokenRegistration() {
  const { mutate: updatePushToken } = useUpdateMyPushToken();
  const attemptedRef = useRef(false);

  const register = useCallback(async () => {
    if (Platform.OS === "web") return;
    if (!supportsNativeNotifications()) return;
    if (attemptedRef.current) return;
    attemptedRef.current = true;

    try {
      const Notifications = await loadNativeNotifications();
      if (!Notifications) return;
      const projectId =
        (await import("expo-constants")).default.expoConfig?.extra?.eas?.projectId ??
        (await import("expo-constants")).default.easConfig?.projectId;
      if (!projectId) return;

      const { granted } = await requestReminderPermission();
      if (!granted) return;

      await ensureRemindersChannel();
      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
      if (!token) return;

      updatePushToken({ data: { pushToken: token } });
    } catch {
      // Best-effort: remote push registration failing should never block app usage
      // (e.g. missing EAS project id, no network, simulator without push support).
    }
  }, [updatePushToken]);

  const clear = useCallback(() => {
    if (Platform.OS === "web") return;
    updatePushToken({ data: { pushToken: null } });
  }, [updatePushToken]);

  return { register, clear };
}
