import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import ChangePasswordScreen from "../change-password";
import { router } from "expo-router";
import { useChangePassword, useGetMe } from "@workspace/api-client-react";

jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
}));

jest.mock("@workspace/api-client-react", () => ({
  useChangePassword: jest.fn(),
  useGetMe: jest.fn(),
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

jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({
  KeyboardAwareScrollViewCompat: ({ children, ...props }: any) => {
    const { ScrollView } = require("react-native");
    return <ScrollView {...props}>{children}</ScrollView>;
  },
}));

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

const mockUseChangePassword = useChangePassword as jest.MockedFunction<typeof useChangePassword>;
const mockUseGetMe = useGetMe as jest.MockedFunction<typeof useGetMe>;
const { useAuth } = jest.requireMock("@/context/AuthContext") as { useAuth: jest.Mock };

function buildMutate(
  impl: (data: any, callbacks: { onSuccess?: () => void; onError?: (e: any) => void }) => void
) {
  return jest.fn((data: any, callbacks: any) => impl(data, callbacks));
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuth.mockReturnValue({ signOut: jest.fn(), role: "patient" });
  mockUseGetMe.mockReturnValue({ data: { isTemporaryPassword: true } } as any);
  mockUseChangePassword.mockReturnValue({
    mutate: jest.fn(),
    isPending: false,
  } as any);
});

describe("ChangePasswordScreen", () => {
  it("shows an inline error when the form is submitted with empty fields", () => {
    render(<ChangePasswordScreen />);

    fireEvent.press(screen.getByText("Salvar senha"));

    expect(screen.getByText("A senha é muito curta")).toBeTruthy();
    expect(mockUseChangePassword().mutate).not.toHaveBeenCalled();
    expect(jest.mocked(router.replace)).not.toHaveBeenCalled();
  });

  it("shows an inline error when the typed password is too short", () => {
    render(<ChangePasswordScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("Mínimo 6 caracteres"), "abc");

    expect(screen.getByText("A senha é muito curta")).toBeTruthy();
  });

  it("shows an inline error when the passwords do not match", () => {
    render(<ChangePasswordScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("Mínimo 6 caracteres"), "password123");
    fireEvent.changeText(screen.getByPlaceholderText("Digite novamente"), "different123");

    expect(screen.getByText("As senhas não coincidem")).toBeTruthy();
  });

  it("shows the API error message when the server rejects the new password", async () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    const apiError = { response: { data: { error: "A senha não atende aos critérios de segurança." } } };

    mockUseChangePassword.mockReturnValue({
      mutate: buildMutate((_data, { onError }) => onError?.(apiError)),
      isPending: false,
    } as any);

    render(<ChangePasswordScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("Mínimo 6 caracteres"), "weakpass");
    fireEvent.changeText(screen.getByPlaceholderText("Digite novamente"), "weakpass");
    fireEvent.press(screen.getByText("Salvar senha"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Erro",
        "A senha não atende aos critérios de segurança."
      );
    });
    expect(jest.mocked(router.replace)).not.toHaveBeenCalled();
  });

  it("shows a generic error message when the API response has no error field", async () => {
    const alertSpy = jest.spyOn(Alert, "alert");

    mockUseChangePassword.mockReturnValue({
      mutate: buildMutate((_data, { onError }) => onError?.(new Error("Network error"))),
      isPending: false,
    } as any);

    render(<ChangePasswordScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("Mínimo 6 caracteres"), "validpass");
    fireEvent.changeText(screen.getByPlaceholderText("Digite novamente"), "validpass");
    fireEvent.press(screen.getByText("Salvar senha"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith("Erro", "Não foi possível alterar a senha.");
    });
  });

  it("redirects to /(tabs) after a successful password change for a patient", async () => {
    mockUseChangePassword.mockReturnValue({
      mutate: buildMutate((_data, { onSuccess }) => onSuccess?.()),
      isPending: false,
    } as any);

    render(<ChangePasswordScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("Mínimo 6 caracteres"), "newsecurepass");
    fireEvent.changeText(screen.getByPlaceholderText("Digite novamente"), "newsecurepass");
    fireEvent.press(screen.getByText("Salvar senha"));

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/(tabs)");
    });
  });

  it("redirects to /(staff-tabs) after a successful password change for a staff member", async () => {
    useAuth.mockReturnValue({ signOut: jest.fn(), role: "profissional_saude" });

    mockUseChangePassword.mockReturnValue({
      mutate: buildMutate((_data, { onSuccess }) => onSuccess?.()),
      isPending: false,
    } as any);

    render(<ChangePasswordScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("Mínimo 6 caracteres"), "newsecurepass");
    fireEvent.changeText(screen.getByPlaceholderText("Digite novamente"), "newsecurepass");
    fireEvent.press(screen.getByText("Salvar senha"));

    await waitFor(() => {
      expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/(staff-tabs)");
    });
  });
});
