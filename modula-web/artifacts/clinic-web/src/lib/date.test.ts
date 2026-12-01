import { describe, expect, it } from "vitest";
import { formatDate, parseDate, toIsoDate } from "./date";

describe("Brazilian date formatting", () => {
  it("uses day/month/year for date-only values without shifting the day", () => {
    expect(formatDate("2026-10-30")).toBe("30/10/2026");
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
    expect(formatDate("2024-02-29")).toBe("29/02/2024");
    expect(parseDate("2026-10-30")?.getDate()).toBe(30);
  });

  it("keeps local calendar selections in ISO for the API", () => {
    expect(toIsoDate(new Date(2026, 9, 30))).toBe("2026-10-30");
  });

  it("formats timestamps and preserves masked birth dates", () => {
    expect(formatDate("2026-10-30T12:00:00Z")).toBe("30/10/2026");
    expect(formatDate("**/05/1985")).toBe("**/05/1985");
  });

  it("handles absent dates and rejects impossible calendar dates", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate(undefined)).toBe("");
    expect(parseDate("2026-02-30")).toBeUndefined();
  });
});
