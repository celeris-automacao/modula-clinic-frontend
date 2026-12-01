/**
 * HomeScreen goal indicator tests.
 *
 * Covers two scenarios:
 *
 * 1. Partial goals (existing regression) — water + exercise done, nutrition not.
 *    Verifies the rings counter shows "2/3" and individual goal rows are correct.
 *
 * 2. Staggered load — XP data resolves first; entry-list queries return undefined
 *    (not yet fetched).  Verifies:
 *      a. The counter is driven by xp.todayGoals when entries are absent.
 *      b. No "all done" flash occurs when XP reports an incomplete goal set.
 *      c. When entries finally arrive they can only add a goal (false → true),
 *         never remove one (true → false), so the counter is non-decreasing.
 */

import React from "react";
import { Platform } from "react-native";
import { render } from "@testing-library/react-native";
import HomeScreen from "../app/(tabs)/index";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn() },
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: expo-symbols ──────────────────────────────────────────────────────
jest.mock("expo-symbols", () => ({
  SymbolView: () => null,
}));

// ─── Mock: react-native-svg ──────────────────────────────────────────────────
jest.mock("react-native-svg", () => {
  const React = require("react");
  const { View } = require("react-native");
  const Svg = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  const Circle = () => null;
  return { __esModule: true, default: Svg, Circle };
});

// ─── Mock: useColors ─────────────────────────────────────────────────────────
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

// ─── Mock: useCachedBranding ─────────────────────────────────────────────────
jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({
    clinicName: "Clínica Teste",
    logoUrl: null,
    isLoading: false,
  }),
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

// ─── Mock: XpBar / SkeletonBox / StreakBadge (leaf display components) ───────
jest.mock("@/components/XpBar", () => ({
  XpBar: () => null,
}));
jest.mock("@/components/SkeletonBox", () => ({
  SkeletonBox: () => null,
}));
jest.mock("@/components/StreakBadge", () => ({
  StreakBadge: () => null,
}));

// ─── Mock: @workspace/api-client-react (jest.fn() factories) ─────────────────
//
// Using jest.fn() for each hook so individual describe blocks can override
// the return value without requiring a full module reset.
//
const mockUseGetMe = jest.fn();
const mockUseGetXpSummary = jest.fn();
const mockUseListWaterEntries = jest.fn();
const mockUseListExerciseEntries = jest.fn();
const mockUseListCalorieEntries = jest.fn();
const mockUseListCheckIns = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useGetMe: (...args: unknown[]) => mockUseGetMe(...args),
  useGetXpSummary: (...args: unknown[]) => mockUseGetXpSummary(...args),
  useListWaterEntries: (...args: unknown[]) => mockUseListWaterEntries(...args),
  useListExerciseEntries: (...args: unknown[]) => mockUseListExerciseEntries(...args),
  useListCalorieEntries: (...args: unknown[]) => mockUseListCalorieEntries(...args),
  useListCheckIns: (...args: unknown[]) => mockUseListCheckIns(...args),
}));

// ─── Shared defaults ──────────────────────────────────────────────────────────

const ME_DATA = { name: "Ana Paciente", patientId: 42 };

function setPartialGoalsScenario() {
  // water + exercise complete (from local entries); nutrition incomplete.
  mockUseGetMe.mockReturnValue({ data: ME_DATA, isLoading: false });
  mockUseGetXpSummary.mockReturnValue({
    data: {
      totalXp: 150,
      weeklyXp: 100,
      monthlyXp: 200,
      currentStreak: 2,
      currentWeekGoalsCompleted: 3,
      todayGoals: { water: true, exercise: true, nutrition: false },
    },
    isLoading: false,
  });
  mockUseListWaterEntries.mockReturnValue({
    data: [{ id: 1, amountMl: 500 }],
    isLoading: false,
  });
  mockUseListExerciseEntries.mockReturnValue({
    data: [{ id: 1, durationMin: 30, description: "Caminhada" }],
    isLoading: false,
  });
  mockUseListCalorieEntries.mockReturnValue({ data: [], isLoading: false });
  mockUseListCheckIns.mockReturnValue({ data: [], isLoading: false });
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = "android" as typeof Platform.OS;
});

// ─── Scenario 1: partial goals (existing regression) ──────────────────────────

describe("HomeScreen — goal indicators with nutrition incomplete", () => {
  beforeEach(setPartialGoalsScenario);

  it("shows 2/3 in the DailyRings counter (not 3/3)", () => {
    const { getAllByText } = render(<HomeScreen />);

    // DailyRings center text + goals section header both emit "2/3"
    const matches = getAllByText("2/3");
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'objetivos' sub-label (not 'Completo! 🎉')", () => {
    const { getByText, queryByText } = render(<HomeScreen />);

    expect(getByText("objetivos")).toBeTruthy();
    expect(queryByText("Completo! 🎉")).toBeNull();
  });

  it("renders the nutrition goal row in its incomplete state", () => {
    const { getByText } = render(<HomeScreen />);

    expect(getByText("Registre suas refeições do dia")).toBeTruthy();
  });

  it("renders the exercise goal row in its completed state", () => {
    const { getByText } = render(<HomeScreen />);

    // 1 entry, 30 min → "1 treino · 30 min ✓"
    expect(getByText("1 treino · 30 min ✓")).toBeTruthy();
  });

  it("renders the water goal row in its completed state", () => {
    const { getByText } = render(<HomeScreen />);

    // 500 ml → 0.5 L
    expect(getByText("0.5 L consumidos hoje ✓")).toBeTruthy();
  });
});

// ─── Scenario 2: staggered load (XP first, entries pending) ──────────────────
//
// When XP resolves quickly but entry-list queries are still in-flight, the
// component has `data: undefined` for each entry hook.  The dual-source logic
// treats undefined as length-0, so it falls through to xp.todayGoals.
//
// The loading gate (isLoading = meLoading || xpLoading || … || mealsLoading)
// currently blocks rendering while any query is in flight.  These tests bypass
// that gate by marking all queries as not-loading while keeping entry `data`
// as `undefined`, which is exactly what the component would see the moment
// entry queries resolve with no cached data.
//
// The key invariant: the counter must reflect XP truth in this state and must
// NEVER show "all done" unless every xp.todayGoals flag is true.
//
describe("HomeScreen — staggered load (XP first, entry lists pending/empty)", () => {
  it("shows 2/3 when XP reports water+exercise done and nutrition pending — no premature 'all done' flash", () => {
    // Entry lists arrive as undefined (not yet resolved); XP says 2 of 3 goals done.
    mockUseGetMe.mockReturnValue({ data: ME_DATA, isLoading: false });
    mockUseGetXpSummary.mockReturnValue({
      data: {
        totalXp: 100,
        weeklyXp: 50,
        monthlyXp: 100,
        currentStreak: 1,
        currentWeekGoalsCompleted: 2,
        todayGoals: { water: true, exercise: true, nutrition: false },
      },
      isLoading: false,
    });
    // Simulate entry queries whose data has not yet arrived (undefined)
    mockUseListWaterEntries.mockReturnValue({ data: undefined, isLoading: false });
    mockUseListExerciseEntries.mockReturnValue({ data: undefined, isLoading: false });
    mockUseListCalorieEntries.mockReturnValue({ data: undefined, isLoading: false });
    mockUseListCheckIns.mockReturnValue({ data: [], isLoading: false });

    const { getAllByText, queryByText } = render(<HomeScreen />);

    // Must show 2/3, not 3/3
    const matches = getAllByText("2/3");
    expect(matches.length).toBeGreaterThanOrEqual(1);

    // Must NOT show the "all done" label
    expect(queryByText("Completo! 🎉")).toBeNull();
  });

  it("shows 3/3 when XP says all goals done and entries are still undefined — XP is authoritative, no flash down", () => {
    // XP says all 3 goals complete; entries have not yet resolved (undefined).
    // The counter must show 3/3 driven purely by XP, and must NOT flash down
    // when entries later arrive empty (the OR-based logic prevents this).
    mockUseGetMe.mockReturnValue({ data: ME_DATA, isLoading: false });
    mockUseGetXpSummary.mockReturnValue({
      data: {
        totalXp: 200,
        weeklyXp: 150,
        monthlyXp: 300,
        currentStreak: 3,
        currentWeekGoalsCompleted: 5,
        todayGoals: { water: true, exercise: true, nutrition: true },
      },
      isLoading: false,
    });
    mockUseListWaterEntries.mockReturnValue({ data: undefined, isLoading: false });
    mockUseListExerciseEntries.mockReturnValue({ data: undefined, isLoading: false });
    mockUseListCalorieEntries.mockReturnValue({ data: undefined, isLoading: false });
    mockUseListCheckIns.mockReturnValue({ data: [], isLoading: false });

    const { getByText } = render(<HomeScreen />);

    // Must show "all done" since XP confirms all 3 goals
    expect(getByText("Completo! 🎉")).toBeTruthy();
  });

  it("stays at 3/3 when XP says all done and entries arrive as empty arrays — no flash down", () => {
    // Entry lists resolve to [] (empty), but XP already says all goals complete.
    // The OR-based logic ensures XP=true cannot be overridden by an empty list.
    mockUseGetMe.mockReturnValue({ data: ME_DATA, isLoading: false });
    mockUseGetXpSummary.mockReturnValue({
      data: {
        totalXp: 200,
        weeklyXp: 150,
        monthlyXp: 300,
        currentStreak: 3,
        currentWeekGoalsCompleted: 5,
        todayGoals: { water: true, exercise: true, nutrition: true },
      },
      isLoading: false,
    });
    // Entries resolved but empty — simulates the state after entries load with no local items
    mockUseListWaterEntries.mockReturnValue({ data: [], isLoading: false });
    mockUseListExerciseEntries.mockReturnValue({ data: [], isLoading: false });
    mockUseListCalorieEntries.mockReturnValue({ data: [], isLoading: false });
    mockUseListCheckIns.mockReturnValue({ data: [], isLoading: false });

    const { getByText } = render(<HomeScreen />);

    // XP truth must prevail — counter stays at 3/3
    expect(getByText("Completo! 🎉")).toBeTruthy();
  });

  it("bumps from 2/3 to 3/3 when a local entry arrives that XP has not yet counted", () => {
    // XP says nutrition=false (not yet recomputed after the patient just logged a meal).
    // The local entry list already has 1 meal.
    // Immediate-feedback path: local entry takes priority → counter shows 3/3.
    mockUseGetMe.mockReturnValue({ data: ME_DATA, isLoading: false });
    mockUseGetXpSummary.mockReturnValue({
      data: {
        totalXp: 100,
        weeklyXp: 50,
        monthlyXp: 100,
        currentStreak: 1,
        currentWeekGoalsCompleted: 3,
        todayGoals: { water: true, exercise: true, nutrition: false },
      },
      isLoading: false,
    });
    mockUseListWaterEntries.mockReturnValue({ data: [], isLoading: false });
    mockUseListExerciseEntries.mockReturnValue({ data: [], isLoading: false });
    // Patient just logged a meal — entry list has it before XP recomputes
    mockUseListCalorieEntries.mockReturnValue({
      data: [{ id: 99, description: "Almoço", calories: 500 }],
      isLoading: false,
    });
    mockUseListCheckIns.mockReturnValue({ data: [], isLoading: false });

    const { getByText } = render(<HomeScreen />);

    // Local entry must push nutrition to done → 3/3
    expect(getByText("Completo! 🎉")).toBeTruthy();
  });
});
