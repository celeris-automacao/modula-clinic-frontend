/**
 * Unit tests for the "Esqueci minha senha" recovery email pre-fill flow.
 *
 * Covers two halves of the feature:
 *
 * 1. auth.tsx — clicking "Esqueci minha senha" navigates to
 *    /welcome?mode=recovery&email=<encoded-email> when an email is typed,
 *    and to /welcome?mode=recovery (no email param) when the field is empty.
 *
 * 2. welcome.tsx — when rendered with mode=recovery and an email param
 *    (as set by the link above), the email TextInput is pre-filled with
 *    that value and the recovery-mode title/button are shown.
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import AuthScreen from "../app/auth";
import WelcomeScreen from "../app/welcome";

// ─── Mock: expo-router ────────────────────────────────────────────────────────
const mockPush = jest.fn();
const mockReplace = jest.fn();

// useLocalSearchParams is configured per-test via the module-level variable.
let mockSearchParams: Record<string, string> = {};

jest.mock("expo-router", () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
  },
  useLocalSearchParams: () => mockSearchParams,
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

// ─── Mock: react-native-keyboard-controller ───────────────────────────────────
jest.mock("react-native-keyboard-controller", () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: shared components ──────────────────────────────────────────────────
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
    primary: "#15A356",
    background: "#ffffff",
    foreground: "#111827",
    card: "#f9fafb",
    border: "#e5e7eb",
    muted: "#f3f4f6",
    mutedForeground: "#6b7280",
    primaryForeground: "#fff",
  }),
}));

// ─── Mock: useCachedBranding ──────────────────────────────────────────────────
jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({
    clinicName: "Clínica Exemplo",
    logoUrl: null,
    isLoading: false,
  }),
  clearBrandingCache: jest.fn(),
}));

// ─── Mock: resolveLogoUri ─────────────────────────────────────────────────────
jest.mock("@/utils/logoUrl", () => ({
  resolveLogoUri: () => null,
}));

// ─── Mock: AuthContext (needed by auth.tsx) ───────────────────────────────────
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    signIn: jest.fn(),
    selectClinic: jest.fn(),
    selectedClinicId: null,
  }),
}));

// ─── Mock: @tanstack/react-query ──────────────────────────────────────────────
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

// ─── Mock: @workspace/api-client-react ────────────────────────────────────────
jest.mock("@workspace/api-client-react", () => ({
  useLogin: () => ({ mutate: jest.fn(), isPending: false }),
  useSocialLogin: () => ({ mutate: jest.fn(), isPending: false }),
  useRequestAccess: () => ({ mutate: jest.fn(), isPending: false }),
  listMyClinics: jest.fn().mockResolvedValue([]),
  selectClinic: jest.fn(),
}));

// ─── Setup ────────────────────────────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  mockSearchParams = {};
});

// ─── auth.tsx tests ───────────────────────────────────────────────────────────

describe('auth.tsx — "Esqueci minha senha" link', () => {
  it("navigates to /welcome?mode=recovery&email=<encoded> when email is typed", () => {
    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "joao@example.com");
    fireEvent.press(getByText("Esqueci minha senha"));

    expect(mockPush).toHaveBeenCalledWith(
      "/welcome?mode=recovery&email=joao%40example.com"
    );
  });

  it("navigates to /welcome?mode=recovery (no email param) when the email field is empty", () => {
    const { getByText } = render(<AuthScreen />);

    fireEvent.press(getByText("Esqueci minha senha"));

    expect(mockPush).toHaveBeenCalledWith("/welcome?mode=recovery");
  });

  it("trims and lowercases the email before encoding it in the URL", () => {
    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "  Maria@Example.COM  ");
    fireEvent.press(getByText("Esqueci minha senha"));

    expect(mockPush).toHaveBeenCalledWith(
      "/welcome?mode=recovery&email=maria%40example.com"
    );
  });
});

// ─── welcome.tsx tests ────────────────────────────────────────────────────────

describe("welcome.tsx — recovery mode email pre-fill", () => {
  it("pre-fills the email field with the email query param in recovery mode", () => {
    mockSearchParams = { mode: "recovery", email: "joao@example.com" };

    const { getByDisplayValue } = render(<WelcomeScreen />);

    expect(getByDisplayValue("joao@example.com")).toBeTruthy();
  });

  it("shows the recovery-mode title when mode=recovery", () => {
    mockSearchParams = { mode: "recovery", email: "joao@example.com" };

    const { getByText } = render(<WelcomeScreen />);

    expect(getByText("Recuperar senha 🔑")).toBeTruthy();
  });

  it('shows the "Enviar senha temporária" button text in recovery mode', () => {
    mockSearchParams = { mode: "recovery", email: "joao@example.com" };

    const { getByText } = render(<WelcomeScreen />);

    expect(getByText("Enviar senha temporária")).toBeTruthy();
  });

  it("leaves the email field empty when no email param is provided in recovery mode", () => {
    mockSearchParams = { mode: "recovery" };

    const { queryByDisplayValue } = render(<WelcomeScreen />);

    expect(queryByDisplayValue("joao@example.com")).toBeNull();
  });

  it("shows the welcome title (not recovery) when mode param is absent", () => {
    mockSearchParams = {};

    const { getByText } = render(<WelcomeScreen />);

    expect(getByText("Bem-vindo(a)! 👋")).toBeTruthy();
  });
});
