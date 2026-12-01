/**
 * Helpers to present dates to Brazilian users as DD/MM/AAAA while the API
 * and database always store/expect ISO `YYYY-MM-DD` strings.
 */

/** Converts an ISO `YYYY-MM-DD` string to a `DD/MM/AAAA` display string. */
export function isoToDisplayDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return "";
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

/** Keeps date-only values independent of timezone; timestamps use local time. */
export function formatDisplayDate(value: string): string {
  return isoToDisplayDate(value) || new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Converts a `DD/MM/AAAA` display string to an ISO `YYYY-MM-DD` string.
 * Returns `null` if the input isn't a well-formed, valid calendar date.
 */
export function displayToIsoDate(display: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const dayNum = Number(day);
  const monthNum = Number(month);
  const yearNum = Number(year);

  const date = new Date(yearNum, monthNum - 1, dayNum);
  const isValidCalendarDate =
    date.getFullYear() === yearNum &&
    date.getMonth() === monthNum - 1 &&
    date.getDate() === dayNum;
  if (!isValidCalendarDate) return null;

  return `${year}-${month}-${day}`;
}

/**
 * Applies a `DD/MM/AAAA` input mask as the user types, inserting `/`
 * separators automatically and stripping non-digit characters.
 */
export function maskDateInput(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);

  let masked = day;
  if (month) masked += `/${month}`;
  if (year) masked += `/${year}`;
  return masked;
}

/**
 * Applies a Brazilian CPF mask as the user types: `000.000.000-00`.
 */
export function maskCpfInput(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  const a = digits.slice(0, 3);
  const b = digits.slice(3, 6);
  const c = digits.slice(6, 9);
  const d = digits.slice(9, 11);
  let masked = a;
  if (b) masked += `.${b}`;
  if (c) masked += `.${c}`;
  if (d) masked += `-${d}`;
  return masked;
}

/**
 * Applies a Brazilian ZIP code (CEP) mask as the user types: `00000-000`.
 */
export function maskCepInput(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  if (digits.length === 0) return "";
  const prefix = digits.slice(0, 5);
  const suffix = digits.slice(5, 8);
  return suffix ? `${prefix}-${suffix}` : prefix;
}

/**
 * Applies a simple Brazilian phone number mask as the user types:
 * `(DD) NNNNN-NNNN` (mobile, 9 digits) or `(DD) NNNN-NNNN` (landline, 8 digits).
 */
export function maskPhoneInput(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";

  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);

  let masked = `(${ddd}`;
  if (ddd.length === 2) masked += ") ";

  if (rest.length <= 4) {
    masked += rest;
  } else if (rest.length <= 8) {
    masked += `${rest.slice(0, 4)}-${rest.slice(4)}`;
  } else {
    masked += `${rest.slice(0, 5)}-${rest.slice(5)}`;
  }

  return masked;
}
