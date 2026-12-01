import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import QuestionnaireScreen from "../questionnaire";
import { router, useLocalSearchParams } from "expo-router";
import { useListMyForms, useSubmitFormResponse } from "@workspace/api-client-react";

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));

jest.mock("@workspace/api-client-react", () => ({
  useListMyForms: jest.fn(),
  useSubmitFormResponse: jest.fn(),
  getListMyFormsQueryKey: jest.fn(() => ["forms"]),
}));

jest.mock("@/context/AuthContext", () => ({
  useAuth: jest.fn(() => ({ isSignedIn: true, role: "patient" })),
}));

jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#FAFAFA",
    foreground: "#0F2117",
    card: "#FFFFFF",
    primary: "#15A356",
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

jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

const mockUseLocalSearchParams = useLocalSearchParams as jest.MockedFunction<typeof useLocalSearchParams>;
const mockUseListMyForms = useListMyForms as jest.MockedFunction<typeof useListMyForms>;
const mockUseSubmitFormResponse = useSubmitFormResponse as jest.MockedFunction<typeof useSubmitFormResponse>;

beforeEach(() => {
  jest.clearAllMocks();
  mockUseLocalSearchParams.mockReturnValue({});
  mockUseListMyForms.mockReturnValue({
    data: [
      {
        formId: 10,
        title: "Sono",
        description: "Qualidade do sono",
        isMandatory: true,
        isActive: true,
        answered: false,
        questions: [{ id: 1, text: "Você dorme bem?", questionType: "yes_no" }],
      },
    ],
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  } as any);
  mockUseSubmitFormResponse.mockReturnValue({
    mutateAsync: jest.fn().mockResolvedValue({}),
  } as any);
});

describe("QuestionnaireScreen", () => {
  it("submits yes/no, free text and multiple selected alternatives together", async () => {
    const result = mockUseListMyForms();
    const form = result.data![0];
    mockUseListMyForms.mockReturnValue({
      ...result,
      status: "success",
      isSuccess: true,
      isError: false,
      isPending: false,
      isLoading: false,
      isLoadingError: false,
      isRefetchError: false,
      error: null,
      data: [{
        ...form,
        questions: [
          { id: 1, formId: 10, orderIndex: 0, text: "Você dorme bem?", questionType: "yes_no", options: null },
          { id: 2, formId: 10, orderIndex: 1, text: "Descreva sua rotina", questionType: "text", options: null },
          { id: 3, formId: 10, orderIndex: 2, text: "Atividades", questionType: "multiple_choice", options: ["Caminhada", "Natação", "Corrida"] },
        ],
      }],
    });
    render(<QuestionnaireScreen />);
    fireEvent.press(screen.getAllByText("Responder")[0]);
    fireEvent.press(screen.getByText("Não"));
    fireEvent.changeText(screen.getByPlaceholderText("Digite sua resposta..."), "Trabalho pela manhã");
    fireEvent.press(screen.getByText("Caminhada"));
    fireEvent.press(screen.getByText("Natação"));
    fireEvent.press(screen.getByText("Corrida"));
    fireEvent.press(screen.getByText("Corrida"));
    fireEvent.press(screen.getByText("Enviar respostas"));
    await waitFor(() => expect(mockUseSubmitFormResponse().mutateAsync).toHaveBeenCalledWith({
      formId: 10,
      data: { answers: [
        { questionId: 1, answer: "Não" },
        { questionId: 2, answer: "Trabalho pela manhã" },
        { questionId: 3, answer: "Caminhada|Natação" },
      ] },
    }));
  });

  it("lists the assigned form and submits the response", async () => {
    render(<QuestionnaireScreen />);

    expect(screen.getAllByText("Sono").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Responder").length).toBeGreaterThan(0);

    fireEvent.press(screen.getAllByText("Responder")[0]);
    fireEvent.press(screen.getByText("Sim"));
    fireEvent.press(screen.getByText("Enviar respostas"));

    await waitFor(() => {
      expect(mockUseSubmitFormResponse().mutateAsync).toHaveBeenCalled();
    });
  });
});
