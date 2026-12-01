import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListMyForms,
  useSubmitFormResponse,
  getListMyFormsQueryKey,
  type PatientFormStatus,
  type FormQuestion,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

type ViewMode = "answer" | "review";

export default function QuestionnaireScreen() {
  const { formId: formIdParam, mandatory: mandatoryParam } = useLocalSearchParams<{ formId?: string; mandatory?: string }>();
  const isFromGate = mandatoryParam === "1";
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { isSignedIn } = useAuth();

  const { data: forms = [], isLoading, isError, refetch } = useListMyForms(
    {},
    { query: { enabled: isSignedIn, queryKey: getListMyFormsQueryKey({}) } }
  );

  const submitResponse = useSubmitFormResponse();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [selectedFormId, setSelectedFormId] = useState<number | null>(
    formIdParam ? Number(formIdParam) : null
  );
  const [viewMode, setViewMode] = useState<ViewMode>("answer");

  const selectedForm = useMemo(
    () => (selectedFormId ? forms.find((form) => form.formId === selectedFormId) : forms.find((form) => form.isMandatory && !form.answered) ?? forms[0] ?? null),
    [forms, selectedFormId]
  );

  const form = selectedForm;
  const questions = (form?.questions ?? []) as FormQuestion[];

  function setAnswer(questionId: number, value: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function toggleYesNo(questionId: number, value: "Sim" | "Não") {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function toggleOption(questionId: number, option: string) {
    const current = answers[questionId] ?? "";
    const selected = current ? current.split("|") : [];
    const idx = selected.indexOf(option);
    if (idx >= 0) selected.splice(idx, 1);
    else selected.push(option);
    setAnswers((prev) => ({ ...prev, [questionId]: selected.join("|") }));
  }

  function openForm(target: PatientFormStatus, mode: ViewMode) {
    setSelectedFormId(target.formId);
    setViewMode(mode);
    setError(null);
    setDone(false);
  }

  const handleSubmit = useCallback(async () => {
    if (!form) return;
    setError(null);
    setSaving(true);
    try {
      await submitResponse.mutateAsync({
        formId: form.formId,
        data: {
          answers: questions.map((q) => ({
            questionId: q.id,
            answer: answers[q.id] ?? "",
          })),
        },
      });
      await queryClient.invalidateQueries({ queryKey: getListMyFormsQueryKey({}) });
      await refetch();
      setDone(true);
      setViewMode("review");
    } catch {
      setError("Não foi possível enviar as respostas. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }, [form, questions, answers, submitResponse, queryClient, refetch]);

  const s = styles(colors);
  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 20 : insets.bottom;

  if (isLoading) {
    return (
      <View style={[s.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[s.container, { paddingTop: topInset + 20, paddingBottom: bottomInset, justifyContent: "center" }]}>
        <View style={{ alignItems: "center", gap: 12, paddingHorizontal: 24 }}>
          <Feather name="alert-circle" size={48} color="#ef4444" />
          <Text style={[s.title, { textAlign: "center" }]}>Não foi possível carregar os questionários</Text>
          <Text style={[s.subtitle, { textAlign: "center" }]}>
            Verifique sua conexão e tente novamente.
          </Text>
          <TouchableOpacity
            style={[s.submitBtn, { backgroundColor: colors.primary, marginTop: 12 }]}
            onPress={() => refetch()}
          >
            <Text style={s.submitBtnText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (forms.length === 0) {
    return (
      <View style={[s.container, { paddingTop: topInset + 20, paddingBottom: bottomInset }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: colors.foreground }]}>Questionários</Text>
          <View style={{ width: 22 }} />
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
          <Feather name="check-circle" size={48} color={colors.primary} />
          <Text style={[s.title, { marginTop: 16, textAlign: "center" }]}>Tudo em dia!</Text>
          <Text style={[s.subtitle, { marginTop: 8, textAlign: "center" }]}>
            Nenhum questionário pendente no momento.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.container, { paddingTop: topInset }]}>
      <View style={[s.header, { paddingTop: Platform.OS === "web" ? 12 : 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          Questionários
        </Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[s.scroll, { paddingBottom: bottomInset + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[s.sectionTitle, { color: colors.foreground }]}>Atribuídos</Text>
        <View style={{ gap: 12, marginBottom: 20 }}>
          {forms.map((item) => {
            const active = selectedForm?.formId === item.formId;
            return (
              <TouchableOpacity
                key={item.formId}
                style={[
                  s.formCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => openForm(item, item.answered ? "review" : "answer")}
                activeOpacity={0.85}
              >
                <View style={s.cardTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.formTitle, { color: colors.foreground }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {item.description ? (
                      <Text style={[s.formDescription, { color: colors.mutedForeground }]} numberOfLines={2}>
                        {item.description}
                      </Text>
                    ) : null}
                    {item.submittedAt ? (
                      <Text style={[s.metaText, { color: colors.mutedForeground }]}>
                        Enviado em {new Date(item.submittedAt).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </Text>
                    ) : null}
                  </View>
                  <View style={item.answered ? s.statusDone : s.statusPending}>
                    <Text style={s.statusText}>{item.answered ? "Respondido" : "Pendente"}</Text>
                  </View>
                </View>

                <View style={s.actionRow}>
                  <TouchableOpacity
                    style={[s.secondaryBtn, { borderColor: colors.border }]}
                    onPress={() => openForm(item, "review")}
                  >
                    <Text style={[s.secondaryBtnText, { color: colors.foreground }]}>Visualizar</Text>
                  </TouchableOpacity>
                  {!item.answered && (
                    <TouchableOpacity
                      style={[s.primaryBtn, { backgroundColor: colors.primary }]}
                      onPress={() => openForm(item, "answer")}
                    >
                      <Text style={s.primaryBtnText}>Responder</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {form ? (
          <View style={[s.detailCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.detailHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[s.formTitle, { color: colors.foreground }]}>{form.title}</Text>
                {form.description ? (
                  <Text style={[s.formDescription, { color: colors.mutedForeground }]}>
                    {form.description}
                  </Text>
                ) : null}
              </View>
              <View style={form.answered ? s.statusDone : s.statusPending}>
                <Text style={s.statusText}>{form.answered ? "Respondido" : "Pendente"}</Text>
              </View>
            </View>

            {viewMode === "review" || form.answered ? (
              <View style={{ gap: 14 }}>
                <View style={s.reviewNote}>
                  <Feather name="check-circle" size={18} color={colors.primary} />
                  <Text style={[s.reviewNoteText, { color: colors.foreground }]}>
                    Resposta salva. Não é possível editar depois do envio.
                  </Text>
                </View>

                {!form.answered && (
                  <Text style={[s.subtitle, { marginTop: 6 }]}>
                    Este questionário ainda aguarda resposta.
                  </Text>
                )}
                {form.answered && (
                  <Text style={[s.subtitle, { marginTop: 6 }]}>
                    Resposta enviada com sucesso. Use a lista acima para revisar o status.
                  </Text>
                )}
              </View>
            ) : (
              <View>
                {questions.map((q, idx) => {
                  const answer = answers[q.id] ?? "";
                  return (
                    <View key={q.id} style={[s.questionCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                      <Text style={[s.questionText, { color: colors.foreground }]}>
                        {idx + 1}. {q.text}
                      </Text>

                      {q.questionType === "yes_no" && (
                        <View style={s.yesNoRow}>
                          {(["Sim", "Não"] as const).map((opt) => (
                            <TouchableOpacity
                              key={opt}
                              style={[
                                s.yesNoBtn,
                                {
                                  borderColor: answer === opt ? colors.primary : colors.border,
                                  backgroundColor: answer === opt ? colors.primary + "18" : colors.background,
                                },
                              ]}
                              onPress={() => toggleYesNo(q.id, opt)}
                              activeOpacity={0.7}
                            >
                              <View style={[s.radioCircle, { borderColor: answer === opt ? colors.primary : colors.border }]}>
                                {answer === opt && <View style={[s.radioDot, { backgroundColor: colors.primary }]} />}
                              </View>
                              <Text style={[s.yesNoLabel, { color: answer === opt ? colors.primary : colors.foreground }]}>
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}

                      {q.questionType === "text" && (
                        <TextInput
                          style={[
                            s.textInput,
                            { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background },
                          ]}
                          value={answer}
                          onChangeText={(text) => setAnswer(q.id, text)}
                          placeholder="Digite sua resposta..."
                          placeholderTextColor={colors.mutedForeground}
                          multiline
                          numberOfLines={3}
                        />
                      )}

                      {q.questionType === "multiple_choice" && q.options && (
                        <View style={s.optionsContainer}>
                          {(q.options as string[]).map((opt) => {
                            const selected = answer.split("|").includes(opt);
                            return (
                              <TouchableOpacity
                                key={opt}
                                style={[
                                  s.optionBtn,
                                  {
                                    borderColor: selected ? colors.primary : colors.border,
                                    backgroundColor: selected ? colors.primary + "18" : colors.background,
                                  },
                                ]}
                                onPress={() => toggleOption(q.id, opt)}
                                activeOpacity={0.7}
                              >
                                <View style={[s.checkbox, { borderColor: selected ? colors.primary : colors.border }, selected && { backgroundColor: colors.primary }]}>
                                  {selected && <Feather name="check" size={12} color="#fff" />}
                                </View>
                                <Text style={[s.optionLabel, { color: selected ? colors.primary : colors.foreground }]}>
                                  {opt}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}

                {error && <Text style={[s.errorText, { color: "#ef4444" }]}>{error}</Text>}

                <TouchableOpacity
                  style={[s.submitBtn, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]}
                  onPress={handleSubmit}
                  disabled={saving || form.answered}
                  activeOpacity={0.8}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={s.submitBtnText}>{form.answered ? "Resposta enviada" : "Enviar respostas"}</Text>
                  )}
                </TouchableOpacity>
                {done && !form.answered && (
                  <Text style={[s.subtitle, { textAlign: "center", marginTop: 8 }]}>Resposta salva com sucesso.</Text>
                )}
              </View>
            )}
          </View>
        ) : null}

        <TouchableOpacity
          style={[s.secondaryFooterBtn, { borderColor: colors.border }]}
          onPress={() => queryClient.invalidateQueries({ queryKey: getListMyFormsQueryKey({}) })}
        >
          <Feather name="refresh-cw" size={16} color={colors.foreground} />
          <Text style={[s.secondaryFooterBtnText, { color: colors.foreground }]}>Atualizar lista</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function styles(colors: { foreground: string; background: string; card: string; border: string; primary: string; mutedForeground: string }) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 12,
      gap: 12,
    },
    headerTitle: {
      flex: 1,
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      textAlign: "center",
    },
    scroll: {
      paddingHorizontal: 20,
      paddingTop: 8,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      marginBottom: 12,
    },
    title: {
      fontSize: 22,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    subtitle: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
    formCard: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 16,
    },
    cardTopRow: {
      flexDirection: "row",
      gap: 12,
      alignItems: "flex-start",
      marginBottom: 14,
    },
    formTitle: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      marginBottom: 4,
    },
    formDescription: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 18,
    },
    metaText: {
      marginTop: 6,
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    statusDone: {
      alignSelf: "flex-start",
      borderRadius: 999,
      backgroundColor: "#dcfce7",
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    statusPending: {
      alignSelf: "flex-start",
      borderRadius: 999,
      backgroundColor: "#fef3c7",
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    statusText: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: "#14532d",
    },
    actionRow: {
      flexDirection: "row",
      gap: 10,
    },
    primaryBtn: {
      flex: 1,
      borderRadius: 10,
      paddingVertical: 11,
      alignItems: "center",
    },
    primaryBtnText: {
      color: "#fff",
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    secondaryBtn: {
      flex: 1,
      borderRadius: 10,
      borderWidth: 1,
      paddingVertical: 11,
      alignItems: "center",
    },
    secondaryBtnText: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    detailCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      marginBottom: 16,
    },
    detailHeader: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 16,
      alignItems: "flex-start",
    },
    reviewNote: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.primary + "12",
    },
    reviewNoteText: {
      flex: 1,
      fontSize: 13,
      fontFamily: "Inter_500Medium",
    },
    questionCard: {
      borderRadius: 12,
      borderWidth: 1,
      padding: 16,
      marginBottom: 14,
    },
    questionText: {
      fontSize: 15,
      fontFamily: "Inter_500Medium",
      lineHeight: 22,
      marginBottom: 12,
    },
    answerText: {
      borderRadius: 10,
      padding: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
    },
    yesNoRow: {
      flexDirection: "row",
      gap: 12,
    },
    yesNoBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 12,
      borderRadius: 8,
      borderWidth: 1.5,
    },
    radioCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    yesNoLabel: {
      fontSize: 15,
      fontFamily: "Inter_500Medium",
    },
    textInput: {
      borderWidth: 1,
      borderRadius: 8,
      padding: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      minHeight: 80,
      textAlignVertical: "top",
    },
    optionsContainer: {
      gap: 8,
    },
    optionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: 8,
      borderWidth: 1.5,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 4,
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    optionLabel: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    errorText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      marginBottom: 16,
    },
    submitBtn: {
      borderRadius: 12,
      padding: 16,
      alignItems: "center",
      marginTop: 8,
    },
    submitBtnText: {
      color: "#fff",
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
    },
    secondaryFooterBtn: {
      flexDirection: "row",
      gap: 8,
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 20,
    },
    secondaryFooterBtnText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
    },
    successIcon: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
