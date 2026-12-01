import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import HomeScreen from "../app/(tabs)/index";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn() },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("react-native-svg", () => ({ __esModule: true, default: () => null, Circle: () => null }));
jest.mock("expo-haptics", () => ({ impactAsync: jest.fn(), notificationAsync: jest.fn() }));

jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#fff",
    foreground: "#000",
    muted: "#f0f0f0",
    mutedForeground: "#666",
    card: "#fff",
    border: "#ddd",
    primary: "#15A356",
    primaryForeground: "#fff",
    secondary: "#f3fff7",
  }),
}));

jest.mock("@/hooks/useCachedBranding", () => ({
  useCachedBranding: () => ({ clinicName: "Clínica Teste", logoUrl: null, isLoading: false }),
}));

jest.mock("@/utils/logoUrl", () => ({ resolveLogoUri: () => null }));
jest.mock("@/utils/avatarUrl", () => ({ resolveAvatarUri: () => null }));
jest.mock("@/hooks/useDateChangeWatcher", () => ({ useTodayDate: () => "2026-08-06" }));
jest.mock("@/hooks/useProfileEditor", () => ({
  useProfileEditor: () => ({
    me: { name: "Ana Paciente", patientId: 42, role: "patient" },
    avatarUploading: false,
    handlePickAvatar: jest.fn(),
    editProfileOpen: false,
    editDob: "",
    setEditDob: jest.fn(),
    editPhone: "",
    setEditPhone: jest.fn(),
    editSaving: false,
    editError: null,
    openEditProfile: jest.fn(),
    closeEditProfile: jest.fn(),
    handleSaveProfile: jest.fn(),
  }),
}));

jest.mock("@/components/ErrorBoundary", () => ({ ErrorBoundary: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({ KeyboardAwareScrollViewCompat: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/components/XpBar", () => ({ XpBar: () => null }));
jest.mock("@/components/GoalCard", () => ({ GoalRow: () => null }));
jest.mock("@/components/SkeletonBox", () => ({ SkeletonBox: () => null }));
jest.mock("@/components/LinearGoalBar", () => ({ LinearGoalBar: () => null }));
jest.mock("@/components/StreakBadge", () => ({ StreakBadge: () => null }));
jest.mock("@/components/WeeklyCheckInChart", () => ({ WeeklyCheckInChart: () => null, chartLegendItems: [] }));
jest.mock("@/components/Card", () => ({ Card: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/components/DotProgress", () => ({ DotProgress: () => null }));
jest.mock("@/components/ProfileEditModal", () => ({ ProfileEditModal: () => null }));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

const mockUseGetMe = jest.fn();
const mockUseGetMyTreatments = jest.fn();
const mockUseGetXpSummary = jest.fn();
const mockUseGetPatient = jest.fn();
const mockUseListWaterEntries = jest.fn();
const mockUseListExerciseEntries = jest.fn();
const mockUseListCalorieEntries = jest.fn();
const mockUseListCheckIns = jest.fn();
const mockUseGetNutritionGoals = jest.fn();
const mockUseUpdateNutritionGoals = jest.fn(() => ({ mutateAsync: jest.fn() }));
const mockUseGetUnreadGoalCount = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useGetMe: (...args: unknown[]) => mockUseGetMe(...args),
  useGetMyTreatments: (...args: unknown[]) => mockUseGetMyTreatments(...args),
  getGetMyTreatmentsQueryKey: () => ["/api/patients/me/treatments"],
  useGetXpSummary: (...args: unknown[]) => mockUseGetXpSummary(...args),
  useGetPatient: (...args: unknown[]) => mockUseGetPatient(...args),
  getGetPatientQueryKey: () => ["/api/patients/42"],
  useListWaterEntries: (...args: unknown[]) => mockUseListWaterEntries(...args),
  useListExerciseEntries: (...args: unknown[]) => mockUseListExerciseEntries(...args),
  useListCalorieEntries: (...args: unknown[]) => mockUseListCalorieEntries(...args),
  useListCheckIns: (...args: unknown[]) => mockUseListCheckIns(...args),
  useGetNutritionGoals: (...args: unknown[]) => mockUseGetNutritionGoals(...args),
  getGetNutritionGoalsQueryKey: () => ["/api/patients/42/nutrition-goals"],
  useUpdateNutritionGoals: () => mockUseUpdateNutritionGoals(),
  useGetUnreadGoalCount: (...args: unknown[]) => mockUseGetUnreadGoalCount(...args),
  getGetUnreadGoalCountQueryKey: () => ["/api/patients/me/goals/unread-count"],
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUseGetMe.mockReturnValue({ data: { name: "Ana Paciente", patientId: 42, role: "patient" }, isLoading: false });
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
              packageDescription: "Programa de 90 dias",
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
  mockUseGetXpSummary.mockReturnValue({ data: null, isLoading: false });
  mockUseGetPatient.mockReturnValue({ data: null, isLoading: false });
  mockUseListWaterEntries.mockReturnValue({ data: [], isLoading: false });
  mockUseListExerciseEntries.mockReturnValue({ data: [], isLoading: false });
  mockUseListCalorieEntries.mockReturnValue({ data: [], isLoading: false });
  mockUseListCheckIns.mockReturnValue({ data: [], isLoading: false });
  mockUseGetNutritionGoals.mockReturnValue({ data: null, isLoading: false });
  mockUseGetUnreadGoalCount.mockReturnValue({ data: { count: 0 }, isLoading: false });
});

describe("patient home treatments", () => {
  it("renders grouped active treatments and opens detail on tap", () => {
    const { getByText } = render(<HomeScreen />);

    expect(getByText("Meus tratamentos")).toBeTruthy();
    expect(getByText("Clínica Vida")).toBeTruthy();
    expect(getByText("Emagrecimento")).toBeTruthy();

    fireEvent.press(getByText("Emagrecimento"));
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/treatment-detail" }));
  });

  it("shows an empty state when there are no active treatments", () => {
    mockUseGetMyTreatments.mockReturnValue({
      data: { patientId: 42, patientName: "Ana Paciente", clinics: [] },
      isLoading: false,
      isError: false,
    });

    const { getByText } = render(<HomeScreen />);
    expect(getByText("Você ainda não possui tratamentos ativos.")).toBeTruthy();
  });
});
