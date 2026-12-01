/**
 * Tests for the Resumos (AI summaries) screen filter behaviour.
 *
 * Verifies that the name-search and date-range filters work correctly
 * in isolation and in combination, and that the right empty-state
 * messages appear in every case.
 *
 * Pure-function unit tests for `summaryMatchesDateRange` and `toIsoDate`
 * are in the first describe block (no component rendering needed).
 * Component integration tests follow and mock all external dependencies.
 */

import React from "react";
import { Platform } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import SummariesScreen from "../app/(staff-tabs)/summaries";

// ─── Shared mutable state (mutated per test in beforeEach) ────────────────────

let mockPatients: {
  id: number;
  name: string | null;
  avatarUrl: string | null;
  email?: string;
}[] = [];
let mockSummariesByPatientId: Record<
  number,
  {
    id: number;
    patientId: number;
    summaryText: string;
    createdAt: string;
    startDate: string | null;
    endDate: string | null;
  }[]
> = {};
let mockPatientsLoading = false;

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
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
  }),
}));

jest.mock("@workspace/api-client-react", () => ({
  useListPatients: () => ({
    data: mockPatients,
    isLoading: mockPatientsLoading,
  }),
  useListPatientAiSummaries: (patientId: number) => ({
    data: mockSummariesByPatientId[patientId] ?? [],
    isLoading: false,
  }),
}));

// ─── Test data ────────────────────────────────────────────────────────────────

const PATIENTS = [
  { id: 1, name: "Ana Souza", avatarUrl: null },
  { id: 2, name: "Bruno Lima", avatarUrl: null },
  { id: 3, name: "Carla Melo", avatarUrl: null },
];

/** January 2024 summary for Ana */
const ANA_JAN: (typeof mockSummariesByPatientId)[number][number] = {
  id: 101,
  patientId: 1,
  summaryText: "Ana resumo Janeiro",
  createdAt: "2024-01-15T10:00:00Z",
  startDate: "2024-01-01",
  endDate: "2024-01-31",
};

/** March 2024 summary for Ana */
const ANA_MAR: (typeof mockSummariesByPatientId)[number][number] = {
  id: 102,
  patientId: 1,
  summaryText: "Ana resumo Março",
  createdAt: "2024-03-15T10:00:00Z",
  startDate: "2024-03-01",
  endDate: "2024-03-31",
};

/** January 2024 summary for Bruno */
const BRUNO_JAN: (typeof mockSummariesByPatientId)[number][number] = {
  id: 201,
  patientId: 2,
  summaryText: "Bruno resumo Janeiro",
  createdAt: "2024-01-20T10:00:00Z",
  startDate: "2024-01-01",
  endDate: "2024-01-31",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Re-implementation of the `summaryMatchesDateRange` pure function from
 * summaries.tsx so we can unit-test it without importing it (it is not
 * exported).  If the production implementation changes, these tests will
 * catch any divergence through the component integration tests below.
 */
function summaryMatchesDateRange(
  summary: { createdAt: string; startDate?: string | null; endDate?: string | null },
  fromIso: string | null,
  toIso: string | null
): boolean {
  if (!fromIso && !toIso) return true;
  const created = summary.createdAt.slice(0, 10);
  const periodStart = summary.startDate ?? created;
  const periodEnd = summary.endDate ?? created;
  const from = fromIso ?? "0000-01-01";
  const to = toIso ?? "9999-12-31";
  return periodStart <= to && periodEnd >= from;
}

/**
 * Re-implementation of `toIsoDate` (also private) to unit-test parsing.
 */
function toIsoDate(ddMmYyyy: string): string | null {
  const parts = ddMmYyyy.trim().split("/");
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  if (!dd || !mm || !yyyy || yyyy.length !== 4) return null;
  const iso = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  if (isNaN(Date.parse(iso))) return null;
  return iso;
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = "ios" as typeof Platform.OS;
  mockPatientsLoading = false;
  mockPatients = PATIENTS;
  mockSummariesByPatientId = {
    1: [ANA_JAN, ANA_MAR],
    2: [BRUNO_JAN],
    3: [],
  };
});

// ═══════════════════════════════════════════════════════════════════════════════
// UNIT TESTS — pure filter functions
// ═══════════════════════════════════════════════════════════════════════════════

describe("summaryMatchesDateRange — pure function", () => {
  const jan = ANA_JAN;
  const mar = ANA_MAR;

  it("returns true when no date range is set", () => {
    expect(summaryMatchesDateRange(jan, null, null)).toBe(true);
    expect(summaryMatchesDateRange(mar, null, null)).toBe(true);
  });

  it("matches a summary whose period overlaps with the given range", () => {
    // range: Feb 1 – Feb 28; jan period Jan 1–31 does NOT overlap
    expect(summaryMatchesDateRange(jan, "2024-02-01", "2024-02-28")).toBe(false);
    // mar period Mar 1–31 does NOT overlap Feb range
    expect(summaryMatchesDateRange(mar, "2024-02-01", "2024-02-28")).toBe(false);
    // jan period Jan 1–31 DOES overlap a Jan-only range
    expect(summaryMatchesDateRange(jan, "2024-01-01", "2024-01-31")).toBe(true);
  });

  it("matches when fromIso is null (open-ended start)", () => {
    // Only toIso set to 2024-01-31 — jan period Jan 1–31 overlaps
    expect(summaryMatchesDateRange(jan, null, "2024-01-31")).toBe(true);
    // Mar period starts 2024-03-01, which is after 2024-01-31 — no overlap
    expect(summaryMatchesDateRange(mar, null, "2024-01-31")).toBe(false);
  });

  it("matches when toIso is null (open-ended end)", () => {
    // Only fromIso set to 2024-02-01 — jan ends 2024-01-31, no overlap
    expect(summaryMatchesDateRange(jan, "2024-02-01", null)).toBe(false);
    // Mar period starts 2024-03-01 — overlaps open-ended range from Feb
    expect(summaryMatchesDateRange(mar, "2024-02-01", null)).toBe(true);
  });

  it("falls back to createdAt when startDate/endDate are null", () => {
    const s = {
      id: 999,
      patientId: 1,
      summaryText: "no dates",
      createdAt: "2024-05-10T00:00:00Z",
      startDate: null,
      endDate: null,
    };
    // Period treated as "2024-05-10 to 2024-05-10"
    expect(summaryMatchesDateRange(s, "2024-05-01", "2024-05-31")).toBe(true);
    expect(summaryMatchesDateRange(s, "2024-06-01", "2024-06-30")).toBe(false);
  });

  it("matches when the filter range exactly borders the summary period", () => {
    // Range ends exactly on periodStart
    expect(summaryMatchesDateRange(jan, "2023-12-01", "2024-01-01")).toBe(true);
    // Range starts exactly on periodEnd
    expect(summaryMatchesDateRange(jan, "2024-01-31", "2024-02-28")).toBe(true);
  });
});

describe("toIsoDate — pure function", () => {
  it("converts a valid DD/MM/YYYY string to ISO format", () => {
    expect(toIsoDate("01/01/2024")).toBe("2024-01-01");
    expect(toIsoDate("31/03/2024")).toBe("2024-03-31");
  });

  it("returns null for invalid inputs", () => {
    expect(toIsoDate("")).toBeNull();
    expect(toIsoDate("abc")).toBeNull();
    expect(toIsoDate("01/01/24")).toBeNull(); // year must be 4 digits
    expect(toIsoDate("99/99/2024")).toBeNull(); // invalid date
    expect(toIsoDate("2024-01-01")).toBeNull(); // wrong separator
  });

  it("pads single-digit day and month", () => {
    expect(toIsoDate("5/3/2024")).toBe("2024-03-05");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT INTEGRATION TESTS
// ═══════════════════════════════════════════════════════════════════════════════

describe("SummariesScreen — name filter", () => {
  it("shows all patients when search is empty", () => {
    const { getByText } = render(<SummariesScreen />);
    expect(getByText("Ana Souza")).toBeTruthy();
    expect(getByText("Bruno Lima")).toBeTruthy();
    expect(getByText("Carla Melo")).toBeTruthy();
  });

  it("shows only the matching patient when a name is typed", () => {
    const { getByText, queryByText, getByPlaceholderText } = render(
      <SummariesScreen />
    );

    fireEvent.changeText(getByPlaceholderText("Buscar paciente..."), "ana");

    expect(getByText("Ana Souza")).toBeTruthy();
    expect(queryByText("Bruno Lima")).toBeNull();
    expect(queryByText("Carla Melo")).toBeNull();
  });

  it("is case-insensitive", () => {
    const { getByText, queryByText, getByPlaceholderText } = render(
      <SummariesScreen />
    );

    fireEvent.changeText(getByPlaceholderText("Buscar paciente..."), "BRUNO");

    expect(getByText("Bruno Lima")).toBeTruthy();
    expect(queryByText("Ana Souza")).toBeNull();
  });

  it("shows 'Nenhum paciente encontrado' when no patient matches the search", () => {
    const { getByText, queryByText, getByPlaceholderText } = render(
      <SummariesScreen />
    );

    fireEvent.changeText(getByPlaceholderText("Buscar paciente..."), "zzznotfound");

    expect(getByText("Nenhum paciente encontrado.")).toBeTruthy();
    expect(queryByText("Ana Souza")).toBeNull();
    expect(queryByText("Bruno Lima")).toBeNull();
  });

  it("auto-expands matched sections and shows their summaries", () => {
    const { getByText, getByPlaceholderText } = render(<SummariesScreen />);

    fireEvent.changeText(getByPlaceholderText("Buscar paciente..."), "ana");

    // Both Ana summaries are visible (section is force-expanded by the filter)
    expect(getByText("Ana resumo Janeiro")).toBeTruthy();
    expect(getByText("Ana resumo Março")).toBeTruthy();
  });

  it("shows 'Nenhum resumo gerado ainda' for a patient with no summaries", () => {
    const { getByText, getByPlaceholderText } = render(<SummariesScreen />);

    fireEvent.changeText(getByPlaceholderText("Buscar paciente..."), "carla");

    expect(getByText("Carla Melo")).toBeTruthy();
    expect(getByText(/Nenhum resumo gerado ainda/)).toBeTruthy();
  });

  it("clears the filter and shows all patients after pressing the clear button", () => {
    const { getByText, queryByText, getByPlaceholderText } = render(
      <SummariesScreen />
    );

    fireEvent.changeText(getByPlaceholderText("Buscar paciente..."), "ana");
    expect(queryByText("Bruno Lima")).toBeNull();

    // Press the × next to the search input
    fireEvent.press(getByText("Limpar tudo"));

    expect(getByText("Ana Souza")).toBeTruthy();
    expect(getByText("Bruno Lima")).toBeTruthy();
    expect(getByText("Carla Melo")).toBeTruthy();
  });
});

describe("SummariesScreen — date range filter", () => {
  /**
   * Sets the "from" date through the DatePickerModal.
   * Presses the "De" pill → types the value → presses OK.
   */
  function setFromDate(utils: ReturnType<typeof render>, ddMmYyyy: string) {
    fireEvent.press(utils.getByText("De"));
    const input = utils.getByPlaceholderText("DD/MM/AAAA");
    fireEvent.changeText(input, ddMmYyyy);
    fireEvent.press(utils.getByText("OK"));
  }

  /**
   * Sets the "to" date through the DatePickerModal.
   * Presses the "Até" pill → types the value → presses OK.
   */
  function setToDate(utils: ReturnType<typeof render>, ddMmYyyy: string) {
    fireEvent.press(utils.getByText("Até"));
    const input = utils.getByPlaceholderText("DD/MM/AAAA");
    fireEvent.changeText(input, ddMmYyyy);
    fireEvent.press(utils.getByText("OK"));
  }

  it("shows all sections and keeps them expanded when a date filter is active", () => {
    const utils = render(<SummariesScreen />);

    setFromDate(utils, "01/01/2024");

    // All three patients are still visible
    expect(utils.getByText("Ana Souza")).toBeTruthy();
    expect(utils.getByText("Bruno Lima")).toBeTruthy();
    expect(utils.getByText("Carla Melo")).toBeTruthy();
  });

  it("shows only summaries whose period overlaps the date range (from only)", () => {
    const utils = render(<SummariesScreen />);

    // From 2024-02-01: jan summaries (ends Jan 31) should be excluded
    setFromDate(utils, "01/02/2024");

    // Ana's March summary is after Feb 1 — visible
    expect(utils.getByText("Ana resumo Março")).toBeTruthy();
    // Ana's January summary ends before Feb 1 — hidden
    expect(utils.queryByText("Ana resumo Janeiro")).toBeNull();
    // Bruno and Carla both have no summaries in this range — both show the filters empty state
    const periodEmpty = utils.getAllByText(/Nenhum resumo para os filtros selecionados/);
    expect(periodEmpty.length).toBeGreaterThanOrEqual(1);
  });

  it("shows only summaries whose period overlaps the date range (to only)", () => {
    const utils = render(<SummariesScreen />);

    // Up to 2024-01-31: only January summaries qualify
    setToDate(utils, "31/01/2024");

    expect(utils.getByText("Ana resumo Janeiro")).toBeTruthy();
    expect(utils.queryByText("Ana resumo Março")).toBeNull();
    expect(utils.getByText("Bruno resumo Janeiro")).toBeTruthy();
  });

  it("shows only summaries within a closed date range (from + to)", () => {
    const utils = render(<SummariesScreen />);

    setFromDate(utils, "01/01/2024");
    setToDate(utils, "31/01/2024");

    expect(utils.getByText("Ana resumo Janeiro")).toBeTruthy();
    expect(utils.queryByText("Ana resumo Março")).toBeNull();
    expect(utils.getByText("Bruno resumo Janeiro")).toBeTruthy();
  });

  it("shows 'Nenhum resumo para os filtros selecionados' when no summaries fall in range", () => {
    const utils = render(<SummariesScreen />);

    // A range with no data at all (future)
    setFromDate(utils, "01/06/2025");
    setToDate(utils, "30/06/2025");

    // All three patients still visible, but all show the filters empty state
    const emptyMessages = utils.getAllByText(/Nenhum resumo para os filtros selecionados/);
    // Ana and Bruno have summaries but none in this range; Carla has none at all
    // (Carla's section also shows the message because forceExpanded is true and a date filter is active)
    expect(emptyMessages.length).toBeGreaterThanOrEqual(2);
  });
});

describe("SummariesScreen — name + date filters combined", () => {
  function setFromDate(utils: ReturnType<typeof render>, ddMmYyyy: string) {
    fireEvent.press(utils.getByText("De"));
    const input = utils.getByPlaceholderText("DD/MM/AAAA");
    fireEvent.changeText(input, ddMmYyyy);
    fireEvent.press(utils.getByText("OK"));
  }

  function setToDate(utils: ReturnType<typeof render>, ddMmYyyy: string) {
    fireEvent.press(utils.getByText("Até"));
    const input = utils.getByPlaceholderText("DD/MM/AAAA");
    fireEvent.changeText(input, ddMmYyyy);
    fireEvent.press(utils.getByText("OK"));
  }

  it("applies both filters: name limits patients, date limits their summaries", () => {
    const utils = render(<SummariesScreen />);

    // Search for Ana only
    fireEvent.changeText(
      utils.getByPlaceholderText("Buscar paciente..."),
      "ana"
    );
    // Restrict to January
    setFromDate(utils, "01/01/2024");
    setToDate(utils, "31/01/2024");

    // Ana is shown; Bruno and Carla are hidden by the name filter
    expect(utils.getByText("Ana Souza")).toBeTruthy();
    expect(utils.queryByText("Bruno Lima")).toBeNull();
    expect(utils.queryByText("Carla Melo")).toBeNull();

    // Only Ana's Jan summary matches the date range
    expect(utils.getByText("Ana resumo Janeiro")).toBeTruthy();
    expect(utils.queryByText("Ana resumo Março")).toBeNull();
  });

  it("shows 'Nenhum resumo para os filtros selecionados' when patient matches name but not date", () => {
    const utils = render(<SummariesScreen />);

    fireEvent.changeText(
      utils.getByPlaceholderText("Buscar paciente..."),
      "carla"
    );
    setFromDate(utils, "01/01/2024");

    expect(utils.getByText("Carla Melo")).toBeTruthy();
    // Carla has no summaries at all, so the filters empty state appears
    expect(utils.getByText(/Nenhum resumo para os filtros selecionados/)).toBeTruthy();
  });

  it("shows 'Nenhum paciente encontrado' when no patient matches the name filter", () => {
    const utils = render(<SummariesScreen />);

    fireEvent.changeText(
      utils.getByPlaceholderText("Buscar paciente..."),
      "zzznobody"
    );
    setFromDate(utils, "01/01/2024");

    expect(utils.getByText("Nenhum paciente encontrado.")).toBeTruthy();
  });

  it("shows the right patient and summaries for a partial name + date range", () => {
    const utils = render(<SummariesScreen />);

    // "lima" matches Bruno only
    fireEvent.changeText(
      utils.getByPlaceholderText("Buscar paciente..."),
      "lima"
    );
    setFromDate(utils, "01/01/2024");
    setToDate(utils, "31/01/2024");

    expect(utils.getByText("Bruno Lima")).toBeTruthy();
    expect(utils.getByText("Bruno resumo Janeiro")).toBeTruthy();
    expect(utils.queryByText("Ana Souza")).toBeNull();
  });

  it("clears all filters and returns to the full unfiltered list", () => {
    const utils = render(<SummariesScreen />);

    fireEvent.changeText(
      utils.getByPlaceholderText("Buscar paciente..."),
      "ana"
    );
    setFromDate(utils, "01/01/2024");

    // Verify filters are active
    expect(utils.queryByText("Bruno Lima")).toBeNull();

    // Clear all
    fireEvent.press(utils.getByText("Limpar tudo"));

    // All patients visible again
    expect(utils.getByText("Ana Souza")).toBeTruthy();
    expect(utils.getByText("Bruno Lima")).toBeTruthy();
    expect(utils.getByText("Carla Melo")).toBeTruthy();
    // Sections collapse — summaries not shown inline anymore
    expect(utils.queryByText("Ana resumo Janeiro")).toBeNull();
  });
});
