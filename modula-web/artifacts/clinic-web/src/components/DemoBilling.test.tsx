import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoBilling, loadDemoBilling } from "./DemoBilling";

const auth = vi.hoisted(() => ({ clinicId: 1 as number | null }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));

const manifest = {
  version: 1,
  clinics: [{
    clinicId: 1, nextChargeDate: "2026-11-06", amountCents: 49900,
    cardBrand: "Visa", cardLast4: "4242",
    history: [{ date: "2026-09-01", amountCents: 49900 }],
  }],
};

function renderDemo() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}><DemoBilling /></QueryClientProvider>) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  auth.clinicId = 1;
});

describe("local demo billing", () => {
  it("displays fictional card, localized date, price and explicit no-charge notice", async () => {
    vi.stubGlobal("location", { hostname: "127.0.0.1" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(manifest)));
    renderDemo();
    expect(await screen.findByText("SIMULAÇÃO LOCAL")).toBeInTheDocument();
    expect(screen.getByText("06/11/2026")).toBeInTheDocument();
    expect(screen.getByText("Visa •••• 4242")).toBeInTheDocument();
    expect(screen.getByText(/Nenhum cartão foi cadastrado/)).toBeInTheDocument();
    expect(screen.getAllByText(/499,00/)).toHaveLength(2);
  });

  it("does not fetch or display the simulation on a remote hostname", () => {
    vi.stubGlobal("location", { hostname: "staging.example.com" });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { container } = renderDemo();
    expect(container).toBeEmptyDOMElement();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not display another clinic's billing", async () => {
    vi.stubGlobal("location", { hostname: "localhost" });
    auth.clinicId = 99;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(manifest)));
    const { container, client } = renderDemo();
    await vi.waitFor(() => expect(client.getQueryState(["local-demo-billing", 99])?.status).toBe("success"));
    expect(container).toBeEmptyDOMElement();
  });

  it("treats a missing optional manifest as disabled", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    expect(await loadDemoBilling()).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html></html>", { headers: { "content-type": "text/html" } })));
    expect(await loadDemoBilling()).toBeNull();
  });

  it("surfaces malformed or failed manifest loads instead of showing invented billing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ version: 2 })));
    await expect(loadDemoBilling()).rejects.toThrow();
    vi.stubGlobal("location", { hostname: "localhost" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    renderDemo();
    expect(await screen.findByRole("alert")).toHaveTextContent("Erro ao carregar a cobrança simulada");
  });
});
