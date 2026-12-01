import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Platform,
  Modal,
  TextInput,
  Pressable,
  Dimensions,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListWeightEntries,
  useUpdateWeightEntry,
  getListWeightEntriesQueryKey,
  useGetMe,
  useGetPatient,
  getGetPatientQueryKey,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { WeightChart } from "@/components/WeightChart";
import { useAuth } from "@/context/AuthContext";
import { isoToDisplayDate as formatDate } from "@/utils/dateFormat";

const { height: SCREEN_H } = Dimensions.get("window");

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

type WeightEntry = {
  id: number;
  patientId: number;
  date: string;
  weightKg: number | string;
  note?: string | null;
  photoUrl?: string | null;
  createdAt: string;
};

export default function WeightScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [refreshing, setRefreshing] = useState(false);

  const [editEntry, setEditEntry] = useState<WeightEntry | null>(null);
  const [editWeight, setEditWeight] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState("");

  const { isSignedIn, isLoading: authLoading } = useAuth();

  const { data: entries, isLoading: entriesLoading } = useListWeightEntries(
    { limit: 30 },
    { query: { queryKey: getListWeightEntriesQueryKey({ limit: 30 }), enabled: isSignedIn } }
  );
  const isLoading = authLoading || entriesLoading;

  const { data: me } = useGetMe({ query: { enabled: isSignedIn, queryKey: getGetMeQueryKey() } });
  const patientId = me?.patientId ?? null;

  const updateMutation = useUpdateWeightEntry({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListWeightEntriesQueryKey() });
        setEditEntry(null);
      },
      onError: (err: any) => {
        setEditError(err?.data?.error ?? "Erro ao salvar. Tente novamente.");
      },
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const openEdit = (entry: WeightEntry) => {
    setEditEntry(entry);
    setEditWeight(Number(entry.weightKg).toFixed(1));
    setEditNote(entry.note ?? "");
    setEditError("");
  };

  const submitEdit = () => {
    if (!editEntry) return;
    const kg = parseFloat(editWeight.replace(",", "."));
    if (isNaN(kg) || kg < 20 || kg > 500) {
      setEditError("Informe um peso válido entre 20 e 500 kg.");
      return;
    }
    setEditError("");
    updateMutation.mutate({
      entryId: editEntry.id,
      data: { weightKg: kg, note: editNote || undefined },
    });
  };

  const s = styles(colors);

  const sorted = [...(entries ?? [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const todayEntry = (entries ?? []).find((e) => e.date === todayISO()) ?? null;
  const alreadyLoggedToday = todayEntry !== null;

  const latest = sorted[sorted.length - 1];
  const first = sorted[0];
  const weightLost =
    first && latest
      ? Number(first.weightKg) - Number(latest.weightKg)
      : null;

  const trend =
    sorted.length >= 2
      ? Number(sorted[sorted.length - 1]!.weightKg) -
        Number(sorted[sorted.length - 2]!.weightKg)
      : null;

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{ paddingBottom: bottomInset + 100 }}
      >
        <View style={[s.pageHeader, { paddingTop: topInset + 16 }]}>
          <Text style={s.title}>Peso</Text>
          <View style={s.addBtnWrapper}>
            {alreadyLoggedToday ? (
              <View style={{ alignItems: "center", gap: 4 }}>
                <TouchableOpacity
                  style={[s.addBtn, { backgroundColor: colors.primary }]}
                  onPress={() => openEdit(todayEntry!)}
                  activeOpacity={0.8}
                >
                  <Feather name="edit-2" size={16} color="#fff" />
                </TouchableOpacity>
                <Text style={[s.alreadyLoggedLabel, { color: colors.mutedForeground }]}>
                  Editar hoje
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[s.addBtn, { backgroundColor: colors.primary }]}
                onPress={() => router.push("/log-weight")}
                activeOpacity={0.8}
              >
                <Feather name="plus" size={18} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={s.container}>
          <View style={[s.adviceCard, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
            <Feather name="info" size={16} color={colors.primary} />
            <Text style={[s.adviceText, { color: colors.foreground }]}>
              Pese-se uma vez por semana, ao acordar, em jejum, sempre no mesmo horário.
            </Text>
          </View>

          {isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon="trending-down"
              description="Nenhum peso registrado ainda"
              ctaLabel="Registrar agora"
              onPressCta={() => router.push("/log-weight")}
            />
          ) : (
            <>
              <Card style={s.heroStatCard} accent>
                <Text style={[s.heroStatLabel, { color: colors.mutedForeground }]}>Peso atual</Text>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
                  <Text style={[s.heroStatValue, { color: colors.foreground }]}>
                    {latest ? `${Number(latest.weightKg).toFixed(1)}` : "—"}
                  </Text>
                  <Text style={[s.heroStatUnit, { color: colors.mutedForeground }]}>kg</Text>
                </View>

                <View style={[s.heroDivider, { backgroundColor: colors.border }]} />

                <View style={s.heroSubRow}>
                  <View style={s.heroSubCol}>
                    <Text style={[s.heroSubValue, { color: colors.primary }]}>
                      {weightLost !== null
                        ? `${weightLost >= 0 ? "-" : "+"}${Math.abs(weightLost).toFixed(1)} kg`
                        : "—"}
                    </Text>
                    <Text style={[s.heroSubLabel, { color: colors.mutedForeground }]}>perdidos</Text>
                  </View>
                  <View style={s.heroSubDivider} />
                  <View style={s.heroSubCol}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                      {trend !== null && trend !== 0 && (
                        <Feather
                          name={trend < 0 ? "trending-down" : "trending-up"}
                          size={11}
                          color={trend < 0 ? colors.primary : "#EF4444"}
                        />
                      )}
                      <Text style={[s.heroSubValue, { color: trend !== null && trend < 0 ? colors.primary : trend !== null && trend > 0 ? "#EF4444" : colors.foreground }]}>
                        {trend !== null
                          ? `${trend > 0 ? "+" : ""}${trend.toFixed(1)} kg`
                          : "—"}
                      </Text>
                    </View>
                    <Text style={[s.heroSubLabel, { color: colors.mutedForeground }]}>última var.</Text>
                  </View>
                </View>
              </Card>

              {sorted.length > 0 && (
                <Card style={s.chartCard}>
                  <View style={s.chartHeader}>
                    <Text style={[s.chartTitle, { color: colors.foreground }]}>Evolução do peso</Text>
                    <Text style={[s.chartSub, { color: colors.mutedForeground }]}>
                      {sorted.length === 1 ? "1 registro" : `${sorted.length} registros`}
                    </Text>
                  </View>
                  <WeightChart data={sorted} goalWeight={null} />
                </Card>
              )}

              <Text style={s.sectionTitle}>Histórico</Text>
              {[...sorted].reverse().map((entry, idx) => {
                const prev = [...sorted].reverse()[idx + 1];
                const diff = prev
                  ? Number(entry.weightKg) - Number(prev.weightKg)
                  : null;
                const isToday = entry.date === todayISO();
                return (
                  <TouchableOpacity
                    key={entry.id}
                    style={[s.entryRow, { backgroundColor: colors.card, borderColor: isToday ? colors.primary : colors.border }]}
                    onPress={() => isToday && openEdit(entry)}
                    activeOpacity={isToday ? 0.7 : 1}
                  >
                    <View style={s.entryLeft}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={[s.entryWeight, { color: colors.foreground }]}>
                          {Number(entry.weightKg).toFixed(1)}{" "}
                          <Text style={[s.entryUnit, { color: colors.mutedForeground }]}>kg</Text>
                        </Text>
                        {isToday && (
                          <Feather name="edit-2" size={12} color={colors.primary} />
                        )}
                      </View>
                      <Text style={[s.entryDate, { color: colors.mutedForeground }]}>
                        {formatDate(entry.date)}
                      </Text>
                    </View>
                    <View style={s.entryRight}>
                      {diff !== null && (
                        <View
                          style={[
                            s.diffBadge,
                            {
                              backgroundColor:
                                diff < 0
                                  ? `${colors.primary}18`
                                  : diff > 0
                                  ? "#FEF2F2"
                                  : colors.muted,
                            },
                          ]}
                        >
                          <Feather
                            name={diff < 0 ? "arrow-down" : diff > 0 ? "arrow-up" : "minus"}
                            size={11}
                            color={
                              diff < 0
                                ? colors.primary
                                : diff > 0
                                ? "#EF4444"
                                : colors.mutedForeground
                            }
                          />
                          <Text
                            style={[
                              s.diffText,
                              {
                                color:
                                  diff < 0
                                    ? colors.primary
                                    : diff > 0
                                    ? "#EF4444"
                                    : colors.mutedForeground,
                              },
                            ]}
                          >
                            {Math.abs(diff).toFixed(1)} kg
                          </Text>
                        </View>
                      )}
                      {entry.note && (
                        <Text
                          style={[s.entryNote, { color: colors.mutedForeground }]}
                          numberOfLines={1}
                        >
                          {entry.note}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={editEntry !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditEntry(null)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setEditEntry(null)} />
        <KeyboardAwareScrollViewCompat
          contentContainerStyle={[s.sheetWrapper, { flexGrow: 1 }]}
          keyboardShouldPersistTaps="handled"
          bottomOffset={32}
        >
          <View style={[s.sheet, { backgroundColor: colors.card, paddingBottom: bottomInset + 20, maxHeight: SCREEN_H * 0.85 }]}>
            <View style={s.sheetHandle} />
            <Text style={[s.sheetTitle, { color: colors.foreground }]}>Corrigir peso de hoje</Text>
            <Text style={[s.sheetSub, { color: colors.mutedForeground }]}>
              Apenas o registro de hoje pode ser editado.
            </Text>

            <Text style={[s.inputLabel, { color: colors.foreground }]}>Peso (kg)</Text>
            <TextInput
              style={[
                s.input,
                {
                  backgroundColor: colors.background,
                  borderColor: editError ? "#EF4444" : colors.border,
                  color: colors.foreground,
                },
              ]}
              value={editWeight}
              onChangeText={(t) => { setEditWeight(t); setEditError(""); }}
              keyboardType="decimal-pad"
              placeholder="Ex: 78.5"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
            />

            <Text style={[s.inputLabel, { color: colors.foreground }]}>Observação (opcional)</Text>
            <TextInput
              style={[
                s.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Ex: após treino"
              placeholderTextColor={colors.mutedForeground}
            />

            {editError ? (
              <Text style={s.errorText}>{editError}</Text>
            ) : null}

            <View style={s.sheetActions}>
              <TouchableOpacity
                style={[s.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setEditEntry(null)}
                activeOpacity={0.7}
              >
                <Text style={[s.cancelBtnText, { color: colors.mutedForeground }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.saveBtn, { backgroundColor: colors.primary, opacity: updateMutation.isPending ? 0.6 : 1 }]}
                onPress={submitEdit}
                activeOpacity={0.8}
                disabled={updateMutation.isPending}
              >
                {updateMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={s.saveBtnText}>Salvar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAwareScrollViewCompat>
      </Modal>
    </>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    pageHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 16,
    },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },
    container: { paddingHorizontal: 20 },
    addBtnWrapper: {
      alignItems: "center",
      gap: 4,
    },
    addBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    alreadyLoggedLabel: {
      fontSize: 10,
      fontFamily: "Inter_500Medium",
      textAlign: "center",
    },
    adviceCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1,
      padding: 12,
      marginBottom: 20,
    },
    adviceText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", lineHeight: 17 },
    heroStatCard: { alignItems: "center", marginBottom: 20 },
    heroStatLabel: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 4 },
    heroStatValue: { fontSize: 40, fontFamily: "Inter_700Bold", lineHeight: 44 },
    heroStatUnit: { fontSize: 16, fontFamily: "Inter_500Medium" },
    heroDivider: { height: 1, width: "100%", marginVertical: 14 },
    heroSubRow: { flexDirection: "row", width: "100%" },
    heroSubCol: { flex: 1, alignItems: "center", gap: 2 },
    heroSubDivider: { width: 1, backgroundColor: "transparent" },
    heroSubValue: { fontSize: 15, fontFamily: "Inter_700Bold" },
    heroSubLabel: { fontSize: 10, fontFamily: "Inter_500Medium" },
    chartCard: { marginBottom: 24 },
    chartHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    chartTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    chartSub: { fontSize: 11, fontFamily: "Inter_400Regular" },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 10,
    },
    entryRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderRadius: 12,
      borderWidth: 1,
      padding: 14,
      marginBottom: 8,
    },
    entryLeft: { flex: 1 },
    entryRight: { alignItems: "flex-end", gap: 4 },
    entryWeight: { fontSize: 17, fontFamily: "Inter_700Bold" },
    entryUnit: { fontSize: 13, fontFamily: "Inter_400Regular" },
    entryDate: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
    diffBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    diffText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    entryNote: { fontSize: 11, fontFamily: "Inter_400Regular", maxWidth: 140 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
    },
    sheetWrapper: {
      justifyContent: "flex-end",
    },
    sheet: {
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
      paddingTop: 12,
      gap: 12,
    },
    sheetHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: "#D1D5DB",
      alignSelf: "center",
      marginBottom: 8,
    },
    sheetTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
    sheetSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: -4 },
    inputLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 4 },
    input: {
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      fontFamily: "Inter_400Regular",
    },
    errorText: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      color: "#EF4444",
      marginTop: -4,
    },
    sheetActions: {
      flexDirection: "row",
      gap: 12,
      marginTop: 8,
    },
    cancelBtn: {
      flex: 1,
      borderWidth: 1,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
    },
    cancelBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    saveBtn: {
      flex: 2,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    saveBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  });
}
