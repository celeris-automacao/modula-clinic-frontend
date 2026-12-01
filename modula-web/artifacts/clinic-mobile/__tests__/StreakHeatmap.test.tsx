/**
 * Unit tests for StreakHeatmap day-tap navigation.
 *
 * Verifies:
 * 1. Pressing a coloured (level=2) past day calls onDayPress with the correct ISO date
 * 2. Pressing a partial (level=1) past day calls onDayPress with the correct ISO date
 * 3. Pressing a past day with no data (level=0) still calls onDayPress
 * 4. Future day cells are NOT tappable — onDayPress is never called
 * 5. Today's cell IS tappable and calls onDayPress
 * 6. After switching to a previous month (offset>0), onDayPress receives a date in THAT
 *    month, not the current month (regression guard for the heatmap navigation in profile.tsx)
 * 7. After returning to the current month (offset=0), onDayPress again receives a date in
 *    the current month
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { StreakHeatmap } from "../components/StreakHeatmap";

// Fix the clock to July 1 2026 so tests are deterministic regardless of when they run.
const FIXED_TODAY = new Date(2026, 6, 1); // month is 0-indexed: 6 = July

beforeAll(() => {
  jest.useFakeTimers();
  jest.setSystemTime(FIXED_TODAY);
});

afterAll(() => {
  jest.useRealTimers();
});

const mockColors = {
  background: "#fff",
  foreground: "#000",
  muted: "#f0f0f0",
  mutedForeground: "#888",
  card: "#fff",
  border: "#ccc",
  primary: "#15A356",
  primaryForeground: "#fff",
  warning: "#F59E0B",
} as ReturnType<typeof import("../hooks/useColors").useColors>;

// June 2026: all 30 days are in the past relative to today (July 1 2026).
const PAST_YEAR = 2026;
const PAST_MONTH = 5; // June (0-indexed)

const PAST_HEATMAP_DAYS = [
  { date: "2026-06-15", level: 2 as const }, // full completion
  { date: "2026-06-20", level: 1 as const }, // partial completion
];

// ─── Past-month tests ─────────────────────────────────────────────────────────

describe("StreakHeatmap — tapping past days", () => {
  it("calls onDayPress with the correct ISO date for a level-2 (full) past day", () => {
    const onDayPress = jest.fn();
    const { getByText } = render(
      <StreakHeatmap
        year={PAST_YEAR}
        month={PAST_MONTH}
        days={PAST_HEATMAP_DAYS}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("15"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2026-06-15");
  });

  it("calls onDayPress with the correct ISO date for a level-1 (partial) past day", () => {
    const onDayPress = jest.fn();
    const { getByText } = render(
      <StreakHeatmap
        year={PAST_YEAR}
        month={PAST_MONTH}
        days={PAST_HEATMAP_DAYS}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("20"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2026-06-20");
  });

  it("calls onDayPress for a past day with no data (level=0)", () => {
    const onDayPress = jest.fn();
    const { getByText } = render(
      <StreakHeatmap
        year={PAST_YEAR}
        month={PAST_MONTH}
        days={PAST_HEATMAP_DAYS}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    // Day 30 is in June but has no heatmap entry (level defaults to 0).
    fireEvent.press(getByText("30"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2026-06-30");
  });

  it("passes the first day of a past month correctly", () => {
    const onDayPress = jest.fn();
    const { getByText } = render(
      <StreakHeatmap
        year={PAST_YEAR}
        month={PAST_MONTH}
        days={[]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("1"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2026-06-01");
  });
});

// ─── Future-day tests ─────────────────────────────────────────────────────────

describe("StreakHeatmap — future days are not tappable", () => {
  it("does NOT call onDayPress when pressing a future day cell", () => {
    const onDayPress = jest.fn();
    // July 2026: today is day 1, so days 2-31 are all future.
    const { getByText } = render(
      <StreakHeatmap
        year={2026}
        month={6} // July (0-indexed)
        days={[]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    // Day 15 is clearly in the future.
    fireEvent.press(getByText("15"));

    expect(onDayPress).not.toHaveBeenCalled();
  });

  it("does NOT call onDayPress when pressing any of several future days", () => {
    const onDayPress = jest.fn();
    const { getByText } = render(
      <StreakHeatmap
        year={2026}
        month={6}
        days={[]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    // Boundary day (2), mid-month (16), and end-of-month (31).
    fireEvent.press(getByText("2"));
    fireEvent.press(getByText("16"));
    fireEvent.press(getByText("31"));

    expect(onDayPress).not.toHaveBeenCalled();
  });

  it("does NOT call onDayPress when onDayPress is not provided at all", () => {
    // No error should be thrown even when tapping a past day without a handler.
    const { getByText } = render(
      <StreakHeatmap
        year={PAST_YEAR}
        month={PAST_MONTH}
        days={PAST_HEATMAP_DAYS}
        colors={mockColors}
        containerWidth={350}
        // onDayPress intentionally omitted
      />,
    );

    expect(() => fireEvent.press(getByText("15"))).not.toThrow();
  });
});

// ─── Today's cell ─────────────────────────────────────────────────────────────

describe("StreakHeatmap — today is tappable", () => {
  it("calls onDayPress with today's ISO date when today's cell is pressed", () => {
    const onDayPress = jest.fn();
    // July 2026 — today is day 1.
    const { getByText } = render(
      <StreakHeatmap
        year={2026}
        month={6}
        days={[{ date: "2026-07-01", level: 2 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("1"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2026-07-01");
  });
});

// ─── Month-switch navigation (regression guard) ────────────────────────────────
//
// profile.tsx computes heatmapYear / heatmapMonth from heatmapOffset:
//
//   const d = new Date(now.getFullYear(), now.getMonth() - heatmapOffset, 1);
//   heatmapYear  = d.getFullYear()
//   heatmapMonth = d.getMonth()
//
// These tests mirror that calculation to confirm that after the user presses the
// left chevron (offset increases) the date passed to onDayPress belongs to the
// previous month — not the current one.

function computeYearMonth(now: Date, offset: number): { year: number; month: number } {
  const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

describe("StreakHeatmap — month-switch navigation (profile.tsx heatmapOffset)", () => {
  const now = FIXED_TODAY; // July 1 2026

  it("offset=1 (one month back): tapping day 15 yields a June 2026 date, not July", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(now, 1); // → June 2026

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[{ date: "2026-06-15", level: 2 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("15"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    const calledDate: string = onDayPress.mock.calls[0][0];
    expect(calledDate).toBe("2026-06-15");
    expect(calledDate.startsWith("2026-06-")).toBe(true); // must be June, not July
  });

  it("offset=1: tapping the last day of June yields 2026-06-30, not 2026-07-30", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(now, 1); // → June 2026

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("30"));

    expect(onDayPress).toHaveBeenCalledWith("2026-06-30");
  });

  it("offset=2 (two months back): tapping day 10 yields a May 2026 date", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(now, 2); // → May 2026

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[{ date: "2026-05-10", level: 1 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("10"));

    expect(onDayPress).toHaveBeenCalledWith("2026-05-10");
  });

  it("offset=0 (current month, after returning): tapping today still yields the July date", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(now, 0); // → July 2026

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[{ date: "2026-07-01", level: 2 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    // Day 1 is today — it must still be tappable and return the July date.
    fireEvent.press(getByText("1"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    const calledDate: string = onDayPress.mock.calls[0][0];
    expect(calledDate).toBe("2026-07-01");
    expect(calledDate.startsWith("2026-07-")).toBe(true); // must be July
  });

  it("round-trip: navigating back then forward keeps dates consistent", () => {
    const onDayPressBack = jest.fn();
    const onDayPressFwd = jest.fn();

    // Step 1 — user presses left chevron: offset becomes 1 → June
    const backProps = computeYearMonth(now, 1);
    const { getByText: getByTextBack } = render(
      <StreakHeatmap
        year={backProps.year}
        month={backProps.month}
        days={[{ date: "2026-06-20", level: 2 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPressBack}
      />,
    );
    fireEvent.press(getByTextBack("20"));
    expect(onDayPressBack).toHaveBeenCalledWith("2026-06-20");

    // Step 2 — user presses right chevron: offset returns to 0 → July
    const fwdProps = computeYearMonth(now, 0);
    const { getByText: getByTextFwd } = render(
      <StreakHeatmap
        year={fwdProps.year}
        month={fwdProps.month}
        days={[{ date: "2026-07-01", level: 2 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPressFwd}
      />,
    );
    fireEvent.press(getByTextFwd("1"));
    expect(onDayPressFwd).toHaveBeenCalledWith("2026-07-01");
  });
});

// ─── Year-boundary navigation ──────────────────────────────────────────────────
//
// profile.tsx uses `new Date(now.getFullYear(), now.getMonth() - offset, 1)` to
// compute the displayed month.  When `now` is in January and the user navigates
// back one month, the JS Date constructor receives month index -1 and correctly
// rolls over to December of the previous year.  A naive modulo-based
// implementation would produce an invalid month index (0) and an incorrect year.
//
// These tests lock `now` to January 1 2026 and confirm that:
//   • offset=1 resolves to December 2025, NOT "month 0 of 2026"
//   • days tapped in December 2025 yield `2025-12-` dates

describe("StreakHeatmap — year-boundary navigation (January → December)", () => {
  const JAN_2026 = new Date(2026, 0, 1); // January 1 2026

  it("computeYearMonth: offset=1 from January 2026 resolves to December 2025", () => {
    const { year, month } = computeYearMonth(JAN_2026, 1);
    expect(year).toBe(2025);
    expect(month).toBe(11); // December is index 11
  });

  it("tapping a day in December 2025 calls onDayPress with a 2025-12- date", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(JAN_2026, 1); // → December 2025

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[{ date: "2025-12-15", level: 2 }]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("15"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    const calledDate: string = onDayPress.mock.calls[0][0];
    // Must be December 2025 — a naive implementation would produce "2026-00-15"
    expect(calledDate).toBe("2025-12-15");
    expect(calledDate.startsWith("2025-12-")).toBe(true);
  });

  it("tapping the last day of December 2025 yields 2025-12-31, not an invalid date", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(JAN_2026, 1); // → December 2025

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("31"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2025-12-31");
  });

  it("tapping the first day of December 2025 yields 2025-12-01", () => {
    const onDayPress = jest.fn();
    const { year, month } = computeYearMonth(JAN_2026, 1); // → December 2025

    const { getByText } = render(
      <StreakHeatmap
        year={year}
        month={month}
        days={[]}
        colors={mockColors}
        containerWidth={350}
        onDayPress={onDayPress}
      />,
    );

    fireEvent.press(getByText("1"));

    expect(onDayPress).toHaveBeenCalledTimes(1);
    expect(onDayPress).toHaveBeenCalledWith("2025-12-01");
  });
});
