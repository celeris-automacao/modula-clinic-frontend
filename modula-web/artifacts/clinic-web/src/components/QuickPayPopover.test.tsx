import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import { QuickPayPopover } from "./QuickPayPopover";

const invalidateQueries = vi.fn();
const mutateAsync = vi.fn().mockResolvedValue({});

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries }),
}));

vi.mock("@workspace/api-client-react", () => ({
  useUpdateAppointment: () => ({ mutateAsync }),
  getListAppointmentsQueryKey: () => ["appointments"],
  getGetFinanceRevenueQueryKey: (params: any) => ["finance-revenue", params],
  getGetFinanceCommissionsQueryKey: (params: any) => ["finance-commissions", params],
  getGetFinanceSummaryQueryKey: (params: any) => ["finance-summary", params],
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PopoverContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <button data-value={value}>{children}</button>,
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
}));

vi.mock("@/components/ui/label", () => ({
  Label: ({ children }: { children: React.ReactNode }) => <label>{children}</label>,
}));

vi.mock("lucide-react", () => ({
  Loader2: () => null,
  CreditCard: () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("QuickPayPopover", () => {
  it("marks a consultation as paid and invalidates finance and agenda queries", async () => {
    render(<QuickPayPopover appointmentId={9} isPaid={false} paymentMethod={null} period="2026-08" />);

    fireEvent.click(screen.getByText("Pendente"));
    fireEvent.click(screen.getByText("Confirmar"));

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({
        appointmentId: 9,
        data: { isPaid: true, paymentMethod: "dinheiro" },
      });
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["appointments"] });
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["finance-revenue", { period: "2026-08" }] });
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["finance-commissions", { period: "2026-08" }] });
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["finance-summary", { period: "2026-08" }] });
    });
  });

  it("reverts a paid consultation", async () => {
    render(<QuickPayPopover appointmentId={9} isPaid paymentMethod="pix" period="2026-08" />);

    fireEvent.click(screen.getByText("Pago"));
    fireEvent.click(screen.getByText("Desfazer pagamento"));

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({
        appointmentId: 9,
        data: { isPaid: false },
      });
    });
  });
});
