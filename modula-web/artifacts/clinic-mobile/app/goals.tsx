import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  TextInput,
  Modal,
  Pressable,
  Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMe,
  useListGoals,
  useListGoalProgress,
  useLogGoalProgress,
  useMarkGoalsSeen,
  getListGoalsQueryKey,
  getListGoalProgressQueryKey,
  getGetUnreadGoalCountQueryKey,
  type Goal,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { LogScreenHeader } from "@/components/LogScreenHeader";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";

type StatusFilter = "active" | "completed" | "archived";

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: "active", label: "Ativas" },
  { key: "completed", label: "Concluídas" },
  { key: "archived", label: "Arquivadas" },
];

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d);
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export default function GoalsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: me } = useGetMe();
  const patientId = me?.patientId ?? null;

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");

  const { data: goals, isLoading } = useListGoals(
    patientId ?? 0,
    { status: statusFilter },
    { query: { enabled: patientId != null, queryKey: getListGoalsQueryKey(patientId ?? 0, { status: statusFilter }) } }
  );

  const [logGoal, setLogGoal] = useState<Goal | null>(null);
  const [historyGoal, setHistoryGoal] = useState<Goal | null>(null);
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(true);
  const [saving, setSaving] = useState(false);

  const markSeen = useMarkGoalsSeen();

  // Mark goals as viewed whenever the patient opens this screen — resets the
  // unread badge on the home screen's "Minhas Metas" shortcut.
  useEffect(() => {
    if (patientId != null) {
      markSeen.mutate(undefined, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetUnreadGoalCountQueryKey() });
        },
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const logProgress = useLogGoalProgress();
  const { data: historyEntries, isLoading: historyLoading } = useListGoalProgress(
    historyGoal?.id ?? 0,
    undefined,
    { query: { enabled: historyGoal != null, queryKey: getListGoalProgressQueryKey(historyGoal?.id ?? 0) } }
  );

  function openLogModal(goal: Goal) {
    setLogGoal(goal);
    setValue(goal.latestProgress?.date === todayISO() ? String(goal.latestProgress?.value ?? "") : "");
    setNote(goal.latestProgress?.date === todayISO() ? goal.latestProgress?.note ?? "" : "");
    setDone(goal.latestProgress?.date === todayISO() ? goal.latestProgress.done : true);
  }

  async function submitProgress() {
    if (!logGoal) return;
    setSaving(true);
    try {
      await logProgress.mutateAsync({
        goalId: logGoal.id,
        data: {
          date: todayISO(),
          done,
          value: value.trim() ? Number(value.replace(",", ".")) : null,
          note: note.trim() || null,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (patientId != null) {
        await queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey(patientId, { status: statusFilter }) });
      }
      await queryClient.invalidateQueries({ queryKey: getListGoalProgressQueryKey(logGoal.id) });
      setLogGoal(null);
    } finally {
      setSaving(false);
    }
  }

  const s = makeStyles(colors);

  const emptyDescriptions: Record<StatusFilter, string> = {
    active: "Seu médico ou profissional de saúde ainda não definiu metas para você.",
    completed: "Nenhuma meta foi marcada como concluída ainda.",
    archived: "Nenhuma meta arquivada.",
  };

  return (
    <View style={[s.screen, { backgroundColor: colors.background }]}>
      <LogScreenHeader title="Minhas Metas" />

      {/* Status filter tabs */}
      <View style={[s.tabRow, { borderBottomColor: colors.border }]}>
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.tab, active && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
              onPress={() => setStatusFilter(tab.key)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  s.tabText,
                  { color: active ? colors.primary : colors.mutedForeground },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <KeyboardAwareScrollViewCompat
        contentContainerStyle={{ padding: 20, paddingBottom: bottomInset + 32 }}
      >
        {isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : !goals || goals.length === 0 ? (
          <EmptyState
            icon="flag"
            title="Nenhuma meta aqui"
            description={emptyDescriptions[statusFilter]}
          />
        ) : (
          goals.map((goal) => {
            const loggedToday = goal.latestProgress?.date === todayISO();
            const isActive = goal.status === "active";
            return (
              <Card key={goal.id} style={s.goalCard}>
                <View style={s.goalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.goalTitle, { color: colors.foreground }]}>{goal.title}</Text>
                    {goal.createdByName ? (
                      <Text style={[s.goalCreator, { color: colors.mutedForeground }]}>
                        Definida por {goal.createdByName}
                      </Text>
                    ) : null}
                  </View>
                  {isActive && loggedToday ? (
                    <View style={[s.doneBadge, { backgroundColor: colors.primary }]}>
                      <Feather name="check" size={12} color="#fff" />
                    </View>
                  ) : !isActive ? (
                    <View
                      style={[
                        s.statusBadge,
                        { backgroundColor: goal.status === "completed" ? colors.primary : colors.border },
                      ]}
                    >
                      <Text style={[s.statusBadgeText, { color: goal.status === "completed" ? "#fff" : colors.mutedForeground }]}>
                        {goal.status === "completed" ? "Concluída" : "Arquivada"}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {goal.description ? (
                  <Text style={[s.goalDescription, { color: colors.mutedForeground }]}>
                    {goal.description}
                  </Text>
                ) : null}

                {goal.targetValue != null ? (
                  <Text style={[s.goalTarget, { color: colors.mutedForeground }]}>
                    Meta: {goal.targetValue}
                    {goal.unit ? ` ${goal.unit}` : ""}
                  </Text>
                ) : null}

                {goal.dueDate ? (
                  <Text style={[s.goalTarget, { color: colors.mutedForeground }]}>
                    Prazo: {formatDate(goal.dueDate)}
                  </Text>
                ) : null}

                <View style={s.goalActions}>
                  {isActive && (
                    <TouchableOpacity
                      style={[s.actionBtn, { borderColor: colors.primary }]}
                      onPress={() => openLogModal(goal)}
                      activeOpacity={0.7}
                    >
                      <Feather name="edit-2" size={13} color={colors.primary} />
                      <Text style={[s.actionBtnText, { color: colors.primary }]}>
                        {loggedToday ? "Editar registro de hoje" : "Registrar progresso"}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[s.actionBtn, { borderColor: colors.border, flex: isActive ? 1 : 0, paddingHorizontal: isActive ? undefined : 16 }]}
                    onPress={() => setHistoryGoal(goal)}
                    activeOpacity={0.7}
                  >
                    <Feather name="clock" size={13} color={colors.mutedForeground} />
                    <Text style={[s.actionBtnText, { color: colors.mutedForeground }]}>Histórico</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            );
          })
        )}
      </KeyboardAwareScrollViewCompat>

      {/* Log progress modal */}
      <Modal
        visible={logGoal != null}
        transparent
        animationType="slide"
        onRequestClose={() => setLogGoal(null)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setLogGoal(null)} />
        <KeyboardAwareScrollViewCompat
          contentContainerStyle={[s.sheetWrapper, { flexGrow: 1 }]}
          keyboardShouldPersistTaps="handled"
          bottomOffset={32}
        >
          <View style={[s.sheet, { backgroundColor: colors.card, paddingBottom: bottomInset + 20 }]}>
            <View style={s.sheetHandle} />
            <Text style={[s.sheetTitle, { color: colors.foreground }]}>{logGoal?.title}</Text>
            <Text style={[s.sheetSub, { color: colors.mutedForeground }]}>
              Registro de hoje ({formatDate(todayISO())})
            </Text>

            <View style={s.switchRow}>
              <Text style={[s.inputLabel, { color: colors.foreground }]}>Concluí essa meta hoje</Text>
              <Switch value={done} onValueChange={setDone} />
            </View>

            {logGoal?.targetValue != null ? (
              <>
                <Text style={[s.inputLabel, { color: colors.foreground }]}>
                  Valor {logGoal.unit ? `(${logGoal.unit})` : ""}
                </Text>
                <TextInput
                  style={[s.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                  value={value}
                  onChangeText={setValue}
                  keyboardType="decimal-pad"
                  placeholder="Ex: 5"
                  placeholderTextColor={colors.mutedForeground}
                />
              </>
            ) : null}

            <Text style={[s.inputLabel, { color: colors.foreground }]}>Observação (opcional)</Text>
            <TextInput
              style={[s.input, s.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
              value={note}
              onChangeText={setNote}
              placeholder="Como foi hoje?"
              placeholderTextColor={colors.mutedForeground}
              multiline
            />

            <View style={s.sheetActions}>
              <TouchableOpacity
                style={[s.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setLogGoal(null)}
                activeOpacity={0.7}
              >
                <Text style={[s.cancelBtnText, { color: colors.mutedForeground }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.saveBtn, { backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 }]}
                onPress={submitProgress}
                activeOpacity={0.8}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={s.saveBtnText}>Salvar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAwareScrollViewCompat>
      </Modal>

      {/* History modal */}
      <Modal
        visible={historyGoal != null}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryGoal(null)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setHistoryGoal(null)} />
        <View style={[s.sheet, { backgroundColor: colors.card, paddingBottom: bottomInset + 20, maxHeight: "70%" }]}>
          <View style={s.sheetHandle} />
          <Text style={[s.sheetTitle, { color: colors.foreground }]}>{historyGoal?.title}</Text>
          <Text style={[s.sheetSub, { color: colors.mutedForeground }]}>Histórico de progresso</Text>

          {historyLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
          ) : !historyEntries || historyEntries.length === 0 ? (
            <Text style={[s.emptyHistory, { color: colors.mutedForeground }]}>
              Nenhum registro ainda.
            </Text>
          ) : (
            <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 12 }}>
              {historyEntries.map((entry) => (
                <View key={entry.id} style={[s.historyRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.historyDate, { color: colors.foreground }]}>{formatDate(entry.date)}</Text>
                    {entry.note ? (
                      <Text style={[s.historyNote, { color: colors.mutedForeground }]}>{entry.note}</Text>
                    ) : null}
                  </View>
                  {entry.value != null ? (
                    <Text style={[s.historyValue, { color: colors.mutedForeground }]}>{entry.value}</Text>
                  ) : null}
                  {entry.done ? (
                    <Feather name="check-circle" size={16} color={colors.primary} />
                  ) : (
                    <Feather name="circle" size={16} color={colors.mutedForeground} />
                  )}
                </View>
              ))}
            </KeyboardAwareScrollViewCompat>
          )}
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    screen: { flex: 1 },
    tabRow: {
      flexDirection: "row",
      borderBottomWidth: 1,
      paddingHorizontal: 20,
    },
    tab: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 12,
    },
    tabText: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    goalCard: { marginBottom: 12 },
    goalHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    goalTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
    goalCreator: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
    doneBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    statusBadge: {
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
      alignSelf: "flex-start",
    },
    statusBadgeText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
    },
    goalDescription: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 8, lineHeight: 18 },
    goalTarget: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 6 },
    goalActions: { flexDirection: "row", gap: 8, marginTop: 12 },
    actionBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: 10,
      borderWidth: 1.5,
      paddingVertical: 10,
    },
    actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    modalBackdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)" },
    sheetWrapper: { justifyContent: "flex-end" },
    sheet: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
    },
    sheetHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: "center",
      marginBottom: 12,
    },
    sheetTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
    sheetSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4, marginBottom: 12 },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    inputLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginBottom: 6 },
    input: { borderRadius: 10, borderWidth: 1, padding: 12, fontSize: 15, fontFamily: "Inter_400Regular", marginBottom: 12 },
    textArea: { minHeight: 70, textAlignVertical: "top" },
    sheetActions: { flexDirection: "row", gap: 10, marginTop: 4 },
    cancelBtn: { flex: 1, borderRadius: 10, borderWidth: 1.5, padding: 12, alignItems: "center" },
    cancelBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    saveBtn: { flex: 1, borderRadius: 10, padding: 12, alignItems: "center" },
    saveBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
    emptyHistory: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 20, marginBottom: 12 },
    historyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      borderBottomWidth: 1,
    },
    historyDate: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    historyNote: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
    historyValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  });
}
