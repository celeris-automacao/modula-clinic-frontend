import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type { Appointment } from "@workspace/api-client-react";
import { REMINDERS_CHANNEL_ID, ensureRemindersChannel, requestReminderPermission } from "./reminders";
import { loadNativeNotifications, supportsNativeNotifications } from "@/hooks/nativeNotifications";

const REMINDER_IDS_KEY = "appointmentReminderNotificationIds";
const LEAD_HOURS_KEY = "appointmentReminderLeadHours";

async function getNotifications() {
  if (!supportsNativeNotifications()) return null;
  return loadNativeNotifications();
}

export interface LeadHoursOption {
  value: number;
  label: string;
}

/** Available lead-time choices patients can pick from, in hours before the appointment. */
export const APPOINTMENT_REMINDER_LEAD_OPTIONS: LeadHoursOption[] = [
  { value: 1, label: "1 hora antes" },
  { value: 2, label: "2 horas antes" },
  { value: 3, label: "3 horas antes" },
  { value: 6, label: "6 horas antes" },
  { value: 12, label: "12 horas antes" },
  { value: 24, label: "24 horas antes" },
  { value: 48, label: "2 dias antes" },
];

/** Default lead time(s), used until the patient customizes their preference. */
export const DEFAULT_APPOINTMENT_REMINDER_LEAD_HOURS: number[] = [24];

/** @deprecated kept for backwards compatibility; use `getAppointmentReminderLeadHours` instead. */
export const APPOINTMENT_REMINDER_LEAD_HOURS = 24;

/** Reads the patient's configured reminder lead time(s), in hours before the appointment. Falls back to the default when unset or invalid. */
export async function getAppointmentReminderLeadHours(): Promise<number[]> {
  const raw = await AsyncStorage.getItem(LEAD_HOURS_KEY);
  if (!raw) return DEFAULT_APPOINTMENT_REMINDER_LEAD_HOURS;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed.every((n) => typeof n === "number" && n > 0)) {
      return parsed;
    }
  } catch {
    // fall through to default
  }
  return DEFAULT_APPOINTMENT_REMINDER_LEAD_HOURS;
}

/** Persists the patient's chosen reminder lead time(s). Ignores empty/invalid selections by falling back to the default. */
export async function setAppointmentReminderLeadHours(hours: number[]): Promise<void> {
  const sanitized = Array.from(new Set(hours.filter((h) => Number.isFinite(h) && h > 0)));
  await AsyncStorage.setItem(
    LEAD_HOURS_KEY,
    JSON.stringify(sanitized.length > 0 ? sanitized : DEFAULT_APPOINTMENT_REMINDER_LEAD_HOURS),
  );
}

/** appointmentId -> { leadHours -> scheduled notification id } */
type ReminderMap = Record<string, Record<string, string>>;
type ReminderAppointment = Pick<Appointment, "id" | "date" | "startTime" | "status" | "doctorName">;

async function readReminderMap(): Promise<ReminderMap> {
  const raw = await AsyncStorage.getItem(REMINDER_IDS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      // Migrate the legacy shape (appointmentId -> single id string) to the new per-lead-hour map.
      const migrated: ReminderMap = {};
      for (const [apptId, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof value === "string") {
          migrated[apptId] = { "24": value };
        } else if (value && typeof value === "object") {
          migrated[apptId] = value as Record<string, string>;
        }
      }
      return migrated;
    }
  } catch {
    // ignore malformed storage
  }
  return {};
}

async function writeReminderMap(map: ReminderMap): Promise<void> {
  await AsyncStorage.setItem(REMINDER_IDS_KEY, JSON.stringify(map));
}

/**
 * One-time storage migration: `readReminderMap()` migrates the legacy shape
 * (appointmentId -> single notification id string) to the current shape
 * (appointmentId -> { leadHours -> notification id }) only in memory, and the
 * result is only re-persisted the next time `scheduleAppointmentReminder` or
 * `cancelAppointmentReminder` touches that specific appointment. Devices that
 * upgrade with many already-scheduled reminders and no near-term appointment
 * activity could otherwise carry stale un-migrated storage indefinitely.
 *
 * Call this once on app startup to eagerly rewrite `REMINDER_IDS_KEY` into
 * the new shape regardless of which appointments get touched afterward. Safe
 * to call on every cold start - it no-ops once storage no longer contains any
 * legacy string entries.
 */
export async function migrateReminderStorageShape(): Promise<void> {
  const raw = await AsyncStorage.getItem(REMINDER_IDS_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;
    const hasLegacyEntry = Object.values(parsed as Record<string, unknown>).some(
      (value) => typeof value === "string",
    );
    if (!hasLegacyEntry) return;
    const migrated = await readReminderMap();
    await writeReminderMap(migrated);
  } catch {
    // Malformed storage - leave it as-is; readReminderMap() already guards against this.
  }
}

function appointmentDateTime(appt: Pick<ReminderAppointment, "date" | "startTime">): Date {
  const [y, m, d] = appt.date.split("-").map(Number);
  const [h, min] = appt.startTime.split(":").map(Number);
  return new Date(y, m - 1, d, h, min, 0, 0);
}

/**
 * Read-only check (no prompt) of whether OS notification permission is
 * currently granted. Used to warn the patient in-app when reminders won't
 * fire, without interrupting any flow to ask for permission.
 */
export async function hasNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return true;
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  const status = (await Notifications.getPermissionsAsync()) as { granted: boolean };
  return !!status.granted;
}

/** Cancels all locally-scheduled reminders for one appointment, if any exist. Safe to call even if none was scheduled. */
export async function cancelAppointmentReminder(appointmentId: number): Promise<void> {
  if (Platform.OS === "web") return;
  const Notifications = await getNotifications();
  if (!Notifications) return;
  const map = await readReminderMap();
  const entry = map[String(appointmentId)];
  if (!entry) return;
  await Promise.all(
    Object.values(entry).map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => null)),
  );
  delete map[String(appointmentId)];
  await writeReminderMap(map);
}

/**
 * Schedules local reminder notifications for one upcoming appointment, one per
 * configured lead time (see `getAppointmentReminderLeadHours`). Reconciles
 * against any previously-scheduled reminders for this appointment: adds
 * reminders for newly-added lead times, cancels reminders for lead times the
 * patient removed, and leaves unchanged ones alone. No-ops when the
 * appointment isn't "scheduled", a lead time's window has already passed, or
 * notification permission is denied.
 */
export async function scheduleAppointmentReminder(appt: ReminderAppointment): Promise<void> {
  if (Platform.OS === "web") return;
  const Notifications = await getNotifications();
  if (!Notifications) return;
  if (appt.status !== "scheduled") return;

  const leadHoursList = await getAppointmentReminderLeadHours();
  const map = await readReminderMap();
  const existing = { ...(map[String(appt.id)] ?? {}) };
  const apptTime = appointmentDateTime(appt);

  const obsoleteKeys = Object.keys(existing).filter((key) => !leadHoursList.includes(Number(key)));
  await Promise.all(
    obsoleteKeys.map((key) => Notifications.cancelScheduledNotificationAsync(existing[key]).catch(() => null)),
  );
  for (const key of obsoleteKeys) delete existing[key];

  const pending = leadHoursList.filter((leadHours) => {
    if (existing[String(leadHours)]) return false;
    const triggerTime = apptTime.getTime() - leadHours * 60 * 60 * 1000;
    return triggerTime > Date.now();
  });

  if (pending.length > 0) {
    const { granted } = await requestReminderPermission();
    if (granted) {
      await ensureRemindersChannel();
      for (const leadHours of pending) {
        const triggerTime = new Date(apptTime.getTime() - leadHours * 60 * 60 * 1000);
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: "Sua consulta está chegando",
            body: `Consulta com ${appt.doctorName} em ${apptTime.toLocaleDateString("pt-BR")} às ${appt.startTime}.`,
            data: { navigate: "/(tabs)/agenda" },
            sound: true,
            ...(Platform.OS === "android" ? { channelId: REMINDERS_CHANNEL_ID } : {}),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerTime },
        });
        existing[String(leadHours)] = id;
      }
    }
  }

  if (Object.keys(existing).length > 0) {
    map[String(appt.id)] = existing;
  } else {
    delete map[String(appt.id)];
  }
  await writeReminderMap(map);
}

/**
 * Reconciles locally-scheduled appointment reminders against the current
 * server-side appointment list: schedules reminders for newly-visible
 * upcoming appointments (and any newly-added lead times), and cancels
 * reminders for appointments that are no longer "scheduled" (cancelled,
 * completed, or no longer returned at all) - regardless of which screen or
 * device originally booked/cancelled them. Also call this after the patient
 * changes their lead-time preference to reschedule existing appointments.
 */
export async function syncAppointmentReminders(appointments: ReminderAppointment[]): Promise<void> {
  if (Platform.OS === "web") return;

  const map = await readReminderMap();
  const scheduledIds = new Set(appointments.filter((a) => a.status === "scheduled").map((a) => String(a.id)));

  const staleIds = Object.keys(map).filter((id) => !scheduledIds.has(id));
  await Promise.all(staleIds.map((id) => cancelAppointmentReminder(Number(id))));

  for (const appt of appointments) {
    if (appt.status === "scheduled") {
      await scheduleAppointmentReminder(appt);
    }
  }
}
