import { describe, expect, it } from "vitest";
import {
  formatCpf,
  formatDecimalInput,
  formatDateInput,
  formatPhone,
  formatRg,
  formatZipCode,
  isValidCpf,
  parseDecimalInput,
  parseDateInput,
} from "./input-masks";

describe("Brazilian input masks", () => {
  it("formats dates while typing and accepts valid day-first dates", () => {
    expect(formatDateInput("20061991")).toBe("20/06/1991");
    expect(formatDateInput("2026-10-31")).toBe("31/10/2026");
    expect(formatDateInput("3102")).toBe("31/02");
    expect(parseDateInput("20/06/1991")).toBe("1991-06-20");
    expect(parseDateInput("31/02/1991")).toBeUndefined();
  });

  it("formats CPF, phone, RG and CEP from digits or pasted values", () => {
    expect(formatCpf("12345678909")).toBe("123.456.789-09");
    expect(formatPhone("11999999999")).toBe("(11) 99999-9999");
    expect(formatRg("123456789")).toBe("12.345.678-9");
    expect(formatRg("12345678X")).toBe("12.345.678-X");
    expect(formatZipCode("12345678")).toBe("12345-678");
  });

  it("validates CPF check digits", () => {
    expect(isValidCpf("111.444.777-35")).toBe(true);
    expect(isValidCpf("123.456.789-00")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("limits each value to the supported number of digits", () => {
    expect(formatCpf("123456789091234")).toBe("123.456.789-09");
    expect(formatPhone("119999999991234")).toBe("(11) 99999-9999");
    expect(formatZipCode("123456789")).toBe("12345-678");
  });

  it("uses the Brazilian decimal comma while preserving a numeric value for saving", () => {
    expect(formatDecimalInput("80.5", 1)).toBe("80,5");
    expect(formatDecimalInput("65,0", 1)).toBe("65,0");
    expect(formatDecimalInput("1.234,56")).toBe("1234,56");
    expect(formatDecimalInput("12,345")).toBe("12,34");
    expect(parseDecimalInput("80,5")).toBe(80.5);
    expect(parseDecimalInput("")).toBeUndefined();
  });
});
