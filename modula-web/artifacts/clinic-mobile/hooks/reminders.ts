import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Linking, Platform } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUpdateMyReminderSettings } from "@workspace/api-client-react";
import { loadNativeNotifications, supportsNativeNotifications } from "@/hooks/nativeNotifications";

export const REMINDERS_CHANNEL_ID = "reminders";

let remindersChannelReady: Promise<void> | null = null;
let handlerConfigured = false;

async function getNotifications() {
  const Notifications = await loadNativeNotifications();
  if (!Notifications) return null;
  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerConfigured = true;
  }
  return Notifications;
}

export async function ensureRemindersChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  const Notifications = await getNotifications();
  if (!Notifications) return;
  if (!remindersChannelReady) {
    remindersChannelReady = Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
      name: "Lembretes",
      description: "Lembretes de água e pesagem",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      sound: "default",
      enableVibrate: true,
      lightColor: "#22C55E",
    }).then(() => undefined);
  }
  await remindersChannelReady;
}

interface PermissionResult {
  granted: boolean;
  canAskAgain: boolean;
}

export async function requestReminderPermission(): Promise<PermissionResult> {
  if (Platform.OS === "web") return { granted: false, canAskAgain: false };
  if (!supportsNativeNotifications()) return { granted: false, canAskAgain: false };
  const Notifications = await getNotifications();
  if (!Notifications) return { granted: false, canAskAgain: false };
  await ensureRemindersChannel();
  const existing = (await Notifications.getPermissionsAsync()) as {
    granted: boolean;
    canAskAgain: boolean;
  };
  if (existing.granted) return { granted: true, canAskAgain: true };
  if (!existing.canAskAgain) return { granted: false, canAskAgain: false };
  const result = (await Notifications.requestPermissionsAsync()) as {
    granted: boolean;
    canAskAgain: boolean;
  };
  return { granted: result.granted, canAskAgain: result.canAskAgain };
}

function showPermissionDeniedAlert(canAskAgain: boolean) {
  if (Platform.OS === "web") return;
  if (canAskAgain) {
    Alert.alert(
      "Permissão de notificação necessária",
      "Para receber lembretes, permita notificações quando o sistema solicitar.",
      [{ text: "Entendi" }],
    );
    return;
  }
  Alert.alert(
    "Notificações bloqueadas",
    "As notificações deste app estão desativadas nas configurações do sistema. Ative-as para receber lembretes.",
    [
      { text: "Agora não", style: "cancel" },
      { text: "Abrir configurações", onPress: () => Linking.openSettings() },
    ],
  );
}

export interface FrequencyOption {
  value: number;
  label: string;
}

export interface ReminderConfig {
  key: string;
  title: string;
  body: string;
  navigateTo: string;
  mode: "hourly" | "daily-interval";
  frequencyOptions: FrequencyOption[];
  defaultFrequency: number;
  defaultHour: number;
  defaultMinute: number;
  defaultEnabled?: boolean;
  syncField?: "water" | "weight";
}

export interface ReminderState {
  enabled: boolean | null;
  hour: number;
  minute: number;
  frequency: number;
  frequencyOptions: FrequencyOption[];
  loading: boolean;
  permissionBlocked: boolean;
  initialize: () => Promise<void>;
  toggle: (value: boolean) => Promise<void>;
  setTime: (hour: number, minute: number) => Promise<void>;
  setFrequency: (frequency: number) => Promise<void>;
}

export function createReminderHook(config: ReminderConfig) {
  const { key, title, body, navigateTo, mode, frequencyOptions, defaultHour, defaultMinute } = config;
  const defaultEnabled = config.defaultEnabled ?? true;
  const defaultFrequency = config.defaultFrequency;

  const ENABLED_KEY = `${key}Enabled`;
  const HOUR_KEY = `${key}Hour`;
  const MINUTE_KEY = `${key}Minute`;
  const FREQUENCY_KEY = `${key}Frequency`;
  const NOTIFICATION_IDS_KEY = `${key}NotificationIds`;
  const ANCHOR_KEY = `${key}Anchor`;

  async function cancelExisting() {
    const Notifications = await getNotifications();
    if (!Notifications) return;
    const raw = await AsyncStorage.getItem(NOTIFICATION_IDS_KEY);
    if (raw) {
      let ids: string[] = [];
      try {
        ids = JSON.parse(raw);
      } catch {
        ids = [raw];
      }
      await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => null)));
      await AsyncStorage.removeItem(NOTIFICATION_IDS_KEY);
    }
  }

  async function scheduleOne(trigger: {
    type: "daily" | "date";
    hour?: number;
    minute?: number;
    date?: Date;
  }) {
    const Notifications = await getNotifications();
    if (!Notifications) return null;
    return Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { navigate: navigateTo },
        sound: true,
        ...(Platform.OS === "android" ? { channelId: REMINDERS_CHANNEL_ID } : {}),
      },
      trigger:
        trigger.type === "daily"
          ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: trigger.hour!, minute: trigger.minute! }
          : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger.date! },
    });
  }

  async function scheduleHourly(hour: number, minute: number, frequencyHours: number) {
    if (Platform.OS === "web") return;
    await ensureRemindersChannel();
    await cancelExisting();

    const slots: { hour: number; minute: number }[] = [];
    const stepMinutes = Math.max(1, frequencyHours) * 60;
    let totalMinutes = hour * 60 + minute;
    const dayEnd = 24 * 60;
    while (totalMinutes < dayEnd) {
      slots.push({ hour: Math.floor(totalMinutes / 60), minute: totalMinutes % 60 });
      totalMinutes += stepMinutes;
    }
    if (slots.length === 0) slots.push({ hour, minute });

    const ids = await Promise.all(
      slots.map((slot) => scheduleOne({ type: "daily", hour: slot.hour, minute: slot.minute })),
    );
    await AsyncStorage.setItem(NOTIFICATION_IDS_KEY, JSON.stringify(ids.filter((id): id is string => !!id)));
  }

  function nextOccurrence(hour: number, minute: number, from: Date): Date {
    const next = new Date(from);
    next.setHours(hour, minute, 0, 0);
    if (next.getTime() <= from.getTime()) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  }

  async function scheduleDailyInterval(
    hour: number,
    minute: number,
    frequencyDays: number,
    opts: { forceReset: boolean },
  ) {
    if (Platform.OS === "web") return;
    await ensureRemindersChannel();

    const now = new Date();
    let anchor: Date | null = null;

    if (!opts.forceReset) {
      const storedAnchor = await AsyncStorage.getItem(ANCHOR_KEY);
      if (storedAnchor) {
        anchor = new Date(storedAnchor);
        while (anchor.getTime() <= now.getTime()) {
          anchor.setDate(anchor.getDate() + frequencyDays);
        }
      }
    }

    if (!anchor) {
      anchor = nextOccurrence(hour, minute, now);
    }

    await cancelExisting();
    const id = await scheduleOne({ type: "date", date: anchor });
    await AsyncStorage.setItem(NOTIFICATION_IDS_KEY, JSON.stringify(id ? [id] : []));
    await AsyncStorage.setItem(ANCHOR_KEY, anchor.toISOString());
  }

  async function schedule(hour: number, minute: number, frequency: number, opts: { forceReset: boolean }) {
    if (mode === "hourly") {
      await scheduleHourly(hour, minute, frequency);
    } else {
      await scheduleDailyInterval(hour, minute, frequency, opts);
    }
  }

  async function refreshDailyIntervalIfNeeded(hour: number, minute: number, frequency: number) {
    if (mode !== "daily-interval" || Platform.OS === "web") return;
    const Notifications = await getNotifications();
    if (!Notifications) return;
    const raw = await AsyncStorage.getItem(NOTIFICATION_IDS_KEY);
    if (!raw) {
      await scheduleDailyInterval(hour, minute, frequency, { forceReset: false });
      return;
    }
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    let ids: string[] = [];
    try {
      ids = JSON.parse(raw);
    } catch {
      ids = [raw];
    }
    const stillPending = ids.some((id) => scheduled.some((s) => s.identifier === id));
    if (!stillPending) {
      await scheduleDailyInterval(hour, minute, frequency, { forceReset: false });
    }
  }

  async function readPrefs() {
    const [enabledVal, hourVal, minuteVal, frequencyVal] = await Promise.all([
      AsyncStorage.getItem(ENABLED_KEY),
      AsyncStorage.getItem(HOUR_KEY),
      AsyncStorage.getItem(MINUTE_KEY),
      AsyncStorage.getItem(FREQUENCY_KEY),
    ]);
    return {
      enabled: enabledVal === null ? defaultEnabled : enabledVal === "true",
      hour: hourVal === null ? defaultHour : parseInt(hourVal, 10),
      minute: minuteVal === null ? defaultMinute : parseInt(minuteVal, 10),
      frequency: frequencyVal === null ? defaultFrequency : parseInt(frequencyVal, 10),
    };
  }

  return function useReminder(): ReminderState {
    const [enabled, setEnabled] = useState<boolean | null>(null);
    const [hour, setHour] = useState(defaultHour);
    const [minute, setMinute] = useState(defaultMinute);
    const [frequency, setFrequencyState] = useState(defaultFrequency);
    const [loading, setLoading] = useState(true);
    const [permissionBlocked, setPermissionBlocked] = useState(false);

    const { mutate: syncReminderSettings } = useUpdateMyReminderSettings();
    const syncRef = useRef(syncReminderSettings);
    syncRef.current = syncReminderSettings;

    const syncToServer = useCallback(
      (next: { enabled: boolean; hour: number; minute: number; frequency: number }) => {
        if (!config.syncField) return;
        syncRef.current({ data: { [config.syncField]: next } });
      },
      [],
    );

    useEffect(() => {
      let cancelled = false;
      (async () => {
        const prefs = await readPrefs();
        if (cancelled) return;
        setEnabled(prefs.enabled);
        setHour(prefs.hour);
        setMinute(prefs.minute);
        setFrequencyState(prefs.frequency);
        setLoading(false);
        if (prefs.enabled && Platform.OS !== "web" && !supportsNativeNotifications()) {
          setPermissionBlocked(true);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []);

    const initialize = useCallback(async () => {
      if (Platform.OS === "web") return;
      const prefs = await readPrefs();
      if (!prefs.enabled) return;
      const { granted, canAskAgain } = await requestReminderPermission();
      if (!granted) {
        await AsyncStorage.setItem(ENABLED_KEY, "false");
        setEnabled(false);
        setPermissionBlocked(true);
        showPermissionDeniedAlert(canAskAgain);
        return;
      }

      setPermissionBlocked(false);
      if (mode === "daily-interval") {
        await refreshDailyIntervalIfNeeded(prefs.hour, prefs.minute, prefs.frequency);
      } else {
        await schedule(prefs.hour, prefs.minute, prefs.frequency, { forceReset: false });
      }
      await AsyncStorage.setItem(ENABLED_KEY, "true");
      setEnabled(true);
    }, []);

    const toggle = useCallback(
      async (value: boolean) => {
        if (value) {
          const { granted, canAskAgain } = await requestReminderPermission();
          if (granted) {
            setPermissionBlocked(false);
            setEnabled(true);
            await AsyncStorage.setItem(ENABLED_KEY, "true");
            const prefs = await readPrefs();
            await schedule(prefs.hour, prefs.minute, prefs.frequency, { forceReset: true });
            syncToServer({ enabled: true, hour: prefs.hour, minute: prefs.minute, frequency: prefs.frequency });
          } else {
            setEnabled(false);
            setPermissionBlocked(true);
            await AsyncStorage.setItem(ENABLED_KEY, "false");
            showPermissionDeniedAlert(canAskAgain);
            const prefs = await readPrefs();
            syncToServer({ enabled: false, hour: prefs.hour, minute: prefs.minute, frequency: prefs.frequency });
          }
        } else {
          setEnabled(false);
          setPermissionBlocked(false);
          await AsyncStorage.setItem(ENABLED_KEY, "false");
          await cancelExisting();
          await AsyncStorage.removeItem(ANCHOR_KEY);
          const prefs = await readPrefs();
          syncToServer({ enabled: false, hour: prefs.hour, minute: prefs.minute, frequency: prefs.frequency });
        }
      },
      [syncToServer],
    );

    const setTime = useCallback(async (newHour: number, newMinute: number) => {
      setHour(newHour);
      setMinute(newMinute);
      await AsyncStorage.setItem(HOUR_KEY, String(newHour));
      await AsyncStorage.setItem(MINUTE_KEY, String(newMinute));
      const isEnabledVal = await AsyncStorage.getItem(ENABLED_KEY);
      const currentlyEnabled = isEnabledVal === null ? defaultEnabled : isEnabledVal === "true";
      if (currentlyEnabled) {
        const { granted } = await requestReminderPermission();
        if (granted) {
          setPermissionBlocked(false);
          const prefs = await readPrefs();
          await schedule(newHour, newMinute, prefs.frequency, { forceReset: true });
        } else {
          setPermissionBlocked(true);
        }
      }
      const prefs = await readPrefs();
      syncToServer({ enabled: currentlyEnabled, hour: newHour, minute: newMinute, frequency: prefs.frequency });
    }, [syncToServer]);

    const setFrequency = useCallback(async (newFrequency: number) => {
      setFrequencyState(newFrequency);
      await AsyncStorage.setItem(FREQUENCY_KEY, String(newFrequency));
      const isEnabledVal = await AsyncStorage.getItem(ENABLED_KEY);
      const currentlyEnabled = isEnabledVal === null ? defaultEnabled : isEnabledVal === "true";
      if (currentlyEnabled) {
        const { granted } = await requestReminderPermission();
        if (granted) {
          setPermissionBlocked(false);
          const prefs = await readPrefs();
          await schedule(prefs.hour, prefs.minute, newFrequency, { forceReset: true });
        } else {
          setPermissionBlocked(true);
        }
      }
      const prefs = await readPrefs();
      syncToServer({ enabled: currentlyEnabled, hour: prefs.hour, minute: prefs.minute, frequency: newFrequency });
    }, [syncToServer]);

    return {
      enabled,
      hour,
      minute,
      frequency,
      frequencyOptions,
      loading,
      permissionBlocked,
      initialize,
      toggle,
      setTime,
      setFrequency,
    };
  };
}
