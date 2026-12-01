/**
 * Unit tests for patient document editing in ProfileScreen.
 *
 * Scenarios covered:
 * 1. "Não informado" placeholder appears for CPF, RG and address when the
 *    patient record has no data for those fields.
 * 2. Filled values from the patient record are displayed on the profile card.
 * 3. Opening the edit modal populates CPF, RG and address inputs from the
 *    patient record.
 * 4. Saving the form calls updatePatient.mutateAsync with the correct
 *    (masked / trimmed) field values for CPF, RG and address.
 * 5. After a successful save the edit modal is dismissed and query cache is
 *    invalidated so the profile card would re-fetch the latest data.
 */

import React from "react";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import ProfileScreen from "../app/(tabs)/profile";

// ─── Mock: safe-area ─────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: expo-router ───────────────────────────────────────────────────────
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

// ─── Mock: @expo/vector-icons ────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: expo-image-picker ─────────────────────────────────────────────────
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
}));

// ─── Mock: expo-linking ──────────────────────────────────────────────────────
jest.mock("expo-linking", () => ({
  openURL: jest.fn(),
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
    destructive: "#EF4444",
    warning: "#F59E0B",
    secondary: "#f0faf4",
  }),
}));

// ─── Mock: AuthContext ───────────────────────────────────────────────────────
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ signOut: jest.fn() }),
}));

// ─── Mock: react-query ───────────────────────────────────────────────────────
const mockInvalidateQueries = jest.fn().mockResolvedValue(undefined);

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: mockInvalidateQueries,
    clear: jest.fn(),
  }),
}));

// ─── Mock: leaf display components ───────────────────────────────────────────
jest.mock("@/components/XpBar", () => ({
  XpBar: () => null,
}));
jest.mock("@/components/StreakBadge", () => ({
  StreakBadge: () => null,
}));
jest.mock("@/components/StreakHeatmap", () => ({
  StreakHeatmap: () => null,
}));
jest.mock("@/components/ReminderSettingRow", () => ({
  ReminderSettingRow: () => null,
}));
jest.mock("@/components/AppointmentReminderLeadTimeRow", () => ({
  AppointmentReminderLeadTimeRow: () => null,
}));
jest.mock("@/components/EmptyState", () => ({
  EmptyState: () => null,
}));

// ─── Mock: branding ──────────────────────────────────────────────────────────
jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({
    clinicName: "Clínica Teste",
    logoUrl: null,
    isLoading: false,
  }),
}));

// ─── Mock: reminder hooks ────────────────────────────────────────────────────
jest.mock("@/hooks/useWeightReminder", () => ({
  useWeightReminder: () => ({
    enabled: false,
    hour: 8,
    minute: 0,
    toggle: jest.fn(),
    setTime: jest.fn(),
    permissionBlocked: false,
    frequency: "daily",
    frequencyOptions: [],
    setFrequency: jest.fn(),
  }),
}));

jest.mock("@/hooks/useWaterReminder", () => ({
  useWaterReminder: () => ({
    enabled: false,
    hour: 8,
    minute: 0,
    toggle: jest.fn(),
    setTime: jest.fn(),
    permissionBlocked: false,
    frequency: "daily",
    frequencyOptions: [],
    setFrequency: jest.fn(),
  }),
}));

jest.mock("@/hooks/useAppointmentReminderLeadTime", () => ({
  useAppointmentReminderLeadTime: () => ({
    selected: "30min",
    options: [],
    toggle: jest.fn(),
  }),
}));

jest.mock("@/hooks/appointmentReminders", () => ({
  syncAppointmentReminders: jest.fn().mockResolvedValue(undefined),
}));

// ─── Mock: upload helper (not needed for document tests) ─────────────────────
jest.mock("@/utils/uploadPhoto", () => ({
  uploadPhoto: jest.fn(),
}));

// ─── Mock: logo / avatar url utils ───────────────────────────────────────────
jest.mock("@/utils/logoUrl", () => ({
  resolveLogoUri: () => null,
}));
jest.mock("@/utils/avatarUrl", () => ({
  resolveAvatarUri: () => null,
}));

// ─── API hooks ────────────────────────────────────────────────────────────────
// Using jest.fn() factories so individual tests can change the patient record.

const mockMutateAsync = jest.fn();

const mockUseGetMe = jest.fn();
const mockUseGetPatient = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useGetMe: (...args: unknown[]) => mockUseGetMe(...args),
  useGetPatient: (...args: unknown[]) => mockUseGetPatient(...args),
  useUpdateMe: () => ({ mutateAsync: jest.fn() }),
  useUpdatePatient: () => ({ mutateAsync: mockMutateAsync }),
  useGetXpSummary: () => ({ data: null }),
  useGetXpHeatmap: () => ({ data: [], isLoading: false, isError: false }),
  useListSabotageNotes: () => ({ data: [] }),
  useListAppointments: () => ({ data: [], isSuccess: true }),
  useGetClinicPublicPageLink: () => ({ data: null }),
  getGetPatientQueryKey: (id: number) => ["patient", id],
  getGetMeQueryKey: () => ["me"],
}));

// ─── Shared patient fixtures ──────────────────────────────────────────────────

const ME_NO_PATIENT = { name: "Ana Teste", email: "ana@example.com", avatarUrl: null };
const ME_WITH_PATIENT = {
  name: "Ana Teste",
  email: "ana@example.com",
  avatarUrl: null,
  patientId: 42,
};

const EMPTY_PATIENT = {
  id: 42,
  name: "Ana Teste",
  dateOfBirth: null,
  phone: null,
  cpf: null,
  rg: null,
  addressStreet: null,
  addressNumber: null,
  addressComplement: null,
  addressNeighborhood: null,
  addressCity: null,
  addressState: null,
  addressZip: null,
  allergies: null,
  hasAllergies: false,
  medicalConditions: null,
  dietaryRestrictions: null,
  hasDietaryRestrictions: false,
  psychologyNotes: null,
  physicalActivityNotes: null,
  endocrinologyNotes: null,
};

const FILLED_PATIENT = {
  ...EMPTY_PATIENT,
  cpf: "123.456.789-00",
  rg: "12.345.678-9",
  addressStreet: "Rua das Flores",
  addressNumber: "100",
  addressComplement: "Apto 1",
  addressNeighborhood: "Centro",
  addressCity: "São Paulo",
  addressState: "SP",
  addressZip: "01310-100",
};

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockMutateAsync.mockResolvedValue({});
  mockInvalidateQueries.mockResolvedValue(undefined);
});

// ─── Scenario 1: empty-state placeholders ────────────────────────────────────

describe("ProfileScreen — document card empty-state placeholders", () => {
  beforeEach(() => {
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: EMPTY_PATIENT });
  });

  it("shows 'Não informado' for CPF when the patient has no CPF", () => {
    const { getAllByText } = render(<ProfileScreen />);
    const matches = getAllByText("Não informado");
    // CPF + RG + address all show the placeholder — at least 3 occurrences
    expect(matches.length).toBeGreaterThanOrEqual(3);
  });

  it("shows 'Não informado' for RG when the patient has no RG", () => {
    const { getAllByText } = render(<ProfileScreen />);
    expect(getAllByText("Não informado").length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'Não informado' for address when the patient has no address", () => {
    const { getAllByText } = render(<ProfileScreen />);
    // The address row falls into the 'else' branch and also shows "Não informado"
    expect(getAllByText("Não informado").length).toBeGreaterThanOrEqual(1);
  });
});

// ─── Scenario 2: filled values display on the profile card ────────────────────

describe("ProfileScreen — document card shows filled patient data", () => {
  beforeEach(() => {
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: FILLED_PATIENT });
  });

  it("shows the patient CPF on the profile card", () => {
    const { getByText } = render(<ProfileScreen />);
    expect(getByText("123.456.789-00")).toBeTruthy();
  });

  it("shows the patient RG on the profile card", () => {
    const { getByText } = render(<ProfileScreen />);
    expect(getByText("12.345.678-9")).toBeTruthy();
  });

  it("shows city and state in the address block", () => {
    const { getByText } = render(<ProfileScreen />);
    // The address is joined into a multi-line string; city+state appear as "São Paulo - SP"
    expect(getByText(/São Paulo.*SP/)).toBeTruthy();
  });

  it("does NOT show 'Não informado' for any document row when all fields are filled", () => {
    const { queryByText } = render(<ProfileScreen />);
    expect(queryByText("Não informado")).toBeNull();
  });
});

// ─── Scenario 3: edit modal is pre-populated from patient data ────────────────

describe("ProfileScreen — edit modal pre-population", () => {
  beforeEach(() => {
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: FILLED_PATIENT });
  });

  it("opens the edit modal when 'Editar perfil' button is pressed", async () => {
    const { getAllByText, getByTestId } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    // Modal title visible after open
    expect(getAllByText("Editar perfil").length).toBeGreaterThanOrEqual(1);
    // CPF input inside modal is pre-filled
    const cpfInput = getByTestId("profile-edit-modal-cpf");
    expect(cpfInput.props.value).toBe("123.456.789-00");
  });

  it("pre-fills the RG input with the patient's RG", async () => {
    const { getAllByText, getByTestId } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    const rgInput = getByTestId("profile-edit-modal-rg");
    expect(rgInput.props.value).toBe("12.345.678-9");
  });

  it("pre-fills the street input with the patient's address street", async () => {
    const { getAllByText, getByTestId } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    const streetInput = getByTestId("profile-edit-modal-street");
    expect(streetInput.props.value).toBe("Rua das Flores");
  });
});

// ─── Scenario 4: save calls mutation with correct field values ─────────────────

describe("ProfileScreen — saving document edits calls PATCH with correct payload", () => {
  beforeEach(() => {
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: EMPTY_PATIENT });
  });

  it("calls updatePatient.mutateAsync with CPF, RG and address after editing and saving", async () => {
    const { getAllByText, getByTestId } = render(<ProfileScreen />);

    // Open the edit modal
    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    // Fill CPF (digits only; the mask converts to NNN.NNN.NNN-NN)
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-cpf"), "12345678900");
    });

    // Fill RG
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-rg"), "12.345.678-9");
    });

    // Fill address fields
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-street"), "Av. Paulista");
    });
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-number"), "1000");
    });
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-city"), "São Paulo");
    });
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-state"), "SP");
    });
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-zip"), "01310100");
    });

    // Tap Save
    await act(async () => {
      fireEvent.press(getByTestId("profile-edit-modal-save"));
    });

    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

    const [callArgs] = mockMutateAsync.mock.calls[0] as [
      { patientId: number; data: Record<string, unknown> },
    ];

    expect(callArgs.patientId).toBe(42);

    // CPF must be stored in the formatted NNN.NNN.NNN-NN pattern
    expect(callArgs.data.cpf).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    expect(callArgs.data.rg).toBe("12.345.678-9");
    expect(callArgs.data.addressStreet).toBe("Av. Paulista");
    expect(callArgs.data.addressNumber).toBe("1000");
    expect(callArgs.data.addressCity).toBe("São Paulo");
    expect(callArgs.data.addressState).toBe("SP");
    // ZIP must be stored in NNNNN-NNN format
    expect(callArgs.data.addressZip).toMatch(/^\d{5}-\d{3}$/);
  });
});

// ─── Scenario 5: cache invalidation after a successful save ───────────────────

describe("ProfileScreen — cache invalidated after document save", () => {
  beforeEach(() => {
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: EMPTY_PATIENT });
  });

  it("invalidates the patient and me queries after a successful save", async () => {
    const { getAllByText, getByTestId } = render(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    // Fill CPF so validation passes (need at least one field)
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-cpf"), "12345678900");
    });

    await act(async () => {
      fireEvent.press(getByTestId("profile-edit-modal-save"));
    });

    await waitFor(() => expect(mockInvalidateQueries).toHaveBeenCalled());

    // Both patient and me query keys must be invalidated
    const invalidatedKeys = mockInvalidateQueries.mock.calls.map(
      (c) => (c[0] as { queryKey: unknown }).queryKey,
    );
    expect(invalidatedKeys).toEqual(
      expect.arrayContaining([["patient", 42], ["me"]]),
    );
  });
});

// ─── Scenario 6: modal is dismissed after a successful save ───────────────────

describe("ProfileScreen — edit modal dismisses after successful save", () => {
  beforeEach(() => {
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: EMPTY_PATIENT });
  });

  it("hides the save button after a successful save (modal is closed)", async () => {
    const { getAllByText, getByTestId, queryByTestId } = render(<ProfileScreen />);

    // Open the modal — save button must be present
    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    expect(getByTestId("profile-edit-modal-save")).toBeTruthy();

    // Fill a field and save
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-cpf"), "12345678900");
    });

    await act(async () => {
      fireEvent.press(getByTestId("profile-edit-modal-save"));
    });

    // After save completes, editProfileOpen becomes false → Modal visible={false}
    // → RNTL no longer renders modal content in the tree
    await waitFor(() => {
      expect(queryByTestId("profile-edit-modal-save")).toBeNull();
    });
  });
});

// ─── Scenario 7: end-to-end save → reload → card shows updated values ─────────
//
// Simulates the full round-trip: edit + save → invalidation triggers a
// "re-fetch" (we update the mock) → component re-renders → new values visible.

describe("ProfileScreen — updated document values appear on profile card after save+reload", () => {
  it("shows the new CPF and RG on the profile card after editing, saving, and the data refreshing", async () => {
    // Start with empty patient data
    mockUseGetMe.mockReturnValue({ data: ME_WITH_PATIENT });
    mockUseGetPatient.mockReturnValue({ data: EMPTY_PATIENT });

    const { getAllByText, getByTestId, rerender, queryByText, getByText } = render(
      <ProfileScreen />,
    );

    // Verify empty state before edit
    expect(getAllByText("Não informado").length).toBeGreaterThanOrEqual(3);

    // Open the modal
    await act(async () => {
      fireEvent.press(getAllByText("Editar perfil")[0]);
    });

    // Fill CPF (raw digits; mask converts to NNN.NNN.NNN-NN)
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-cpf"), "98765432100");
    });

    // Fill RG
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-rg"), "98.765.432-1");
    });

    // Fill city
    await act(async () => {
      fireEvent.changeText(getByTestId("profile-edit-modal-city"), "Curitiba");
    });

    // Simulate what React Query does after invalidation: the next call to
    // useGetPatient returns updated data (the "refreshed" server response).
    mockUseGetPatient.mockReturnValue({
      data: {
        ...EMPTY_PATIENT,
        cpf: "987.654.321-00",
        rg: "98.765.432-1",
        addressCity: "Curitiba",
        addressState: "PR",
      },
    });

    // Tap Save — this triggers the mutation + invalidation + component re-render
    await act(async () => {
      fireEvent.press(getByTestId("profile-edit-modal-save"));
    });

    // Force the component to re-render with the updated mock data (simulates
    // React Query refetch completing after invalidation).
    await act(async () => {
      rerender(<ProfileScreen />);
    });

    // The profile card must now show the saved CPF and RG
    await waitFor(() => {
      expect(getByText("987.654.321-00")).toBeTruthy();
    });

    expect(getByText("98.765.432-1")).toBeTruthy();

    // Empty-state placeholders must be gone for the filled fields
    expect(queryByText("Não informado")).toBeNull();
  });
});
