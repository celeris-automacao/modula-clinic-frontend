/**
 * SobreScreen — branding data-path integration tests
 *
 * Unlike SobreScreen.test.tsx, these tests do NOT mock useCachedBranding.
 * They mock only the lower layers (AsyncStorage, useGetClinicBranding) and
 * verify that the real useCachedBranding hook correctly threads the API
 * response through its cache logic so the Sobre screen opens the clinic's
 * custom legal-link URLs instead of the platform defaults.
 *
 * The scenario exercised end-to-end:
 *   1. No prior cache in AsyncStorage
 *   2. API (useGetClinicBranding) returns custom URL data
 *   3. useCachedBranding processes the response and returns branding with
 *      the custom URLs
 *   4. SobreScreen renders and pressing a link opens the custom URL
 */

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import SobreScreen from "../app/sobre";

// ─── Mock: expo-constants (loaded at module scope by useCachedBranding) ───────
jest.mock("expo-constants", () => ({
  default: { expoConfig: { name: "Minha Clínica", version: "1.0.0" } },
}));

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

// ─── Mock: AsyncStorage — empty cache so the hook falls through to API data ───
const mockGetItem = jest.fn().mockResolvedValue(null);
const mockSetItem = jest.fn().mockResolvedValue(undefined);
const mockRemoveItem = jest.fn().mockResolvedValue(undefined);

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: (...args: unknown[]) => mockGetItem(...args),
  setItem: (...args: unknown[]) => mockSetItem(...args),
  removeItem: (...args: unknown[]) => mockRemoveItem(...args),
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
const mockInvalidateQueries = jest.fn().mockResolvedValue(undefined);
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

// ─── Mock: AuthContext ────────────────────────────────────────────────────────
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ selectedClinicId: null }),
}));

// ─── Mock: @workspace/api-client-react (network layer only) ──────────────────
// useCachedBranding depends on useGetClinicBranding + getGetClinicBrandingQueryKey.
// useRequestDataDeletion is consumed directly by SobreScreen.
// These are the ONLY mocked layers — useCachedBranding itself runs for real.
let mockBrandingApiData: Record<string, unknown> | undefined = undefined;
const mockMutateAsync = jest.fn().mockResolvedValue(undefined);

jest.mock("@workspace/api-client-react", () => ({
  useGetClinicBranding: () => ({ data: mockBrandingApiData }),
  getGetClinicBrandingQueryKey: (...args: unknown[]) => ["clinic-branding", ...args],
  useRequestDataDeletion: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}));

// ─── Constants ────────────────────────────────────────────────────────────────

const PLATFORM_DEFAULTS = {
  privacyPolicyUrl: "https://modulaclinic.com.br/privacidade",
  termsUrl: "https://modulaclinic.com.br/termos",
  copyrightUrl: "https://modulaclinic.com.br/direitos-autorais",
  contactUrl: "https://modulaclinic.com.br/contato",
};

function makeApiResponse(overrides: Partial<{
  clinicName: string;
  updatedAt: string;
  version: number;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  copyrightUrl: string | null;
  contactUrl: string | null;
  deletionRequestUrl: string | null;
}> = {}) {
  return {
    clinicName: "Clínica Teste",
    logoUrl: null,
    updatedAt: "2025-06-01T10:00:00.000Z",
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
  mockBrandingApiData = undefined;
  mockGetItem.mockResolvedValue(null);
  mockMutateAsync.mockResolvedValue(undefined);
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SobreScreen — real useCachedBranding data path", () => {
  it("opens the clinic custom privacyPolicyUrl when the API delivers it (no prior cache)", async () => {
    const customUrl = "https://clinicateste.com.br/politica-privacidade";
    mockBrandingApiData = makeApiResponse({ privacyPolicyUrl: customUrl });

    const { getByText } = render(<SobreScreen />);

    // useCachedBranding async path: AsyncStorage resolves null → storageState=null,
    // fresh API data is present → hook returns branding with customUrl.
    // waitFor retries until the re-render with branding data propagates.
    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Política de Privacidade"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });

    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(
      PLATFORM_DEFAULTS.privacyPolicyUrl,
    );
  });

  it("opens the platform default privacyPolicyUrl when the API returns null", async () => {
    mockBrandingApiData = makeApiResponse({ privacyPolicyUrl: null });

    const { getByText } = render(<SobreScreen />);

    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Política de Privacidade"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(
        PLATFORM_DEFAULTS.privacyPolicyUrl,
      );
    });
  });

  it("opens the clinic custom termsUrl when the API delivers it", async () => {
    const customUrl = "https://clinicateste.com.br/termos-de-uso";
    mockBrandingApiData = makeApiResponse({ termsUrl: customUrl });

    const { getByText } = render(<SobreScreen />);

    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Termos de Uso"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });

    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.termsUrl);
  });

  it("uses all custom URLs when the API sets all link fields", async () => {
    mockBrandingApiData = makeApiResponse({
      privacyPolicyUrl: "https://clinic.com/privacidade",
      termsUrl: "https://clinic.com/termos",
      copyrightUrl: "https://clinic.com/direitos",
      contactUrl: "https://clinic.com/contato",
    });

    const { getByText } = render(<SobreScreen />);

    // Wait for data to settle, then verify each link individually
    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Política de Privacidade"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/privacidade");
    });

    mockOpenBrowserAsync.mockClear();
    fireEvent.press(getByText("Termos de Uso"));
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/termos");

    mockOpenBrowserAsync.mockClear();
    fireEvent.press(getByText("Direitos Autorais"));
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/direitos");

    mockOpenBrowserAsync.mockClear();
    fireEvent.press(getByText("Contato com a Clínica Teste"));
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://clinic.com/contato");
  });
});

// ─── Mid-session update tests ─────────────────────────────────────────────────
//
// These tests simulate a user who has the Sobre screen open and whose clinic
// changes its legal-link URLs while the session is active.  The hook must
// propagate the update to the screen immediately — pressing a link after the
// update must open the new URL, not the stale one from the earlier cache entry.
//
// Two invalidation paths are covered:
//   1. Stale-by-time: the cache entry ages past STALE_MS; the next render that
//      sees fresh API data must use that fresh URL.
//   2. Version-bump: the server increments its monotonic version counter; the
//      force-miss logic bypasses STALE_MS entirely so the update lands even
//      when the cache would normally be considered fresh.

/** STALE_MS mirrored from useCachedBranding (1 hour). */
const STALE_MS = 60 * 60 * 1_000;

describe("SobreScreen — mid-session branding updates", () => {
  it("stale-by-time: updates link URL when fresh API delivers a new URL after cache becomes stale", async () => {
    const OLD_URL = "https://clinicateste.com.br/old-politica-privacidade";
    const NEW_URL = "https://clinicateste.com.br/new-politica-privacidade";

    const initialNow = Date.now();

    // Seed AsyncStorage with a fresh cache entry (cachedAt = now) using OLD_URL.
    // The test will later advance Date.now() past STALE_MS so the hook treats
    // this entry as stale and falls back to whatever the API returns.
    const freshCacheEntry = {
      data: {
        clinicName: "Clínica Teste",
        logoUrl: null,
        updatedAt: "2025-06-01T08:00:00.000Z",
        version: 1,
        privacyPolicyUrl: OLD_URL,
        termsUrl: null,
        copyrightUrl: null,
        contactUrl: null,
        deletionRequestUrl: null,
      },
      cachedAt: initialNow,
    };
    mockGetItem.mockResolvedValue(JSON.stringify(freshCacheEntry));

    // Phase 1: API also returns OLD_URL.
    mockBrandingApiData = makeApiResponse({
      privacyPolicyUrl: OLD_URL,
      updatedAt: "2025-06-01T08:00:00.000Z",
      version: 1,
    });

    const { getByText, rerender } = render(<SobreScreen />);

    // Confirm the screen initially opens OLD_URL.
    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Política de Privacidade"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(OLD_URL);
    });

    // Advance the clock past STALE_MS so the cache entry becomes stale.
    // Using jest.spyOn on Date.now avoids interfering with waitFor's internal
    // timer machinery while still exercising the hook's age check.
    const dateSpy = jest
      .spyOn(Date, "now")
      .mockReturnValue(initialNow + STALE_MS + 1_000);

    try {
      // Phase 2: clinic updates the URL mid-session (new updatedAt triggers
      // brandingChanged → hook overwrites cache and returns new data).
      mockBrandingApiData = makeApiResponse({
        privacyPolicyUrl: NEW_URL,
        updatedAt: "2025-06-01T10:00:00.000Z",
        version: 1,
      });

      // Re-render simulates TanStack Query delivering the refreshed API response.
      rerender(<SobreScreen />);

      // The cache is now stale (ageMs > STALE_MS) and fresh data is available,
      // so the hook must serve NEW_URL rather than the stale cached OLD_URL.
      await waitFor(() => {
        mockOpenBrowserAsync.mockClear();
        fireEvent.press(getByText("Política de Privacidade"));
        expect(mockOpenBrowserAsync).toHaveBeenCalledWith(NEW_URL);
      });

      expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(OLD_URL);
    } finally {
      dateSpy.mockRestore();
    }
  });

  it("version-bump: updates link URL immediately when server bumps version, even if the cache is still within STALE_MS", async () => {
    const OLD_URL = "https://clinicateste.com.br/old-termos-de-uso";
    const NEW_URL = "https://clinicateste.com.br/new-termos-de-uso";

    // Seed AsyncStorage with a very recent cache (5 s old — well within STALE_MS)
    // at version=1 so the time-based stale check alone would never evict it.
    const recentCacheEntry = {
      data: {
        clinicName: "Clínica Teste",
        logoUrl: null,
        updatedAt: "2025-06-01T08:00:00.000Z",
        version: 1,
        privacyPolicyUrl: null,
        termsUrl: OLD_URL,
        copyrightUrl: null,
        contactUrl: null,
        deletionRequestUrl: null,
      },
      cachedAt: Date.now() - 5_000,
    };
    mockGetItem.mockResolvedValue(JSON.stringify(recentCacheEntry));

    // Phase 1: API returns version=1 (matches cache) with OLD_URL.
    mockBrandingApiData = makeApiResponse({
      termsUrl: OLD_URL,
      updatedAt: "2025-06-01T08:00:00.000Z",
      version: 1,
    });

    const { getByText, rerender } = render(<SobreScreen />);

    // Confirm the screen initially opens OLD_URL.
    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Termos de Uso"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(OLD_URL);
    });

    // Phase 2: clinic bumps the server version and changes the URL.
    // The cache is still within STALE_MS, but versionMismatch forces a miss.
    mockBrandingApiData = makeApiResponse({
      termsUrl: NEW_URL,
      updatedAt: "2025-06-01T10:00:00.000Z",
      version: 2,
    });

    // Re-render delivers the version=2 API response to the hook.
    rerender(<SobreScreen />);

    // forceMiss=true (version 1 → 2): hook must serve fresh NEW_URL even though
    // the cache has not yet aged past STALE_MS.
    await waitFor(() => {
      mockOpenBrowserAsync.mockClear();
      fireEvent.press(getByText("Termos de Uso"));
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(NEW_URL);
    });

    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(OLD_URL);
  });
});
