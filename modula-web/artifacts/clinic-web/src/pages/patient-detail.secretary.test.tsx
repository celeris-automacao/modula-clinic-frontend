import { beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Route, Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import React from "react";

import PatientDetailPage from "./patient-detail";

const state = vi.hoisted(() => ({
  role: "secretaria",
  updatePatient: vi.fn(),
  uploadFile: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/ReminderSettingsDialog", () => ({
  ReminderSettingsDialog: () => null,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  Toaster: () => null,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: state.toast }),
}));

vi.mock("@/utils/uploadFile", () => ({
  uploadFile: state.uploadFile,
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetPatient: () => ({
    data: {
      id: 1,
      name: "Ana Silva",
      email: "ana@example.com",
      phone: "(11) 99999-0000",
      avatarUrl: null,
      clinic: { id: 12 },
      isTemporaryPassword: true,
      temporaryPasswordExpiresAt: "2026-08-06T10:00:00.000Z",
    },
    isLoading: false,
    refetch: vi.fn(),
  }),
  useGetPatientSummary: () => ({ data: null, isLoading: false }),
  useListCheckIns: () => ({ data: [], isLoading: false }),
  useListWeightEntries: () => ({ data: [], isLoading: false }),
  useListWaterEntries: () => ({ data: [], isLoading: false }),
  useListExerciseEntries: () => ({ data: [], isLoading: false }),
  useGetXpSummary: () => ({ data: null, isLoading: false }),
  useListSabotageNotes: () => ({ data: [], isLoading: false }),
  useListPatientNotes: () => ({ data: [], isLoading: false }),
  useCreatePatientNote: () => ({ mutateAsync: vi.fn() }),
  useUpdatePatientNote: () => ({ mutateAsync: vi.fn() }),
  useDeletePatientNote: () => ({ mutateAsync: vi.fn() }),
  useGeneratePatientAccessToken: () => ({ mutateAsync: vi.fn() }),
  useListPatientMaterials: () => ({ data: [], refetch: vi.fn() }),
  useCreatePatientMaterial: () => ({ mutateAsync: vi.fn() }),
  useDeletePatientMaterial: () => ({ mutateAsync: vi.fn() }),
  useGeneratePatientSummary: () => ({ mutateAsync: vi.fn() }),
  useListPatientAiSummaries: () => ({ data: [], refetch: vi.fn() }),
  useDeletePatientAiSummary: () => ({ mutateAsync: vi.fn() }),
  useUpdatePatientAiSummaryNotes: () => ({ mutateAsync: vi.fn() }),
  useResendPatientInvite: () => ({ mutateAsync: vi.fn() }),
  useGetMe: () => ({ data: { id: 99, role: state.role }, isLoading: false }),
  useGetNutritionGoals: () => ({ data: null, isLoading: false }),
  useUpdateNutritionGoals: () => ({ mutateAsync: vi.fn() }),
  useUpdatePatient: () => ({ mutateAsync: state.updatePatient }),
  useAssignDoctor: () => ({ mutateAsync: vi.fn() }),
  useListDoctors: () => ({ data: [], isLoading: false }),
  useListPatientContracts: () => ({ data: [], refetch: vi.fn() }),
  useCreatePatientContract: () => ({ mutateAsync: vi.fn() }),
  useDeleteContract: () => ({ mutateAsync: vi.fn() }),
  useListPatientForms: () => ({ data: [], isLoading: false }),
  getPatientFormResponse: vi.fn(),
  useGetPatientFormResponse: () => ({ data: null, isLoading: false }),
  useListPackages: () => ({ data: [], isLoading: false }),
  useGetPackage: () => ({ data: null, isLoading: false }),
  getGetPackageQueryKey: () => ["package"],
  useListPatientPackages: () => ({ data: [], isLoading: false }),
  useEnrollPatientInPackage: () => ({ mutateAsync: vi.fn() }),
  useUpdatePatientPackage: () => ({ mutateAsync: vi.fn() }),
  getListPatientPackagesQueryKey: () => ["patient-packages"],
  getGetPatientQueryKey: () => ["patient"],
  getListPatientsQueryKey: () => ["/api/patients"],
  getGetNutritionGoalsQueryKey: () => ["nutrition-goals"],
  getListDoctorsQueryKey: () => ["doctors"],
  getGetPatientSummaryQueryKey: () => ["patient-summary"],
  getListCheckInsQueryKey: () => ["checkins"],
  getListWeightEntriesQueryKey: () => ["weight-entries"],
  getListWaterEntriesQueryKey: () => ["water-entries"],
  getListExerciseEntriesQueryKey: () => ["exercise-entries"],
  getGetXpSummaryQueryKey: () => ["xp-summary"],
  getListSabotageNotesQueryKey: () => ["sabotage-notes"],
  getListPatientNotesQueryKey: () => ["patient-notes"],
  getListPatientAiSummariesQueryKey: () => ["patient-ai"],
  getListPatientMaterialsQueryKey: () => ["patient-materials"],
  getListPatientContractsQueryKey: () => ["patient-contracts"],
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const loc = memoryLocation({ path: "/patients/1", record: true });

  render(
    <QueryClientProvider client={client}>
      <Router hook={loc.hook}>
        <Route path="/patients/:patientId" component={PatientDetailPage} />
      </Router>
    </QueryClientProvider>
  );
  return client;
}

describe("PatientDetailPage", () => {
  beforeEach(() => {
    state.role = "secretaria";
    state.updatePatient.mockReset();
    state.uploadFile.mockReset();
    state.uploadFile.mockResolvedValue("/objects/patient-photo.webp");
    state.toast.mockReset();
  });

  it("renders the administrative view and hides clinical content", () => {
    renderPage();

    expect(screen.getByText("Dados Administrativos")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ana Silva" })).toBeInTheDocument();
    expect(screen.getAllByText("ana@example.com").length).toBeGreaterThan(0);
    expect(screen.queryByText(/peso/i)).toBeNull();
    expect(screen.queryByText(/imc/i)).toBeNull();
    expect(screen.queryByText(/metas/i)).toBeNull();
    expect(screen.queryByText(/notas clínicas/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /editar/i })).toBeNull();
  });

  it("allows clinic owners to edit personal and health details", async () => {
    state.role = "clinic_owner";
    state.updatePatient.mockResolvedValue({});
    renderPage();

    fireEvent.click(screen.getByTitle("Editar nome completo"));
    fireEvent.change(screen.getByLabelText("Nome completo"), { target: { value: "Ana Costa" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana.new@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar nome e e-mail" }));

    await waitFor(() => {
      expect(state.updatePatient).toHaveBeenCalledWith({
        patientId: 1,
        data: { name: "Ana Costa", email: "ana.new@example.com" },
      });
    });

    fireEvent.click(screen.getAllByTitle("Editar dados de saúde")[0]);
    fireEvent.change(screen.getByLabelText("Condições médicas"), {
      target: { value: "Hipotireoidismo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(state.updatePatient).toHaveBeenLastCalledWith({
        patientId: 1,
        data: expect.objectContaining({ medicalConditions: "Hipotireoidismo" }),
      });
    });
  });

  it("allows a clinic owner to upload a photo for an existing patient", async () => {
    state.role = "clinic_owner";
    state.updatePatient.mockResolvedValue({});
    const client = renderPage();
    const invalidateQueries = vi.spyOn(client, "invalidateQueries");

    const file = new File(["photo"], "paciente.webp", { type: "image/webp" });
    fireEvent.change(screen.getByLabelText("Foto (opcional)"), { target: { files: [file] } });

    await waitFor(() => {
      expect(state.uploadFile).toHaveBeenCalledWith(file);
      expect(state.updatePatient).toHaveBeenCalledWith({
        patientId: 1,
        data: { avatarUrl: "/objects/patient-photo.webp" },
      });
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: ["/api/patients"],
      });
    });
  });
});
