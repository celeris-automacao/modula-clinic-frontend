/**
 * Integration tests: SobreScreen — "Exclusão de dados" deletion request flow.
 *
 * Covers the four outcomes described in the LGPD deletion flow spec:
 *
 *  1. No deletionRequestUrl + confirm → calls POST /patients/me/delete-request
 *     (mutateAsync) and shows the success message.
 *  2. No deletionRequestUrl + confirm → API returns 409 → shows the
 *     "already pending" message instead of the generic error.
 *  3. No deletionRequestUrl + cancel the confirmation → mutateAsync is NOT called.
 *  4. deletionRequestUrl configured → button opens that URL via WebBrowser,
 *     mutateAsync is never called.
 *
 * Alert.alert is not available in Playwright / react-native-web, so these
 * cases are validated here as unit tests. See memory:
 *   alert-alert-no-web-render.md
 */

import React from "react";
import { Platform, AppState, Alert } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";

// ─── Mock: expo-constants ─────────────────────────────────────────────────────
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { name: "Modula Clinic", version: "2.0.0" },
  },
}));

const CACHE_KEY = "clinic_branding_v4_modula-clinic";

// ─── In-memory AsyncStorage mock ─────────────────────────────────────────────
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

// ─── Controlled mutateAsync mock ──────────────────────────────────────────────
// Re-declared per test via mockResolvedValueOnce / mockRejectedValueOnce.
const mockMutateAsync = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useGetClinicBranding: () => ({ data: undefined }),
  getGetClinicBrandingQueryKey: () => ["clinicBranding"],
  useRequestDataDeletion: () => ({ mutateAsync: mockMutateAsync }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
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

// ─── Mock: AuthContext ────────────────────────────────────────────────────────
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

function buildCacheEntry(
  overrides: Record<string, string | null | undefined> = {},
  cachedAtOffset = -1_000
): string {
  return JSON.stringify({
    data: {
      clinicName: "KLIE",
      logoUrl: null,
      updatedAt: "2026-07-01T10:00:00.000Z",
      version: 1,
      privacyPolicyUrl: "https://klie.com.br/privacidade",
      termsUrl: "https://klie.com.br/termos",
      copyrightUrl: "https://klie.com.br/direitos-autorais",
      contactUrl: "https://klie.com.br/contato",
      ...overrides,
    },
    cachedAt: Date.now() + cachedAtOffset,
  });
}

// ─── Setup / Teardown ─────────────────────────────────────────────────────────

beforeAll(() => {
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    writable: true,
    configurable: true,
  });
});

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
  jest.clearAllMocks();
  jest.spyOn(AppState, "addEventListener").mockReturnValue({
    remove: jest.fn(),
  } as ReturnType<typeof AppState.addEventListener>);
  mockOpenBrowserAsync.mockResolvedValue({ type: "dismiss" });
  // Ensure we exercise the native Alert path (not window.confirm/window.alert).
  (Platform as { OS: string }).OS = "ios";
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Renders SobreScreen and waits for the cached branding to appear,
 * confirming that the AsyncStorage read has settled before pressing anything.
 */
async function renderWithCache(cacheEntry: string) {
  store[CACHE_KEY] = cacheEntry;
  const utils = render(<SobreScreen />);
  await waitFor(() => {
    expect(utils.getByText("KLIE")).toBeTruthy();
  });
  return utils;
}

/**
 * Presses the "Exclusão de dados" row and simulates the user confirming the
 * native Alert by invoking the onPress of the button whose text matches
 * `buttonText` (defaults to "Solicitar").
 *
 * Returns the alertSpy so callers can make further assertions.
 */
async function pressAndConfirmDeletion(
  utils: ReturnType<typeof render>,
  buttonText = "Solicitar"
) {
  const alertSpy = jest
    .spyOn(Alert, "alert")
    .mockImplementation((_title, _msg, buttons) => {
      // Informational alerts (success / error messages) have no buttons array.
      if (!buttons) return;
      const btn = (buttons as Array<{ text: string; onPress?: () => void }>).find(
        (b) => b.text === buttonText
      );
      btn?.onPress?.();
    });

  await act(async () => {
    fireEvent.press(utils.getByText("Exclusão de dados"));
  });

  return alertSpy;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SobreScreen — deletion request flow (no custom deletionRequestUrl)", () => {
  it("calls mutateAsync when the patient confirms the deletion dialog", async () => {
    store[CACHE_KEY] = buildCacheEntry({ deletionRequestUrl: undefined });
    mockMutateAsync.mockResolvedValueOnce({});

    const utils = await renderWithCache(buildCacheEntry({ deletionRequestUrl: undefined }));
    await pressAndConfirmDeletion(utils);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });
  });

  it("shows the success Alert after mutateAsync resolves", async () => {
    store[CACHE_KEY] = buildCacheEntry({ deletionRequestUrl: undefined });
    mockMutateAsync.mockResolvedValueOnce({});

    const utils = await renderWithCache(buildCacheEntry({ deletionRequestUrl: undefined }));

    // First call: confirmation dialog — simulate pressing "Solicitar"
    // Second call (after mutateAsync): success alert
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(
      (_title, _msg, buttons) => {
        if (buttons) {
          const btn = (buttons as Array<{ text: string; onPress?: () => void }>).find(
            (b) => b.text === "Solicitar"
          );
          btn?.onPress?.();
        }
      }
    );

    await act(async () => {
      fireEvent.press(utils.getByText("Exclusão de dados"));
    });

    await waitFor(() => {
      // Second Alert.alert call should be the success message.
      expect(alertSpy).toHaveBeenCalledTimes(2);
    });

    const [successTitle, successMsg] = alertSpy.mock.calls[1] as [string, string];
    expect(successTitle).toBe("Solicitação registrada");
    expect(successMsg).toMatch(/30 dias/);
  });

  it("shows 'already pending' message when the API returns 409", async () => {
    store[CACHE_KEY] = buildCacheEntry({ deletionRequestUrl: undefined });
    const apiError = Object.assign(new Error("Conflict"), { response: { status: 409 } });
    mockMutateAsync.mockRejectedValueOnce(apiError);

    const utils = await renderWithCache(buildCacheEntry({ deletionRequestUrl: undefined }));

    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(
      (_title, _msg, buttons) => {
        if (buttons) {
          const btn = (buttons as Array<{ text: string; onPress?: () => void }>).find(
            (b) => b.text === "Solicitar"
          );
          btn?.onPress?.();
        }
      }
    );

    await act(async () => {
      fireEvent.press(utils.getByText("Exclusão de dados"));
    });

    await waitFor(() => {
      // Should have shown the confirmation first, then the error Alert.
      expect(alertSpy).toHaveBeenCalledTimes(2);
    });

    const [errTitle, errMsg] = alertSpy.mock.calls[1] as [string, string];
    expect(errTitle).toBe("Erro");
    expect(errMsg).toBe("Já existe uma solicitação de exclusão pendente.");
  });

  it("does NOT call mutateAsync when the patient cancels the confirmation dialog", async () => {
    store[CACHE_KEY] = buildCacheEntry({ deletionRequestUrl: undefined });

    const utils = await renderWithCache(buildCacheEntry({ deletionRequestUrl: undefined }));

    // Simulate pressing "Cancelar" — onPress is undefined for cancel buttons.
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _msg, buttons) => {
        const btn = (buttons as Array<{ text: string; onPress?: () => void }>).find(
          (b) => b.text === "Cancelar"
        );
        btn?.onPress?.(); // cancel buttons typically have no onPress; this is a no-op
      });

    await act(async () => {
      fireEvent.press(utils.getByText("Exclusão de dados"));
    });

    // Confirmation dialog was shown…
    expect(alertSpy).toHaveBeenCalledTimes(1);
    // …but the API was never called.
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it("shows a generic error Alert when mutateAsync rejects with a non-409 error", async () => {
    store[CACHE_KEY] = buildCacheEntry({ deletionRequestUrl: undefined });
    const apiError = Object.assign(new Error("Server Error"), { response: { status: 500 } });
    mockMutateAsync.mockRejectedValueOnce(apiError);

    const utils = await renderWithCache(buildCacheEntry({ deletionRequestUrl: undefined }));

    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(
      (_title, _msg, buttons) => {
        if (buttons) {
          const btn = (buttons as Array<{ text: string; onPress?: () => void }>).find(
            (b) => b.text === "Solicitar"
          );
          btn?.onPress?.();
        }
      }
    );

    await act(async () => {
      fireEvent.press(utils.getByText("Exclusão de dados"));
    });

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledTimes(2);
    });

    const [, errMsg] = alertSpy.mock.calls[1] as [string, string];
    expect(errMsg).toBe("Não foi possível registrar sua solicitação.");
  });
});

describe("SobreScreen — deletion request flow (custom deletionRequestUrl configured)", () => {
  it("opens the clinic's custom URL via WebBrowser without calling mutateAsync", async () => {
    const customUrl = "https://klie.com.br/exclusao";
    const entry = buildCacheEntry({ deletionRequestUrl: customUrl });

    const utils = await renderWithCache(entry);

    await act(async () => {
      fireEvent.press(utils.getByText("Exclusão de dados"));
    });

    await waitFor(() => {
      expect(mockOpenBrowserAsync).toHaveBeenCalledWith(customUrl);
    });

    // The in-app deletion API must NOT be triggered.
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });
});
