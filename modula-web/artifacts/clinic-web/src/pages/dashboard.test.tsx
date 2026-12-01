import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import DashboardPage from "./dashboard";

let role: "clinic_owner" | "profissional_saude" | "secretaria" | "patient" | null = "clinic_owner";

const mocks = {
  useGetClinicDashboard: vi.fn(),
  useGetClinicSettings: vi.fn(),
  useListPatients: vi.fn(),
  useListUpcomingBirthdays: vi.fn(),
  useListAppointments: vi.fn(),
  useGetFinanceRevenue: vi.fn(),
  useGetFinanceSummary: vi.fn(),
  useGetUnreadMessageCount: vi.fn(),
  useGetMe: vi.fn(),
};

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => mocks.useGetMe(),
  useGetClinicDashboard: () => mocks.useGetClinicDashboard(),
  useGetClinicSettings: () => mocks.useGetClinicSettings(),
  useListPatients: () => mocks.useListPatients(),
  useListUpcomingBirthdays: () => mocks.useListUpcomingBirthdays(),
  useListAppointments: () => mocks.useListAppointments(),
  useGetFinanceRevenue: () => mocks.useGetFinanceRevenue(),
  useGetFinanceSummary: () => mocks.useGetFinanceSummary(),
  useGetUnreadMessageCount: () => mocks.useGetUnreadMessageCount(),
  getGetClinicDashboardQueryKey: () => ["clinic-dashboard"],
  getGetClinicSettingsQueryKey: () => ["clinic-settings"],
  getListPatientsQueryKey: (params?: unknown) => ["patients", params],
  getListUpcomingBirthdaysQueryKey: (params?: unknown) => ["birthdays", params],
  getListAppointmentsQueryKey: (params?: unknown) => ["appointments", params],
  getGetFinanceRevenueQueryKey: (params?: unknown) => ["finance-revenue", params],
  getGetFinanceSummaryQueryKey: (params?: unknown) => ["finance-summary", params],
  getGetUnreadMessageCountQueryKey: () => ["unread-count"],
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/ui/badge", () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

vi.mock("@/components/ui/skeleton", () => ({
  Skeleton: () => <div>Skeleton</div>,
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
}));

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AvatarFallback: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("lucide-react", () => ({
  Users: () => <span>Users</span>,
  Stethoscope: () => <span>Stethoscope</span>,
  Zap: () => <span>Zap</span>,
  UserX: () => <span>UserX</span>,
  Cake: () => <span>Cake</span>,
  CreditCard: () => <span>CreditCard</span>,
  CalendarDays: () => <span>CalendarDays</span>,
  MessageCircle: () => <span>MessageCircle</span>,
}));

beforeEach(() => {
  role = "clinic_owner";
  vi.clearAllMocks();
  mocks.useGetMe.mockReturnValue({ data: { role: "clinic_owner", name: "Owner" } });
  mocks.useGetClinicDashboard.mockReturnValue({
    data: {
      totalPatients: 12,
      totalDoctors: 4,
      activeThisWeek: 9,
      doctorWorkload: [{ doctorId: 1, name: "Dra. Ana", patientCount: 5 }],
    },
    isLoading: false,
  });
  mocks.useGetClinicSettings.mockReturnValue({ data: { planLabel: "Pro", planPrice: "R$ 99" }, isLoading: false });
  mocks.useListPatients.mockReturnValue({ data: [{ id: 1, name: "Paciente 1", currentWeight: 82, totalXp: 100 }], isLoading: false });
  mocks.useListUpcomingBirthdays.mockReturnValue({ data: [{ id: 1, name: "Paciente 1", daysUntilBirthday: 0, dateOfBirth: "1990-08-05", ageTheyWillTurn: 36 }], isLoading: false });
  mocks.useListAppointments.mockReturnValue({
    data: [
      { id: 1, date: "2026-08-05", startTime: "10:00", status: "scheduled", patientName: "Paciente 1", patientId: 1, isPaid: false },
      { id: 2, date: "2026-08-06", startTime: "11:00", status: "scheduled", patientName: "Paciente 2", patientId: 2, isPaid: true },
    ],
    isLoading: false,
  });
  mocks.useGetFinanceRevenue.mockReturnValue({ data: { totalPaid: 1200, totalPending: 300 }, isLoading: false });
  mocks.useGetFinanceSummary.mockReturnValue({ data: { cashBalance: 900 }, isLoading: false });
  mocks.useGetUnreadMessageCount.mockReturnValue({ data: { count: 7 }, isLoading: false });
});

describe("DashboardPage", () => {
  it("renders owner metrics", () => {
    render(<DashboardPage />);
    expect(screen.getByText("Total de pacientes")).toBeInTheDocument();
    expect(screen.getByText("Pacientes ativos")).toBeInTheDocument();
    expect(screen.getByText("Receita paga")).toBeInTheDocument();
    expect(screen.getByText("Mensagens não lidas")).toBeInTheDocument();
  });

  it("makes dashboard metrics navigable to their corresponding detail lists", () => {
    render(<DashboardPage />);

    expect(screen.getByRole("link", { name: "Ver detalhes: Total de pacientes" })).toHaveAttribute("href", "/patients");
    expect(screen.getByRole("link", { name: "Ver detalhes: Pacientes ativos" })).toHaveAttribute("href", "/patients?activeThisWeek=true");
    expect(screen.getByRole("link", { name: "Ver detalhes: Profissionais" })).toHaveAttribute("href", "/doctors");
    expect(screen.getByRole("link", { name: "Ver detalhes: Mensagens não lidas" })).toHaveAttribute("href", "/conversations");
    expect(screen.getByRole("link", { name: "Ver detalhes: Receita paga" })).toHaveAttribute("href", "/finance");
  });

  it("renders loading state", () => {
    mocks.useGetClinicDashboard.mockReturnValue({ data: null, isLoading: true });
    mocks.useListAppointments.mockReturnValue({ data: [], isLoading: true });
    mocks.useGetFinanceRevenue.mockReturnValue({ data: null, isLoading: true });
    mocks.useGetFinanceSummary.mockReturnValue({ data: null, isLoading: true });

    render(<DashboardPage />);
    expect(screen.getAllByText("Skeleton").length).toBeGreaterThan(0);
  });

  it("renders professional overview", () => {
    role = "profissional_saude";
    mocks.useGetMe.mockReturnValue({ data: { role: "profissional_saude", name: "Dra. Ana" } });
    mocks.useListPatients.mockReturnValue({
      data: [
        { id: 10, name: "Paciente A", currentWeight: 80, totalXp: 50 },
        { id: 11, name: "Paciente B", currentWeight: null, totalXp: 20 },
      ],
      isLoading: false,
    });

    render(<DashboardPage />);
    expect(screen.getByText("Meus pacientes")).toBeInTheDocument();
    expect(screen.queryByText("Receita paga")).toBeNull();
  });

  it("blocks patient access with administrative message", () => {
    role = "patient";
    mocks.useGetMe.mockReturnValue({ data: { role: "patient", name: "Paciente QA" } });

    render(<DashboardPage />);
    expect(screen.getByText("Acesso restrito")).toBeInTheDocument();
  });
});
