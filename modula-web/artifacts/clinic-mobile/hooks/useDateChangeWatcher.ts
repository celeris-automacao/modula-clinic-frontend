import { useState, useEffect, useRef, useCallback } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Milliseconds until the next local midnight (plus a 1-second buffer). */
function msUntilMidnight(): number {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return tomorrow.getTime() - now.getTime() + 1000;
}

/**
 * Returns the current ISO date as React state and keeps it fresh.
 *
 * When the calendar date rolls over (detected via a midnight timer and on
 * every foreground resume) this hook updates the returned `today` string.
 * Because `today` is React state, any component that passes it into a query
 * key will automatically refetch with the new date — no manual invalidation
 * required.
 *
 * The XP summary query is also explicitly invalidated on date change because
 * its key does not carry a date segment.
 */
export function useTodayDate(): string {
  const [today, setToday] = useState<string>(todayISO);
  const queryClient = useQueryClient();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDateChange = useCallback((current: string) => {
    setToday(current);
    // xp-summary does not carry a date in its key, so invalidate explicitly.
    void queryClient.invalidateQueries({ queryKey: ["xp-summary"] });
  }, [queryClient]);

  const checkAndUpdate = useCallback(() => {
    const current = todayISO();
    setToday((prev) => {
      if (current !== prev) {
        handleDateChange(current);
      }
      return current;
    });
  }, [handleDateChange]);

  // Schedule a timer that fires just after midnight, then reschedules itself.
  const scheduleMidnightTimer = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      checkAndUpdate();
      scheduleMidnightTimer();
    }, msUntilMidnight());
  }, [checkAndUpdate]);

  useEffect(() => {
    scheduleMidnightTimer();
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [scheduleMidnightTimer]);

  // Also check on every foreground resume (patient picks up phone after midnight).
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === "active"
      ) {
        checkAndUpdate();
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [checkAndUpdate]);

  return today;
}
