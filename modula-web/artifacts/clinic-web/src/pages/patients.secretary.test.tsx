import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import React from "react";

import PatientsPage from "./patients";

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  Toaster: () => null,
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({ data: { id: 7, role: "secretaria" }, isLoading: false }),
  useListPatients: () => ({
    data: [
      {
        id: 1,
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "(11) 99999-0000",
        avatarUrl: null,
        isTemporaryPassword: true,
        temporaryPasswordExpiresAt: "2026-08-04T10:00:00.000Z",
      },
    ],
    isLoading: false,
  }),
  useListDoctors: () => ({ data: [], isLoading: false }),
  useAssignDoctor: () => ({ mutate: vi.fn() }),
  useListUpcomingBirthdays: () => ({ data: [] }),
  useResendPatientInvite: () => ({ mutate: vi.fn() }),
  getListPatientsQueryKey: () => ["patients"],
  getListDoctorsQueryKey: () => ["doctors"],
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const loc = memoryLocation({ path: "/patients", record: true });

  render(
    <QueryClientProvider client={client}>
      <Router hook={loc.hook}>
        <PatientsPage />
      </Router>
    </QueryClientProvider>
  );
}

describe("PatientsPage — secretaria", () => {
  it("shows only administrative information", () => {
    renderPage();

    expect(screen.queryByRole("link", { name: /novo paciente/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /sem meta nutricional/i })).toBeNull();
    expect(screen.getByText("Ana Silva")).toBeInTheDocument();
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByText("(11) 99999-0000")).toBeInTheDocument();
    expect(screen.queryByText(/kcal\/dia/i)).toBeNull();
    expect(screen.queryByText(/meta nutricional/i)).toBeNull();
  });
});
