/**
 * Integration tests for select-clinic.tsx routing logic.
 *
 * Verifies that after login:
 * 1. A patient with zero clinics is auto-redirected to /(tabs)
 * 2. A clinic_owner / profissional_saude with zero clinics is auto-redirected
 *    to /(staff-tabs)
 * 3. A patient who selects a clinic and presses "Escolha para continuar" is
 *    sent to /(tabs)  — handleContinue path
 * 4. A staff member who selects a clinic and presses continue is sent to
 *    /(staff-tabs)  — handleContinue path
 */

import React from "react";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import SelectClinicScreen from "../app/select-clinic";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
// Declare the spy in module scope so all factory closures share the same ref.
// `jest.fn()` is evaluated before any test runs so the factory always captures
// a real function — avoiding the hoisting pitfall with `const` + jest.mock.
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock("expo-router", () => ({
  router: {
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => false,
  },
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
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
  }),
}));

// ─── Mock: AuthContext ────────────────────────────────────────────────────────
const mockSelectClinic = jest.fn();
let mockRole = "patient";

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    role: mockRole,
    selectClinic: (...args: unknown[]) => mockSelectClinic(...args),
  }),
}));

// ─── Mock: @workspace/api-client-react ────────────────────────────────────────
type ClinicMock = { id: number; name: string; logoUrl: null; primaryColor: null };
let mockClinics: ClinicMock[] = [];
let mockClinicsLoading = false;
let mockMe: { name: string } | undefined = { name: "Test User" };
let mockMeLoading = false;

jest.mock("@workspace/api-client-react", () => ({
  useListMyClinics: () => ({ data: mockClinics, isLoading: mockClinicsLoading }),
  useGetMe: () => ({ data: mockMe, isLoading: mockMeLoading }),
}));

// ─── Setup ────────────────────────────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  mockRole = "patient";
  mockClinics = [];
  mockClinicsLoading = false;
  mockMe = { name: "Test User" };
  mockMeLoading = false;
  mockSelectClinic.mockResolvedValue(undefined);
});

// ─── Tests: zero-clinic auto-redirect path ───────────────────────────────────

describe("select-clinic — zero-clinic auto-redirect", () => {
  it("redirects a patient with no clinics to /(tabs)", async () => {
    mockRole = "patient";
    mockClinics = [];

    render(<SelectClinicScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    });
  });

  it("redirects a clinic_owner with no clinics to /(staff-tabs)", async () => {
    mockRole = "clinic_owner";
    mockClinics = [];

    render(<SelectClinicScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(staff-tabs)");
    });
  });

  it("redirects a profissional_saude with no clinics to /(staff-tabs)", async () => {
    mockRole = "profissional_saude";
    mockClinics = [];

    render(<SelectClinicScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(staff-tabs)");
    });
  });

  it("does not redirect while clinics data is still loading", async () => {
    mockRole = "patient";
    mockClinicsLoading = true;
    // data is undefined while loading — this prevents the useEffect branch
    mockClinics = undefined as unknown as ClinicMock[];

    render(<SelectClinicScreen />);

    // Give effects a chance to flush — redirect must NOT happen
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(mockReplace).not.toHaveBeenCalled();
  });
});

// ─── Tests: handleContinue path ───────────────────────────────────────────────

describe("select-clinic — handleContinue path", () => {
  const singleClinic: ClinicMock[] = [
    { id: 1, name: "Clínica Exemplo", logoUrl: null, primaryColor: null },
  ];

  it("sends a patient to /(tabs) after selecting a clinic and pressing continue", async () => {
    mockRole = "patient";
    mockClinics = singleClinic;

    const { getByText } = render(<SelectClinicScreen />);

    // useEffect auto-selects the single clinic; flush state before pressing.
    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.press(getByText("Escolha para continuar"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    });
  });

  it("sends a clinic_owner to /(staff-tabs) after selecting a clinic and pressing continue", async () => {
    mockRole = "clinic_owner";
    mockClinics = singleClinic;

    const { getByText } = render(<SelectClinicScreen />);

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.press(getByText("Escolha para continuar"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(staff-tabs)");
    });
  });

  it("sends a profissional_saude to /(staff-tabs) after selecting a clinic and pressing continue", async () => {
    mockRole = "profissional_saude";
    mockClinics = singleClinic;

    const { getByText } = render(<SelectClinicScreen />);

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.press(getByText("Escolha para continuar"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(staff-tabs)");
    });
  });

  it("calls selectClinic with the chosen clinic id before navigating", async () => {
    mockRole = "patient";
    mockClinics = [
      { id: 7, name: "Clínica Saúde Total", logoUrl: null, primaryColor: null },
      { id: 8, name: "Clínica Bem Viver", logoUrl: null, primaryColor: null },
    ];

    const { getByText } = render(<SelectClinicScreen />);

    // Manually select the second clinic
    await act(async () => {
      fireEvent.press(getByText("CLÍNICA BEM VIVER"));
    });

    fireEvent.press(getByText("Escolha para continuar"));

    await waitFor(() => {
      expect(mockSelectClinic).toHaveBeenCalledWith(8, "Clínica Bem Viver");
      expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    });
  });

  it("does not navigate when no clinic is selected (continue button is disabled)", async () => {
    mockRole = "patient";
    // Two clinics — no auto-select, so selected stays null and button is disabled
    mockClinics = [
      { id: 7, name: "Clínica A", logoUrl: null, primaryColor: null },
      { id: 8, name: "Clínica B", logoUrl: null, primaryColor: null },
    ];

    const { getByText } = render(<SelectClinicScreen />);

    fireEvent.press(getByText("Escolha para continuar"));

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockSelectClinic).not.toHaveBeenCalled();
  });
});
