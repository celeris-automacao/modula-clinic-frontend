import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";

const mutateAsync = vi.fn();
const updateLeadStageMutateAsync = vi.fn();
const schedulingLeadData = vi.hoisted(() => ({ current: null as null | { id: number; name: string; contact?: string; insuranceName?: string } }));
const toastMock = vi.fn();
const uploadFileMock = vi.hoisted(() => vi.fn());

vi.mock("@workspace/api-client-react", () => ({
  useCreatePatient: () => ({ mutateAsync }),
  useListDoctors: () => ({ data: [] }),
  useGetLead: () => ({ data: schedulingLeadData.current }),
  useUpdateLeadStage: () => ({ mutateAsync: updateLeadStageMutateAsync }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock("@/utils/uploadFile", () => ({
  uploadFile: uploadFileMock,
}));

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import PatientNewPage from "./patient-new";

function renderPage(path = "/patients/new") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const loc = memoryLocation({ path, record: true });
  return render(
    <QueryClientProvider client={client}>
      <Router hook={loc.hook}>
        <PatientNewPage />
      </Router>
    </QueryClientProvider>
  );
}

function fillRequiredPatientFields() {
  const values: Record<string, string> = {
    "Nome completo *": "Ana",
    "Email *": "ana@gmail.com",
    "Peso inicial (kg) *": "80,5",
    "Meta (kg) *": "65,0",
    "Data de nascimento *": "20/06/1991",
    "CPF *": "11144477735",
    "Telefone *": "11999999999",
    "RG *": "123456789",
    "Logradouro *": "Rua das Flores",
    "Número *": "123",
    "Bairro *": "Centro",
    "Cidade *": "São Paulo",
    "Estado *": "SP",
    "CEP *": "01001000",
  };
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

describe("PatientNewPage", () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    updateLeadStageMutateAsync.mockReset();
    updateLeadStageMutateAsync.mockResolvedValue({});
    schedulingLeadData.current = null;
    toastMock.mockReset();
    uploadFileMock.mockReset();
    uploadFileMock.mockResolvedValue("/objects/patient-photo.webp");
  });

  it("shows a preview when CPF already exists", async () => {
    mutateAsync.mockResolvedValueOnce({
      match: "found",
      linkedToCurrentClinic: false,
      existingPatientId: null,
      preview: {
        name: "Ana M.",
        cpf: "111.***.***-35",
        birthDate: "**/05/1985",
        email: "a***@gmail.com",
        phone: "(**) *****-1234",
      },
    });

    renderPage();
    fillRequiredPatientFields();
    expect(screen.getByLabelText("Telefone *")).toHaveValue("(11) 99999-9999");
    expect(screen.getByLabelText("CPF *")).toHaveValue("111.444.777-35");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    await waitFor(() => expect(screen.getByText("Usar identidade existente?")).toBeInTheDocument());
    expect(screen.getByText("111.***.***-35")).toBeInTheDocument();
  });

  it("uploads the selected local photo only when confirming the patient registration", async () => {
    mutateAsync
      .mockResolvedValueOnce({
        match: "created",
        preview: {
          name: "Ana",
          cpf: "111.***.***-35",
          birthDate: "**/06/1991",
          email: "a***@gmail.com",
          phone: "(**) *****-9999",
        },
      })
      .mockResolvedValueOnce({ temporaryPassword: "temporary" });

    renderPage();
    fillRequiredPatientFields();
    const file = new File(["photo"], "paciente.webp", { type: "image/webp" });
    fireEvent.change(screen.getByLabelText("Foto (opcional)"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));
    fireEvent.click(await screen.findByRole("button", { name: "Criar cadastro" }));

    await waitFor(() => expect(uploadFileMock).toHaveBeenCalledWith(file));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2));
    expect(mutateAsync.mock.calls[1][0].data).toMatchObject({
      confirmIdentity: true,
      avatarUrl: "/objects/patient-photo.webp",
    });
  });

  it("accepts Brazilian decimal commas for weight and sends numeric values", async () => {
    mutateAsync.mockResolvedValueOnce({
      match: "created",
      preview: {
        name: "Ana M.",
        cpf: "111.444.777-35",
        birthDate: null,
        email: "ana@gmail.com",
        phone: "(11) 99999-9999",
      },
    });

    renderPage();
    fillRequiredPatientFields();
    fireEvent.change(screen.getByLabelText("Peso inicial (kg) *"), { target: { value: "80.5" } });
    fireEvent.change(screen.getByLabelText("Meta (kg) *"), { target: { value: "65,0" } });
    expect(screen.getByLabelText("Peso inicial (kg) *")).toHaveValue("80,5");
    expect(screen.getByLabelText("Meta (kg) *")).toHaveValue("65,0");

    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0][0].data).toMatchObject({
      startWeight: 80.5,
      targetWeight: 65,
    });
  });

  it("saves an optional insurance provider on the patient profile", async () => {
    mutateAsync.mockResolvedValueOnce({
      match: "created",
      preview: {
        name: "Ana",
        cpf: "111.***.***-35",
        birthDate: "**/06/1991",
        email: "a***@gmail.com",
        phone: "(**) *****-9999",
      },
    });

    renderPage();
    fillRequiredPatientFields();
    fireEvent.change(screen.getByLabelText("Convênio (opcional)"), { target: { value: "Unimed" } });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0][0].data).toMatchObject({
      paymentType: "convenio",
      insuranceName: "Unimed",
    });
  });

  it("prefills lead contact details and links a newly created patient to Agendado", async () => {
    schedulingLeadData.current = {
      id: 15,
      name: "Ana do Lead",
      contact: "(15) 91234-5678",
      insuranceName: "Unimed",
    };
    mutateAsync
      .mockResolvedValueOnce({
        match: "created",
        preview: {
          name: "Ana do Lead",
          cpf: "111.***.***-35",
          birthDate: "**/06/1991",
          email: "a***@gmail.com",
          phone: "(15) *****-5678",
        },
      })
      .mockResolvedValueOnce({ id: 55, temporaryPassword: "temporary" });

    renderPage("/patients/new?leadId=15");
    await waitFor(() => expect(screen.getByLabelText("Nome completo *")).toHaveValue("Ana do Lead"));
    expect(screen.getByLabelText("Telefone *")).toHaveValue("(15) 91234-5678");
    expect(screen.getByLabelText("Convênio (opcional)")).toHaveValue("Unimed");

    fillRequiredPatientFields();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar e vincular ao agendamento" }));
    fireEvent.click(await screen.findByRole("button", { name: "Criar cadastro" }));

    await waitFor(() => expect(updateLeadStageMutateAsync).toHaveBeenCalledWith({
      leadId: 15,
      data: { status: "agendado", convertedPatientId: 55 },
    }));
  });

  it("identifies a new patient instead of saying the identity will be reused", async () => {
    mutateAsync.mockResolvedValueOnce({
      match: "created",
      preview: {
        name: "Ana",
        cpf: "111.***.***-35",
        birthDate: "**/06/1991",
        email: "a***@gmail.com",
        phone: "(**) *****-9999",
      },
    });

    renderPage();
    fillRequiredPatientFields();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    expect(await screen.findByText("Novo cadastro de paciente")).toBeInTheDocument();
    expect(screen.getByText("Não encontramos um cadastro para este CPF. Confirme para criar um novo cadastro de paciente.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar cadastro" })).toBeInTheDocument();
    expect(screen.queryByText("Encontramos uma identidade que pode ser reutilizada para este CPF.")).not.toBeInTheDocument();
  });

  it("rejects a CPF with invalid check digits before calling the API", async () => {
    renderPage();
    fillRequiredPatientFields();
    fireEvent.change(screen.getByLabelText("CPF *"), { target: { value: "12345678900" } });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    expect(await screen.findByText("CPF inválido. Confira os dígitos verificadores.")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it("opens existing patient when already linked to current clinic", async () => {
    mutateAsync.mockResolvedValueOnce({
      match: "found",
      linkedToCurrentClinic: true,
      existingPatientId: 44,
      preview: {
        name: "Ana M.",
        cpf: "***.***.***-09",
        birthDate: "**/05/1985",
        email: "a***@gmail.com",
        phone: "(**) *****-1234",
      },
    });

    renderPage();
    fillRequiredPatientFields();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Abrir cadastro existente" })).toBeInTheDocument());
  });

  it("shows review required dialog when backend asks for review", async () => {
    mutateAsync.mockResolvedValueOnce({
      reviewRequired: true,
      preview: {
        name: "Ana M.",
        cpf: "***.***.***-09",
        birthDate: "**/05/1985",
        email: "a***@gmail.com",
        phone: "(**) *****-1234",
      },
    });

    renderPage();
    fillRequiredPatientFields();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    await waitFor(() => expect(screen.getByText("Revisão necessária")).toBeInTheDocument());
  });

  it("allows the address complement to remain empty", async () => {
    mutateAsync.mockResolvedValueOnce({
      match: "created",
      preview: {
        name: "Ana M.",
        cpf: "111.***.***-35",
        birthDate: null,
        email: "a***@gmail.com",
        phone: "(**) *****-1234",
      },
    });
    renderPage();
    fillRequiredPatientFields();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar Paciente" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(screen.getByLabelText("Complemento")).not.toBeRequired();
  });
});
