/**
 * SobreScreen — custom link end-to-end tests
 *
 * Covers the full custom-link flow verified by this task:
 *  1. When branding returns a custom privacyPolicyUrl, pressing the link opens
 *     the custom URL (not the platform default "modulaclinic.com.br/…").
 *  2. When branding has no privacyPolicyUrl (null), the platform default is used.
 *  3. When branding is null entirely, the platform default is used.
 *  4. All four standard link labels are always rendered.
 *  5. Custom termsUrl, copyrightUrl, and contactUrl are each used correctly.
 *  6. All custom URLs are used when all branding fields are set.
 */

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import SobreScreen from "../app/sobre";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
jest.mock("expo-router", () => ({
  router: { back: jest.fn() },
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: expo-constants ─────────────────────────────────────────────────────
jest.mock("expo-constants", () => ({
  default: { expoConfig: { version: "1.2.3" } },
}));

// ─── Mock: expo-web-browser ───────────────────────────────────────────────────
const mockOpenBrowserAsync = jest.fn().mockResolvedValue({ type: "dismiss" });
jest.mock("expo-web-browser", () => ({
  openBrowserAsync: (...args: unknown[]) => mockOpenBrowserAsync(...args),
}));

// ─── Mock: useColors ─────────────────────────────────────────────────────────
jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#ffffff",
    foreground: "#111827",
    muted: "#f3f4f6",
    mutedForeground: "#6b7280",
    card: "#ffffff",
    border: "#e5e7eb",
    primary: "#15A356",
    primaryForeground: "#ffffff",
    destructive: "#ef4444",
  }),
}));

// ─── Mock: @/utils/logoUrl ────────────────────────────────────────────────────
jest.mock("@/utils/logoUrl", () => ({
  resolveLogoUri: (url: string | null) => url,
}));

// ─── Mock: useCachedBranding ──────────────────────────────────────────────────
// Declared in module scope so tests can override before rendering.
let mockBranding: {
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
  copyrightUrl?: string | null;
  contactUrl?: string | null;
  deletionRequestUrl?: string | null;
  clinicName: string;
  logoUrl: string | null;
  updatedAt: string;
  version: number;
} | null = null;

jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({
    clinicName: "Clínica Teste",
    logoUrl: null,
    isLoading: false,
    branding: mockBranding,
  }),
}));

// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
const mockMutateAsync = jest.fn().mockResolvedValue(undefined);
jest.mock("@workspace/api-client-react", () => ({
  useRequestDataDeletion: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PLATFORM_DEFAULTS = {
  privacyPolicyUrl: "https://modulaclinic.com.br/privacidade",
  termsUrl: "https://modulaclinic.com.br/termos",
  copyrightUrl: "https://modulaclinic.com.br/direitos-autorais",
  contactUrl: "https://modulaclinic.com.br/contato",
};

function makeBranding(overrides: Partial<typeof mockBranding> = {}) {
  return {
    clinicName: "Clínica Teste",
    logoUrl: null,
    updatedAt: "2025-01-01T00:00:00.000Z",
    version: 1,
    privacyPolicyUrl: null,
    termsUrl: null,
    copyrightUrl: null,
    contactUrl: null,
    deletionRequestUrl: null,
    ...overrides,
  };
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockBranding = null;
  mockMutateAsync.mockResolvedValue(undefined);
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SobreScreen — custom privacyPolicyUrl from branding", () => {
  it("opens the clinic custom URL when branding.privacyPolicyUrl is set", async () => {
    const customUrl = "https://clinicateste.com.br/politica-privacidade";
    mockBranding = makeBranding({ privacyPolicyUrl: customUrl });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Política de Privacidade"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(
      PLATFORM_DEFAULTS.privacyPolicyUrl,
    );
  });

  it("falls back to the platform default when branding.privacyPolicyUrl is null", async () => {
    mockBranding = makeBranding({ privacyPolicyUrl: null });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Política de Privacidade"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(
        PLATFORM_DEFAULTS.privacyPolicyUrl,
      );
    });
  });

  it("falls back to the platform default when branding is null entirely", async () => {
    mockBranding = null;

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Política de Privacidade"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(
        PLATFORM_DEFAULTS.privacyPolicyUrl,
      );
    });
  });
});

describe("SobreScreen — custom termsUrl from branding", () => {
  it("opens the clinic custom termsUrl when set", async () => {
    const customUrl = "https://clinicateste.com.br/termos-de-uso";
    mockBranding = makeBranding({ termsUrl: customUrl });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Termos de Uso"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.termsUrl);
  });

  it("falls back to the platform default when branding.termsUrl is null", async () => {
    mockBranding = makeBranding({ termsUrl: null });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Termos de Uso"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(PLATFORM_DEFAULTS.termsUrl);
    });
  });
});

describe("SobreScreen — custom copyrightUrl and contactUrl from branding", () => {
  it("opens the clinic custom copyrightUrl when set", async () => {
    const customUrl = "https://clinicateste.com.br/direitos";
    mockBranding = makeBranding({ copyrightUrl: customUrl });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Direitos Autorais"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });
  });

  it("opens the clinic custom contactUrl when set", async () => {
    const customUrl = "https://clinicateste.com.br/fale-conosco";
    mockBranding = makeBranding({ contactUrl: customUrl });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Contato com a Clínica Teste"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.contactUrl);
  });
});

describe("SobreScreen — all custom URLs at once", () => {
  it("uses each clinic URL for each corresponding link row", async () => {
    mockBranding = makeBranding({
      privacyPolicyUrl: "https://clinic.com/privacidade",
      termsUrl: "https://clinic.com/termos",
      copyrightUrl: "https://clinic.com/direitos",
      contactUrl: "https://clinic.com/contato",
    });

    const { getByText } = render(<SobreScreen />);

    fireEvent.press(getByText("Política de Privacidade"));
    await waitFor(() =>
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/privacidade"),
    );

    mockOpenBrowserAsync.mockClear();
    fireEvent.press(getByText("Termos de Uso"));
    await waitFor(() =>
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/termos"),
    );

    mockOpenBrowserAsync.mockClear();
    fireEvent.press(getByText("Direitos Autorais"));
    await waitFor(() =>
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/direitos"),
    );

    mockOpenBrowserAsync.mockClear();
    fireEvent.press(getByText("Contato com a Clínica Teste"));
    await waitFor(() =>
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/contato"),
    );
  });
});

describe("SobreScreen — rendered link labels", () => {
  it("renders all four link label rows", () => {
    const { getByText } = render(<SobreScreen />);

    expect(getByText("Política de Privacidade")).toBeTruthy();
    expect(getByText("Termos de Uso")).toBeTruthy();
    expect(getByText("Direitos Autorais")).toBeTruthy();
    expect(getByText("Exclusão de dados")).toBeTruthy();
  });

  it("shows the clinic name in the contact row label", () => {
    mockBranding = makeBranding();

    const { getByText } = render(<SobreScreen />);

    expect(getByText("Contato com a Clínica Teste")).toBeTruthy();
  });
});
