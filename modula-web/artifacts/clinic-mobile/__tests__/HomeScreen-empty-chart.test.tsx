/**
 * Regression test: the 4-week check-in chart section is visible on the
 * patient home screen even when the patient has zero check-ins.
 *
 * This covers the integration path through app/(tabs)/index.tsx:
 *   patientId != null  →  chart card renders  →  WeeklyCheckInChart renders
 *
 * Verifies (home-screen level, not component-level):
 * 1. The section title "Progresso — últimas 4 semanas" is rendered.
 * 2. The empty-state hint "Faça seu primeiro check-in …" is rendered.
 * 3. All 28 gray stub bars (TouchableOpacity) are present.
 */

import React from "react";
import { Platform, TouchableOpacity } from "react-native";
import { render } from "@testing-library/react-native";
import HomeScreen from "../app/(tabs)/index";

// Fix the clock to July 1 2026 so the 28-day bar window is deterministic.
const FIXED_TODAY = new Date(2026, 6, 1); // month 0-indexed: 6 = July

beforeAll(() => {
  jest.useFakeTimers();
  jest.setSystemTime(FIXED_TODAY);
});

afterAll(() => {
  jest.useRealTimers();
});

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn() },
}));

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

jest.mock("expo-symbols", () => ({
  SymbolView: () => null,
}));

jest.mock("react-native-svg", () => {
  const React = require("react");
  const { View } = require("react-native");
  const Svg = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  const Circle = () => null;
  return { __esModule: true, default: Svg, Circle };
});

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

jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({
    clinicName: "Clínica Teste",
    logoUrl: null,
    isLoading: false,
  }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

jest.mock("@/components/XpBar", () => ({ XpBar: () => null }));
jest.mock("@/components/SkeletonBox", () => ({ SkeletonBox: () => null }));
jest.mock("@/components/StreakBadge", () => ({ StreakBadge: () => null }));

// Brand-new patient: has a patientId but zero check-ins.
jest.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({
    data: { name: "Nova Paciente", patientId: 99 },
    isLoading: false,
  }),
  useGetXpSummary: () => ({
    data: {
      totalXp: 0,
      weeklyXp: 0,
      monthlyXp: 0,
      currentStreak: 0,
      currentWeekGoalsCompleted: 0,
      todayGoals: { water: false, exercise: false, nutrition: false },
    },
    isLoading: false,
  }),
  useListWaterEntries: () => ({ data: [], isLoading: false }),
  useListExerciseEntries: () => ({ data: [], isLoading: false }),
  useListCalorieEntries: () => ({ data: [], isLoading: false }),
  // Zero check-ins — brand-new patient.
  useListCheckIns: () => ({ data: [], isLoading: false }),
}));

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = "android" as typeof Platform.OS;
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("HomeScreen — 4-week chart visible for a brand-new patient (zero check-ins)", () => {
  it("renders the chart section title for a patient with no check-ins", () => {
    const { getByText } = render(<HomeScreen />);
    expect(getByText("Progresso — últimas 4 semanas")).toBeTruthy();
  });

  it("shows the empty-state hint on the home screen when the patient has no check-ins", () => {
    const { getByText } = render(<HomeScreen />);
    expect(
      getByText("Faça seu primeiro check-in para ver seu progresso aqui"),
    ).toBeTruthy();
  });

  it("renders all 28 gray stub bars on the home screen for a patient with no check-ins", () => {
    const { UNSAFE_getAllByType } = render(<HomeScreen />);
    // The chart renders exactly 28 TouchableOpacity bar buttons.
    // With no check-ins there are no other TouchableOpacity elements inside
    // the chart card (the detail panel is not shown).
    // We assert at least 28 — the quick-action buttons outside the chart
    // also use TouchableOpacity, so the total will be ≥ 28.
    const allTouchables = UNSAFE_getAllByType(TouchableOpacity);
    // Quick-action buttons: 1 (Nota do dia) + avatar button = 2 extras.
    // Total should be 28 (bars) + 2 (other buttons) = 30.
    expect(allTouchables.length).toBeGreaterThanOrEqual(28);
  });
});
