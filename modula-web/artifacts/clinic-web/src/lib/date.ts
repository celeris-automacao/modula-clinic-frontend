import { format, isValid, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export function parseDate(value: string): Date | undefined {
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = parseDate(value);
  return date ? format(date, "dd/MM/yyyy", { locale: ptBR }) : value;
}

export function toIsoDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}
