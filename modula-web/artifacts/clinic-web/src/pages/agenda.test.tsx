import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AgendaPage from "./agenda";

const mocks = vi.hoisted(() => ({
  role: "clinic_owner",
  create: vi.fn(),
  saveAvailability: vi.fn(),
  patients: [] as Array<{ id: number; name: string; paymentType?: string; insuranceName?: string | null }>,
}));

vi.mock("wouter", () => ({ useSearch: () => "?date=2026-11-02" }));
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({ data: { id: 1, role: mocks.role } }),
  useListDoctors: () => ({
    data: [
      { id: 2, userId: 20, name: "Dra. Lígia", specialty: "general" },
      { id: 3, userId: 30, name: "Dra. Carla", specialty: "general" },
    ],
  }),
  useListPatients: () => ({ data: mocks.patients }),
  useListAppointments: () => ({ data: [] }),
  useGetDoctorAvailability: () => ({
    data: {
      windows: [{ dayOfWeek: "monday", startTime: "08:00", endTime: "18:00", slotDurationMinutes: 30 }],
      lunchBreaks: [{ dayOfWeek: "monday", startTime: "12:00", endTime: "13:00" }],
    },
  }),
  useGetDoctorSlots: () => ({
    data: [
      { startTime: "09:00", endTime: "09:30", available: true },
      { startTime: "09:30", endTime: "10:00", available: false },
      { startTime: "12:00", endTime: "12:30", available: true },
      { startTime: "12:30", endTime: "13:00", available: true },
      { startTime: "13:00", endTime: "13:30", available: true },
    ],
  }),
  useSetDoctorAvailability: () => ({ mutate: mocks.saveAvailability }),
  useCreateAppointment: () => ({ mutate: mocks.create }),
  useCancelAppointment: () => ({ mutate: vi.fn() }),
  useUpdateAppointment: () => ({ mutate: vi.fn() }),
  getListAppointmentsQueryKey: () => ["/api/appointments"],
  getListPatientsQueryKey: () => ["/api/patients"],
}));

function renderAgenda() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AgendaPage /></QueryClientProvider>);
  return client;
}

beforeEach(() => {
  mocks.role = "clinic_owner";
  mocks.create.mockReset();
  mocks.saveAvailability.mockReset();
  mocks.patients = [{ id: 8, name: "Paciente Teste", paymentType: "particular" }];
});

describe("Booking from available agenda slots", () => {
  it("shows the professional agenda before clinic appointments with the corrected title", () => {
    renderAgenda();

    const professionalAgenda = screen.getByText("Agenda do profissional");
    const clinicAppointments = screen.getByText("Consultas da clínica");
    expect(professionalAgenda.compareDocumentPosition(clinicAppointments)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("prefills the selected professional, date and time and refreshes slots after booking", () => {
    const client = renderAgenda();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    expect(screen.getByRole("heading", { name: "Horários Disponíveis" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Profissional da agenda"), { target: { value: "3" } });
    expect(screen.getByTestId("slot-09:30")).toBeDisabled();
    fireEvent.click(screen.getByTestId("slot-09:00"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByTestId("booking-doctor-select")).toHaveValue("3");
    expect(within(dialog).getByTestId("booking-date-input")).toHaveTextContent("02/11/2026");
    expect(within(dialog).getByTestId("booking-slot-09:00")).toHaveClass("bg-primary");
    fireEvent.change(within(dialog).getByTestId("booking-patient-select"), { target: { value: "8" } });
    fireEvent.click(within(dialog).getByTestId("submit-new-appointment"));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ doctorId: 3, patientId: 8, date: "2026-11-02", startTime: "09:00" }),
      }),
      expect.any(Object),
    );
    mocks.create.mock.calls[0][1].onSuccess();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["doctor-slots"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["/api/appointments"] });
  });

  it("keeps the normal new-appointment button working without a selected time", () => {
    renderAgenda();
    fireEvent.click(screen.getByTestId("new-appointment-button"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("submit-new-appointment")).toBeDisabled();
  });

  it("defaults lunch to noon and saves an edited one-hour break for each weekday", () => {
    renderAgenda();
    fireEvent.click(screen.getByRole("button", { name: "Editar horários" }));
    const lunchStart = screen.getByLabelText("Início do almoço de Segunda");
    expect(lunchStart).toHaveValue("12:00");
    fireEvent.change(lunchStart, { target: { value: "12:30" } });
    expect(screen.getByText("13:30")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar disponibilidade" }));

    expect(mocks.saveAvailability).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lunchBreaks: [{ dayOfWeek: "monday", startTime: "12:30", endTime: "13:30" }],
        }),
      }),
      expect.any(Object),
    );
  });

  it("does not display slots during the configured lunch break", () => {
    renderAgenda();
    expect(screen.queryByTestId("slot-12:00")).not.toBeInTheDocument();
    expect(screen.queryByTestId("slot-12:30")).not.toBeInTheDocument();
    expect(screen.getByTestId("slot-13:00")).toHaveTextContent("Livre");
  });

  it("uses the insurance from the patient profile when booking", () => {
    mocks.patients = [{
      id: 8,
      name: "Paciente Teste",
      paymentType: "convenio",
      insuranceName: "Unimed",
    }];
    renderAgenda();
    fireEvent.click(screen.getByTestId("new-appointment-button"));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByTestId("booking-patient-select"), { target: { value: "8" } });
    expect(within(dialog).getByTestId("booking-price-type-select")).toHaveValue("convenio");
    expect(within(dialog).getByRole("option", { name: "Convênio — Unimed" })).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Nome do plano")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByTestId("booking-slot-09:00"));
    fireEvent.click(within(dialog).getByTestId("submit-new-appointment"));

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          patientId: 8,
          priceType: "convenio",
          insuranceName: "Unimed",
        }),
      }),
      expect.any(Object),
    );
  });

  it("prefills the appointment with the insurance recorded in the patient profile", () => {
    mocks.patients = [{
      id: 8,
      name: "Paciente Teste",
      insuranceName: "Unimed",
    }];
    renderAgenda();
    fireEvent.click(screen.getByTestId("new-appointment-button"));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByTestId("booking-patient-select"), { target: { value: "8" } });

    expect(within(dialog).getByTestId("booking-price-type-select")).toHaveValue("convenio");
    expect(within(dialog).getByRole("option", { name: "Convênio — Unimed" })).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Nome do plano")).not.toBeInTheDocument();
  });

  it("does not allow booking occupied slots or while availability has unsaved edits", () => {
    renderAgenda();
    fireEvent.click(screen.getByTestId("slot-09:30"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Editar horários" }));
    expect(screen.getByTestId("slot-09:00")).toBeDisabled();
  });

  it("preserves read-only access for healthcare professionals", () => {
    mocks.role = "profissional_saude";
    renderAgenda();
    expect(screen.getByTestId("slot-09:00")).toBeDisabled();
    expect(screen.queryByTestId("new-appointment-button")).not.toBeInTheDocument();
  });
});
