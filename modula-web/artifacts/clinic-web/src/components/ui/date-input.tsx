import { useEffect, useState, type ComponentProps } from "react";
import { CalendarDays } from "lucide-react";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate, parseDate, toIsoDate } from "@/lib/date";
import { formatDateInput, parseDateInput } from "@/lib/input-masks";
import { cn } from "@/lib/utils";

type DateInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  placeholder?: string;
};

/** Displays Brazilian dates independently of browser locale; values stay ISO. */
export function DateInput({
  value,
  onValueChange,
  min,
  max,
  required = false,
  placeholder = "DD/MM/AAAA",
  className,
  disabled,
  name,
  "aria-label": ariaLabel,
  ...props
}: DateInputProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => formatDate(value));
  const selected = value ? parseDate(value) : undefined;
  const minimum = min ? parseDate(min) : undefined;
  const maximum = max ? parseDate(max) : undefined;
  const today = new Date();
  const defaultMonth = selected ?? (minimum && today < minimum ? minimum
    : maximum && today > maximum ? maximum : today);

  useEffect(() => {
    setDraft(formatDate(value));
  }, [value]);

  function handleChange(nextValue: string) {
    const formatted = formatDateInput(nextValue);
    setDraft(formatted);

    const isoDate = parseDateInput(formatted);
    if (isoDate && (!min || isoDate >= min) && (!max || isoDate <= max)) {
      onValueChange(isoDate);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <div className="relative">
        <Input
          {...props}
          aria-label={ariaLabel}
          aria-required={required || undefined}
          autoComplete="bday"
          disabled={disabled}
          inputMode="numeric"
          maxLength={10}
          placeholder={placeholder}
          required={required}
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          className={cn("pr-10", className)}
        />
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            aria-label={ariaLabel ? `Abrir calendário para ${ariaLabel}` : "Abrir calendário"}
            className="absolute right-0 top-0 h-full px-3 text-muted-foreground"
          >
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
      </div>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={ptBR}
          captionLayout="dropdown"
          selected={selected}
          defaultMonth={defaultMonth}
          startMonth={minimum ?? new Date(1900, 0, 1)}
          endMonth={maximum ?? new Date(new Date().getFullYear() + 100, 11, 31)}
          disabled={[
            ...(minimum ? [{ before: minimum }] : []),
            ...(maximum ? [{ after: maximum }] : []),
          ]}
          onSelect={(date) => {
            if (!date) return;
            const isoDate = toIsoDate(date);
            setDraft(formatDate(isoDate));
            onValueChange(isoDate);
            setOpen(false);
          }}
        />
        {!required && value && (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setDraft("");
                onValueChange("");
                setOpen(false);
              }}
            >
              Limpar data
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
