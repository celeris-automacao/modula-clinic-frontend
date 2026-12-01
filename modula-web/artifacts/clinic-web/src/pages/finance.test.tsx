import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import FinancePage from "./finance";

const mocks = {
  useGetMe: vi.fn(),
  useGetFinanceRevenue: vi.fn(),
  useGetFinanceCommissions: vi.fn(),
  useGetFinanceSummary: vi.fn(),
  useListExpenses: vi.fn(),
  useCreateExpense: vi.fn(),
  useUpdateExpense: vi.fn(),
  useDeleteExpense: vi.fn(),
  useUpdateDoctor: vi.fn(),
  invalidateQueries: vi.fn(),
};

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => mocks.useGetMe(),
  useGetFinanceRevenue: () => mocks.useGetFinanceRevenue(),
  useGetFinanceCommissions: () => mocks.useGetFinanceCommissions(),
  useGetFinanceSummary: () => mocks.useGetFinanceSummary(),
  useListExpenses: () => mocks.useListExpenses(),
  useCreateExpense: () => mocks.useCreateExpense(),
  useUpdateExpense: () => mocks.useUpdateExpense(),
  useDeleteExpense: () => mocks.useDeleteExpense(),
  useUpdateDoctor: () => mocks.useUpdateDoctor(),
  getGetFinanceRevenueQueryKey: (params: any) => ["finance-revenue", params],
  getGetFinanceCommissionsQueryKey: (params: any) => ["finance-commissions", params],
  getGetFinanceSummaryQueryKey: (params?: unknown) => ["/api/finance/summary", ...(params ? [params] : [])],
  getListExpensesQueryKey: (params?: unknown) => ["/api/finance/expenses", ...(params ? [params] : [])],
}));

vi.mock("@/components/QuickPayPopover", () => ({
  QuickPayPopover: () => <button>Pendente</button>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useGetMe.mockReturnValue({ data: { role: "clinic_owner" } });
  mocks.useCreateExpense.mockReturnValue({ mutateAsync: vi.fn() });
  mocks.useUpdateExpense.mockReturnValue({ mutateAsync: vi.fn() });
  mocks.useDeleteExpense.mockReturnValue({ mutateAsync: vi.fn() });
  mocks.useUpdateDoctor.mockReturnValue({ mutateAsync: vi.fn() });
});

describe("expense updates", () => {
  const expense = {
    id: 1,
    category: "outro",
    description: "Cafe",
    amount: 20,
    period: "2026-10",
    receiptUrl: null,
  };

  beforeEach(() => {
    mocks.useGetFinanceRevenue.mockReturnValue({ data: null, isLoading: false });
    mocks.useGetFinanceCommissions.mockReturnValue({ data: [], isLoading: false });
    mocks.useGetFinanceSummary.mockReturnValue({
      data: { totalRevenue: 0, totalExpenses: 20, cashBalance: -20 },
      isLoading: false,
    });
    mocks.useListExpenses.mockReturnValue({ data: [expense], isLoading: false });
  });

  async function expectFinancialRefresh() {
    await waitFor(() => {
      expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["/api/finance/expenses"] });
      expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["/api/finance/summary"] });
    });
    expect(mocks.invalidateQueries).toHaveBeenCalledTimes(2);
  }

  it("refreshes expenses and all cached monthly summaries after creating an expense", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(expense);
    mocks.useCreateExpense.mockReturnValue({ mutateAsync });
    render(<FinancePage />);
    fireEvent.click(screen.getByRole("button", { name: "Nova despesa" }));
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Cafe" } });
    fireEvent.change(screen.getByLabelText("Valor (R$)"), { target: { value: "20,00" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await expectFinancialRefresh();
    expect(mutateAsync).toHaveBeenCalledWith({
      data: expect.objectContaining({ description: "Cafe", amount: 20 }),
    });
  });

  it("refreshes expenses and summaries after editing an expense", async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ ...expense, amount: 35 });
    mocks.useUpdateExpense.mockReturnValue({ mutateAsync });
    render(<FinancePage />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByLabelText("Valor (R$)"), { target: { value: "35,00" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await expectFinancialRefresh();
    expect(mutateAsync).toHaveBeenCalledWith({
      expenseId: 1,
      data: expect.objectContaining({ amount: 35, period: expense.period }),
    });
  });

  it("refreshes expenses and summaries after deleting an expense", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mocks.useDeleteExpense.mockReturnValue({ mutateAsync });
    render(<FinancePage />);
    fireEvent.click(screen.getByRole("button", { name: "Remover despesa Cafe" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    await expectFinancialRefresh();
    expect(mutateAsync).toHaveBeenCalledWith({ expenseId: 1 });
  });

  it("does not refresh or close the form when saving fails", async () => {
    mocks.useUpdateExpense.mockReturnValue({ mutateAsync: vi.fn().mockRejectedValue(new Error("Falha ao salvar")) });
    render(<FinancePage />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mocks.invalidateQueries).not.toHaveBeenCalled();
  });
});

describe("FinancePage", () => {
  it("renders loading and empty states", () => {
    mocks.useGetFinanceRevenue.mockReturnValue({ data: null, isLoading: true });
    mocks.useGetFinanceCommissions.mockReturnValue({ data: null, isLoading: true });
    mocks.useGetFinanceSummary.mockReturnValue({ data: null, isLoading: true });
    mocks.useListExpenses.mockReturnValue({ data: null, isLoading: true, refetch: vi.fn() });

    render(<FinancePage />);
    expect(screen.getByText("Financeiro")).toBeInTheDocument();
    expect(screen.getAllByText("Carregando...").length).toBeGreaterThan(0);
  });

  it("renders revenue, commissions, expenses and summary", () => {
    mocks.useGetFinanceRevenue.mockReturnValue({
      data: {
        appointmentCount: 2,
        totalPaid: 150,
        totalPending: 50,
        totalRevenue: 200,
        byPaymentType: [
          { label: "Particular", paid: 100, pending: 0, total: 100 },
          { label: "Convênio", paid: 50, pending: 50, total: 100 },
        ],
        appointments: [
          { appointmentId: 1, date: "2026-08-01", patientName: "Paciente 1", doctorName: "Dra. 1", amountCharged: 100, isPaid: true, paymentMethod: "pix" },
        ],
      },
      isLoading: false,
    });
    mocks.useGetFinanceCommissions.mockReturnValue({
      data: [{ doctorId: 1, doctorName: "Dra. 1", commissionPercent: 20, revenue: 100, commissionAmount: 20 }],
      isLoading: false,
    });
    mocks.useGetFinanceSummary.mockReturnValue({
      data: { period: "2026-08", totalRevenue: 200, totalExpenses: 25, cashBalance: 175 },
      isLoading: false,
    });
    mocks.useListExpenses.mockReturnValue({
      data: [{ id: 1, category: "outro", description: "Despesa QA", amount: 25, receiptUrl: null }],
      isLoading: false,
      refetch: vi.fn(),
    });

    render(<FinancePage />);
    expect(screen.getByText("Receita total")).toBeInTheDocument();
    expect(screen.getByText("Despesas totais")).toBeInTheDocument();
    expect(screen.getByText("Saldo de caixa")).toBeInTheDocument();
    expect(screen.getByText("Receita de consultas")).toBeInTheDocument();
    expect(screen.getByText("Comissões por profissional")).toBeInTheDocument();
    expect(screen.getByText("Despesa QA")).toBeInTheDocument();
    const sectionTitles = [
      "Receita de consultas",
      "Despesas",
      "Consultas do período",
      "Comissões por profissional",
    ].map((title) => screen.getByText(title));
    for (let index = 1; index < sectionTitles.length; index++) {
      expect(
        sectionTitles[index - 1]!.compareDocumentPosition(sectionTitles[index]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("shows an empty state when there are no rows", () => {
    mocks.useGetFinanceRevenue.mockReturnValue({
      data: { appointmentCount: 0, totalPaid: 0, totalPending: 0, totalRevenue: 0, byPaymentType: [], appointments: [] },
      isLoading: false,
    });
    mocks.useGetFinanceCommissions.mockReturnValue({ data: [], isLoading: false });
    mocks.useGetFinanceSummary.mockReturnValue({ data: { period: "2026-08", totalRevenue: 0, totalExpenses: 0, cashBalance: 0 }, isLoading: false });
    mocks.useListExpenses.mockReturnValue({ data: [], isLoading: false, refetch: vi.fn() });

    render(<FinancePage />);
    expect(screen.getByText("Nenhuma receita registrada neste período.")).toBeInTheDocument();
    expect(screen.getByText("Nenhum profissional cadastrado.")).toBeInTheDocument();
    expect(screen.getByText("Nenhuma despesa registrada neste período.")).toBeInTheDocument();
  });
});
