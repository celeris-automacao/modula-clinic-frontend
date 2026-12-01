import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@workspace/api-client-react";
import { PublicClinicContactRequest } from "./PublicClinicContactRequest";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
}));
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...await importOriginal<typeof import("@workspace/api-client-react")>(),
  useCreatePublicClinicContactRequest: () => ({ mutateAsync: mocks.send, isPending: false }),
}));
function renderRequest() {
  return render(<PublicClinicContactRequest slug="demo-aurora" onClose={vi.fn()} />);
}
function fillRequest() {
  fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "Visitante Teste" } });
  fireEvent.change(screen.getByLabelText("Telefone para contato"), { target: { value: "(11) 99999-1234" } });
  fireEvent.change(screen.getByLabelText("Seu recado"), { target: { value: "Gostaria de saber mais sobre a clínica." } });
  fireEvent.click(screen.getByRole("checkbox"));
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.send.mockResolvedValue({
    received: true, message: "Recado enviado! A equipe entrará em contato em breve.",
  });
});
describe("public clinic contact form", () => {
  it("requires contact consent, then sends and displays the clinic's confirmation", async () => {
    renderRequest();
    expect(screen.getByRole("button", { name: "Enviar recado" })).toBeDisabled();
    fillRequest();
    fireEvent.click(screen.getByRole("button", { name: "Enviar recado" }));
    await waitFor(() => expect(mocks.send).toHaveBeenCalledWith({
      slug: "demo-aurora", data: {
        name: "Visitante Teste", contact: "(11) 99999-1234",
        message: "Gostaria de saber mais sobre a clínica.", consent: true,
      },
    }));
    expect(await screen.findByRole("status")).toHaveTextContent("Recado enviado! A equipe entrará em contato em breve.");
  });
  it("requires a name, contact, message, and consent before enabling submission", () => {
    renderRequest();
    fillRequest();
    expect(screen.getByRole("button", { name: "Enviar recado" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Telefone para contato"), { target: { value: "not a phone" } });
    expect(screen.getByRole("button", { name: "Enviar recado" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Telefone para contato"), { target: { value: "(11) 99999-1234" } });
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "Enviar recado" })).toBeDisabled();
  });
  it("shows send errors without success", async () => {
    mocks.send.mockRejectedValue(new Error("network"));
    renderRequest();
    fillRequest();
    fireEvent.click(screen.getByRole("button", { name: "Enviar recado" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível enviar seu recado");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  it("shows the API error message when the server returns a structured error", async () => {
    mocks.send.mockRejectedValue(new ApiError(
      new Response(null, { status: 404, statusText: "Not Found" }),
      { error: { code: "not_found", message: "Rota não encontrada" } },
      { method: "POST", url: "/api/public/clinics/demo-aurora/contact-requests" },
    ));
    renderRequest();
    fillRequest();
    fireEvent.click(screen.getByRole("button", { name: "Enviar recado" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Rota não encontrada");
  });
});
