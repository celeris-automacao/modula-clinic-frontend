/**
 * Integration tests for the Resumos (Summaries) screen filter chips.
 *
 * Covers:
 * 1. "Semanal" chip → only weekly summaries shown, monthly ones hidden.
 * 2. "Limpar tudo" resets the type chip; all summaries re-appear after expand.
 * 3. Toggling the active chip off also clears the filter.
 * 4. Patient with zero summaries of the selected type → empty-state message.
 * 5. Patient with zero summaries at all → generic empty-state message.
 * 6. Multi-patient: filter affects each patient section independently and
 *    resets correctly for all of them when cleared.
 * 7. Pre-expanded section: a manually expanded section stays open and shows
 *    unfiltered results after "Limpar tudo".
 * 8. Combined filter (date range + type chip): "Limpar tudo" clears both.
 * 9. "Mensal" chip → only 27–31 day summaries shown, semanal ones hidden.
 * 10. "Personalizado" chip → only summaries outside semanal/mensal ranges shown.
 * 11. Edge case: summary with no startDate/endDate classifies as Personalizado.
 */

import React from "react";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import SummariesScreen from "../app/(staff-tabs)/summaries";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: useColors ──────────────────────────────────────────────────────────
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

// ─── Mock: @tanstack/react-query ──────────────────────────────────────────────
const mockInvalidateQueries = jest.fn().mockResolvedValue(undefined);
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

// ─── Shared test fixtures ─────────────────────────────────────────────────────
const PATIENT_A = { id: 1, name: "Ana Lima", avatarUrl: null };
const PATIENT_B = { id: 2, name: "Bruno Costa", avatarUrl: null };

/**
 * semanal: 6-day span  → classifySummaryType returns "semanal"
 * mensal : 30-day span → classifySummaryType returns "mensal"
 */
const SUMMARY_SEMANAL = {
  id: 101,
  patientId: 1,
  createdAt: "2026-06-10T00:00:00.000Z",
  startDate: "2026-06-01",
  endDate: "2026-06-07",
  summaryText: "Resumo semanal de Ana.",
  doctorNote: null,
  deletedAt: null,
};

const SUMMARY_MENSAL = {
  id: 102,
  patientId: 1,
  createdAt: "2026-06-05T00:00:00.000Z",
  startDate: "2026-05-01",
  endDate: "2026-05-31",
  summaryText: "Resumo mensal de Ana.",
  doctorNote: null,
  deletedAt: null,
};

// Bruno has only a mensal summary (different creation date for unique text matching).
const SUMMARY_MENSAL_B = {
  id: 201,
  patientId: 2,
  createdAt: "2026-06-03T00:00:00.000Z",
  startDate: "2026-05-01",
  endDate: "2026-05-31",
  summaryText: "Resumo mensal de Bruno.",
  doctorNote: null,
  deletedAt: null,
};

/**
 * personalizado: 14-day span → classifySummaryType returns "personalizado"
 * (days = 14, which is neither 6 nor in the 27–31 range)
 *
 * startDate/endDate are chosen in July so the period badge ("1 de jul – 14 de jul")
 * never matches the createdAt pattern "/15 de jun/i", keeping `getByText` unambiguous.
 */
const SUMMARY_PERSONALIZADO = {
  id: 103,
  patientId: 1,
  createdAt: "2026-06-15T00:00:00.000Z",
  startDate: "2026-07-01",
  endDate: "2026-07-15",
  summaryText: "Resumo personalizado de Ana.",
  doctorNote: null,
  deletedAt: null,
};

/**
 * personalizado (no-dates): missing startDate and endDate →
 * classifySummaryType returns "personalizado" immediately.
 */
const SUMMARY_NO_DATES = {
  id: 104,
  patientId: 1,
  createdAt: "2026-06-20T00:00:00.000Z",
  startDate: null as string | null,
  endDate: null as string | null,
  summaryText: "Resumo sem datas de Ana.",
  doctorNote: null,
  deletedAt: null,
};

// ─── Mock: @workspace/api-client-react ────────────────────────────────────────
// mockPatients controls which patients are rendered.
// mockSummariesByPatientId allows per-patient summary overrides; falls back to
// mockSummaries when the patient's id is not present in the map.

/**
 * Local fixture type — uses nullable startDate/endDate so that SUMMARY_NO_DATES
 * (which explicitly tests the no-dates classification path) is accepted alongside
 * the non-nullable semanal/mensal/personalizado fixtures.
 */
type SummaryFixture = {
  id: number;
  patientId: number;
  createdAt: string;
  startDate: string | null;
  endDate: string | null;
  summaryText: string;
  doctorNote: string | null;
  deletedAt: string | null;
};

let mockPatients: (typeof PATIENT_A)[] = [PATIENT_A];
let mockSummaries: SummaryFixture[] = [SUMMARY_SEMANAL, SUMMARY_MENSAL];
let mockSummariesByPatientId: Record<number, SummaryFixture[]> = {};

jest.mock("@workspace/api-client-react", () => ({
  useListPatients: () => ({ data: mockPatients, isLoading: false }),
  useListPatientAiSummaries: (patientId: number) => ({
    data:
      mockSummariesByPatientId[patientId] !== undefined
        ? mockSummariesByPatientId[patientId]
        : mockSummaries,
    isLoading: false,
  }),
}));

// Module initialisation on the first test in a suite can take a while because
// Jest needs to compile and JIT every import (expo, react-native, etc.).
// 15 s gives plenty of headroom without hiding genuine infinite loops.
jest.setTimeout(15_000);

// ─── Setup ────────────────────────────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  mockPatients = [PATIENT_A];
  mockSummaries = [SUMMARY_SEMANAL, SUMMARY_MENSAL];
  mockSummariesByPatientId = {};
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SummariesScreen — filter chips (single patient)", () => {
  it("pressing Semanal chip shows only weekly summaries and hides monthly ones", async () => {
    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Semanal"));
    });

    // typeFilter active → hasFilter = true → forceExpanded = true.
    // Only the semanal summary (created 10 jun) must appear.
    await waitFor(() => {
      expect(getByText(/10 de jun/i)).toBeTruthy();
    });
    // The mensal summary (created 5 jun) must be filtered out.
    expect(queryByText(/5 de jun/i)).toBeNull();
  });

  it("Limpar tudo resets the type chip and restores all summaries after manual expand", async () => {
    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Semanal"));
    });
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());
    expect(queryByText(/5 de jun/i)).toBeNull();

    // Clear all filters.
    await act(async () => {
      fireEvent.press(getByText("Limpar tudo"));
    });

    // "Limpar tudo" must disappear — hasFilter is now false.
    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());

    // forceExpanded is now false; expand the section manually.
    await act(async () => {
      fireEvent.press(getByText("Ana Lima"));
    });

    // Both summaries must be visible with no filter applied.
    await waitFor(() => {
      expect(getByText(/10 de jun/i)).toBeTruthy();
      expect(getByText(/5 de jun/i)).toBeTruthy();
    });
  });

  it("toggling the active chip off (pressing it again) also clears the filter", async () => {
    const { getAllByText, queryByText } = render(<SummariesScreen />);

    // First press — activate the filter. The section auto-expands and renders
    // summary text that also contains "semanal", so subsequent `getByText`
    // calls can match multiple accessible nodes. Use getAllByText and always
    // target [0] (the chip) to stay unambiguous.
    await act(async () => { fireEvent.press(getAllByText("Semanal")[0]); });
    await act(async () => { fireEvent.press(getAllByText("Semanal")[0]); });

    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());
  });

  it("shows empty-state message when no summaries match the selected type", async () => {
    mockSummaries = [SUMMARY_MENSAL]; // patient has only mensal, no semanal

    const { getByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Semanal"));
    });

    // Section auto-expands (forceExpanded = true) → filtered list is empty.
    await waitFor(() => {
      expect(
        getByText(/nenhum resumo para os filtros selecionados/i)
      ).toBeTruthy();
    });
  });

  it("shows generic empty-state when a patient has no summaries at all", async () => {
    mockSummaries = [];

    const { getByText } = render(<SummariesScreen />);

    // No filter → manual expand.
    await act(async () => { fireEvent.press(getByText("Ana Lima")); });

    await waitFor(() => {
      expect(getByText(/nenhum resumo gerado ainda/i)).toBeTruthy();
    });
  });
});

describe("SummariesScreen — multi-patient filter reset", () => {
  /**
   * Patient A: semanal summary only.
   * Patient B: mensal summary only.
   *
   * When "Semanal" is active:
   *   - Patient A section shows its semanal summary.
   *   - Patient B section shows the empty-filter message.
   *
   * After "Limpar tudo":
   *   - Both patient sections collapse (forceExpanded = false).
   *   - Expanding each one individually shows their full summaries.
   */
  it("filters each patient section independently and resets cleanly for all patients", async () => {
    mockPatients = [PATIENT_A, PATIENT_B];
    mockSummariesByPatientId = {
      1: [SUMMARY_SEMANAL],     // Ana  — semanal only
      2: [SUMMARY_MENSAL_B],    // Bruno — mensal only
    };

    const { getByText, queryByText, getAllByText } = render(<SummariesScreen />);

    // 1. Apply Semanal filter → both sections auto-expand.
    await act(async () => {
      fireEvent.press(getByText("Semanal"));
    });

    // Ana's semanal summary is visible.
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());

    // Bruno's section has no semanal summaries → shows filter empty-state.
    // There may be multiple occurrences (one per patient) — at least one must exist.
    await waitFor(() => {
      const msgs = getAllByText(/nenhum resumo para os filtros selecionados/i);
      expect(msgs.length).toBeGreaterThanOrEqual(1);
    });

    // Bruno's mensal creation date (3 jun) must NOT appear.
    expect(queryByText(/3 de jun/i)).toBeNull();

    // 2. Clear all filters.
    await act(async () => {
      fireEvent.press(getByText("Limpar tudo"));
    });

    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());

    // 3. Re-expand each patient section and verify all summaries are shown.
    await act(async () => { fireEvent.press(getByText("Ana Lima")); });
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());

    await act(async () => { fireEvent.press(getByText("Bruno Costa")); });
    await waitFor(() => expect(getByText(/3 de jun/i)).toBeTruthy());
  });
});

describe("SummariesScreen — pre-expanded section after filter reset", () => {
  /**
   * If the user manually expanded a patient section before a filter was applied,
   * the section's local `expanded` state is true.  After "Limpar tudo",
   * `forceExpanded` drops to false but `expanded` remains true, so the section
   * stays open and shows the unfiltered summary list without any extra tap.
   */
  it("stays open and shows all summaries after filter is cleared", async () => {
    const { getByText, getAllByText, queryByText } = render(<SummariesScreen />);

    // 1. Manually expand the patient section before any filter is applied.
    await act(async () => { fireEvent.press(getByText("Ana Lima")); });
    await waitFor(() => {
      expect(getByText(/10 de jun/i)).toBeTruthy();
      expect(getByText(/5 de jun/i)).toBeTruthy();
    });

    // 2. Apply the Semanal filter. forceExpanded takes over; local expanded is
    //    still true but displaySummaries now uses filteredSummaries.
    //    After the section is expanded, RNTL may find multiple accessible nodes
    //    matching "Semanal" (chip + aggregated section text), so use getAllByText.
    await act(async () => { fireEvent.press(getAllByText("Semanal")[0]); });
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());
    expect(queryByText(/5 de jun/i)).toBeNull();

    // 3. Clear the filter. forceExpanded drops to false; the local `expanded`
    //    flag is still true, so the section should remain open.
    await act(async () => { fireEvent.press(getByText("Limpar tudo")); });
    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());

    // Both summaries must be visible again — no extra tap required.
    expect(getByText(/10 de jun/i)).toBeTruthy();
    expect(getByText(/5 de jun/i)).toBeTruthy();
  });
});

describe("SummariesScreen — combined date-range + type chip composition", () => {
  /**
   * Both filters are active at the same time.  A summary must satisfy BOTH
   * the type chip AND the date-range filter to appear.
   *
   * Setup:
   *   - SUMMARY_SEMANAL: period 2026-06-01 → 2026-06-07, type = semanal
   *   - SUMMARY_MENSAL : period 2026-05-01 → 2026-05-31, type = mensal
   *
   * dateFrom = 15/05/2026 → both summaries' periods overlap that lower-bound,
   * so the date filter alone lets both through.  Only the "Semanal" type chip
   * trims the result to just the semanal summary.
   */
  it("shows only summaries that match BOTH the type chip and the date range", async () => {
    const { getByText, getByPlaceholderText, queryByText } = render(
      <SummariesScreen />
    );

    // 1. Activate the Semanal type chip → auto-expands.
    await act(async () => { fireEvent.press(getByText("Semanal")); });
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());

    // 2. Set dateFrom = 15/05/2026. Both summaries overlap this lower-bound,
    //    so the date filter alone would show both — only the type chip trims it.
    await act(async () => { fireEvent.press(getByText("De")); });
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText("DD/MM/AAAA"), "15/05/2026");
    });
    await act(async () => { fireEvent.press(getByText("OK")); });

    // Semanal summary (matches type AND date range) must appear.
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());

    // Mensal summary (passes date filter but fails type filter) must NOT appear.
    expect(queryByText(/5 de jun/i)).toBeNull();
  });

  /**
   * A semanal summary whose period lies entirely BEFORE the dateFrom bound
   * must NOT appear even though its type matches the active type chip.
   *
   * SUMMARY_SEMANAL period ends 2026-06-07.
   * dateFrom = 08/06/2026 → period [01/06, 07/06] does not overlap → filtered out.
   */
  it("hides a semanal summary outside the date range even when the type chip matches", async () => {
    const { getByText, getByPlaceholderText, queryByText } = render(
      <SummariesScreen />
    );

    // 1. Activate the Semanal type chip.
    await act(async () => { fireEvent.press(getByText("Semanal")); });
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());

    // 2. Set dateFrom = 08/06/2026 (one day after the semanal period ends).
    await act(async () => { fireEvent.press(getByText("De")); });
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText("DD/MM/AAAA"), "08/06/2026");
    });
    await act(async () => { fireEvent.press(getByText("OK")); });

    // The semanal summary type matches, but its period is out of range →
    // the empty-filter message must appear and the summary must not.
    await waitFor(() => {
      expect(
        getByText(/nenhum resumo para os filtros selecionados/i)
      ).toBeTruthy();
    });
    expect(queryByText(/10 de jun/i)).toBeNull();
  });

  /**
   * Clearing only the date pills (the ×-circle button) must leave the type
   * chip intact.  After clearing dates:
   *   - "De" / "Até" pills revert to their placeholder labels.
   *   - "Limpar tudo" remains visible (type chip still active).
   *   - The type filter still applies (only semanal summaries shown).
   */
  it("clearing only the date pills (×-circle) leaves the type chip active", async () => {
    const { getByText, getByPlaceholderText, queryByText } = render(
      <SummariesScreen />
    );

    // 1. Activate Semanal chip.
    await act(async () => { fireEvent.press(getByText("Semanal")); });
    await waitFor(() => expect(getByText(/10 de jun/i)).toBeTruthy());

    // 2. Set dateFrom = 01/06/2026.
    await act(async () => { fireEvent.press(getByText("De")); });
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText("DD/MM/AAAA"), "01/06/2026");
    });
    await act(async () => { fireEvent.press(getByText("OK")); });

    // Both filters are active; "Limpar tudo" is visible and the date pill
    // shows the chosen date (not the placeholder "De").
    await waitFor(() => expect(getByText("Limpar tudo")).toBeTruthy());
    expect(queryByText("De")).toBeNull();

    // 3. Clear only the date range by re-opening the "De" date picker
    //    (the pill now shows the chosen date "01/06/2026") and submitting an
    //    empty value.  This mirrors the ×-circle clear path without needing to
    //    target the icon button directly (Feather renders null in tests).
    await act(async () => { fireEvent.press(getByText("01/06/2026")); });
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText("DD/MM/AAAA"), "");
    });
    await act(async () => { fireEvent.press(getByText("OK")); });

    // Date pill must revert to "De" placeholder.
    await waitFor(() => expect(getByText("De")).toBeTruthy());

    // Type chip is still active → "Limpar tudo" must still appear.
    expect(getByText("Limpar tudo")).toBeTruthy();

    // Semanal summary is still visible (type filter still applied).
    expect(getByText(/10 de jun/i)).toBeTruthy();

    // Mensal summary (type mismatch) must still be hidden.
    expect(queryByText(/5 de jun/i)).toBeNull();
  });
});

describe("SummariesScreen — combined date-range + type chip filter reset", () => {
  /**
   * Sets both a date range (via the date-picker modal) and a type chip.
   * Pressing "Limpar tudo" must clear both simultaneously.
   */
  it("Limpar tudo clears date-range and type chip together", async () => {
    const { getByText, getByPlaceholderText, queryByText } = render(
      <SummariesScreen />
    );

    // 1. Activate the Semanal chip.
    await act(async () => { fireEvent.press(getByText("Semanal")); });
    await waitFor(() => expect(getByText("Limpar tudo")).toBeTruthy());

    // 2. Open the "De" date picker modal and enter a valid date.
    await act(async () => { fireEvent.press(getByText("De")); });
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText("DD/MM/AAAA"), "01/06/2026");
    });
    await act(async () => { fireEvent.press(getByText("OK")); });

    // Both filters are now active; "Limpar tudo" is visible.
    await waitFor(() => expect(getByText("Limpar tudo")).toBeTruthy());

    // 3. Clear everything at once.
    await act(async () => { fireEvent.press(getByText("Limpar tudo")); });

    // "Limpar tudo" must vanish (all filters cleared).
    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());

    // The "De" pill must have reverted to its placeholder label.
    expect(getByText("De")).toBeTruthy();
  });
});

describe("SummariesScreen — Mensal chip", () => {
  /**
   * Patient has one semanal (6-day) and one mensal (30-day) summary.
   * Pressing "Mensal" must show only the 30-day summary and hide the 6-day one.
   */
  it("pressing Mensal chip shows only monthly summaries and hides semanal ones", async () => {
    // Default mockSummaries = [SUMMARY_SEMANAL (10 jun), SUMMARY_MENSAL (5 jun)]
    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Mensal"));
    });

    // The mensal summary (created 5 jun) must appear.
    await waitFor(() => {
      expect(getByText(/5 de jun/i)).toBeTruthy();
    });
    // The semanal summary (created 10 jun) must be filtered out.
    expect(queryByText(/10 de jun/i)).toBeNull();
  });

  it("shows empty-state message when no summaries match Mensal", async () => {
    mockSummaries = [SUMMARY_SEMANAL]; // patient has only semanal, no mensal

    const { getByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Mensal"));
    });

    await waitFor(() => {
      expect(
        getByText(/nenhum resumo para os filtros selecionados/i)
      ).toBeTruthy();
    });
  });

  it("Limpar tudo after Mensal filter restores all summaries", async () => {
    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => { fireEvent.press(getByText("Mensal")); });
    await waitFor(() => expect(getByText(/5 de jun/i)).toBeTruthy());
    expect(queryByText(/10 de jun/i)).toBeNull();

    await act(async () => { fireEvent.press(getByText("Limpar tudo")); });
    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());

    // Re-expand manually and verify both summaries are shown.
    await act(async () => { fireEvent.press(getByText("Ana Lima")); });
    await waitFor(() => {
      expect(getByText(/10 de jun/i)).toBeTruthy();
      expect(getByText(/5 de jun/i)).toBeTruthy();
    });
  });
});

describe("SummariesScreen — Personalizado chip", () => {
  /**
   * Patient has semanal, mensal, and personalizado summaries.
   * Pressing "Personalizado" must show only the 14-day summary and hide the others.
   *
   * IMPORTANT: "/5 de jun/i" is intentionally avoided for the "hidden" assertions
   * because SUMMARY_PERSONALIZADO's createdAt renders as "15 de jun. de 2026",
   * and "15 de jun" is a substring match for "/5 de jun/i", causing false failures.
   * We use anchored patterns (/^5 de jun/i) or summaryText content where needed.
   */
  it("pressing Personalizado chip shows only custom-range summaries and hides semanal/mensal", async () => {
    mockSummaries = [SUMMARY_SEMANAL, SUMMARY_MENSAL, SUMMARY_PERSONALIZADO];

    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Personalizado"));
    });

    // The personalizado summary must appear (identified by its unique summaryText,
    // which is visible because forceExpanded = true opens every row).
    await waitFor(() => {
      expect(getByText(/Resumo personalizado de Ana/i)).toBeTruthy();
    });
    // Semanal (10 jun) and mensal (5 jun) summaries must not appear.
    // Use anchored pattern for "5 de jun" to avoid matching "15 de jun" (personalizado's createdAt).
    expect(queryByText(/10 de jun/i)).toBeNull();
    expect(queryByText(/^5 de jun/i)).toBeNull();
  });

  it("shows empty-state when no summaries match Personalizado", async () => {
    mockSummaries = [SUMMARY_SEMANAL, SUMMARY_MENSAL]; // none are personalizado

    const { getByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Personalizado"));
    });

    await waitFor(() => {
      expect(
        getByText(/nenhum resumo para os filtros selecionados/i)
      ).toBeTruthy();
    });
  });

  /**
   * Edge case: a summary with no startDate and no endDate must be classified
   * as "personalizado" (the classifySummaryType early-return path) and appear
   * when the Personalizado chip is active.
   */
  it("a summary with no startDate/endDate is classified as Personalizado and shown", async () => {
    mockSummaries = [SUMMARY_SEMANAL, SUMMARY_NO_DATES];

    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => {
      fireEvent.press(getByText("Personalizado"));
    });

    // The no-dates summary must appear (forceExpanded = true → summaryText visible).
    await waitFor(() => {
      expect(getByText(/Resumo sem datas de Ana/i)).toBeTruthy();
    });
    // The semanal summary's summaryText must not appear.
    expect(queryByText(/Resumo semanal de Ana/i)).toBeNull();
  });

  it("Limpar tudo after Personalizado filter restores all summaries", async () => {
    mockSummaries = [SUMMARY_SEMANAL, SUMMARY_MENSAL, SUMMARY_PERSONALIZADO];

    const { getByText, queryByText } = render(<SummariesScreen />);

    await act(async () => { fireEvent.press(getByText("Personalizado")); });
    // Only personalizado summary is visible while filter is active (via summaryText).
    await waitFor(() => expect(getByText(/Resumo personalizado de Ana/i)).toBeTruthy());
    expect(queryByText(/10 de jun/i)).toBeNull();
    expect(queryByText(/^5 de jun/i)).toBeNull();

    await act(async () => { fireEvent.press(getByText("Limpar tudo")); });
    await waitFor(() => expect(queryByText("Limpar tudo")).toBeNull());

    // Re-expand manually; all three summary rows must be visible via their dates.
    // After clearing, forceExpanded = false so individual rows are collapsed (no summaryText shown).
    // Use anchored /^5 de jun/i to avoid matching "15 de jun" (personalizado's createdAt date).
    await act(async () => { fireEvent.press(getByText("Ana Lima")); });
    await waitFor(() => {
      expect(getByText(/10 de jun/i)).toBeTruthy();   // SUMMARY_SEMANAL
      expect(getByText(/^5 de jun/i)).toBeTruthy();   // SUMMARY_MENSAL
      expect(getByText(/15 de jun/i)).toBeTruthy();   // SUMMARY_PERSONALIZADO
    });
  });
});
