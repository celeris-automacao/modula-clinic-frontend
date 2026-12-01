/**
 * Integration tests for the login button re-enable behavior after a failed
 * post-login step (onSuccess handler throws).
 */

import React from "react";
import { render, fireEvent, act, waitFor, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));
jest.mock("expo-apple-authentication", () => ({
  AppleAuthenticationButton: () => null,
  AppleAuthenticationButtonType: { SIGN_IN: "SIGN_IN" },
  AppleAuthenticationButtonStyle: { BLACK: "BLACK" },
  AppleAuthenticationScope: { EMAIL: "EMAIL", FULL_NAME: "FULL_NAME" },
  signInAsync: jest.fn(),
}));
jest.mock("expo-auth-session/providers/google", () => ({ useAuthRequest: () => [null, null, jest.fn()] }));
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("@/components/SkeletonBox", () => ({ SkeletonBox: () => null }));
jest.mock("@/components/ClinicaInBoxLogo", () => ({ ClinicaInBoxLogo: () => null }));
jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({
  KeyboardAwareScrollViewCompat: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    primary: "#15A356",
    background: "#FAFAFA",
    foreground: "#0F2117",
    card: "#FFFFFF",
    border: "#CBDDD0",
    muted: "#F1F5F2",
    mutedForeground: "#5C7863",
  }),
}));
jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({ clinicName: "Clínica Teste", logoUrl: null, isLoading: false }),
  clearBrandingCache: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/utils/logoUrl", () => ({ resolveLogoUri: () => null }));

const mockSignIn = jest.fn().mockResolvedValue(undefined);

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    signIn: mockSignIn,
    selectedClinicId: null,
  }),
}));

const mockInvalidateQueries = jest.fn();
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

const mockLoginMutate = jest.fn();
jest.mock("@workspace/api-client-react", () => ({
  useLogin: () => ({ mutate: mockLoginMutate, isPending: false }),
  useSocialLogin: () => ({ mutate: jest.fn(), isPending: false }),
}));

import AuthScreen from "../app/auth";

function setupLoginSuccess() {
  mockLoginMutate.mockImplementation(
    (_payload: unknown, callbacks: { onSuccess: (d: { token: string; user: { id: number; role: string; isTemporaryPassword: boolean } }) => Promise<void> }) => {
      callbacks.onSuccess({
        token: "clinic_pat_test_token",
        user: { id: 5, role: "patient", isTemporaryPassword: false },
      });
    }
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("auth.tsx — login button re-enables after onSuccess throws", () => {
  it("shows a generic error alert when onSuccess fails", async () => {
    setupLoginSuccess();
    mockSignIn.mockRejectedValue(new Error("signIn storage failure"));
    const alertSpy = jest.spyOn(Alert, "alert");

    render(<AuthScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("seu@email.com"), "eng.nayara@gmail.com");
    fireEvent.changeText(screen.getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(screen.getByText("Entrar"));
    });

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Não foi possível concluir o login",
        expect.any(String)
      );
    });
  });

  it("keeps the login button enabled for retry after onSuccess fails", async () => {
    setupLoginSuccess();
    mockSignIn.mockRejectedValue(new Error("signIn storage failure"));

    render(<AuthScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("seu@email.com"), "eng.nayara@gmail.com");
    fireEvent.changeText(screen.getByPlaceholderText("Sua senha de acesso"), "senha123");

    await act(async () => {
      fireEvent.press(screen.getByText("Entrar"));
    });

    await waitFor(() => {
      const btn = screen.getByText("Entrar");
      expect(btn.props.accessibilityState?.disabled).not.toBe(true);
    });
  });
});