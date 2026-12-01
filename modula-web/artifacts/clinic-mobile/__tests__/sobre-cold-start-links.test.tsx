/**
 * Integration test: SobreScreen cold-start link visibility.
 *
 * Seeds a v4 AsyncStorage branding cache entry containing all five
 * clinic-configured URL fields, then mounts SobreScreen with no network
 * response (useGetClinicBranding returns undefined). Verifies that each link
 * row resolves to the clinic-configured URL rather than the platform default.
 *
 * This guards the cache shape: entries cached before URL fields were added
 * silently lacked them, so cold starts fell back to platform defaults even
 * when the clinic had configured custom links.
 *
 * The hook (useCachedBranding) is intentionally NOT mocked wholesale here —
 * the cache-read path is the production code under test.
 */

import React from "react";
import { Platform, AppState } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";

// ─── Mock: expo-constants ─────────────────────────────────────────────────────
// Must be declared before importing any module that reads Constants at load
// time (useCachedBranding.ts reads Constants.expoConfig?.name when the module
// is first required, locking in the cache key).
//
// "Modula Clinic" slugifies to "modula-clinic", so the v4 key is:
//   clinic_branding_v4_modula-clinic
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { name: "Modula Clinic", version: "2.0.0" },
  },
}));

// Cache key that useCachedBranding will compute from the mocked Constants name.
const CACHE_KEY = "clinic_branding_v4_modula-clinic";

// ─── In-memory AsyncStorage mock ─────────────────────────────────────────────
// Reads and writes actually propagate — this lets the hook's getItem effect
// pick up the pre-seeded entry the same way it would on a real device.
const store: Record<string, string> = {};

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn((key: string) => Promise.resolve(store[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => {
    store[key] = value;
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    delete store[key];
    return Promise.resolve();
  }),
}));


// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
// No network — simulates a cold start where the branding API hasn't responded.
// Must include every hook called by SobreScreen on mount.
jest.mock("@workspace/api-client-react", () => ({
  useGetClinicBranding: () => ({ data: undefined }),
  getGetClinicBrandingQueryKey: () => ["clinicBranding"],
  useRequestDataDeletion: () => ({ mutateAsync: jest.fn() }),
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  router: {
    back: (...args: unknown[]) => mockBack(...args),
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

// ─── Mock: react-native-safe-area-context ─────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: expo-web-browser ───────────────────────────────────────────────────
const mockOpenBrowserAsync = jest.fn();
jest.mock("expo-web-browser", () => ({
  openBrowserAsync: (...args: unknown[]) => mockOpenBrowserAsync(...args),
}));

// ─── Mock: useColors ─────────────────────────────────────────────────────────
jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#fff",
    foreground: "#000",
    muted: "#f0f0f0",
    mutedForeground: "#888",
    card: "#fff",
    border: "#ccc",
    primary: "#15A356",
    primaryForeground: "#fff",
    destructive: "#dc2626",
  }),
}));

// ─── Mock: @/context/AuthContext ─────────────────────────────────────────────
// useCachedBranding reads selectedClinicId to scope the branding API call.
// Providing null simulates an unauthenticated / no-clinic-selected cold start.
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ selectedClinicId: null }),
}));

// ─── Mock: @/utils/logoUrl ────────────────────────────────────────────────────
jest.mock("@/utils/logoUrl", () => ({
  resolveLogoUri: () => null,
}));

// ─── Import component after all mocks ─────────────────────────────────────────
import SobreScreen from "../app/sobre";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const CLINIC_URLS = {
  privacyPolicyUrl: "https://klie.com.br/privacidade",
  termsUrl: "https://klie.com.br/termos",
  copyrightUrl: "https://klie.com.br/direitos-autorais",
  contactUrl: "https://klie.com.br/contato",
  deletionRequestUrl: "https://klie.com.br/exclusao",
};

const PLATFORM_DEFAULTS = {
  privacyPolicyUrl: "https://modulaclinic.com.br/privacidade",
  termsUrl: "https://modulaclinic.com.br/termos",
  copyrightUrl: "https://modulaclinic.com.br/direitos-autorais",
  contactUrl: "https://modulaclinic.com.br/contato",
};

/**
 * Builds the JSON string that useCachedBranding writes/reads from AsyncStorage.
 * cachedAt defaults to 1 second ago so the entry is fresh (not stale).
 */
function buildCacheEntry(
  urls: Partial<typeof CLINIC_URLS> = CLINIC_URLS,
  cachedAtOffset = -1_000
): string {
  const entry = {
    data: {
      clinicName: "KLIE",
      logoUrl: null,
      updatedAt: "2026-07-01T10:00:00.000Z",
      version: 1,
      ...urls,
    },
    cachedAt: Date.now() + cachedAtOffset,
  };
  return JSON.stringify(entry);
}

// ─── Setup / Teardown ─────────────────────────────────────────────────────────

beforeAll(() => {
  // useCachedBranding reads AppState.currentState at render time. The jest-expo
  // mock leaves the property undefined; define it so the hook doesn't throw.
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    writable: true,
    configurable: true,
  });
});

beforeEach(() => {
  // Wipe in-memory store so tests are fully isolated.
  Object.keys(store).forEach((k) => delete store[k]);
  jest.clearAllMocks();
  // Re-spy on addEventListener after clearAllMocks resets call records.
  jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() } as ReturnType<typeof AppState.addEventListener>);
  mockOpenBrowserAsync.mockResolvedValue({ type: "dismiss" });
  // Tests run on native path so openBrowserAsync is invoked (not window.open).
  (Platform as { OS: string }).OS = "ios";
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Renders SobreScreen and waits for the AsyncStorage read effect to flush,
 * which is the async operation that populates branding from the cache.
 *
 * When the cache has been seeded, pass `waitForClinicName` (e.g. "KLIE") to
 * block until the clinic name from the cache appears on-screen, confirming
 * that the hook's async getItem → setState chain has fully settled. Without
 * this guard, buttons are pressed before the state update and the screen still
 * shows platform-default URLs.
 */
async function renderAndFlush(waitForClinicName?: string) {
  const utils = render(<SobreScreen />);
  if (waitForClinicName) {
    // Wait until the clinic name from the cached entry is rendered.
    // This is a reliable indicator that AsyncStorage.getItem resolved and the
    // hook's setState has caused a re-render with the cached branding data.
    await waitFor(() => {
      expect(utils.getByText(waitForClinicName)).toBeTruthy();
    });
  } else {
    // No cache — just flush microtasks so effects have had a chance to run.
    await act(async () => {
      await Promise.resolve();
    });
  }
  return utils;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SobreScreen — cold-start link visibility (v4 cache, no network)", () => {
  it("shows clinic Privacy Policy URL, not the platform default", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText("Política de Privacidade"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(CLINIC_URLS.privacyPolicyUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.privacyPolicyUrl);
  });

  it("shows clinic Terms of Service URL, not the platform default", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText("Termos de Uso"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(CLINIC_URLS.termsUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.termsUrl);
  });

  it("shows clinic Copyright URL, not the platform default", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText("Direitos Autorais"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(CLINIC_URLS.copyrightUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.copyrightUrl);
  });

  it("shows clinic Contact URL, not the platform default", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText(/Contato com a/));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(CLINIC_URLS.contactUrl);
    });
    expect(mockOpenBrowserAsync).not.toHaveBeenCalledWith(PLATFORM_DEFAULTS.contactUrl);
  });

  it("opens the clinic's custom deletion URL instead of navigating in-app", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText("Exclusão de dados"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(CLINIC_URLS.deletionRequestUrl);
    });
    // Must NOT fall back to the in-app profile route
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows all five link rows visible at once (no row is hidden by a missing URL)", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    // All four legal links and the deletion row must be present.
    expect(getByText("Política de Privacidade")).toBeTruthy();
    expect(getByText("Termos de Uso")).toBeTruthy();
    expect(getByText("Direitos Autorais")).toBeTruthy();
    expect(getByText(/Contato com a/)).toBeTruthy();
    expect(getByText("Exclusão de dados")).toBeTruthy();
  });

  it("falls back to platform defaults when the cache has no URL fields (pre-URL-fields entry)", async () => {
    // Simulate an entry that was written before URL fields were added.
    store[CACHE_KEY] = buildCacheEntry({
      privacyPolicyUrl: undefined,
      termsUrl: undefined,
      copyrightUrl: undefined,
      contactUrl: undefined,
      deletionRequestUrl: undefined,
    });

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText("Política de Privacidade"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(PLATFORM_DEFAULTS.privacyPolicyUrl);
    });
  });

  it("shows the in-app deletion confirmation when the cache has no deletionRequestUrl", async () => {
    // When no custom deletionRequestUrl is configured, the screen should trigger
    // the built-in Alert.alert confirmation flow rather than opening a browser URL.
    store[CACHE_KEY] = buildCacheEntry({
      ...CLINIC_URLS,
      deletionRequestUrl: undefined,
    });

    const alertSpy = jest.spyOn(require("react-native").Alert, "alert");

    const { getByText } = await renderAndFlush("KLIE");

    fireEvent.press(getByText("Exclusão de dados"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalled();
    });
    // Must NOT try to open a browser URL for the deletion flow
    expect(mockOpenBrowserAsync).not.toHaveBeenCalled();
  });

  it("shows the clinic name read from the cache in the Contact row label", async () => {
    store[CACHE_KEY] = buildCacheEntry();

    const { getByText } = await renderAndFlush("KLIE");

    // The contact row label includes the clinic name from the cached entry.
    expect(getByText("Contato com a KLIE")).toBeTruthy();
  });

  it("shows platform defaults when no cache entry exists and API is offline", async () => {
    // No entry pre-seeded — simulates a brand-new install with no network.
    // storageState will be null and fresh will be undefined, so the hook
    // returns branding: null and the screen falls back to platform defaults.
    // (In this state isLoading is true, which shows the generic app name.)
    const { getByText } = await renderAndFlush();

    fireEvent.press(getByText("Política de Privacidade"));

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(PLATFORM_DEFAULTS.privacyPolicyUrl);
    });
  });
});
