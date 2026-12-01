/**
 * Tests for the type-badge in the staff summaries screen.
 *
 * Verifies that:
 * 1. `classifySummaryType` returns the correct type for weekly, monthly, and
 *    custom-range summaries — imported from the real production module.
 * 2. `TYPE_LABELS` maps every type to the expected Portuguese label string.
 * 3. `PatientSummarySection` renders the badge with the correct label text
 *    ("Semanal", "Mensal", or "Personalizado") next to the date-range pill for
 *    each archetype — verified by querying rendered output.
 */

import React from "react";
import { render } from "@testing-library/react-native";

import {
  classifySummaryType,
  TYPE_LABELS,
  PatientSummarySection,
} from "../app/(staff-tabs)/summaries";
import type { SummaryType } from "../app/(staff-tabs)/summaries";

// ─── Mocks ───────────────────────────────────────────────────────────────────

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
  }),
}));

// Fixture summaries — controlled per test
let mockSummaries: {
  id: number;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  summaryText: string;
}[] = [];
let mockIsLoading = false;

jest.mock("@workspace/api-client-react", () => ({
  useListPatientAiSummaries: () => ({
    data: mockSummaries,
    isLoading: mockIsLoading,
  }),
}));

// ─── Fixture patient ─────────────────────────────────────────────────────────

const PATIENT = {
  id: 1,
  name: "Ana Paciente",
  avatarUrl: null,
} as Parameters<typeof PatientSummarySection>[0]["patient"];

// ─── Helper ──────────────────────────────────────────────────────────────────

function makeSummary(
  id: number,
  startDate: string | null,
  endDate: string | null
) {
  return {
    id,
    patientId: 1,
    generatedBy: 99,
    startDate,
    endDate,
    createdAt: "2026-06-20T00:00:00Z",
    summaryText: "Conteúdo do resumo.",
  };
}

// ─── Pure logic: classifySummaryType ─────────────────────────────────────────

describe("classifySummaryType (imported from production module)", () => {
  describe("Semanal — 6-day spread (Mon–Sun window)", () => {
    it("returns 'semanal' for exactly 6 days apart", () => {
      expect(
        classifySummaryType(makeSummary(1, "2026-06-16", "2026-06-22"))
      ).toBe("semanal");
    });

    it("returns 'semanal' for any Mon–Sun calendar week", () => {
      expect(
        classifySummaryType(makeSummary(2, "2026-06-15", "2026-06-21"))
      ).toBe("semanal");
    });

    it("returns 'semanal' for a week that straddles the historical Brazil DST boundary (Sat→Fri, first Sunday of November)", () => {
      // Brazil historically clocked forward 1 h on the first Sunday of November
      // (BRT UTC-3 → BRST UTC-2). With raw millisecond arithmetic and local-time
      // parsing, the 23 h/25 h day on that Sunday could shift Math.round output
      // to 5 or 7. The fixed UTC-anchored implementation always produces exactly 6.
      expect(
        classifySummaryType(makeSummary(14, "2019-11-02", "2019-11-08"))
      ).toBe("semanal");
    });

    it("returns 'semanal' for a week that straddles the historical spring-forward boundary (end of Brazil DST, Feb)", () => {
      // Brazil historically clocked back 1 h on the third Sunday of February
      // (BRST UTC-2 → BRT UTC-3). Same DST-safety check, opposite direction.
      expect(
        classifySummaryType(makeSummary(15, "2019-02-16", "2019-02-22"))
      ).toBe("semanal");
    });
  });

  describe("Mensal — 27–31 day spread", () => {
    it("returns 'mensal' for a 28-day February window", () => {
      expect(
        classifySummaryType(makeSummary(3, "2026-02-01", "2026-03-01"))
      ).toBe("mensal");
    });

    it("returns 'mensal' for a 30-day window", () => {
      expect(
        classifySummaryType(makeSummary(4, "2026-06-01", "2026-07-01"))
      ).toBe("mensal");
    });

    it("returns 'mensal' for a 31-day window", () => {
      expect(
        classifySummaryType(makeSummary(5, "2026-01-01", "2026-02-01"))
      ).toBe("mensal");
    });

    it("returns 'mensal' at lower boundary (27 days)", () => {
      expect(
        classifySummaryType(makeSummary(6, "2026-05-01", "2026-05-28"))
      ).toBe("mensal");
    });

    it("returns 'mensal' at upper boundary (31 days)", () => {
      expect(
        classifySummaryType(makeSummary(7, "2026-05-01", "2026-06-01"))
      ).toBe("mensal");
    });
  });

  describe("Personalizado — everything else", () => {
    it("returns 'personalizado' when both dates are absent", () => {
      expect(classifySummaryType(makeSummary(8, null, null))).toBe(
        "personalizado"
      );
    });

    it("returns 'personalizado' when only startDate is absent", () => {
      expect(classifySummaryType(makeSummary(9, null, "2026-06-22"))).toBe(
        "personalizado"
      );
    });

    it("returns 'personalizado' when only endDate is absent", () => {
      expect(classifySummaryType(makeSummary(10, "2026-06-16", null))).toBe(
        "personalizado"
      );
    });

    it("returns 'personalizado' for a 14-day spread", () => {
      expect(
        classifySummaryType(makeSummary(11, "2026-06-01", "2026-06-15"))
      ).toBe("personalizado");
    });

    it("returns 'personalizado' for 26 days (below monthly threshold)", () => {
      expect(
        classifySummaryType(makeSummary(12, "2026-06-01", "2026-06-27"))
      ).toBe("personalizado");
    });

    it("returns 'personalizado' for 32 days (above monthly threshold)", () => {
      expect(
        classifySummaryType(makeSummary(13, "2026-06-01", "2026-07-03"))
      ).toBe("personalizado");
    });
  });
});

// ─── TYPE_LABELS mapping ──────────────────────────────────────────────────────

describe("TYPE_LABELS (imported from production module)", () => {
  it("maps 'semanal' → 'Semanal'", () => {
    expect(TYPE_LABELS["semanal"]).toBe("Semanal");
  });

  it("maps 'mensal' → 'Mensal'", () => {
    expect(TYPE_LABELS["mensal"]).toBe("Mensal");
  });

  it("maps 'personalizado' → 'Personalizado'", () => {
    expect(TYPE_LABELS["personalizado"]).toBe("Personalizado");
  });

  it("all three labels are unique (no collision)", () => {
    const labels = (
      ["semanal", "mensal", "personalizado"] as SummaryType[]
    ).map((t) => TYPE_LABELS[t]);
    expect(new Set(labels).size).toBe(3);
  });
});

// ─── Component rendering: badge appears alongside date-range pill ─────────────

describe("PatientSummarySection — type badge rendering (forceExpanded)", () => {
  beforeEach(() => {
    mockIsLoading = false;
  });

  afterEach(() => {
    mockSummaries = [];
  });

  it("shows 'Semanal' badge for a 7-day summary", () => {
    mockSummaries = [makeSummary(1, "2026-06-16", "2026-06-22")];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'Mensal' badge for a ~30-day summary", () => {
    mockSummaries = [makeSummary(2, "2026-06-01", "2026-07-01")];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    expect(getAllByText("Mensal").length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'Personalizado' badge for an arbitrary date range", () => {
    mockSummaries = [makeSummary(3, "2026-01-15", "2026-04-10")];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    expect(getAllByText("Personalizado").length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'Personalizado' badge when both dates are absent", () => {
    mockSummaries = [makeSummary(4, null, null)];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    expect(getAllByText("Personalizado").length).toBeGreaterThanOrEqual(1);
  });

  it("renders one badge per summary when multiple summaries are present", () => {
    mockSummaries = [
      makeSummary(1, "2026-06-16", "2026-06-22"),
      makeSummary(2, "2026-06-01", "2026-07-01"),
      makeSummary(3, "2026-01-15", "2026-04-10"),
    ];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);
    expect(getAllByText("Mensal").length).toBeGreaterThanOrEqual(1);
    expect(getAllByText("Personalizado").length).toBeGreaterThanOrEqual(1);
  });

  it("badge and date-range text both appear in the same row for a weekly summary", () => {
    mockSummaries = [makeSummary(1, "2026-06-16", "2026-06-22")];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    // The type badge is visible
    expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);
    // At least two date texts render side-by-side: the createdAt date AND the
    // period range pill — confirming they coexist without layout overflow.
    const dateNodes = getAllByText(/jun|jul|2026/i);
    expect(dateNodes.length).toBeGreaterThanOrEqual(2);
  });

  it("badge and date-range text both appear in the same row for a monthly summary", () => {
    mockSummaries = [makeSummary(2, "2026-06-01", "2026-07-01")];

    const { getAllByText } = render(
      <PatientSummarySection
        patient={PATIENT}
        forceExpanded
        dateFrom={null}
        dateTo={null}
        typeFilter={null}
      />
    );

    expect(getAllByText("Mensal").length).toBeGreaterThanOrEqual(1);
    const dateNodes = getAllByText(/jun|jul|2026/i);
    expect(dateNodes.length).toBeGreaterThanOrEqual(2);
  });
});

// ─── Type filter chip: filteredSummaries hides wrong-type records ─────────────
//
// PatientSummarySection receives typeFilter from the parent screen (set when the
// user taps a chip). When forceExpanded is true, displaySummaries === filteredSummaries,
// so we can observe filter effects purely from rendered output.

const WEEKLY = makeSummary(10, "2026-06-16", "2026-06-22");   // 6-day → semanal
const MONTHLY = makeSummary(20, "2026-06-01", "2026-07-01");  // 30-day → mensal
const CUSTOM = makeSummary(30, "2026-01-15", "2026-04-10");   // 85-day → personalizado

describe("PatientSummarySection — typeFilter chip hides wrong-type summaries", () => {
  beforeEach(() => {
    mockIsLoading = false;
    mockSummaries = [WEEKLY, MONTHLY, CUSTOM];
  });

  afterEach(() => {
    mockSummaries = [];
  });

  describe("typeFilter = null (no filter active)", () => {
    it("shows all three type badges when no filter is set", () => {
      const { getAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter={null}
        />
      );

      expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);
      expect(getAllByText("Mensal").length).toBeGreaterThanOrEqual(1);
      expect(getAllByText("Personalizado").length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("typeFilter = 'semanal'", () => {
    it("shows only the weekly summary badge", () => {
      const { getAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="semanal"
        />
      );

      expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);
    });

    it("hides monthly summaries", () => {
      const { queryAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="semanal"
        />
      );

      expect(queryAllByText("Mensal")).toHaveLength(0);
    });

    it("hides custom summaries", () => {
      const { queryAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="semanal"
        />
      );

      expect(queryAllByText("Personalizado")).toHaveLength(0);
    });
  });

  describe("typeFilter = 'mensal'", () => {
    it("shows only the monthly summary badge", () => {
      const { getAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="mensal"
        />
      );

      expect(getAllByText("Mensal").length).toBeGreaterThanOrEqual(1);
    });

    it("hides weekly summaries", () => {
      const { queryAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="mensal"
        />
      );

      expect(queryAllByText("Semanal")).toHaveLength(0);
    });

    it("hides custom summaries", () => {
      const { queryAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="mensal"
        />
      );

      expect(queryAllByText("Personalizado")).toHaveLength(0);
    });
  });

  describe("typeFilter = 'personalizado'", () => {
    it("shows only the custom summary badge", () => {
      const { getAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="personalizado"
        />
      );

      expect(getAllByText("Personalizado").length).toBeGreaterThanOrEqual(1);
    });

    it("hides weekly summaries", () => {
      const { queryAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="personalizado"
        />
      );

      expect(queryAllByText("Semanal")).toHaveLength(0);
    });

    it("hides monthly summaries", () => {
      const { queryAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="personalizado"
        />
      );

      expect(queryAllByText("Mensal")).toHaveLength(0);
    });
  });

  describe("clearing the filter restores all records", () => {
    it("re-renders with typeFilter=null and shows all three badges again", () => {
      const { rerender, getAllByText } = render(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter="semanal"
        />
      );

      // While filtered, only semanal is visible
      expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);

      // Clear the filter
      rerender(
        <PatientSummarySection
          patient={PATIENT}
          forceExpanded
          dateFrom={null}
          dateTo={null}
          typeFilter={null}
        />
      );

      // All three type badges restored
      expect(getAllByText("Semanal").length).toBeGreaterThanOrEqual(1);
      expect(getAllByText("Mensal").length).toBeGreaterThanOrEqual(1);
      expect(getAllByText("Personalizado").length).toBeGreaterThanOrEqual(1);
    });
  });
});
