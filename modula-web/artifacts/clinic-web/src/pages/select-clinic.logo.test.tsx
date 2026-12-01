import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ setClinic: vi.fn(), signOut: vi.fn() }),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@workspace/api-client-react")>();

  return {
    ...actual,
    customFetch: vi.fn(async () => ({
      url: "https://storage.example.com/signed-logo.png",
      expiresInSeconds: 300,
    })),
    useListMyClinics: () => ({
      data: [
        { id: 1, name: "KLIE", logoUrl: "/objects/uploads/test-logo.png" },
        { id: 2, name: "Outra Clínica", logoUrl: "https://example.com/legacy-logo.png" },
      ],
      isLoading: false,
      isError: false,
    }),
    useSelectClinic: () => ({ mutate: vi.fn(), isPending: false }),
    useCreateClinic: () => ({ mutate: vi.fn(), isPending: false }),
  };
});

import SelectClinicPage from "./select-clinic";

describe("SelectClinicPage logo rendering", () => {
  it("signs object-storage logo paths and leaves legacy URLs untouched", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <SelectClinicPage />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByAltText("KLIE")).toHaveAttribute(
        "src",
        "https://storage.example.com/signed-logo.png",
      );
    });

    const legacyLogo = await screen.findByAltText("Outra Clínica");
    expect(legacyLogo).toHaveAttribute("src", "https://example.com/legacy-logo.png");
  });
});
