export function formatDateInput(value: string): string {
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (isoDate) return `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`;

  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function parseDateInput(value: string): string | undefined {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;

  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    date.getFullYear() !== Number(year)
    || date.getMonth() !== Number(month) - 1
    || date.getDate() !== Number(day)
  ) {
    return undefined;
  }
  return `${year}-${month}-${day}`;
}

export function formatCpf(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function isValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;

  const digits = cpf.split("").map(Number);
  const checkDigit = (length: number) => {
    const sum = digits.slice(0, length).reduce((total, digit, index) => total + digit * (length + 1 - index), 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  return checkDigit(9) === digits[9] && checkDigit(10) === digits[10];
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 || digits.length === 11;
}

/** Error message for an optional CPF field, or null when empty or valid. */
export function getCpfError(value: string, label = "CPF"): string | null {
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length !== 11) return `${label} deve ter 11 dígitos.`;
  return isValidCpf(digits) ? null : `${label} inválido.`;
}

/** Error message for an optional phone field, or null when empty or valid. */
export function getPhoneError(value: string): string | null {
  if (!value.replace(/\D/g, "")) return null;
  return isValidPhone(value) ? null : "Telefone deve ter 10 ou 11 dígitos (DDD + número).";
}

export function formatRg(value: string): string {
  const normalized = value.toUpperCase().replace(/[^0-9X]/g, "");
  const hasCheckDigit = normalized.length > 8;
  const mainDigits = normalized.replace(/X/g, "").slice(0, 8);
  const checkDigit = hasCheckDigit ? normalized.slice(-1) : "";

  if (mainDigits.length <= 2) return mainDigits + checkDigit;
  if (mainDigits.length <= 5) return `${mainDigits.slice(0, 2)}.${mainDigits.slice(2)}${checkDigit ? `-${checkDigit}` : ""}`;
  const formatted = `${mainDigits.slice(0, 2)}.${mainDigits.slice(2, 5)}.${mainDigits.slice(5)}`;
  return checkDigit ? `${formatted}-${checkDigit}` : formatted;
}

export function formatZipCode(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function formatDecimalInput(value: string, decimalPlaces = 2): string {
  const normalized = value.replace(/[^\d.,]/g, "");
  const separatorIndex = Math.max(normalized.lastIndexOf(","), normalized.lastIndexOf("."));
  if (separatorIndex === -1) return normalized.replace(/\D/g, "");

  const integer = normalized.slice(0, separatorIndex).replace(/\D/g, "");
  const fraction = normalized.slice(separatorIndex + 1).replace(/\D/g, "").slice(0, decimalPlaces);
  return `${integer},${fraction}`;
}

export function parseDecimalInput(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : undefined;
}
