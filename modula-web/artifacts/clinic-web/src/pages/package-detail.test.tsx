import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import React from "react";

import PackageDetailPage from "./package-detail";

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/pages/packages", () => ({
  PackageFormDialog: () => null,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({ data: { id: 1, role: "clinic_owner" }, isLoading: false }),
  useListDoctors: () => ({ data: [{ id: 20, name: "Dra. Ana", specialty: "nutritionist" }] }),
  useGetPackage: () => ({
    data: {
      id: 7,
      clinicId: 1,
      name: "Programa QA",
      description: "Descrição",
      durationDays: 30,
      priceCents: 12345,
      originalPriceCents: 15000,
      active: true,
      promotionImages: [],
      slots: [
        { id: 11, packageId: 7, doctorId: 20, specialty: "nutritionist", quantity: 2 },
      ],
      createdAt: "2026-08-05T10:00:00.000Z",
      updatedAt: "2026-08-05T10:00:00.000Z",
    },
    isLoading: false,
    isError: false,
  }),
  useListPatients: () => ({
    data: [{ id: 8, name: "Paciente QA" }],
    isLoading: false,
  }),
  useUpdatePatientPackage: () => ({ mutateAsync: vi.fn() }),
  listPatientPackages: vi.fn().mockResolvedValue([
    {
      id: 99,
      patientId: 8,
      packageId: 7,
      packageName: "Programa QA",
      clinicId: 1,
      startDate: "2026-08-01",
      endDate: "2026-08-31",
      status: "active",
      doctors: [{ slotId: 11, doctorId: 20, doctorName: "Dra. Ana", specialty: "nutritionist" }],
      createdAt: "2026-08-01T10:00:00.000Z",
    },
  ]),
  getGetPackageQueryKey: () => ["package"],
  getListPatientsQueryKey: () => ["patients"],
  getListPatientPackagesQueryKey: (patientId: number) => ["patient-packages", patientId],
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const loc = memoryLocation({ path: "/packages/7", record: true });
  render(
    <QueryClientProvider client={client}>
      <Router hook={loc.hook}>
        <PackageDetailPage />
      </Router>
    </QueryClientProvider>
  );
}

describe("PackageDetailPage", () => {
  it("renders package details and enrolled patients", async () => {
    renderPage();

    expect(screen.getAllByRole("heading", { name: "Programa QA" })).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Prévia da divulgação" })).toBeInTheDocument();
    expect(screen.getAllByText((_, element) => element?.tagName === "S")).toHaveLength(2);

    await waitFor(() => {
      expect(screen.getByText("Paciente QA")).toBeInTheDocument();
      expect(screen.getAllByText("Dra. Ana")).toHaveLength(2);
      expect(screen.getByText("01/08/2026")).toBeInTheDocument();
      expect(screen.getByText("31/08/2026")).toBeInTheDocument();
    });
    expect(screen.queryByRole("link", { name: /WhatsApp|e-mail/i })).not.toBeInTheDocument();
  });
});
