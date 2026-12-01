/**
 * Tests that confirm the day-log screen receives fresh data immediately after
 * each logging action (water, exercise, check-in) without manual pull-to-refresh.
 *
 * Strategy for each logging type:
 *   1. Render the logging screen and trigger the save action.
 *   2. Assert that invalidateQueries is called with the correct day-log query key
 *      (this is what causes TanStack Query to automatically refetch DayLog's data).
 *   3. Render DayLogScreen with mock data simulating what the refetch would return
 *      and confirm the newly-logged item is visible in the output.
 */

import React from "react";
import { Platform } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
const mockRouterBack = jest.fn();
const mockRouterPush = jest.fn();
// mockDate is what DayLogScreen reads from useLocalSearchParams
const mockSearchParams: { date?: string } = {};
jest.mock("expo-router", () => ({
  router: { back: mockRouterBack, push: mockRouterPush },
  useLocalSearchParams: () => mockSearchParams,
}));

// ─── Mock: expo-haptics ───────────────────────────────────────────────────────
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Success: "success" },
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: KeyboardAwareScrollViewCompat ─────────────────────────────────────
jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({
  KeyboardAwareScrollViewCompat: ({
    children,
    ...rest
  }: {
    children: React.ReactNode;
    [key: string]: unknown;
  }) => {
    const { ScrollView } = require("react-native");
    return <ScrollView {...(rest as object)}>{children}</ScrollView>;
  },
}));

// ─── Mock: PhotoPicker ───────────────────────────────────────────────────────
jest.mock("@/components/PhotoPicker", () => ({
  PhotoPicker: () => null,
}));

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
    secondary: "#f4f4f5",
    xp: "#f59e0b",
    xpLight: "#fef3c7",
  }),
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
const mockInvalidateQueries = jest.fn();
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

// ─── Mutable data holders (must start with "mock" for jest.mock hoisting) ────
// These are mutated per-test to control what each hook returns.
const mockWaterEntries: {
  list: Array<{ id: number; amountMl: number; date: string }>;
} = { list: [] };
const mockCheckIns: {
  list: Array<{ id: number; note: string | null; date: string; photoUrl: string | null }>;
} = { list: [] };
const mockExerciseEntries: {
  list: Array<{
    id: number;
    description: string;
    durationMin: number | null;
    calorieEstimate: number | null;
    date: string;
  }>;
} = { list: [] };

// ─── Mutation mocks ───────────────────────────────────────────────────────────
const mockCreateWaterMutateAsync = jest.fn();
const mockRefetchWater = jest.fn().mockResolvedValue(undefined);
const mockCreateExerciseMutateAsync = jest.fn();
const mockRefetchExercise = jest.fn().mockResolvedValue(undefined);
const mockCreateCheckInMutateAsync = jest.fn();

// ─── Mock: @workspace/api-client-react ────────────────────────────────────────
jest.mock("@workspace/api-client-react", () => ({
  useListWaterEntries: () => ({
    data: mockWaterEntries.list,
    refetch: mockRefetchWater,
  }),
  useCreateWaterEntry: () => ({ mutateAsync: mockCreateWaterMutateAsync }),
  useDeleteWaterEntry: () => ({ mutateAsync: jest.fn() }),

  useListCheckIns: () => ({ data: mockCheckIns.list }),
  useCreateCheckIn: () => ({ mutateAsync: mockCreateCheckInMutateAsync }),
  useUpdateCheckIn: () => ({ mutateAsync: jest.fn() }),
  useListSabotageNotes: () => ({ data: [] }),
  useCreateSabotageNote: () => ({ mutateAsync: jest.fn() }),

  useListExerciseEntries: () => ({
    data: mockExerciseEntries.list,
    refetch: mockRefetchExercise,
  }),
  useCreateExerciseEntry: () => ({ mutateAsync: mockCreateExerciseMutateAsync }),
  useDeleteExerciseEntry: () => ({ mutateAsync: jest.fn() }),
  useAnalyzeActivity: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────
function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

// ─── Setup ────────────────────────────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  mockInvalidateQueries.mockResolvedValue(undefined);
  mockRefetchWater.mockResolvedValue(undefined);
  mockRefetchExercise.mockResolvedValue(undefined);
  mockWaterEntries.list = [];
  mockCheckIns.list = [];
  mockExerciseEntries.list = [];
  mockSearchParams.date = undefined;
  Platform.OS = "ios" as typeof Platform.OS;
});

// ─── Water logging ────────────────────────────────────────────────────────────

describe("Water logging → day-log data freshness", () => {
  it("invalidates the day-log-water query key after a quick-add", async () => {
    const LogWaterScreen = require("../app/log-water").default;
    mockCreateWaterMutateAsync.mockResolvedValue(undefined);

    const { getByText } = render(<LogWaterScreen />);

    await act(async () => {
      fireEvent.press(getByText("150 ml"));
      await flushAsync();
    });

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ["day-log-water", todayISO()],
    });
  });

  it("day-log screen shows a water entry immediately after the queries return fresh data", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    // Simulate what the refetch returns: one 500 ml entry
    mockWaterEntries.list = [{ id: 1, amountMl: 500, date: today }];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("500 ml no total")).toBeTruthy();
    });

    // The individual entry row also shows the amount
    expect(getByText("500 ml")).toBeTruthy();
  });

  it("day-log screen shows the sum when multiple water entries are returned", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    mockWaterEntries.list = [
      { id: 1, amountMl: 250, date: today },
      { id: 2, amountMl: 350, date: today },
    ];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("600 ml no total")).toBeTruthy();
    });
  });

  it("day-log screen shows empty state when no water entries exist", async () => {
    const DayLogScreen = require("../app/day-log").default;
    mockSearchParams.date = todayISO();
    mockWaterEntries.list = [];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Nenhum registro de água neste dia.")).toBeTruthy();
    });
  });
});

// ─── Check-in (note) logging ──────────────────────────────────────────────────

describe("Check-in logging → day-log data freshness", () => {
  it("performs a full cache invalidation after saving a check-in note", async () => {
    const LogCheckInScreen = require("../app/log-checkin").default;
    mockCreateCheckInMutateAsync.mockResolvedValue(undefined);

    const { getByText } = render(<LogCheckInScreen />);

    await act(async () => {
      fireEvent.press(getByText("Salvar nota"));
      await flushAsync();
    });

    // log-checkin calls queryClient.invalidateQueries() with no arguments —
    // this guarantees day-log-checkin (and all other stale queries) are refetched.
    expect(mockInvalidateQueries).toHaveBeenCalledWith();
  });

  it("day-log screen shows a check-in note immediately after the query returns fresh data", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    mockCheckIns.list = [
      {
        id: 42,
        note: "Ótimo dia, 5km de corrida concluídos!",
        date: today,
        photoUrl: null,
      },
    ];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Ótimo dia, 5km de corrida concluídos!")).toBeTruthy();
    });
  });

  it("day-log screen shows the empty state when no check-in exists", async () => {
    const DayLogScreen = require("../app/day-log").default;
    mockSearchParams.date = todayISO();
    mockCheckIns.list = [];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Nenhum check-in registrado neste dia.")).toBeTruthy();
    });
  });

  it("day-log screen shows 'Sem anotação.' when check-in has no note text", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    mockCheckIns.list = [{ id: 7, note: null, date: today, photoUrl: null }];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Sem anotação.")).toBeTruthy();
    });
  });
});

// ─── Exercise logging ─────────────────────────────────────────────────────────

describe("Exercise logging → day-log data freshness", () => {
  it("invalidates the day-log-exercise query key after saving an exercise", async () => {
    const LogExerciseScreen = require("../app/log-exercise").default;
    mockCreateExerciseMutateAsync.mockResolvedValue(undefined);

    const { getByPlaceholderText, getByText } = render(<LogExerciseScreen />);

    await act(async () => {
      fireEvent.changeText(
        getByPlaceholderText("Ex: corrida 5km, musculação 40min, natação..."),
        "Corrida 5km",
      );
    });

    await act(async () => {
      fireEvent.press(getByText("Salvar treino"));
      await flushAsync();
    });

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ["day-log-exercise", todayISO()],
    });
  });

  it("day-log screen shows an exercise entry immediately after the query returns fresh data", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    mockExerciseEntries.list = [
      {
        id: 10,
        description: "Corrida 5km no parque",
        durationMin: 30,
        calorieEstimate: 280,
        date: today,
      },
    ];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Corrida 5km no parque")).toBeTruthy();
    });
  });

  it("day-log screen shows duration and calorie metadata for the exercise entry", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    mockExerciseEntries.list = [
      {
        id: 11,
        description: "Musculação",
        durationMin: 45,
        calorieEstimate: 350,
        date: today,
      },
    ];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("45 min")).toBeTruthy();
      expect(getByText("350 kcal")).toBeTruthy();
    });
  });

  it("day-log screen shows multiple exercise entries after the query returns all of them", async () => {
    const DayLogScreen = require("../app/day-log").default;
    const today = todayISO();
    mockSearchParams.date = today;

    mockExerciseEntries.list = [
      {
        id: 20,
        description: "Corrida matinal",
        durationMin: 20,
        calorieEstimate: null,
        date: today,
      },
      {
        id: 21,
        description: "Natação à tarde",
        durationMin: 40,
        calorieEstimate: 400,
        date: today,
      },
    ];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Corrida matinal")).toBeTruthy();
      expect(getByText("Natação à tarde")).toBeTruthy();
    });
  });

  it("day-log screen shows empty state when no exercises exist", async () => {
    const DayLogScreen = require("../app/day-log").default;
    mockSearchParams.date = todayISO();
    mockExerciseEntries.list = [];

    const { getByText } = render(<DayLogScreen />);

    await waitFor(() => {
      expect(getByText("Nenhum exercício registrado neste dia.")).toBeTruthy();
    });
  });
});
