import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as _Image, type ImageProps } from "expo-image";
import {
  useListCheckIns,
  useListWaterEntries,
  useListExerciseEntries,
  useListCalorieEntries,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { MEAL_LABELS, type MealLabel, buildMealPhotoUri } from "@/utils/mealLabels";
import { useAuth } from "@/context/AuthContext";

const Image = _Image as unknown as React.FC<ImageProps>;

const MONTH_NAMES_PT = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateStr(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [yearStr, monthStr, dayStr] = dateStr.split("-") as [string, string, string];
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(`${yearStr}-${monthStr}-${dayStr}T00:00:00`);
  return !isNaN(d.getTime()) && d.getMonth() + 1 === month && d.getDate() === day;
}

export function formatDateLabel(dateStr: string): string {
  if (!isValidDateStr(dateStr)) return dateStr;
  const [yearStr, monthStr, dayStr] = dateStr.split("-") as [string, string, string];
  const month = Number(monthStr);
  const day = Number(dayStr);
  const year = Number(yearStr);
  const monthName = MONTH_NAMES_PT[month - 1] ?? "";
  return `${day} de ${monthName} de ${year}`;
}

function getTodayStr(): string {
  return new Date().toISOString().split("T")[0]!;
}

export default function DayLogScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { isSignedIn } = useAuth();

  const { date } = useLocalSearchParams<{ date: string }>();
  const rawDate = date ?? "";
  const dateIsValid = isValidDateStr(rawDate);
  const safeDate = dateIsValid ? rawDate : getTodayStr();
  const isToday = safeDate === getTodayStr();
  const queriesEnabled = dateIsValid && isSignedIn;

  const { data: checkIns, isLoading: checkInsLoading } = useListCheckIns(
    { startDate: safeDate, endDate: safeDate, limit: 1 },
    { query: { queryKey: ["day-log-checkin", safeDate], enabled: queriesEnabled } },
  );

  const { data: waterEntries, isLoading: waterLoading } = useListWaterEntries(
    { date: safeDate },
    { query: { queryKey: ["day-log-water", safeDate], enabled: queriesEnabled } },
  );

  const { data: exerciseEntries, isLoading: exerciseLoading } = useListExerciseEntries(
    { date: safeDate },
    { query: { queryKey: ["day-log-exercise", safeDate], enabled: queriesEnabled } },
  );

  const { data: calorieEntries, isLoading: calorieLoading } = useListCalorieEntries(
    { dateFrom: safeDate, dateTo: safeDate },
    { query: { queryKey: ["day-log-calories", safeDate], enabled: queriesEnabled } },
  );

  const isLoading = checkInsLoading || waterLoading || exerciseLoading || calorieLoading;

  const checkIn = checkIns?.[0];
  const totalWaterMl = (waterEntries ?? []).reduce((sum, e) => sum + e.amountMl, 0);
  const s = styles(colors);

  if (!dateIsValid) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={[s.header, { paddingTop: topInset + 8 }]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={s.backBtn}
            activeOpacity={0.7}
          >
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: colors.foreground }]}>
            Data inválida
          </Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={s.centered}>
          <Feather name="alert-circle" size={40} color={colors.mutedForeground} />
          <Text style={[s.errorText, { color: colors.mutedForeground }]}>
            A data informada não é válida.
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[s.actionBtn, { borderColor: colors.primary, marginTop: 16 }]}
            activeOpacity={0.7}
          >
            <Text style={[s.actionBtnText, { color: colors.primary }]}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[s.header, { paddingTop: topInset + 8 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={s.backBtn}
          activeOpacity={0.7}
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: colors.foreground }]}>
          {formatDateLabel(safeDate)}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {isLoading ? (
        <View style={s.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[s.content, { paddingBottom: bottomInset + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Check-in card */}
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.cardHeader}>
              <Feather name="clipboard" size={16} color={colors.primary} />
              <Text style={[s.cardTitle, { color: colors.foreground }]}>Nota do dia</Text>
              {isToday && (
                <TouchableOpacity
                  style={[s.actionBtn, { borderColor: colors.primary }]}
                  onPress={() => router.push("/log-checkin")}
                  activeOpacity={0.7}
                >
                  <Feather
                    name={checkIn ? "edit-2" : "plus"}
                    size={12}
                    color={colors.primary}
                  />
                  <Text style={[s.actionBtnText, { color: colors.primary }]}>
                    {checkIn ? "Editar" : "Adicionar"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {checkIn ? (
              <Text style={[s.bodyText, { color: colors.foreground }]}>
                {checkIn.note ?? "Sem anotação."}
              </Text>
            ) : (
              <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
                Nenhum check-in registrado neste dia.
              </Text>
            )}
          </View>

          {/* Water card */}
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.cardHeader}>
              <Feather name="droplet" size={16} color={colors.primary} />
              <Text style={[s.cardTitle, { color: colors.foreground }]}>Hidratação</Text>
              {isToday && (
                <TouchableOpacity
                  style={[s.actionBtn, { borderColor: colors.primary }]}
                  onPress={() => router.push("/log-water")}
                  activeOpacity={0.7}
                >
                  <Feather name="plus" size={12} color={colors.primary} />
                  <Text style={[s.actionBtnText, { color: colors.primary }]}>
                    Adicionar
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {(waterEntries ?? []).length > 0 ? (
              <>
                <Text style={[s.totalLabel, { color: colors.primary }]}>
                  {totalWaterMl} ml no total
                </Text>
                <View style={s.entryList}>
                  {waterEntries!.map((entry) => (
                    <View key={entry.id} style={[s.entryRow, { borderColor: colors.border }]}>
                      <Feather name="droplet" size={12} color={colors.mutedForeground} />
                      <Text style={[s.entryText, { color: colors.foreground }]}>
                        {entry.amountMl} ml
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
                Nenhum registro de água neste dia.
              </Text>
            )}
          </View>

          {/* Exercise card */}
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.cardHeader}>
              <Feather name="activity" size={16} color={colors.primary} />
              <Text style={[s.cardTitle, { color: colors.foreground }]}>Exercícios</Text>
              {isToday && (
                <TouchableOpacity
                  style={[s.actionBtn, { borderColor: colors.primary }]}
                  onPress={() => router.push("/log-exercise")}
                  activeOpacity={0.7}
                >
                  <Feather name="plus" size={12} color={colors.primary} />
                  <Text style={[s.actionBtnText, { color: colors.primary }]}>
                    Adicionar
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {(exerciseEntries ?? []).length > 0 ? (
              <View style={s.entryList}>
                {exerciseEntries!.map((entry) => (
                  <View key={entry.id} style={[s.exerciseEntry, { borderColor: colors.border, backgroundColor: colors.muted }]}>
                    <Text style={[s.exerciseDescription, { color: colors.foreground }]}>
                      {entry.description}
                    </Text>
                    <View style={s.exerciseMeta}>
                      {entry.durationMin != null && (
                        <View style={s.metaItem}>
                          <Feather name="clock" size={11} color={colors.mutedForeground} />
                          <Text style={[s.metaText, { color: colors.mutedForeground }]}>
                            {entry.durationMin} min
                          </Text>
                        </View>
                      )}
                      {entry.calorieEstimate != null && (
                        <View style={s.metaItem}>
                          <Feather name="zap" size={11} color={colors.mutedForeground} />
                          <Text style={[s.metaText, { color: colors.mutedForeground }]}>
                            {entry.calorieEstimate} kcal
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
                Nenhum exercício registrado neste dia.
              </Text>
            )}
          </View>

          {/* Meals card */}
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.cardHeader}>
              <Feather name="coffee" size={16} color={colors.primary} />
              <Text style={[s.cardTitle, { color: colors.foreground }]}>Refeições</Text>
            </View>
            {(calorieEntries ?? []).length > 0 ? (
              <View style={s.entryList}>
                {calorieEntries!.map((entry) => {
                  const ml = (entry.mealLabel ?? "other") as MealLabel;
                  const cfg = MEAL_LABELS[ml] ?? MEAL_LABELS.other;
                  const imgUri = buildMealPhotoUri(entry.photoUrl);
                  return (
                    <View
                      key={entry.id}
                      style={[s.mealEntry, { borderColor: colors.border, backgroundColor: colors.muted }]}
                    >
                      {imgUri && (
                        <Image source={{ uri: imgUri }} style={s.mealThumb} contentFit="cover" />
                      )}
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={[s.mealBadge, { backgroundColor: `${cfg.color}18` }]}>
                          <Feather name={cfg.icon as any} size={10} color={cfg.color} />
                          <Text style={[s.mealBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                        </View>
                        <Text style={[s.exerciseDescription, { color: colors.foreground }]}>
                          {entry.calories} kcal
                        </Text>
                        {entry.aiDescription ? (
                          <Text
                            style={[s.metaText, { color: colors.mutedForeground }]}
                            numberOfLines={2}
                          >
                            {entry.aiDescription}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
                Nenhuma refeição registrada neste dia.
              </Text>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    headerTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      flex: 1,
      textAlign: "center",
    },
    backBtn: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 8,
    },
    centered: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    content: {
      padding: 16,
      gap: 16,
    },
    card: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 16,
      gap: 10,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    cardTitle: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      flex: 1,
    },
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    actionBtnText: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
    },
    bodyText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      lineHeight: 20,
    },
    emptyText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      fontStyle: "italic",
    },
    totalLabel: {
      fontSize: 20,
      fontFamily: "Inter_700Bold",
    },
    entryList: {
      gap: 6,
    },
    entryRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    entryText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
    },
    exerciseEntry: {
      borderRadius: 10,
      borderWidth: 1,
      padding: 12,
      gap: 6,
    },
    exerciseDescription: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      lineHeight: 19,
    },
    exerciseMeta: {
      flexDirection: "row",
      gap: 12,
      flexWrap: "wrap",
    },
    metaItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    metaText: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    errorText: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      marginTop: 12,
      paddingHorizontal: 32,
    },
    mealEntry: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderRadius: 10,
      borderWidth: 1,
      padding: 10,
    },
    mealThumb: {
      width: 48,
      height: 48,
      borderRadius: 8,
    },
    mealBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      alignSelf: "flex-start",
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
    },
    mealBadgeText: {
      fontSize: 10,
      fontFamily: "Inter_600SemiBold",
    },
  });
}
