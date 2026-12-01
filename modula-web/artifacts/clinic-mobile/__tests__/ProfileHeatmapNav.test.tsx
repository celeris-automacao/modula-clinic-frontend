/**
 * Integration test for the heatmap day-tap navigation wiring in ProfileScreen.
 *
 * Verifies the full flow:
 *   StreakHeatmap cell press → onDayPress callback → router.push("/day-log", { date })
 *
 * This is distinct from StreakHeatmap.test.tsx (which tests the component in
 * isolation) and DayLogScreen.test.tsx (which tests the destination screen).
 * This file tests that ProfileScreen correctly wires the two together.
 *
 * Scenarios covered:
 * 1. Pressing today's heatmap cell calls router.push with today's date
 * 2. Pressing a future cell does NOT call router.push
 * 3. router.push receives the correct pathname ("/day-log") and params.date
 */

import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { router } from "expo-router";
import ProfileScreen from "../app/(tabs)/profile";

// ─── Fix the clock ─────────────────────────────────────────────────────────────
// Today = July 1 2026. Heatmap renders July 2026 by default.
// Day 1 is today (tappable), days 2-31 are future (not tappable).
const FIXED_TODAY = new Date(2026, 6, 1);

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

// Define mock functions INSIDE the factory so hoisting doesn't cause undefined refs.
jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
}));

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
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
    warning: "#F59E0B",
  }),
}));

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ signOut: jest.fn() }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: jest.fn().mockResolvedValue(undefined),
    clear: jest.fn(),
  }),
}));

jest.mock("@/components/XpBar", () => ({
  XpBar: () => null,
}));
jest.mock("@/components/StreakBadge", () => ({
  StreakBadge: () => null,
}));

jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({
    clinicName: "Test Clinic",
    logoUrl: null,
    isLoading: false,
  }),
}));

jest.mock("@/hooks/useWeightReminder", () => ({
  useWeightReminder: () => ({ enabled: false, toggle: jest.fn() }),
}));

jest.mock("@/utils/uploadPhoto", () => ({
  uploadPhoto: jest.fn(),
}));

// ─── API hook mocks ────────────────────────────────────────────────────────────

// Heatmap data for the current month (July 2026):
//   - Day 1 (today) has a level-2 entry — it IS tappable
//   - Days 2-31 are future — rendered as plain View, NOT tappable
const HEATMAP_DATA = [{ date: "2026-07-01", level: 2 }];

jest.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({
    data: { name: "Test Patient", email: "test@example.com", avatarUrl: null },
    isLoading: false,
  }),
  useGetXpSummary: () => ({
    data: {
      totalXp: 150,
      currentStreak: 3,
      currentWeekGoalsCompleted: 2,
      weeklyXp: 100,
      level: 2,
    },
  }),
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  useGetXpHeatmap: (_params: unknown, _opts: unknown) => ({
    data: HEATMAP_DATA,
    isLoading: false,
    isError: false,
  }),
  useListSabotageNotes: () => ({ data: [] }),
  useUpdateMe: () => ({ mutateAsync: jest.fn() }),
}));

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("ProfileScreen — heatmap → day-log navigation wiring", () => {
  it("calls router.push with pathname '/day-log' and today's date when today's cell is pressed", async () => {
    const { getByText } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getByText("1"));
    });

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/day-log",
      params: { date: "2026-07-01" },
    });
  });

  it("does NOT call router.push when a future heatmap cell (mid-month) is pressed", async () => {
    const { getByText } = render(<ProfileScreen />);

    await act(async () => {
      // Day 15 of July 2026 is in the future.
      fireEvent.press(getByText("15"));
    });

    expect(router.push).not.toHaveBeenCalled();
  });

  it("does NOT call router.push when the last day of the month (future) is pressed", async () => {
    const { getByText } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getByText("31"));
    });

    expect(router.push).not.toHaveBeenCalled();
  });

  it("passes params.date that matches the calendar day that was pressed, not a different date", async () => {
    const { getByText } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getByText("1")); // today = "2026-07-01"
    });

    const call = (router.push as jest.Mock).mock.calls[0]?.[0] as {
      pathname: string;
      params: { date: string };
    };

    // Pathname must route to the day-log screen.
    expect(call.pathname).toBe("/day-log");
    // Date param must match the pressed cell's calendar date exactly.
    expect(call.params.date).toBe("2026-07-01");
  });
});
