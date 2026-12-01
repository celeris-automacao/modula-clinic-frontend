import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useCallback, useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { GestureHandlerRootView as _GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setBaseUrl } from "@workspace/api-client-react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";
import { useWeightReminder } from "@/hooks/useWeightReminder";
import { useWaterReminder } from "@/hooks/useWaterReminder";
import { useChatEvents } from "@/hooks/useChatEvents";
import { useCommunityEvents } from "@/hooks/useCommunityEvents";
import { migrateReminderStorageShape } from "@/hooks/appointmentReminders";
import { usePushTokenRegistration } from "@/hooks/usePushToken";
import { loadNativeNotifications } from "@/hooks/nativeNotifications";

// React 19.2 tightened the JSX children/ViewProps check for gesture handler;
// cast to FC so TypeScript uses function-component rules instead.
const GestureHandlerRootView =
  _GestureHandlerRootView as unknown as React.FC<any>;

setBaseUrl(resolveApiBaseUrl());

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function NotificationHandler() {
  const { isSignedIn } = useAuth();
  const { initialize: initializeWeightReminder } = useWeightReminder();
  const { initialize: initializeWaterReminder } = useWaterReminder();
  const { register: registerPushToken } = usePushTokenRegistration();
  useChatEvents();
  useCommunityEvents();
  const isSignedInRef = useRef(isSignedIn);
  isSignedInRef.current = isSignedIn;

  const initializeReminders = useCallback(() => {
    if (!isSignedInRef.current) return;
    initializeWeightReminder();
    initializeWaterReminder();
  }, [initializeWeightReminder, initializeWaterReminder]);

  // Re-arm reminders on cold start and every time the app is foregrounded —
  // "daily-interval" (weight) reminders are single-shot local notifications
  // that only get re-anchored when the app runs, since there is no server
  // push involved (by design). Relying solely on cold start would let a
  // reminder go silent indefinitely if the user never force-quits the app.
  useEffect(() => {
    initializeReminders();
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active") initializeReminders();
    });
    return () => sub.remove();
  }, [initializeReminders]);

  useEffect(() => {
    if (isSignedIn) initializeReminders();
  }, [isSignedIn, initializeReminders]);

  // Registers this device's push token once per app session after sign-in, so
  // appointment reminders still arrive via server push if the app stays closed
  // through the local reminder's fire time (see usePushToken.ts for details).
  useEffect(() => {
    if (isSignedIn) void registerPushToken();
  }, [isSignedIn, registerPushToken]);

  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    void (async () => {
      const Notifications = await loadNativeNotifications();
      if (!Notifications) return;
      subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as Record<string, unknown>;
        if (data?.navigate === "/log-weight" || data?.navigate === "/log-water") {
          router.push(data.navigate as "/log-weight" | "/log-water");
        }
      });
    })();
    return () => subscription?.remove();
  }, []);

  return null;
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(staff-tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen
        name="log-checkin"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="log-weight"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen name="chat" options={{ headerShown: false }} />
      <Stack.Screen name="community" options={{ headerShown: false }} />
      <Stack.Screen name="calories" options={{ headerShown: false }} />
      <Stack.Screen
        name="book-appointment"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="change-password"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen name="select-clinic" options={{ headerShown: false }} />
      <Stack.Screen name="goals" options={{ headerShown: false }} />
      <Stack.Screen name="lgpd-consent" options={{ headerShown: false }} />
      <Stack.Screen name="sobre" options={{ headerShown: false }} />
      <Stack.Screen name="contracts" options={{ headerShown: false }} />
      <Stack.Screen name="contract-detail" options={{ headerShown: false }} />
      <Stack.Screen name="contract-sign" options={{ headerShown: false }} />
      <Stack.Screen
        name="questionnaire"
        options={{ headerShown: false, presentation: "modal" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // One-time storage migration run on every cold start (no-ops once the
  // legacy shape is gone) so devices with un-migrated reminder storage don't
  // carry it indefinitely just because no appointment was touched since the
  // upgrade.
  useEffect(() => {
    void migrateReminderStorageShape();
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <NotificationHandler />
                <RootLayoutNav />
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
