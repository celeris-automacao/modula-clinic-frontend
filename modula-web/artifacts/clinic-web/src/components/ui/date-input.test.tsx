import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DateInput } from "./date-input";

describe("DateInput", () => {
  it("displays DD/MM/YYYY and allows typing or pasting a date", () => {
    render(<DateInput value="2026-10-30" onValueChange={vi.fn()} aria-label="Data" />);
    expect(screen.getByRole("textbox", { name: "Data" })).toHaveValue("30/10/2026");
    expect(screen.queryByText("10/30/2026")).not.toBeInTheDocument();

    const change = vi.fn();
    render(<DateInput value="" onValueChange={change} aria-label="Nascimento" />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nascimento" }), { target: { value: "20061991" } });
    expect(screen.getByRole("textbox", { name: "Nascimento" })).toHaveValue("20/06/1991");
    expect(change).toHaveBeenCalledWith("1991-06-20");
  });

  it("shows a Portuguese calendar and emits ISO after a selection", () => {
    const change = vi.fn();
    render(<DateInput value="2026-10-30" onValueChange={change} aria-label="Data" />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário para Data" }));
    const calendar = screen.getByRole("dialog");
    expect(within(calendar).getByRole("combobox", { name: /mês/i })).toBeInTheDocument();
    const day = calendar.querySelector<HTMLButtonElement>('[data-day="31/10/2026"]');
    expect(day).not.toBeNull();
    fireEvent.click(day!);
    expect(change).toHaveBeenCalledWith("2026-10-31");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("honors the min/max date constraints", () => {
    render(
      <DateInput
        value="2026-10-15"
        min="2026-10-10"
        max="2026-10-20"
        onValueChange={vi.fn()}
        aria-label="Data"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário para Data" }));
    const calendar = screen.getByRole("dialog");
    expect(calendar.querySelector('[data-day="09/10/2026"]')).toBeDisabled();
    expect(calendar.querySelector('[data-day="21/10/2026"]')).toBeDisabled();
    expect(calendar.querySelector('[data-day="15/10/2026"]')).not.toBeDisabled();
  });

  it("opens an empty future appointment picker at its first available month instead of its maximum", () => {
    render(
      <DateInput value="" min="2090-10-30" max="2091-01-28" onValueChange={vi.fn()} aria-label="Data" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário para Data" }));
    const calendar = screen.getByRole("dialog");
    expect(calendar.querySelector('[data-day="30/10/2090"]')).not.toBeNull();
    expect(calendar.querySelector('[data-day="28/01/2091"]')).toBeNull();
  });

  it("allows clearing optional dates without submitting a parent form", () => {
    const submit = vi.fn();
    function Form() {
      const [date, setDate] = useState("2026-10-30");
      return (
        <form onSubmit={submit}>
          <DateInput name="date" value={date} onValueChange={setDate} aria-label="Data" />
        </form>
      );
    }
    const { container } = render(<Form />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário para Data" }));
    fireEvent.click(screen.getByRole("button", { name: "Limpar data" }));
    expect(screen.getByRole("textbox", { name: "Data" })).toHaveValue("");
    expect(container.querySelector<HTMLInputElement>('input[name="date"]')?.value).toBe("");
    expect(submit).not.toHaveBeenCalled();
  });

  it("cannot clear required dates or open a disabled control", () => {
    const { rerender } = render(
      <DateInput value="2026-10-30" onValueChange={vi.fn()} required aria-label="Data" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário para Data" }));
    expect(screen.queryByRole("button", { name: "Limpar data" })).not.toBeInTheDocument();
    rerender(<DateInput value="2026-10-30" onValueChange={vi.fn()} disabled aria-label="Data" />);
    expect(screen.getByRole("textbox", { name: "Data" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Abrir calendário para Data" })).toBeDisabled();
  });
});
