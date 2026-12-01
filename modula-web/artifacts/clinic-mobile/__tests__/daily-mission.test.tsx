import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import TreatmentWorkspaceScreen from "../app/treatment-detail";

const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: (...args: unknown[]) => mockBack(...args) },
  useLocalSearchParams: () => ({ enrollmentId: "10" }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));

jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#fff",
    foreground: "#000",
    mutedForeground: "#666",
    muted: "#eee",
    card: "#fff",
    border: "#ddd",
    primary: "#15A356",
    secondary: "#f3fff7",
  }),
}));

jest.mock("@/hooks/useDateChangeWatcher", () => ({ useTodayDate: () => "2026-08-06" }));

const mockUseGetMe = jest.fn();
const mockUseGetMyTreatments = jest.fn();
const mockUseListWaterEntries = jest.fn();
const mockUseListExerciseEntries = jest.fn();
const mockUseListCheckIns = jest.fn();
const mockUseListPatientMaterials = jest.fn();
const mockUseGetUnreadGoalCount = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useGetMe: (...args: unknown[]) => mockUseGetMe(...args),
  useGetMyTreatments: (...args: unknown[]) => mockUseGetMyTreatments(...args),
  getGetMyTreatmentsQueryKey: () => ["/api/patients/me/treatments"],
  useListWaterEntries: (...args: unknown[]) => mockUseListWaterEntries(...args),
  useListExerciseEntries: (...args: unknown[]) => mockUseListExerciseEntries(...args),
  useListCheckIns: (...args: unknown[]) => mockUseListCheckIns(...args),
  useListPatientMaterials: (...args: unknown[]) => mockUseListPatientMaterials(...args),
  useGetUnreadGoalCount: (...args: unknown[]) => mockUseGetUnreadGoalCount(...args),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUseGetMe.mockReturnValue({ data: { name: "Ana Paciente", patientId: 42, role: "patient" } });
  mockUseGetMyTreatments.mockReturnValue({
    data: {
      patientId: 42,
      patientName: "Ana Paciente",
      clinics: [
        {
          clinicId: 1,
          clinicName: "Clínica Vida",
          clinicLogoUrl: null,
          treatments: [
            {
              enrollmentId: 10,
              packageId: 100,
              packageName: "Emagrecimento",
              packageDescription: "Plano inicial",
              status: "active",
              startDate: "2026-01-10T00:00:00.000Z",
              endDate: "2026-04-10T00:00:00.000Z",
              doctors: [{ doctorId: 1, doctorName: "Dra. Sofia", specialty: "nutrição" }],
            },
          ],
        },
      ],
    },
    isLoading: false,
    isError: false,
  });
  mockUseListWaterEntries.mockReturnValue({ data: [] });
  mockUseListExerciseEntries.mockReturnValue({ data: [] });
  mockUseListCheckIns.mockReturnValue({ data: [] });
  mockUseListPatientMaterials.mockReturnValue({ data: [] });
  mockUseGetUnreadGoalCount.mockReturnValue({ data: { count: 0 } });
});

describe("treatment workspace daily mission", () => {
  it("shows a loading state", () => {
    mockUseGetMyTreatments.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    const { getByTestId } = render(<TreatmentWorkspaceScreen />);
    expect(getByTestId("treatment-workspace-loading")).toBeTruthy();
  });

  it("aggregates today activities with priority and progress", () => {
    mockUseListWaterEntries.mockReturnValue({ data: [{ id: 1 }] });
    mockUseListExerciseEntries.mockReturnValue({ data: [] });
    mockUseListCheckIns.mockReturnValue({ data: [] });
    mockUseListPatientMaterials.mockReturnValue({ data: [{ id: 1 }] });
    mockUseGetUnreadGoalCount.mockReturnValue({ data: { count: 2 } });

    const { getByText } = render(<TreatmentWorkspaceScreen />);

    expect(getByText("Missão do Dia")).toBeTruthy();
    expect(getByText("0 de 4 concluída(s)")).toBeTruthy();
    expect(getByText("Abrir check-in")).toBeTruthy();
    expect(getByText("Registrar exercício")).toBeTruthy();
    expect(getByText("Abrir objetivos")).toBeTruthy();
    expect(getByText("Ver materiais")).toBeTruthy();
  });

  it("navigates to the corresponding screen when mission items are pressed", () => {
    mockUseListWaterEntries.mockReturnValue({ data: [] });
    mockUseListExerciseEntries.mockReturnValue({ data: [] });
    mockUseListCheckIns.mockReturnValue({ data: [] });
    mockUseListPatientMaterials.mockReturnValue({ data: [] });
    mockUseGetUnreadGoalCount.mockReturnValue({ data: { count: 1 } });

    const { getByText } = render(<TreatmentWorkspaceScreen />);
    fireEvent.press(getByText("Abrir check-in"));
    fireEvent.press(getByText("Registrar água"));
    fireEvent.press(getByText("Abrir objetivos"));

    expect(mockPush).toHaveBeenCalledWith("/log-checkin");
    expect(mockPush).toHaveBeenCalledWith("/log-water");
    expect(mockPush).toHaveBeenCalledWith("/goals");
  });

  it("shows the all-done state when nothing is pending", () => {
    mockUseListCheckIns.mockReturnValue({ data: [{ id: 1 }] });
    mockUseListWaterEntries.mockReturnValue({ data: [{ id: 2 }] });
    mockUseListExerciseEntries.mockReturnValue({ data: [{ id: 3 }] });
    mockUseGetUnreadGoalCount.mockReturnValue({ data: { count: 0 } });
    const { getByText } = render(<TreatmentWorkspaceScreen />);
    expect(getByText("1 de 1 concluída(s)")).toBeTruthy();
    expect(getByText("Ver check-in")).toBeTruthy();
  });
});
