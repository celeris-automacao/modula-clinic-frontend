import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import BillingPage from "./billing";

const mocks = vi.hoisted(() => ({
  customFetch: vi.fn(),
  getSettings: vi.fn(),
  updatePlan: vi.fn(),
}));

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/DemoBilling", () => ({
  DemoBilling: () => null,
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/api-client-react")>();
  return {
    ...actual,
    customFetch: mocks.customFetch,
    useGetClinicSettings: () => mocks.getSettings(),
    useUpdateClinicSettings: () => ({ mutateAsync: mocks.updatePlan }),
  };
});

describe("BillingPage Enterprise inquiry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSettings.mockReturnValue({
      data: {
        plan: "enterprise",
        planLabel: "Enterprise",
        planPrice: "A partir de R$ 799 / mês",
        doctorCount: 12,
        doctorLimit: null,
      },
      refetch: vi.fn(),
    });
    mocks.updatePlan.mockResolvedValue({});
    mocks.customFetch.mockResolvedValue({ received: true });
  });

  it("shows cancellation timing and clearly warns that the fake door does not cancel billing", () => {
    render(<BillingPage />);

    fireEvent.click(screen.getByRole("button", { name: /Cancelar assinatura/i }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "mantém o acesso ao plano até o fim do período já pago",
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("No próximo ciclo, não haverá cobrança.");
    expect(screen.getByRole("note")).toHaveTextContent(
      "esta ação não cancela sua assinatura nem impede cobranças",
    );

    fireEvent.click(screen.getByRole("button", { name: /Tenho interesse em cancelar/i }));

    expect(screen.getByRole("status")).toHaveTextContent(
      "Nenhuma solicitação foi enviada ou salva",
    );
    expect(mocks.updatePlan).not.toHaveBeenCalled();
    expect(mocks.customFetch).not.toHaveBeenCalled();
  });

  it("sends a sales inquiry instead of changing the Enterprise plan directly", async () => {
    render(<BillingPage />);

    const inquiryButton = screen.getByRole("button", { name: /Solicitar contato comercial/i });
    expect(inquiryButton).toHaveClass("whitespace-normal");
    expect(inquiryButton.querySelector("span")).toHaveClass("break-words");
    fireEvent.click(inquiryButton);
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Falar com a Modula Clinic sobre o plano Enterprise",
    );
    expect(screen.getByLabelText("Mensagem para a Modula Clinic")).toHaveValue(
      "Somos uma clínica em expansão, com duas unidades e 15 profissionais. Estamos com dificuldade para centralizar a agenda e acompanhar os indicadores das equipes. Gostaríamos de conhecer o plano Enterprise da Modula Clinic.",
    );
    fireEvent.change(screen.getByLabelText("Mensagem para a Modula Clinic"), {
      target: { value: "Temos duas unidades e 15 profissionais." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Enviar solicitação/i }));

    await waitFor(() => {
      expect(mocks.customFetch).toHaveBeenCalledWith(
        "/api/clinic/plan-inquiry",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ message: "Temos duas unidades e 15 profissionais." }),
        }),
      );
    });
    expect(mocks.updatePlan).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Solicitação de demonstração registrada nos leads da sua clínica",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "O envio direto à equipe Modula Clinic ainda não está disponível",
    );
  });

  it("shows a clear error and does not report success when the email request fails", async () => {
    mocks.customFetch.mockRejectedValue(new Error("Service unavailable"));
    render(<BillingPage />);

    fireEvent.click(screen.getByRole("button", { name: /Solicitar contato comercial/i }));
    fireEvent.click(screen.getByRole("button", { name: /Enviar solicitação/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível enviar agora");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(mocks.updatePlan).not.toHaveBeenCalled();
  });
});
