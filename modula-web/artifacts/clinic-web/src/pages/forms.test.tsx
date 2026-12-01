import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FormsPage from "./forms";

const mocks = vi.hoisted(() => ({
  create: vi.fn(), update: vi.fn(), add: vi.fn(), updateQuestion: vi.fn(), get: vi.fn(), toast: vi.fn(),
}));
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@workspace/api-client-react", () => ({
  useListForms: () => ({ data: [{ id: 1, title: "Teste", isActive: true, isMandatory: false, questionCount: 1, responseCount: 0 }] }),
  useGetMe: () => ({ data: { role: "clinic_owner" } }),
  useListPatients: () => ({ data: [] }),
  useCreateForm: () => ({ mutateAsync: mocks.create }),
  useUpdateForm: () => ({ mutateAsync: mocks.update }),
  useAddFormQuestion: () => ({ mutateAsync: mocks.add }),
  useUpdateFormQuestion: () => ({ mutateAsync: mocks.updateQuestion }),
  useDeleteForm: () => ({ mutateAsync: vi.fn() }),
  useDeleteFormQuestion: () => ({ mutateAsync: vi.fn() }),
  useAssignForm: () => ({ mutateAsync: vi.fn() }),
  getListFormsQueryKey: () => ["forms"],
  getForm: mocks.get,
}));

function renderForms() {
  render(<QueryClientProvider client={new QueryClient()}><FormsPage /></QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ id: 2 });
  mocks.get.mockResolvedValue({
    questions: [{ id: 10, text: "Atividades?", questionType: "multiple_choice", options: ["Caminhada", "Natação"], orderIndex: 0 }],
  });
});

describe("Question types in the form editor", () => {
  it("creates questions with all three response types and normalized alternatives", async () => {
    renderForms();
    fireEvent.click(screen.getByRole("button", { name: "Novo formulário" }));
    fireEvent.change(screen.getByLabelText("Título *"), { target: { value: "Hábitos" } });
    for (let i = 1; i <= 3; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Adicionar pergunta" }));
      fireEvent.change(screen.getByLabelText(`Pergunta ${i}`), { target: { value: `Pergunta ${i}` } });
    }
    fireEvent.change(screen.getByLabelText("Tipo de resposta da pergunta 2"), { target: { value: "text" } });
    fireEvent.change(screen.getByLabelText("Tipo de resposta da pergunta 3"), { target: { value: "multiple_choice" } });
    fireEvent.change(screen.getByLabelText("Alternativas da pergunta 3"), { target: { value: " Caminhada \n\nNatação" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.add).toHaveBeenCalledTimes(3));
    expect(mocks.add.mock.calls.map(([arg]) => arg.data)).toEqual([
      { text: "Pergunta 1", questionType: "yes_no", options: undefined, orderIndex: 0 },
      { text: "Pergunta 2", questionType: "text", options: undefined, orderIndex: 1 },
      { text: "Pergunta 3", questionType: "multiple_choice", options: ["Caminhada", "Natação"], orderIndex: 2 },
    ]);
  });

  it("loads existing alternatives and persists type changes with cleared options", async () => {
    renderForms();
    fireEvent.click(screen.getByTitle("Editar formulário"));
    expect(await screen.findByLabelText("Alternativas da pergunta 1")).toHaveValue("Caminhada\nNatação");
    fireEvent.change(screen.getByLabelText("Tipo de resposta da pergunta 1"), { target: { value: "text" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.updateQuestion).toHaveBeenCalledWith({
      formId: 1, questionId: 10,
      data: { text: "Atividades?", questionType: "text", options: null, orderIndex: 0 },
    }));
  });

  it("saves changes made only to alternatives", async () => {
    renderForms();
    fireEvent.click(screen.getByTitle("Editar formulário"));
    fireEvent.change(await screen.findByLabelText("Alternativas da pergunta 1"), { target: { value: "Corrida\nNatação" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.updateQuestion).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ questionType: "multiple_choice", options: ["Corrida", "Natação"] }),
    })));
  });

  it.each(["Única", "Igual\n Igual", "A|B\nC"])("rejects invalid alternatives: %s", async (options) => {
    renderForms();
    fireEvent.click(screen.getByTitle("Editar formulário"));
    fireEvent.change(await screen.findByLabelText("Alternativas da pergunta 1"), { target: { value: options } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Revise as perguntas" }));
  });

  it("prevents saving after questions fail to load", async () => {
    mocks.get.mockRejectedValueOnce(new Error("offline"));
    renderForms();
    fireEvent.click(screen.getByTitle("Editar formulário"));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });
});
