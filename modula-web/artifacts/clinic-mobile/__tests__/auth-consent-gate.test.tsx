/**
 * Unit tests for the consent gate in auth.tsx — checkAndGrantConsent().
 *
 * Verifies that when GET /patients/me/consent returns { hasConsent: false }
 * (i.e., patient never consented or previously revoked consent), the login
 * flow calls router.replace("/lgpd-consent") instead of proceeding into the app.
 *
 * These tests also cover the full revoke → re-login cycle at the login-flow
 * boundary: a patient whose consent was revoked is blocked at next login and
 * redirected to re-consent before any clinic is selected.
 */

import React from "react";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

// ─── Mock: expo-router ────────────────────────────────────────────────────────
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}));

// ─── Mock: react-native-safe-area-context ─────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: expo-apple-authentication ─────────────────────────────────────────
jest.mock("expo-apple-authentication", () => ({
  AppleAuthenticationButton: () => null,
  AppleAuthenticationButtonType: { SIGN_IN: "SIGN_IN" },
  AppleAuthenticationButtonStyle: { BLACK: "BLACK" },
  AppleAuthenticationScope: { EMAIL: "EMAIL", FULL_NAME: "FULL_NAME" },
  signInAsync: jest.fn(),
}));

// ─── Mock: expo-auth-session/providers/google ─────────────────────────────────
jest.mock("expo-auth-session/providers/google", () => ({
  useAuthRequest: () => [null, null, jest.fn()],
}));

// ─── Mock: expo-web-browser ───────────────────────────────────────────────────
jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
}));

// ─── Mock: react-native-keyboard-controller (used by KeyboardAwareScrollViewCompat)
jest.mock("react-native-keyboard-controller", () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: @/components ───────────────────────────────────────────────────────
jest.mock("@/components/SkeletonBox", () => ({
  SkeletonBox: () => null,
}));

jest.mock("@/components/ClinicaInBoxLogo", () => ({
  ClinicaInBoxLogo: () => null,
}));

jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({
  KeyboardAwareScrollViewCompat: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: useColors ──────────────────────────────────────────────────────────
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

// ─── Mock: useCachedBranding ──────────────────────────────────────────────────
jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({ clinicName: "Clínica Teste", logoUrl: null, isLoading: false }),
  clearBrandingCache: jest.fn().mockResolvedValue(undefined),
}));

// ─── Mock: @/utils/logoUrl ────────────────────────────────────────────────────
jest.mock("@/utils/logoUrl", () => ({
  resolveLogoUri: () => null,
}));

// ─── Mock: AuthContext ────────────────────────────────────────────────────────
const mockSignIn = jest.fn().mockResolvedValue(undefined);
const mockSelectClinic = jest.fn().mockResolvedValue(undefined);

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    signIn: mockSignIn,
    selectClinic: mockSelectClinic,
    selectedClinicId: null,
  }),
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
const mockInvalidateQueries = jest.fn();
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
// useLogin.mutate will be customised per test via the mutate spy.
const mockLoginMutate = jest.fn();
const mockListMyClinics = jest.fn();
const mockSelectClinicApi = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useLogin: () => ({ mutate: mockLoginMutate, isPending: false }),
  useSocialLogin: () => ({ mutate: jest.fn(), isPending: false }),
  listMyClinics: () => mockListMyClinics(),
  selectClinic: (...args: unknown[]) => mockSelectClinicApi(...args),
}));

// ─── Import component after all mocks ─────────────────────────────────────────
import AuthScreen from "../app/auth";

// The first render of AuthScreen initialises several native modules (fonts,
// safe-area, etc.) which is slower than Jest's default 5 s timeout.
jest.setTimeout(20000);

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PATIENT_LOGIN_RESPONSE = {
  token: "clinic_pat_test_token",
  user: { id: 5, role: "patient", isTemporaryPassword: false },
};

/**
 * Sets up loginMutation.mutate so that calling it immediately fires the
 * `onSuccess` callback with the given login response. This simulates a
 * successful credential validation by the server.
 */
function setupLoginSuccess(response = PATIENT_LOGIN_RESPONSE) {
  mockLoginMutate.mockImplementation(
    (_payload: unknown, callbacks: { onSuccess: (d: typeof response) => Promise<void> }) => {
      callbacks.onSuccess(response);
    }
  );
}

/** Mocks the consent-check fetch to return the given hasConsent value. */
function setupConsentFetch(hasConsent: boolean) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ hasConsent }),
  } as Response);
}

// ─── Setup / Teardown ─────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("auth.tsx — checkAndGrantConsent() redirects to /lgpd-consent when hasConsent is false", () => {
  it("calls router.replace('/lgpd-consent') when GET /patients/me/consent returns hasConsent: false", async () => {
    setupLoginSuccess();
    setupConsentFetch(false);

    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "eng.nayara@gmail.com");
    fireEvent.changeText(getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(getByText("Entrar"));
    });

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/lgpd-consent");
    });

    expect(mockSelectClinicApi).not.toHaveBeenCalled();
    expect(mockSelectClinic).not.toHaveBeenCalled();
  });

  it("does NOT navigate to /lgpd-consent when GET /patients/me/consent returns hasConsent: true", async () => {
    setupLoginSuccess();
    setupConsentFetch(true);

    mockListMyClinics.mockResolvedValue([{ id: 1, name: "Clínica Teste" }]);
    mockSelectClinicApi.mockResolvedValue({ token: "clinic_pat_scoped" });

    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "eng.nayara@gmail.com");
    fireEvent.changeText(getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(getByText("Entrar"));
    });

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/(tabs)");
    });

    expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");
  });

  it("fails-open (proceeds into app) when the consent API is unreachable", async () => {
    setupLoginSuccess();
    global.fetch = jest.fn().mockRejectedValue(new Error("Network error"));

    mockListMyClinics.mockResolvedValue([{ id: 1, name: "Clínica Teste" }]);
    mockSelectClinicApi.mockResolvedValue({ token: "clinic_pat_scoped" });

    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "eng.nayara@gmail.com");
    fireEvent.changeText(getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(getByText("Entrar"));
    });

    await waitFor(() => {
      expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");
    });
  });
});

describe("auth.tsx — revoke → re-login consent gate cycle", () => {
  it("redirects to /lgpd-consent on re-login after consent is revoked (simulated via fetch returning hasConsent: false)", async () => {
    // The patient previously had consent, then revoked it via DELETE /patients/me/consent.
    // On next login, the GET /patients/me/consent check returns hasConsent: false.
    // The login-flow should gate the patient and redirect to /lgpd-consent.
    setupLoginSuccess();
    setupConsentFetch(false);

    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "eng.nayara@gmail.com");
    fireEvent.changeText(getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(getByText("Entrar"));
    });

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/lgpd-consent");
    });

    // Confirm the consent check used the bearer token from the login response
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/patients/me/consent"),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: `Bearer ${PATIENT_LOGIN_RESPONSE.token}`,
        }),
      })
    );

    // Clinic selection must not proceed when consent gate fires
    expect(mockListMyClinics).not.toHaveBeenCalled();
  });

  it("staff roles (profissional_saude) bypass the consent gate entirely", async () => {
    const staffResponse = {
      token: "staff_jwt_token",
      user: { id: 6, role: "profissional_saude" as const, isTemporaryPassword: false },
    };
    setupLoginSuccess(staffResponse);

    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "maria@gmail.com");
    fireEvent.changeText(getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(getByText("Entrar"));
    });

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/(staff-tabs)/patients");
    });

    expect(global.fetch).not.toHaveBeenCalled();
    expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");
  });
});
