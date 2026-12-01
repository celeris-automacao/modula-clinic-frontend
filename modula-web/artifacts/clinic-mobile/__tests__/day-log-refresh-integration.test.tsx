/**
 * Integration tests: day-log screen shows fresh data immediately after logging.
 *
 * These tests use a real QueryClient (not mocked) and controllable queryFns to
 * exercise the full cache-invalidation → refetch → re-render cycle while
 * DayLogScreen stays mounted — proving the app wiring works end-to-end without
 * a manual pull-to-refresh.
 *
 * Flow per scenario:
 *   1. Render DayLogScreen inside a real QueryClientProvider.
 *   2. Wait for the initial (empty) state to settle.
 *   3. Update the mock queryFn to return the newly-logged entry.
 *   4. Call queryClient.invalidateQueries with the same key the logging screen uses.
 *   5. Assert the new entry appears without re-mounting the screen.
 */

import React from "react";
import { Platform } from "react-native";
import { render, act, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DayLogScreen from "../app/day-log";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
const mockSearchParams: { date?: string } = {};
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => mockSearchParams,
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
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
  }),
}));

// ─── Controllable queryFns (must start with "mock" for jest.mock hoisting) ────
// These are updated per-test to return different data before and after logging.
const mockWaterQueryFn = jest.fn();
const mockCheckInQueryFn = jest.fn();
const mockExerciseQueryFn = jest.fn();

// ─── Mock: @workspace/api-client-react ────────────────────────────────────────
// Hooks are implemented using the REAL useQuery so the QueryClient's
// invalidation → refetch → re-render cycle is exercised end-to-end.
jest.mock("@workspace/api-client-react", () => {
  const { useQuery } = require("@tanstack/react-query");
  return {
    useListWaterEntries: (_params: unknown, options: { query?: { queryKey?: unknown[] } }) =>
      useQuery({
        queryKey: options?.query?.queryKey ?? ["day-log-water-fallback"],
        queryFn: mockWaterQueryFn,
      }),
    useListCheckIns: (_params: unknown, options: { query?: { queryKey?: unknown[] } }) =>
      useQuery({
        queryKey: options?.query?.queryKey ?? ["day-log-checkin-fallback"],
        queryFn: mockCheckInQueryFn,
      }),
    useListExerciseEntries: (_params: unknown, options: { query?: { queryKey?: unknown[] } }) =>
      useQuery({
        queryKey: options?.query?.queryKey ?? ["day-log-exercise-fallback"],
        queryFn: mockExerciseQueryFn,
      }),
  };
});

// ─── Helpers ─────────────────────────────────────────────────────────────────
function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
        staleTime: 0,
      },
    },
  });
}

function renderDayLog(queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <DayLogScreen />
    </QueryClientProvider>,
  );
}

// ─── Setup ────────────────────────────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  mockSearchParams.date = todayISO();
  Platform.OS = "ios" as typeof Platform.OS;
});

// ─── Water logging integration ────────────────────────────────────────────────

describe("Integration: water logging → day-log shows fresh data on return", () => {
  it("shows a logged water entry after invalidating the day-log-water cache key", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    // Phase 1: no entries yet (what DayLog shows before any logging)
    mockWaterQueryFn.mockResolvedValue([]);
    mockCheckInQueryFn.mockResolvedValue([]);
    mockExerciseQueryFn.mockResolvedValue([]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("Nenhum registro de água neste dia.")).toBeTruthy();
    });

    // Phase 2: patient logs water in log-water.tsx, then log-water invalidates the key.
    // Update the queryFn so the next fetch returns the new entry.
    mockWaterQueryFn.mockResolvedValue([{ id: 1, amountMl: 500, date: today }]);

    // This is the exact call made by log-water.tsx after a successful save:
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["day-log-water", today] });
    });

    // DayLog must show the new entry without the patient manually pulling to refresh.
    await waitFor(() => {
      expect(getByText("500 ml no total")).toBeTruthy();
    });
  });

  it("shows the cumulative total when multiple water entries are logged across sessions", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    // Start with one existing entry (250 ml from earlier in the day)
    mockWaterQueryFn.mockResolvedValue([{ id: 1, amountMl: 250, date: today }]);
    mockCheckInQueryFn.mockResolvedValue([]);
    mockExerciseQueryFn.mockResolvedValue([]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("250 ml no total")).toBeTruthy();
    });

    // Patient logs another 350 ml — log-water adds the entry and invalidates.
    mockWaterQueryFn.mockResolvedValue([
      { id: 1, amountMl: 250, date: today },
      { id: 2, amountMl: 350, date: today },
    ]);

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["day-log-water", today] });
    });

    await waitFor(() => {
      expect(getByText("600 ml no total")).toBeTruthy();
    });
  });
});

// ─── Check-in logging integration ─────────────────────────────────────────────

describe("Integration: check-in logging → day-log shows fresh data on return", () => {
  it("shows a saved check-in note after the full cache is invalidated", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    // Phase 1: no check-in yet
    mockWaterQueryFn.mockResolvedValue([]);
    mockCheckInQueryFn.mockResolvedValue([]);
    mockExerciseQueryFn.mockResolvedValue([]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("Nenhum check-in registrado neste dia.")).toBeTruthy();
    });

    // Phase 2: patient saves a note in log-checkin.tsx.
    // log-checkin calls queryClient.invalidateQueries() with NO arguments,
    // which marks every active query as stale and triggers refetch.
    mockCheckInQueryFn.mockResolvedValue([
      { id: 42, note: "Treino concluído, me sinto ótima!", date: today, photoUrl: null },
    ]);

    await act(async () => {
      // No arguments = invalidate all queries (matches log-checkin.tsx behaviour exactly)
      await queryClient.invalidateQueries();
    });

    await waitFor(() => {
      expect(getByText("Treino concluído, me sinto ótima!")).toBeTruthy();
    });
  });

  it("shows updated note text when an existing check-in is edited and cache is invalidated", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    // Start: note from earlier in the day
    mockWaterQueryFn.mockResolvedValue([]);
    mockCheckInQueryFn.mockResolvedValue([
      { id: 5, note: "Nota inicial.", date: today, photoUrl: null },
    ]);
    mockExerciseQueryFn.mockResolvedValue([]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("Nota inicial.")).toBeTruthy();
    });

    // Patient edits the note — log-checkin PATCHes and then invalidates all.
    mockCheckInQueryFn.mockResolvedValue([
      { id: 5, note: "Nota atualizada depois do jantar.", date: today, photoUrl: null },
    ]);

    await act(async () => {
      await queryClient.invalidateQueries();
    });

    await waitFor(() => {
      expect(getByText("Nota atualizada depois do jantar.")).toBeTruthy();
    });
  });
});

// ─── Exercise logging integration ─────────────────────────────────────────────

describe("Integration: exercise logging → day-log shows fresh data on return", () => {
  it("shows a logged exercise after invalidating the day-log-exercise cache key", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    // Phase 1: no exercises yet
    mockWaterQueryFn.mockResolvedValue([]);
    mockCheckInQueryFn.mockResolvedValue([]);
    mockExerciseQueryFn.mockResolvedValue([]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("Nenhum exercício registrado neste dia.")).toBeTruthy();
    });

    // Phase 2: patient saves an exercise in log-exercise.tsx, which then invalidates the key.
    mockExerciseQueryFn.mockResolvedValue([
      {
        id: 10,
        description: "Corrida 5km no parque",
        durationMin: 30,
        calorieEstimate: 280,
        date: today,
      },
    ]);

    // This is the exact call made by log-exercise.tsx after a successful save:
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["day-log-exercise", today] });
    });

    await waitFor(() => {
      expect(getByText("Corrida 5km no parque")).toBeTruthy();
    });
  });

  it("shows duration and calorie metadata immediately after the exercise is logged", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    mockWaterQueryFn.mockResolvedValue([]);
    mockCheckInQueryFn.mockResolvedValue([]);
    mockExerciseQueryFn.mockResolvedValue([]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("Nenhum exercício registrado neste dia.")).toBeTruthy();
    });

    mockExerciseQueryFn.mockResolvedValue([
      {
        id: 11,
        description: "Musculação",
        durationMin: 45,
        calorieEstimate: 350,
        date: today,
      },
    ]);

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["day-log-exercise", today] });
    });

    await waitFor(() => {
      expect(getByText("45 min")).toBeTruthy();
      expect(getByText("350 kcal")).toBeTruthy();
    });
  });

  it("shows all exercises when multiple entries are logged and the key is invalidated once", async () => {
    const today = todayISO();
    const queryClient = makeQueryClient();

    mockWaterQueryFn.mockResolvedValue([]);
    mockCheckInQueryFn.mockResolvedValue([]);
    // One exercise already logged this morning
    mockExerciseQueryFn.mockResolvedValue([
      {
        id: 20,
        description: "Corrida matinal",
        durationMin: 20,
        calorieEstimate: null,
        date: today,
      },
    ]);

    const { getByText } = renderDayLog(queryClient);

    await waitFor(() => {
      expect(getByText("Corrida matinal")).toBeTruthy();
    });

    // Patient logs a second exercise in the afternoon
    mockExerciseQueryFn.mockResolvedValue([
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
    ]);

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["day-log-exercise", today] });
    });

    await waitFor(() => {
      expect(getByText("Corrida matinal")).toBeTruthy();
      expect(getByText("Natação à tarde")).toBeTruthy();
    });
  });
});
