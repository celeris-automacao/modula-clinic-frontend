import { useCallback, useEffect, useState } from "react";
import {
  APPOINTMENT_REMINDER_LEAD_OPTIONS,
  getAppointmentReminderLeadHours,
  setAppointmentReminderLeadHours,
  type LeadHoursOption,
} from "./appointmentReminders";

export interface AppointmentReminderLeadTimeState {
  /** Currently selected lead times, in hours before the appointment. Always has at least one entry. */
  selected: number[];
  options: LeadHoursOption[];
  loading: boolean;
  /** Adds/removes a lead time from the selection. Refuses to remove the last remaining one. */
  toggle: (value: number) => void;
}

/**
 * Lets the patient pick one or more lead times for appointment reminders
 * (e.g. "24h before" + "2h before" for a second, closer reminder). Persists
 * the selection immediately; call `onChange` to reschedule reminders for
 * already-booked appointments against the new preference.
 */
export function useAppointmentReminderLeadTime(onChange?: (hours: number[]) => void): AppointmentReminderLeadTimeState {
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const hours = await getAppointmentReminderLeadHours();
      if (!cancelled) {
        setSelected(hours);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(
    (value: number) => {
      setSelected((prev) => {
        const isSelected = prev.includes(value);
        if (isSelected && prev.length === 1) return prev;
        const next = isSelected
          ? prev.filter((v) => v !== value)
          : [...prev, value].sort((a, b) => a - b);
        void setAppointmentReminderLeadHours(next).then(() => onChange?.(next));
        return next;
      });
    },
    [onChange],
  );

  return { selected, options: APPOINTMENT_REMINDER_LEAD_OPTIONS, loading, toggle };
}
