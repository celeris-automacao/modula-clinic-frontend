/**
 * Unit/integration tests for the LGPD consent screen.
 *
 * Covers:
 *  1. Successful acceptance → POST /api/patients/me/consent → router.replace("/(tabs)")
 *  2. API error during acceptance → Alert shown, no navigation
 *  3. Decline button → Alert confirmation shown with Sair/Voltar options
 *  4. Decline → user confirms exit → signOut() called
 */

import React from "react";
import { Alert } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

// ─── Mock: expo-router ────────────────────────────────────────────────────────
// Inline jest.fn() to avoid babel-jest hoisting / closure-variable TDZ issues.
jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
}));

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
const mockSetQueryData = jest.fn();
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ setQueryData: mockSetQueryData }),
}));

// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
jest.mock("@workspace/api-client-react", () => ({
  getGetMyConsentQueryKey: () => ["/api/patients/me/consent"],
}));

// ─── Mock: useColors ─────────────────────────────────────────────────────────
jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    primary: "#3b82f6",
    background: "#ffffff",
    foreground: "#111827",
    card: "#f9fafb",
    border: "#e5e7eb",
    muted: "#f3f4f6",
    mutedForeground: "#6b7280",
  }),
}));

// ─── Mock: AuthContext ────────────────────────────────────────────────────────
const mockSignOut = jest.fn();
jest.mock("@/context/AuthContext", () => ({
  useAuth: jest.fn(() => ({
    token: "clinic_pat_test_token",
    signOut: mockSignOut,
  })),
}));

// ─── Import the component after all mocks ────────────────────────────────────

import LgpdConsentScreen from "../app/lgpd-consent";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setupFetchSuccess() {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ id: 1, purpose: "health_data_processing", version: "1.0" }),
  } as Response);
}

function setupFetchError(message: string) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ error: message }),
  } as Response);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("LgpdConsentScreen — accept consent", () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it("calls POST /api/patients/me/consent with bearer token and navigates to /(tabs) on success", async () => {
    setupFetchSuccess();
    const { getByText } = render(<LgpdConsentScreen />);

    await act(async () => {
      fireEvent.press(getByText("Concordar e continuar"));
    });

    // Wait for the full async chain (fetch → .ok check → router.replace) to settle
    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/(tabs)");
    });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/patients/me/consent"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer clinic_pat_test_token",
        }),
      })
    );
  });

  it("sends version '1.0' in the request body", async () => {
    setupFetchSuccess();
    const { getByText } = render(<LgpdConsentScreen />);

    await act(async () => {
      fireEvent.press(getByText("Concordar e continuar"));
    });

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body).toEqual({ version: "1.0" });
  });

  it("updates the consent query cache with hasConsent: true before navigating to /(tabs)", async () => {
    // Regression guard: without this cache write, the consent guard in
    // (tabs)/_layout would read the stale hasConsent: false value and
    // immediately bounce the user back to this screen.
    setupFetchSuccess();
    const { getByText } = render(<LgpdConsentScreen />);

    await act(async () => {
      fireEvent.press(getByText("Concordar e continuar"));
    });

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/(tabs)");
    });

    // setQueryData must have been called with { hasConsent: true } before navigation.
    expect(mockSetQueryData).toHaveBeenCalledWith(
      ["/api/patients/me/consent"],
      { hasConsent: true }
    );

    // Verify call order: setQueryData BEFORE router.replace
    const setQueryDataOrder = mockSetQueryData.mock.invocationCallOrder[0];
    const routerReplaceOrder = jest.mocked(router.replace).mock.invocationCallOrder[0];
    expect(setQueryDataOrder).toBeLessThan(routerReplaceOrder);
  });

  it("shows an Alert with the API error message and does NOT navigate on failure", async () => {
    setupFetchError("Consentimento já registrado");
    const { getByText } = render(<LgpdConsentScreen />);

    await act(async () => {
      fireEvent.press(getByText("Concordar e continuar"));
    });

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith("Erro", "Consentimento já registrado");
    });

    expect(jest.mocked(router.replace)).not.toHaveBeenCalled();
  });
});

describe("LgpdConsentScreen — decline consent", () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it("shows a confirmation Alert when the patient presses 'Não concordar'", () => {
    const { getByText } = render(<LgpdConsentScreen />);

    fireEvent.press(getByText("Não concordar"));

    expect(alertSpy).toHaveBeenCalledWith(
      "Cancelar acesso",
      expect.stringContaining("Sem consentimento"),
      expect.arrayContaining([
        expect.objectContaining({ text: "Voltar" }),
        expect.objectContaining({ text: "Sair" }),
      ])
    );
  });

  it("calls signOut when the patient confirms exit from the Alert", () => {
    const { getByText } = render(<LgpdConsentScreen />);

    fireEvent.press(getByText("Não concordar"));

    const buttons = alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => void }>;
    const exitButton = buttons.find((b) => b.text === "Sair");
    exitButton?.onPress?.();

    expect(mockSignOut).toHaveBeenCalled();
  });
});
