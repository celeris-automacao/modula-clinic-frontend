/**
 * Unit tests for day-log.tsx screen.
 *
 * Verifies:
 * 1. The screen reads the `date` route param and shows the formatted date in the header
 * 2. When a day has data (check-in note, water entries, exercise entries) — each section
 *    renders its content correctly
 * 3. When a day has NO data — all three sections show their "empty" placeholder messages
 * 4. The back button is wired to router.back()
 * 5. Action buttons (Add/Edit) appear only when viewing today's date, not past dates
 * 6. Clicking action buttons navigates to the correct logging screens
 */

import React from "react";
import { Platform, TouchableOpacity } from "react-native";
import { render, fireEvent } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import DayLogScreen, { isValidDateStr, formatDateLabel } from "../app/day-log";

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// Define mock functions INSIDE the factory to avoid babel-jest hoisting issues.
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));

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
    warning: "#F59E0B",
  }),
}));

// Spy handles are replaced per test group.
const mockUseListCheckIns = jest.fn();
const mockUseListWaterEntries = jest.fn();
const mockUseListExerciseEntries = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useListCheckIns: (...args: unknown[]) => mockUseListCheckIns(...args),
  useListWaterEntries: (...args: unknown[]) => mockUseListWaterEntries(...args),
  useListExerciseEntries: (...args: unknown[]) =>
    mockUseListExerciseEntries(...args),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setupParams(date: string) {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ date });
}

function setupApiData({
  checkIns = [],
  waterEntries = [],
  exerciseEntries = [],
  isLoading = false,
}: {
  checkIns?: object[];
  waterEntries?: object[];
  exerciseEntries?: object[];
  isLoading?: boolean;
}) {
  mockUseListCheckIns.mockReturnValue({ data: checkIns, isLoading });
  mockUseListWaterEntries.mockReturnValue({ data: waterEntries, isLoading });
  mockUseListExerciseEntries.mockReturnValue({
    data: exerciseEntries,
    isLoading,
  });
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = "ios" as typeof Platform.OS;
});

// ─── Tests: back button ───────────────────────────────────────────────────────

describe("DayLogScreen — back button", () => {
  it("calls router.back() when the back button is pressed", () => {
    setupParams("2026-06-15");
    setupApiData({});

    const { UNSAFE_getAllByType } = render(<DayLogScreen />);

    // The header contains exactly one TouchableOpacity — the back button.
    // (Feather is mocked to null so the button has no text children.)
    const touchables = UNSAFE_getAllByType(TouchableOpacity);
    expect(touchables.length).toBeGreaterThan(0);

    fireEvent.press(touchables[0]!);

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

// ─── Tests: header date label ──────────────────────────────────────────────────

describe("DayLogScreen — header date label", () => {
  it("displays the formatted date from the route param", () => {
    setupParams("2026-06-15");
    setupApiData({});

    const { getByText } = render(<DayLogScreen />);

    // formatDateLabel("2026-06-15") → "15 de junho de 2026"
    expect(getByText("15 de junho de 2026")).toBeTruthy();
  });

  it("displays a different date correctly", () => {
    setupParams("2026-01-01");
    setupApiData({});

    const { getByText } = render(<DayLogScreen />);

    expect(getByText("1 de janeiro de 2026")).toBeTruthy();
  });
});

// ─── Tests: day with data ──────────────────────────────────────────────────────

describe("DayLogScreen — day WITH data", () => {
  const TARGET_DATE = "2026-06-20";

  beforeEach(() => {
    setupParams(TARGET_DATE);
    setupApiData({
      checkIns: [{ id: "ci1", note: "Me senti muito bem hoje.", date: TARGET_DATE }],
      waterEntries: [
        { id: "w1", amountMl: 300, date: TARGET_DATE },
        { id: "w2", amountMl: 500, date: TARGET_DATE },
      ],
      exerciseEntries: [
        {
          id: "e1",
          description: "Corrida leve",
          durationMin: 30,
          calorieEstimate: 250,
          date: TARGET_DATE,
        },
      ],
    });
  });

  it("shows the check-in note text", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Me senti muito bem hoje.")).toBeTruthy();
  });

  it("shows the total water in ml", () => {
    const { getByText } = render(<DayLogScreen />);
    // 300 + 500 = 800 ml
    expect(getByText("800 ml no total")).toBeTruthy();
  });

  it("renders individual water entry amounts", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("300 ml")).toBeTruthy();
    expect(getByText("500 ml")).toBeTruthy();
  });

  it("shows the exercise description", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Corrida leve")).toBeTruthy();
  });

  it("shows exercise duration", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("30 min")).toBeTruthy();
  });

  it("shows exercise calorie estimate", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("250 kcal")).toBeTruthy();
  });

  it("does NOT show any empty-state messages when all categories have data", () => {
    const { queryByText } = render(<DayLogScreen />);
    expect(queryByText("Nenhum check-in registrado neste dia.")).toBeNull();
    expect(queryByText("Nenhum registro de água neste dia.")).toBeNull();
    expect(queryByText("Nenhum exercício registrado neste dia.")).toBeNull();
  });
});

// ─── Tests: day with no data ──────────────────────────────────────────────────

describe("DayLogScreen — day with NO data", () => {
  const TARGET_DATE = "2026-06-10";

  beforeEach(() => {
    setupParams(TARGET_DATE);
    setupApiData({
      checkIns: [],
      waterEntries: [],
      exerciseEntries: [],
    });
  });

  it("shows the empty check-in message", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Nenhum check-in registrado neste dia.")).toBeTruthy();
  });

  it("shows the empty water message", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Nenhum registro de água neste dia.")).toBeTruthy();
  });

  it("shows the empty exercise message", () => {
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Nenhum exercício registrado neste dia.")).toBeTruthy();
  });

  it("does NOT show any data-content elements when all categories are empty", () => {
    const { queryByText } = render(<DayLogScreen />);
    expect(queryByText(/ml no total/)).toBeNull();
  });
});

// ─── Tests: check-in with no note ─────────────────────────────────────────────

describe("DayLogScreen — check-in with no note text", () => {
  it("shows 'Sem anotação.' when a check-in exists but note is null", () => {
    setupParams("2026-06-05");
    setupApiData({
      checkIns: [{ id: "ci2", note: null, date: "2026-06-05" }],
      waterEntries: [],
      exerciseEntries: [],
    });

    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Sem anotação.")).toBeTruthy();
  });
});

// ─── Unit: isValidDateStr ──────────────────────────────────────────────────────

describe("isValidDateStr", () => {
  it("accepts a valid ISO date", () => {
    expect(isValidDateStr("2026-06-15")).toBe(true);
  });

  it("accepts the first day of the year", () => {
    expect(isValidDateStr("2026-01-01")).toBe(true);
  });

  it("accepts the last day of a long month", () => {
    expect(isValidDateStr("2026-12-31")).toBe(true);
  });

  it("rejects month 13", () => {
    expect(isValidDateStr("2026-13-01")).toBe(false);
  });

  it("rejects month 00", () => {
    expect(isValidDateStr("2026-00-01")).toBe(false);
  });

  it("rejects day 00", () => {
    expect(isValidDateStr("2026-06-00")).toBe(false);
  });

  it("rejects day 99", () => {
    expect(isValidDateStr("2026-13-99")).toBe(false);
  });

  it("rejects February 30th", () => {
    expect(isValidDateStr("2026-02-30")).toBe(false);
  });

  it("rejects a random string", () => {
    expect(isValidDateStr("not-a-date")).toBe(false);
  });

  it("rejects an empty string", () => {
    expect(isValidDateStr("")).toBe(false);
  });

  it("rejects a partial date", () => {
    expect(isValidDateStr("2026-06")).toBe(false);
  });
});

// ─── Unit: formatDateLabel ─────────────────────────────────────────────────────

describe("formatDateLabel", () => {
  it("formats a valid date in Portuguese", () => {
    expect(formatDateLabel("2026-06-15")).toBe("15 de junho de 2026");
  });

  it("formats January correctly", () => {
    expect(formatDateLabel("2026-01-01")).toBe("1 de janeiro de 2026");
  });

  it("returns the raw string unchanged for invalid dates", () => {
    expect(formatDateLabel("2026-13-99")).toBe("2026-13-99");
    expect(formatDateLabel("not-a-date")).toBe("not-a-date");
  });
});

// ─── Tests: malformed date param ──────────────────────────────────────────────

describe("DayLogScreen — malformed date param", () => {
  const MALFORMED_CASES = [
    "2026-13-99",
    "not-a-date",
    "2026-02-30",
    "2026-00-01",
    "",
  ];

  for (const badDate of MALFORMED_CASES) {
    it(`shows the error state for date="${badDate}"`, () => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ date: badDate });
      setupApiData({});

      const { getByText } = render(<DayLogScreen />);

      expect(getByText("Data inválida")).toBeTruthy();
      expect(getByText("A data informada não é válida.")).toBeTruthy();
    });
  }

  it("shows the error state when the date param is missing (undefined)", () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    setupApiData({});

    const { getByText } = render(<DayLogScreen />);

    expect(getByText("Data inválida")).toBeTruthy();
    expect(getByText("A data informada não é válida.")).toBeTruthy();
  });

  it("queries have enabled:false when date is malformed", () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ date: "2026-13-99" });
    setupApiData({});

    render(<DayLogScreen />);

    expect(mockUseListCheckIns).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    );
    expect(mockUseListWaterEntries).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    );
    expect(mockUseListExerciseEntries).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    );
  });

  it("queries have enabled:false when date param is missing", () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    setupApiData({});

    render(<DayLogScreen />);

    expect(mockUseListCheckIns).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    );
    expect(mockUseListWaterEntries).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    );
    expect(mockUseListExerciseEntries).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: expect.objectContaining({ enabled: false }) }),
    );
  });

  it("back button in error state calls router.back()", () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ date: "bad-date" });
    setupApiData({});

    const { getByText } = render(<DayLogScreen />);

    fireEvent.press(getByText("Voltar"));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

// ─── Tests: action buttons — today vs past date ────────────────────────────────
//
// The screen computes:
//   const isToday = safeDate === new Date().toISOString().split("T")[0]
//
// We freeze the system clock to "2026-07-01" so tests are deterministic.

const FIXED_TODAY = "2026-07-01";
const FIXED_PAST = "2026-06-01";

describe("DayLogScreen — action buttons visible only for today", () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(FIXED_TODAY + "T12:00:00.000Z"));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    setupApiData({ checkIns: [], waterEntries: [], exerciseEntries: [] });
  });

  it("shows 'Adicionar' buttons in all three cards when viewing today", () => {
    setupParams(FIXED_TODAY);
    const { getAllByText } = render(<DayLogScreen />);

    const addButtons = getAllByText("Adicionar");
    expect(addButtons.length).toBeGreaterThanOrEqual(2);
  });

  it("shows no action buttons when viewing a past date", () => {
    setupParams(FIXED_PAST);
    const { queryByText } = render(<DayLogScreen />);

    expect(queryByText("Adicionar")).toBeNull();
    expect(queryByText("Editar")).toBeNull();
  });

  it("shows 'Editar' (not 'Adicionar') in the check-in card when a check-in already exists for today", () => {
    setupParams(FIXED_TODAY);
    mockUseListCheckIns.mockReturnValue({
      data: [{ id: "ci-today", note: "Ótimo dia!", date: FIXED_TODAY }],
      isLoading: false,
    });
    const { getByText } = render(<DayLogScreen />);
    expect(getByText("Editar")).toBeTruthy();
  });

  it("still shows the three section cards when viewing a past date (just without buttons)", () => {
    setupParams(FIXED_PAST);
    const { getByText } = render(<DayLogScreen />);

    expect(getByText("Nota do dia")).toBeTruthy();
    expect(getByText("Hidratação")).toBeTruthy();
    expect(getByText("Exercícios")).toBeTruthy();
  });
});

// ─── Tests: action button navigation ──────────────────────────────────────────
//
// Pressing each action button should call router.push with the correct route.

describe("DayLogScreen — action button navigation", () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(FIXED_TODAY + "T12:00:00.000Z"));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    setupParams(FIXED_TODAY);
    setupApiData({ checkIns: [], waterEntries: [], exerciseEntries: [] });
  });

  it("pressing the check-in 'Adicionar' navigates to /log-checkin", () => {
    const { getAllByText } = render(<DayLogScreen />);
    const buttons = getAllByText("Adicionar");
    fireEvent.press(buttons[0]!);
    expect(router.push).toHaveBeenCalledWith("/log-checkin");
  });

  it("pressing the water 'Adicionar' navigates to /log-water", () => {
    const { getAllByText } = render(<DayLogScreen />);
    const buttons = getAllByText("Adicionar");
    fireEvent.press(buttons[1]!);
    expect(router.push).toHaveBeenCalledWith("/log-water");
  });

  it("pressing the exercise 'Adicionar' navigates to /log-exercise", () => {
    const { getAllByText } = render(<DayLogScreen />);
    const buttons = getAllByText("Adicionar");
    fireEvent.press(buttons[2]!);
    expect(router.push).toHaveBeenCalledWith("/log-exercise");
  });
});
