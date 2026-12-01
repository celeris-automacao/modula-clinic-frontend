import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import React from "react";

const mocks = vi.hoisted(() => ({
  customFetch: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock("@workspace/api-client-react", () => ({
  ApiError: class ApiError extends Error {
    data: unknown;
    constructor(data: unknown) {
      super("API error");
      this.data = data;
    }
  },
  customFetch: mocks.customFetch,
  useCreatePublicPackageContactRequest: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}));

vi.mock("@/components/StorageImage", () => ({
  StorageImage: ({ src, alt, className }: { src: string; alt: string; className: string }) =>
    <img src={src} alt={alt} className={className} />,
}));

import PublicPackagePage from "./public-package";

const program = {
  name: "Programa Bem-Estar",
  description: "Acompanhamento integrado.",
  durationDays: 60,
  priceCents: 25000,
  originalPriceCents: null,
  clinicName: "Clínica Exemplo",
  clinicLogoUrl: null,
  primaryColor: "#16a34a",
  clinicPageSlug: null,
  images: [{ url: "/objects/program-image.webp", caption: null }],
  slots: [
    { doctorName: "Dra. Ana", specialty: "nutritionist", quantity: 2 },
    { doctorName: "Dr. Bruno", specialty: "psychologist", quantity: 1 },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const location = memoryLocation({ path: "/programa/7" });
  return render(
    <QueryClientProvider client={client}>
      <Router hook={location.hook}>
        <PublicPackagePage />
      </Router>
    </QueryClientProvider>,
  );
}

describe("PublicPackagePage", () => {
  beforeEach(() => {
    mocks.customFetch.mockReset().mockResolvedValue(program);
    mocks.mutateAsync.mockReset().mockResolvedValue({
      received: true,
      message: "Cadastro recebido! A equipe da clínica entrará em contato em breve.",
    });
  });

  it("shows program details and the selected professionals with their specialties", async () => {
    const { container } = renderPage();

    expect(await screen.findByRole("heading", { name: "Programa Bem-Estar" })).toBeInTheDocument();
    expect(screen.getByText("Dra. Ana")).toBeInTheDocument();
    expect(screen.getByText("Nutricionista · 2 atendimentos")).toBeInTheDocument();
    expect(screen.getByText("Dr. Bruno")).toBeInTheDocument();
    expect(screen.getByText("Psicólogo(a) · 1 atendimento")).toBeInTheDocument();
    expect(screen.getByAltText("Imagem 1 do programa Programa Bem-Estar")).toHaveAttribute(
      "src",
      "/objects/program-image.webp",
    );
    expect(container.querySelector('img[alt="Logo da clínica"]')).not.toBeInTheDocument();
    expect(container.querySelector("svg.lucide-building-2")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /WhatsApp|e-mail/i })).not.toBeInTheDocument();
  });

  it("shows the clinic logo when one is configured", async () => {
    mocks.customFetch.mockResolvedValue({ ...program, clinicLogoUrl: "/objects/logo.png" });
    const { container } = renderPage();

    await screen.findByRole("heading", { name: "Programa Bem-Estar" });
    expect(container.querySelector('img[alt="Logo da clínica"][src="/objects/logo.png"]')).toBeInTheDocument();
  });

  it("shows the former price crossed out when a promotional price is configured", async () => {
    mocks.customFetch.mockResolvedValue({ ...program, originalPriceCents: 105000 });
    renderPage();

    const formerPrice = await screen.findByText((_, element) => element?.tagName === "S");
    expect(formerPrice).toHaveTextContent("1.050,00");
    expect(screen.getByText((content, element) =>
      element?.tagName === "P" && content.includes("250,00"),
    )).toBeInTheDocument();
  });

  it("submits a visitor's consented interest for the package", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Tenho interesse" }));
    await user.type(screen.getByLabelText("Seu nome"), "Maria Visitante");
    await user.type(screen.getByLabelText("Telefone com DDD"), "11999991234");
    fireEvent.click(screen.getByLabelText(/Autorizo a clínica/));
    await user.click(screen.getByRole("button", { name: "Quero receber informações" }));

    await waitFor(() => {
      expect(mocks.mutateAsync).toHaveBeenCalledWith({
        packageId: 7,
        data: { name: "Maria Visitante", contact: "(11) 99999-1234", consent: true },
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Cadastro recebido");
  });
});
