/**
 * Unit tests for the forgot-password / recovery flow.
 *
 * Covers:
 * 1. auth.tsx — tapping "Esqueci minha senha" calls router.push with
 *    mode=recovery and the current email pre-filled.
 * 2. welcome.tsx (mode=recovery) — renders "Recuperar senha" title and
 *    pre-filled email from params.
 * 3. welcome.tsx (mode=recovery) — successful form submission shows the
 *    success modal.
 * 4. welcome.tsx (mode=recovery) — tapping "OK, ir para o login" in the
 *    success modal calls router.replace("/auth").
 * 5. welcome.tsx (no mode param) — "Já tenho uma senha? Entrar" link is
 *    present and calls router.replace("/auth").
 */

import React from "react";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";

// ─── Mock: expo-router ────────────────────────────────────────────────────────
const mockPush = jest.fn();
const mockReplace = jest.fn();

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

// ─── Mock: react-native-keyboard-controller ──────────────────────────────────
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
  KeyboardAwareScrollViewCompat: ({ children }: { children: React.ReactNode }) =>
    children,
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
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    signIn: jest.fn().mockResolvedValue(undefined),
    selectClinic: jest.fn().mockResolvedValue(undefined),
    selectedClinicId: null,
  }),
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
const mockRequestAccessMutate = jest.fn();
const mockResendAccessMutate = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useLogin: () => ({ mutate: jest.fn(), isPending: false }),
  useSocialLogin: () => ({ mutate: jest.fn(), isPending: false }),
  useRequestAccess: () => ({
    mutate: mockRequestAccessMutate,
    isPending: false,
  }),
  useResendAccess: () => ({
    mutate: mockResendAccessMutate,
    isPending: false,
  }),
  listMyClinics: jest.fn().mockResolvedValue([]),
  selectClinic: jest.fn().mockResolvedValue({ token: "scoped" }),
}));

// ─── Import components after all mocks ────────────────────────────────────────
import AuthScreen from "../app/auth";
import WelcomeScreen from "../app/welcome";

jest.setTimeout(20000);

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockSearchParams = {};
});

// ─── Tests: auth.tsx → "Esqueci minha senha" navigation ──────────────────────

describe('auth.tsx — "Esqueci minha senha" link', () => {
  it("navigates to /welcome?mode=recovery with no email when email field is empty", async () => {
    const { getByText } = render(<AuthScreen />);

    await act(async () => {
      fireEvent.press(getByText("Esqueci minha senha"));
    });

    expect(mockPush).toHaveBeenCalledWith("/welcome?mode=recovery");
  });

  it("navigates to /welcome?mode=recovery&email=... with pre-filled email when field has a value", async () => {
    const { getByPlaceholderText, getByText } = render(<AuthScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "paciente@email.com");

    await act(async () => {
      fireEvent.press(getByText("Esqueci minha senha"));
    });

    expect(mockPush).toHaveBeenCalledWith(
      `/welcome?mode=recovery&email=${encodeURIComponent("paciente@email.com")}`
    );
  });
});

// ─── Tests: welcome.tsx in recovery mode ─────────────────────────────────────

describe('welcome.tsx — recovery mode (mode=recovery)', () => {
  beforeEach(() => {
    mockSearchParams = { mode: "recovery", email: "paciente@email.com" };
  });

  it('renders "Recuperar senha" title when mode=recovery', () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText("Recuperar senha 🔑")).toBeTruthy();
  });

  it("pre-fills the email input with the email param", () => {
    const { getByDisplayValue } = render(<WelcomeScreen />);
    expect(getByDisplayValue("paciente@email.com")).toBeTruthy();
  });

  it('renders "Enviar senha temporária" on the submit button', () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText("Enviar senha temporária")).toBeTruthy();
  });

  it("shows the success modal after a successful submission", async () => {
    mockRequestAccessMutate.mockImplementation(
      (_payload: unknown, callbacks: { onSuccess: () => void }) => {
        callbacks.onSuccess();
      }
    );

    const { getByText } = render(<WelcomeScreen />);

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText("E-mail enviado!")).toBeTruthy();
    });
  });

  it('tapping "OK, ir para o login" in the modal calls router.replace("/auth")', async () => {
    mockRequestAccessMutate.mockImplementation(
      (_payload: unknown, callbacks: { onSuccess: () => void }) => {
        callbacks.onSuccess();
      }
    );

    const { getByText } = render(<WelcomeScreen />);

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText("OK, ir para o login")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByText("OK, ir para o login"));
    });

    expect(mockReplace).toHaveBeenCalledWith("/auth");
  });

  it('renders "Voltar ao login" link (not "Já tenho uma senha?") in recovery mode', () => {
    const { getByText, queryByText } = render(<WelcomeScreen />);
    expect(getByText("Voltar ao login")).toBeTruthy();
    expect(queryByText("Já tenho uma senha? Entrar")).toBeNull();
  });

  it('"Voltar ao login" link calls router.replace("/auth")', async () => {
    const { getByText } = render(<WelcomeScreen />);

    await act(async () => {
      fireEvent.press(getByText("Voltar ao login"));
    });

    expect(mockReplace).toHaveBeenCalledWith("/auth");
  });
});

// ─── Tests: welcome.tsx in normal (first-access) mode ────────────────────────

describe('welcome.tsx — first-access mode (no mode param)', () => {
  beforeEach(() => {
    mockSearchParams = {};
  });

  it('renders "Bem-vindo(a)!" title when no mode param', () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText("Bem-vindo(a)! 👋")).toBeTruthy();
  });

  it('renders "Já tenho uma senha? Entrar" link', () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText("Já tenho uma senha? Entrar")).toBeTruthy();
  });

  it('"Já tenho uma senha? Entrar" calls router.replace("/auth")', async () => {
    const { getByText } = render(<WelcomeScreen />);

    await act(async () => {
      fireEvent.press(getByText("Já tenho uma senha? Entrar"));
    });

    expect(mockReplace).toHaveBeenCalledWith("/auth");
  });

  it("email input starts empty when no email param is passed", () => {
    const { getByPlaceholderText } = render(<WelcomeScreen />);
    const input = getByPlaceholderText("seu@email.com");
    expect(input.props.value).toBe("");
  });
});

// ─── Tests: welcome.tsx error and validation paths ───────────────────────────

describe('welcome.tsx — validation and error handling', () => {
  beforeEach(() => {
    mockSearchParams = { mode: "recovery" };
  });

  it("shows a validation error when submitting with an empty email", async () => {
    const { getByText } = render(<WelcomeScreen />);

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText("Por favor, informe seu e-mail.")).toBeTruthy();
    });

    expect(mockRequestAccessMutate).not.toHaveBeenCalled();
  });

  it("shows a validation error for an invalid email format", async () => {
    const { getByPlaceholderText, getByText } = render(<WelcomeScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "not-an-email");

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText("Informe um e-mail válido.")).toBeTruthy();
    });

    expect(mockRequestAccessMutate).not.toHaveBeenCalled();
  });

  it("shows a generic message on non-429 request failure (does not leak server details)", async () => {
    mockRequestAccessMutate.mockImplementation(
      (_payload: unknown, callbacks: { onError: (e: { status: number; data: { error: string } }) => void }) => {
        callbacks.onError({ status: 500, data: { error: "Detalhe interno do servidor." } });
      }
    );

    const { getByPlaceholderText, getByText, queryByText } = render(<WelcomeScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "paciente@email.com");

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText("Não foi possível processar a solicitação. Tente novamente.")).toBeTruthy();
    });

    expect(queryByText("Detalhe interno do servidor.")).toBeNull();
  });

  it("shows the server 429 rate-limit message verbatim when the limit is reached", async () => {
    const serverMsg = "Muitas tentativas. Aguarde 1 hora antes de tentar novamente.";

    mockRequestAccessMutate.mockImplementation(
      (_payload: unknown, callbacks: { onError: (e: { status: number; data: { error: string } }) => void }) => {
        callbacks.onError({ status: 429, data: { error: serverMsg } });
      }
    );

    const { getByPlaceholderText, getByText } = render(<WelcomeScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "paciente@email.com");

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText(serverMsg)).toBeTruthy();
    });
  });

  it("shows the fallback 429 message when the server body has no error field", async () => {
    mockRequestAccessMutate.mockImplementation(
      (_payload: unknown, callbacks: { onError: (e: { status: number; data: null }) => void }) => {
        callbacks.onError({ status: 429, data: null });
      }
    );

    const { getByPlaceholderText, getByText } = render(<WelcomeScreen />);

    fireEvent.changeText(getByPlaceholderText("seu@email.com"), "paciente@email.com");

    await act(async () => {
      fireEvent.press(getByText("Enviar senha temporária"));
    });

    await waitFor(() => {
      expect(getByText("Muitas tentativas. Aguarde 1 hora antes de tentar novamente.")).toBeTruthy();
    });
  });
});
