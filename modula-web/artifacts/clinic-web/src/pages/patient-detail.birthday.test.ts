import { describe, it, expect } from "vitest";
import { daysUntilNextBirthday } from "./patient-detail";

const TODAY = new Date("2026-07-01T08:00:00");

describe("daysUntilNextBirthday", () => {
  it("returns null when dateOfBirth is null", () => {
    expect(daysUntilNextBirthday(null, TODAY)).toBeNull();
  });

  it("returns null when dateOfBirth is undefined", () => {
    expect(daysUntilNextBirthday(undefined, TODAY)).toBeNull();
  });

  it("returns null when dateOfBirth is an empty string", () => {
    expect(daysUntilNextBirthday("", TODAY)).toBeNull();
  });

  it("returns 0 when birthday is today", () => {
    expect(daysUntilNextBirthday("1990-07-01", TODAY)).toBe(0);
  });

  it("returns 7 when birthday is exactly 7 days away", () => {
    expect(daysUntilNextBirthday("1990-07-08", TODAY)).toBe(7);
  });

  it("returns 8 when birthday is exactly 8 days away", () => {
    expect(daysUntilNextBirthday("1990-07-09", TODAY)).toBe(8);
  });

  it("rolls over to next year when birthday already passed this year", () => {
    const days = daysUntilNextBirthday("1990-06-30", TODAY);
    expect(days).toBeGreaterThan(7);
  });

  it("handles Dec 31 birthday correctly in the same year when today is early in the year", () => {
    const earlyJan = new Date("2026-01-01T08:00:00");
    const days = daysUntilNextBirthday("1990-12-31", earlyJan);
    expect(days).toBe(364);
  });
});
