import { formatDisplayDate, isoToDisplayDate, displayToIsoDate } from "./dateFormat";

describe("Brazilian date display", () => {
  it("formats date-only values without shifting their day", () => {
    expect(isoToDisplayDate("2026-10-30")).toBe("30/10/2026");
    expect(formatDisplayDate("2026-01-05")).toBe("05/01/2026");
    expect(formatDisplayDate("2024-02-29")).toBe("29/02/2024");
  });

  it("formats timestamps numerically", () => {
    expect(formatDisplayDate("2026-10-30T12:00:00Z")).toBe("30/10/2026");
  });

  it("keeps the existing input contract in ISO", () => {
    expect(displayToIsoDate("30/10/2026")).toBe("2026-10-30");
    expect(displayToIsoDate("30/02/2026")).toBeNull();
    expect(isoToDisplayDate(null)).toBe("");
  });
});
