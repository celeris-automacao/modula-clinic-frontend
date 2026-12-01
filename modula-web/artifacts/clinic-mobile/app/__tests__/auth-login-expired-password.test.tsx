import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import AuthScreen from "../auth";
import { router } from "expo-router";
import { useLogin, useSocialLogin } from "@workspace/api-client-react";

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}));

jest.mock("@workspace/api-client-react", () => ({
  useLogin: jest.fn(),
  useSocialLogin: jest.fn(),
  listMyClinics: jest.fn(),
  selectClinic: jest.fn(),
}));

jest.mock("@/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#FAFAFA",
    foreground: "#0F2117",
    card: "#FFFFFF",
    primary: "#15A356",
    muted: "#F1F5F2",
    mutedForeground: "#5C7863",
    border: "#CBDDD0",
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({ clinicName: "Clínica Teste", logoUrl: null, isLoading: false }),
  clearBrandingCache: jest.fn(),
}));

jest.mock("@/utils/logoUrl", () => ({
  resolveLogoUri: () => null,
}));

jest.mock("@/components/SkeletonBox", () => ({
  SkeletonBox: () => null,
}));

jest.mock("@/components/ClinicaInBoxLogo", () => ({
  ClinicaInBoxLogo: () => null,
}));

jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({
  KeyboardAwareScrollViewCompat: ({ children, ...props }: any) => {
    const { ScrollView } = require("react-native");
    return <ScrollView {...props}>{children}</ScrollView>;
  },
}));

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

jest.mock("expo-apple-authentication", () => ({
  AppleAuthenticationButton: () => null,
  AppleAuthenticationButtonType: { SIGN_IN: "SIGN_IN" },
  AppleAuthenticationButtonStyle: { BLACK: "BLACK" },
  AppleAuthenticationScope: { EMAIL: "EMAIL", FULL_NAME: "FULL_NAME" },
}));

jest.mock("expo-auth-session/providers/google", () => ({
  useAuthRequest: () => [null, null, jest.fn()],
}));

jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
}));

const mockUseLogin = useLogin as jest.MockedFunction<typeof useLogin>;
const mockUseSocialLogin = useSocialLogin as jest.MockedFunction<typeof useSocialLogin>;
const { useAuth } = jest.requireMock("@/context/AuthContext") as { useAuth: jest.Mock };

function buildMutate(
  impl: (data: any, callbacks: { onSuccess?: (d: any) => void; onError?: (e: any) => void }) => void
) {
  return jest.fn((data: any, callbacks: any) => impl(data, callbacks));
}

beforeEach(() => {
  jest.resetAllMocks();
  useAuth.mockReturnValue({
    signIn: jest.fn(),
    selectClinic: jest.fn(),
    selectedClinicId: null,
  });
  mockUseSocialLogin.mockReturnValue({ mutate: jest.fn(), isPending: false } as any);
  mockUseLogin.mockReturnValue({ mutate: jest.fn(), isPending: false } as any);
});

describe("AuthScreen — login error handling", () => {
  it("shows a 'Senha expirada' alert when the API returns the expired-temp-password error", async () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    const expiredError = {
      response: {
        status: 401,
        data: {
          error: "Sua senha temporária expirou. Solicite uma nova senha para acessar o aplicativo.",
        },
      },
    };

    mockUseLogin.mockReturnValue({
      mutate: buildMutate((_data, { onError }) => onError?.(expiredError)),
      isPending: false,
    } as any);

    render(<AuthScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("seu@email.com"), "paciente@clinica.dev");
    fireEvent.changeText(screen.getByPlaceholderText("Sua senha de acesso"), "senhavelha");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Senha expirada",
        expect.stringMatching(/expirou/i)
      );
    });
  });

  it("shows a 'Senha incorreta' alert for a generic wrong-password error", async () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    const wrongPassError = {
      response: {
        status: 401,
        data: { error: "Email ou senha inválidos." },
      },
    };

    mockUseLogin.mockReturnValue({
      mutate: buildMutate((_data, { onError }) => onError?.(wrongPassError)),
      isPending: false,
    } as any);

    render(<AuthScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("seu@email.com"), "paciente@clinica.dev");
    fireEvent.changeText(screen.getByPlaceholderText("Sua senha de acesso"), "errada");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Senha incorreta",
        expect.not.stringMatching(/expirou/i)
      );
    });
  });

  it("the 'Solicitar senha' link remains accessible after an expired-password error", async () => {
    const expiredError = {
      response: {
        status: 401,
        data: { error: "Sua senha temporária expirou. Solicite uma nova senha para acessar o aplicativo." },
      },
    };

    mockUseLogin.mockReturnValue({
      mutate: buildMutate((_data, { onError }) => onError?.(expiredError)),
      isPending: false,
    } as any);

    render(<AuthScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("seu@email.com"), "paciente@clinica.dev");
    fireEvent.changeText(screen.getByPlaceholderText("Sua senha de acesso"), "senhavelha");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      const requestLink = screen.getByText("Primeiro acesso? Solicitar senha");
      expect(requestLink).toBeTruthy();

      const loginBtn = screen.getByText("Entrar");
      expect(loginBtn).toBeTruthy();
    });
  });

  it("the login button is not frozen (disabled) after an error is returned", async () => {
    const expiredError = {
      response: {
        status: 401,
        data: { error: "Sua senha temporária expirou. Solicite uma nova senha para acessar o aplicativo." },
      },
    };

    mockUseLogin.mockReturnValue({
      mutate: buildMutate((_data, { onError }) => onError?.(expiredError)),
      isPending: false,
    } as any);

    render(<AuthScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("seu@email.com"), "paciente@clinica.dev");
    fireEvent.changeText(screen.getByPlaceholderText("Sua senha de acesso"), "senhavelha");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      const loginBtn = screen.getByText("Entrar");
      expect(loginBtn.props.accessible).not.toBe(false);
    });
  });
});
