/**
 * Unit tests for WeeklyCheckInChart — empty state (brand-new patient).
 *
 * Verifies:
 * 1. The "Faça seu primeiro check-in para ver seu progresso aqui" hint is visible
 *    when a patient has zero check-ins.
 * 2. Exactly 28 gray stub bars are rendered (one per day in the 4-week window).
 */

import React from "react";
import { TouchableOpacity } from "react-native";
import { render } from "@testing-library/react-native";
import { WeeklyCheckInChart } from "../components/WeeklyCheckInChart";

// Fix the clock to July 1 2026 so the 28-day window is deterministic.
const FIXED_TODAY = new Date(2026, 6, 1); // month is 0-indexed: 6 = July

beforeAll(() => {
  jest.useFakeTimers();
  jest.setSystemTime(FIXED_TODAY);
});

afterAll(() => {
  jest.useRealTimers();
});

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#fff",
    foreground: "#000",
    muted: "#f0f0f0",
    mutedForeground: "#888",
    card: "#fff",
    border: "#ccc",
    primary: "#15A356",
    primaryForeground: "#fff",
    secondary: "#f0faf4",
  }),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("WeeklyCheckInChart — empty state (brand-new patient, zero check-ins)", () => {
  it("shows the empty-state hint when the patient has no check-ins", () => {
    const { getByText } = render(<WeeklyCheckInChart checkIns={[]} />);

    expect(
      getByText("Faça seu primeiro check-in para ver seu progresso aqui"),
    ).toBeTruthy();
  });

  it("renders exactly 28 gray stub bars when there are no check-ins", () => {
    const { UNSAFE_getAllByType } = render(<WeeklyCheckInChart checkIns={[]} />);

    // Each of the 28 day slots is a TouchableOpacity bar button.
    // With an empty check-in list there are no other TouchableOpacity
    // elements (the selected-day detail panel is not rendered).
    const bars = UNSAFE_getAllByType(TouchableOpacity);
    expect(bars).toHaveLength(28);
  });

  it("does NOT show the empty-state hint once the patient has at least one check-in", () => {
    const { queryByText } = render(
      <WeeklyCheckInChart
        checkIns={[
          {
            id: 1,
            patientId: 42,
            date: "2026-07-01",
            didExercise: true,
            drankWater: true,
            ateWell: false,
          } as any,
        ]}
      />,
    );

    expect(
      queryByText("Faça seu primeiro check-in para ver seu progresso aqui"),
    ).toBeNull();
  });
});
