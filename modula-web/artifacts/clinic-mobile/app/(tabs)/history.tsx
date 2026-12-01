import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
  Modal,
  Pressable,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Alert,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { Image as _Image, type ImageProps } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import {
  useGetMe,
  useListCheckIns,
  useListWaterEntries,
  useListExerciseEntries,
  useListCalorieEntries,
  useCreateWaterEntry,
  useCreateCalorieEntry,
  useDeleteCalorieEntry,
  useAnalyzeMeal,
  useGeneratePatientSummary,
  useListPatientAiSummaries,
  useListSabotageNotes,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import type { CheckIn, ExerciseEntry, CalorieEntry } from "@workspace/api-client-react";
import { CalendarGrid } from "@/components/CalendarGrid";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { Card } from "@/components/Card";
import { StatPill } from "@/components/StatPill";
import { EmptyState } from "@/components/EmptyState";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { MEAL_LABELS, type MealLabel } from "@/utils/mealLabels";
import { isoToDisplayDate as formatDateStr } from "@/utils/dateFormat";

const Image = _Image as unknown as React.FC<ImageProps>;

const SCREEN_W = Dimensions.get("window").width;

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const WATER_GOAL_ML = 2000;

function buildPhotoUri(path: string | null | undefined): string | null {
  if (!path) return null;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) return null;
  return `https://${domain}/api/storage${path}`;
}

function padISO(n: number) {
  return String(n).padStart(2, "0");
}

function lastDayOfMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function formatWaterMl(ml: number): string {
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(1).replace(".", ",")} L`;
  }
  return `${ml} ml`;
}

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: me } = useGetMe();
  const patientId = me?.patientId ?? null;

  const [refreshing, setRefreshing] = useState(false);
  const [lightboxUri, setLightboxUri] = useState<string | null>(null);

  // Date-centric selection: any day with any activity can be opened
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // AI monthly summary state
  const [aiSummaryText, setAiSummaryText] = useState<string | null>(null);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);
  const generateSummary = useGeneratePatientSummary();

  // Inline water quick-add state (shown in day detail sheet for today)
  const [showWaterPicker, setShowWaterPicker] = useState(false);
  const [waterCustomAmount, setWaterCustomAmount] = useState("");
  const [waterSaving, setWaterSaving] = useState(false);
  const [waterCooldown, setWaterCooldown] = useState(false);
  const [waterError, setWaterError] = useState<string | null>(null);
  const waterCooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persists the water picker state across close/reopen for the same day
  const lastWaterStateRef = useRef<{
    date: string;
    amount: string;
    pickerOpen: boolean;
  } | null>(null);

  const createWaterEntry = useCreateWaterEntry();

  // Meal registration modal state
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [mealLabel, setMealLabel] = useState<MealLabel>("lunch");
  const [mealPhotoUri, setMealPhotoUri] = useState<string | null>(null);
  const [mealPhotoPath, setMealPhotoPath] = useState<string | null>(null);
  const [mealUploading, setMealUploading] = useState(false);
  const [mealAnalyzing, setMealAnalyzing] = useState(false);
  const [mealAiEstimate, setMealAiEstimate] = useState<number | null>(null);
  const [mealAiDescription, setMealAiDescription] = useState("");
  const [mealAiProteinG, setMealAiProteinG] = useState<number | null>(null);
  const [mealAiCarbG, setMealAiCarbG] = useState<number | null>(null);
  const [mealAiFatG, setMealAiFatG] = useState<number | null>(null);
  const [mealCalInput, setMealCalInput] = useState("");
  const [mealSaving, setMealSaving] = useState(false);
  const [mealTargetDate, setMealTargetDate] = useState<string | null>(null);

  const analyzeMealPhoto = useAnalyzeMeal();
  const createMeal = useCreateCalorieEntry();
  const deleteMeal = useDeleteCalorieEntry();

  const todayNow = new Date();
  const todayDateStr = `${todayNow.getFullYear()}-${padISO(todayNow.getMonth() + 1)}-${padISO(todayNow.getDate())}`;
  const [selectedYear, setSelectedYear] = useState(todayNow.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(todayNow.getMonth());

  const isCurrentMonth =
    selectedYear === todayNow.getFullYear() &&
    selectedMonth === todayNow.getMonth();

  const startDate = `${selectedYear}-${padISO(selectedMonth + 1)}-01`;
  const endDate = `${selectedYear}-${padISO(selectedMonth + 1)}-${padISO(lastDayOfMonth(selectedYear, selectedMonth))}`;

  const { data: checkIns, isLoading: checkInsLoading } = useListCheckIns({
    startDate,
    endDate,
    limit: 60,
  });

  const { data: waterEntries, isLoading: waterLoading } = useListWaterEntries({
    dateFrom: startDate,
    dateTo: endDate,
  });

  const { data: exerciseEntries, isLoading: exerciseLoading } = useListExerciseEntries({
    dateFrom: startDate,
    dateTo: endDate,
  });

  const { data: calorieEntries, isLoading: caloriesLoading, refetch: refetchCalories } = useListCalorieEntries(
    { patientId: patientId ?? 0, dateFrom: startDate, dateTo: endDate },
    { query: { enabled: patientId != null, queryKey: ["calorie-entries-history", patientId, startDate, endDate] } }
  );

  const { data: savedAiSummaries } = useListPatientAiSummaries(patientId ?? 0, {
    query: { queryKey: ["patient-ai-summaries", patientId], enabled: patientId != null },
  });

  // Today's note highlight card — independent of the month being viewed
  const { data: todayCheckInsData } = useListCheckIns(
    { startDate: todayDateStr, endDate: todayDateStr, limit: 1 },
    { query: { queryKey: ["checkin-today", todayDateStr] } }
  );
  const todayCheckIn = todayCheckInsData?.[0] ?? null;

  const { data: todaySabotageNotesData } = useListSabotageNotes(
    { limit: 50 },
    { query: { queryKey: ["sabotage-notes-today", todayDateStr] } }
  );
  const todaySabotageNote = todaySabotageNotesData?.find((n) => n.date === todayDateStr) ?? null;

  const hasTodayNote = !!(todayCheckIn?.note?.trim() || todaySabotageNote);

  const monthAiSummary = useMemo(() => {
    if (!savedAiSummaries) return null;
    return (
      savedAiSummaries.find((s) => s.startDate === startDate && s.endDate === endDate) ?? null
    );
  }, [savedAiSummaries, startDate, endDate]);

  useEffect(() => {
    setAiSummaryText(null);
    setAiSummaryError(null);
  }, [selectedYear, selectedMonth]);

  const displayedAiSummary = aiSummaryText ?? monthAiSummary?.summaryText ?? null;

  const handleGenerateAiSummary = useCallback(async () => {
    if (patientId == null || generateSummary.isPending) return;
    setAiSummaryError(null);
    try {
      const result = await generateSummary.mutateAsync({
        data: { patientId, startDate, endDate, saveSummary: true },
      });
      setAiSummaryText(result.summary);
      await queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId, "ai-summaries"] });
    } catch {
      setAiSummaryError("Não foi possível gerar o resumo. Tente novamente.");
    }
  }, [patientId, startDate, endDate, generateSummary, queryClient]);

  const isLoading = checkInsLoading || waterLoading || exerciseLoading || caloriesLoading;

  const checkInMap = useMemo(() => {
    const map = new Map<string, CheckIn>();
    checkIns?.forEach((c) => map.set(c.date.split("T")[0], c));
    return map;
  }, [checkIns]);

  const waterByDate = useMemo(() => {
    const map = new Map<string, number>();
    waterEntries?.forEach((e) => {
      const d = e.date.split("T")[0];
      map.set(d, (map.get(d) ?? 0) + e.amountMl);
    });
    return map;
  }, [waterEntries]);

  const exerciseByDate = useMemo(() => {
    const map = new Map<string, ExerciseEntry[]>();
    exerciseEntries?.forEach((e) => {
      const d = e.date.split("T")[0];
      const arr = map.get(d) ?? [];
      arr.push(e);
      map.set(d, arr);
    });
    return map;
  }, [exerciseEntries]);

  const calorieByDate = useMemo(() => {
    const map = new Map<string, CalorieEntry[]>();
    calorieEntries?.forEach((e) => {
      const d = e.date.split("T")[0];
      const arr = map.get(d) ?? [];
      arr.push(e);
      map.set(d, arr);
    });
    return map;
  }, [calorieEntries]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const closeSheet = useCallback(() => {
    // Save water picker state before resetting so it can be restored if the
    // user re-opens the same day's sheet without having submitted anything yet.
    if (selectedDate && (showWaterPicker || waterCustomAmount)) {
      lastWaterStateRef.current = {
        date: selectedDate,
        amount: waterCustomAmount,
        pickerOpen: showWaterPicker,
      };
    } else {
      lastWaterStateRef.current = null;
    }
    setSelectedDate(null);
    setShowWaterPicker(false);
    setWaterCustomAmount("");
    setWaterError(null);
    if (waterCooldownTimer.current) clearTimeout(waterCooldownTimer.current);
    setWaterCooldown(false);
  }, [selectedDate, showWaterPicker, waterCustomAmount]);

  // Restore saved water picker state when the same date is re-opened
  useEffect(() => {
    if (!selectedDate) return;
    const saved = lastWaterStateRef.current;
    if (saved && saved.date === selectedDate && (saved.pickerOpen || saved.amount)) {
      setShowWaterPicker(saved.pickerOpen);
      setWaterCustomAmount(saved.amount);
      lastWaterStateRef.current = null;
    } else if (saved && saved.date !== selectedDate) {
      // User opened a different date — discard the stale saved state
      lastWaterStateRef.current = null;
    }
  }, [selectedDate]);

  const WATER_QUICK_AMOUNTS = [150, 200, 350, 500];

  const handleAddWater = useCallback(async (ml: number) => {
    if (waterSaving || waterCooldown || !selectedDate) return;
    setWaterSaving(true);
    setWaterError(null);
    try {
      await createWaterEntry.mutateAsync({ data: { date: selectedDate, amountMl: ml } });
      await queryClient.invalidateQueries({ queryKey: ["/api/water-entries"] });
      await queryClient.invalidateQueries({ queryKey: ["xp-summary"] });
      setWaterCustomAmount("");
      setShowWaterPicker(false);
      setWaterCooldown(true);
      if (waterCooldownTimer.current) clearTimeout(waterCooldownTimer.current);
      waterCooldownTimer.current = setTimeout(() => setWaterCooldown(false), 1000);
    } catch {
      setWaterError("Não foi possível registrar. Tente novamente.");
    } finally {
      setWaterSaving(false);
    }
  }, [waterSaving, waterCooldown, selectedDate, createWaterEntry, queryClient]);

  const handleAddWaterCustom = useCallback(async () => {
    const ml = parseInt(waterCustomAmount.replace(/\D/g, ""), 10);
    if (isNaN(ml) || ml < 1 || ml > 5000) return;
    await handleAddWater(ml);
  }, [waterCustomAmount, handleAddWater]);

  function resetMealForm() {
    setMealLabel("lunch");
    setMealPhotoUri(null);
    setMealPhotoPath(null);
    setMealAiEstimate(null);
    setMealAiDescription("");
    setMealAiProteinG(null);
    setMealAiCarbG(null);
    setMealAiFatG(null);
    setMealCalInput("");
  }

  function openMealModal(date: string) {
    resetMealForm();
    setMealTargetDate(date);
    setMealModalOpen(true);
  }

  async function processMealAsset(asset: ImagePicker.ImagePickerAsset) {
    setMealPhotoUri(asset.uri);
    setMealUploading(true);
    try {
      const path = await uploadPhoto(asset);
      setMealPhotoPath(path);
      setMealUploading(false);
      setMealAnalyzing(true);
      try {
        const res = await analyzeMealPhoto.mutateAsync({ data: { foodPhotoUrl: path } });
        if (res.estimate != null) {
          setMealAiEstimate(res.estimate);
          setMealCalInput(String(res.estimate));
        }
        if (res.text) setMealAiDescription(res.text);
        setMealAiProteinG(res.proteinG ?? null);
        setMealAiCarbG(res.carbG ?? null);
        setMealAiFatG(res.fatG ?? null);
      } catch {}
    } catch {
      Alert.alert("Erro", "Não foi possível enviar a foto.");
      setMealPhotoUri(null);
    } finally {
      setMealUploading(false);
      setMealAnalyzing(false);
    }
  }

  async function handleMealPickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso às fotos.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    await processMealAsset(result.assets[0]);
  }

  async function handleMealTakePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso à câmera.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    await processMealAsset(result.assets[0]);
  }

  async function handleSaveMeal() {
    if (!patientId || !mealTargetDate) return;
    const cal = Number(mealCalInput);
    if (!mealCalInput || isNaN(cal) || cal <= 0) {
      Alert.alert("Atenção", "Informe as calorias da refeição.");
      return;
    }
    setMealSaving(true);
    try {
      await createMeal.mutateAsync({
        data: {
          patientId,
          date: mealTargetDate,
          mealLabel,
          photoUrl: mealPhotoPath ?? undefined,
          calories: cal,
          aiDescription: mealAiDescription || undefined,
          proteinG: mealAiProteinG ?? undefined,
          carbG: mealAiCarbG ?? undefined,
          fatG: mealAiFatG ?? undefined,
        },
      });
      await refetchCalories();
      setMealModalOpen(false);
      resetMealForm();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Erro", "Não foi possível salvar a refeição.");
    } finally {
      setMealSaving(false);
    }
  }

  async function handleDeleteMeal(id: number) {
    Alert.alert("Excluir refeição", "Deseja remover este registro?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteMeal.mutateAsync({ id });
            await refetchCalories();
          } catch {
            Alert.alert("Erro", "Não foi possível excluir a refeição.");
          }
        },
      },
    ]);
  }

  const calendarTranslateX = useSharedValue(0);
  const SWIPE_THRESHOLD = 60;

  const animatedCalendarStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: calendarTranslateX.value }],
  }));

  const slideTransition = useCallback(
    (direction: "left" | "right", changeFn: () => void) => {
      const exitTo = direction === "left" ? -SCREEN_W : SCREEN_W;
      const enterFrom = direction === "left" ? SCREEN_W : -SCREEN_W;
      calendarTranslateX.value = withTiming(exitTo, { duration: 180 }, () => {
        calendarTranslateX.value = enterFrom;
        runOnJS(changeFn)();
        calendarTranslateX.value = withTiming(0, { duration: 180 });
      });
    },
    [calendarTranslateX],
  );

  const goToPrevMonth = useCallback(() => {
    slideTransition("right", () => {
      if (selectedMonth === 0) {
        setSelectedYear((y) => y - 1);
        setSelectedMonth(11);
      } else {
        setSelectedMonth((m) => m - 1);
      }
    });
  }, [selectedMonth, slideTransition]);

  const goToNextMonth = useCallback(() => {
    if (isCurrentMonth) return;
    slideTransition("left", () => {
      if (selectedMonth === 11) {
        setSelectedYear((y) => y + 1);
        setSelectedMonth(0);
      } else {
        setSelectedMonth((m) => m + 1);
      }
    });
  }, [selectedMonth, isCurrentMonth, slideTransition]);

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .onEnd((e) => {
          if (e.translationX < -SWIPE_THRESHOLD) {
            runOnJS(goToPrevMonth)();
          } else if (e.translationX > SWIPE_THRESHOLD) {
            if (!isCurrentMonth) runOnJS(goToNextMonth)();
          }
        }),
    [goToPrevMonth, goToNextMonth, isCurrentMonth],
  );

  // Monthly aggregate stats
  const totalFoodCal = checkIns?.reduce((sum, c) => sum + (c.foodCalorieEstimate ?? 0), 0) ?? 0;
  const totalBurnCal = checkIns?.reduce((sum, c) => sum + (c.exerciseCalorieEstimate ?? 0), 0) ?? 0;
  const hasAiData = totalFoodCal > 0 || totalBurnCal > 0;
  const totalCheckInDays = checkIns?.length ?? 0;

  const perfectDays = useMemo(() => {
    let count = 0;
    checkIns?.forEach((c) => {
      const d = c.date.split("T")[0];
      const waterOk = (waterByDate.get(d) ?? 0) >= WATER_GOAL_ML;
      const exerciseOk = (exerciseByDate.get(d) ?? []).length > 0;
      const ateWellOk = c.ateWell ?? false;
      if (waterOk && exerciseOk && ateWellOk) count++;
    });
    return count;
  }, [checkIns, waterByDate, exerciseByDate]);

  const totalWaterMl = useMemo(() => {
    let total = 0;
    waterByDate.forEach((ml) => { total += ml; });
    return total;
  }, [waterByDate]);

  const totalExerciseSessions = useMemo(() => {
    let total = 0;
    exerciseByDate.forEach((arr) => { total += arr.length; });
    return total;
  }, [exerciseByDate]);

  const photoCount = checkIns?.filter((c) => c.photoUrl || c.foodPhotoUrl || c.exercisePhotoUrl).length ?? 0;

  const totalMealCount = useMemo(() => {
    let total = 0;
    calorieByDate.forEach((arr) => { total += arr.length; });
    return total;
  }, [calorieByDate]);

  const hasAnyData =
    totalCheckInDays > 0 || totalWaterMl > 0 || totalExerciseSessions > 0 || totalMealCount > 0;

  // Number of distinct days with any activity (for empty-state)
  const activeDayCount = useMemo(() => {
    const days = new Set<string>();
    checkIns?.forEach((c) => days.add(c.date.split("T")[0]));
    waterByDate.forEach((_, d) => days.add(d));
    exerciseByDate.forEach((_, d) => days.add(d));
    calorieByDate.forEach((_, d) => days.add(d));
    return days.size;
  }, [checkIns, waterByDate, exerciseByDate, calorieByDate]);

  const s = styles(colors);
  const monthLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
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
        {/* Page header */}
        <View style={[s.pageHeader, { paddingTop: topInset + 16 }]}>
          <Text style={s.title}>Diário</Text>
        </View>

        {/* Today's note highlight card */}
        <TouchableOpacity
          style={[s.todayNoteCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => router.push("/log-checkin")}
          activeOpacity={0.8}
          testID="today-note-card"
        >
          <View style={s.todayNoteHeader}>
            <View style={[s.todayNoteIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="edit-3" size={16} color={colors.primary} />
            </View>
            <Text style={[s.todayNoteTitle, { color: colors.foreground }]}>
              Nota do dia
            </Text>
            <View style={[s.todayNoteBtn, { backgroundColor: colors.primary }]}>
              <Feather name={hasTodayNote ? "edit-2" : "plus"} size={12} color="#fff" />
              <Text style={s.todayNoteBtnText}>{hasTodayNote ? "Editar" : "Escrever"}</Text>
            </View>
          </View>

          {hasTodayNote ? (
            <>
              {todaySabotageNote && (
                <View style={[s.todayNoteBadge, { backgroundColor: colors.secondary }]}>
                  <Text style={[s.todayNoteBadgeText, { color: colors.primary }]}>
                    {todaySabotageNote.reason}
                  </Text>
                </View>
              )}
              {todayCheckIn?.note?.trim() ? (
                <Text
                  style={[s.todayNotePreview, { color: colors.mutedForeground }]}
                  numberOfLines={2}
                >
                  {todayCheckIn.note.trim()}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={[s.todayNotePrompt, { color: colors.mutedForeground }]}>
              Como você está se sentindo hoje? Registre sentimentos, dificuldades, compulsão,
              estresse ou um treino que não rolou.
            </Text>
          )}
        </TouchableOpacity>

        {/* Summary card */}
        {hasAnyData && (
          <Card style={s.summaryCard}>
            <Text style={[s.summaryTitle, { color: colors.foreground }]}>Resumo do mês</Text>

            <View style={s.statsRow}>
              {totalCheckInDays > 0 && (
                <StatPill icon="calendar" label="Check-ins" value={String(totalCheckInDays)} color={colors.primary} bg={colors.secondary} />
              )}
              <StatPill icon="star" label="Dias perfeitos" value={String(perfectDays)} color="#F59E0B" bg="#FEF3C7" />
              {totalExerciseSessions > 0 && (
                <StatPill icon="activity" label="Exercícios" value={String(totalExerciseSessions)} color="#10B981" bg="#D1FAE5" />
              )}
            </View>

            {(totalWaterMl > 0 || photoCount > 0) && (
              <View style={s.statsRow}>
                {totalWaterMl > 0 && (
                  <StatPill icon="droplet" label="Água ingerida" value={formatWaterMl(totalWaterMl)} color="#3B82F6" bg="#DBEAFE" />
                )}
                {photoCount > 0 && (
                  <StatPill icon="camera" label="Com fotos" value={String(photoCount)} color="#8B5CF6" bg="#EDE9FE" />
                )}
              </View>
            )}

            {hasAiData && (
              <>
                <View style={[s.dividerLine, { backgroundColor: colors.border }]} />
                <View style={s.summaryRow}>
                  <View style={s.summaryItem}>
                    <View style={[s.summaryIcon, { backgroundColor: colors.secondary }]}>
                      <Feather name="pie-chart" size={16} color={colors.primary} />
                    </View>
                    <Text style={[s.summaryValue, { color: colors.foreground }]}>{totalFoodCal.toLocaleString("pt-BR")}</Text>
                    <Text style={[s.summaryLabel, { color: colors.mutedForeground }]}>kcal consumidas</Text>
                  </View>
                  <View style={[s.summaryDivider, { backgroundColor: colors.border }]} />
                  <View style={s.summaryItem}>
                    <View style={[s.summaryIcon, { backgroundColor: colors.secondary }]}>
                      <Feather name="zap" size={16} color={colors.primary} />
                    </View>
                    <Text style={[s.summaryValue, { color: colors.foreground }]}>{totalBurnCal.toLocaleString("pt-BR")}</Text>
                    <Text style={[s.summaryLabel, { color: colors.mutedForeground }]}>kcal gastas</Text>
                  </View>
                  {totalFoodCal > 0 && totalBurnCal > 0 && (
                    <>
                      <View style={[s.summaryDivider, { backgroundColor: colors.border }]} />
                      <View style={s.summaryItem}>
                        <View style={[s.summaryIcon, { backgroundColor: colors.secondary }]}>
                          <Feather name="trending-down" size={16} color={colors.primary} />
                        </View>
                        <Text style={[s.summaryValue, { color: colors.foreground }]}>
                          {Math.max(0, totalFoodCal - totalBurnCal).toLocaleString("pt-BR")}
                        </Text>
                        <Text style={[s.summaryLabel, { color: colors.mutedForeground }]}>saldo líquido</Text>
                      </View>
                    </>
                  )}
                </View>
              </>
            )}
          </Card>
        )}

        {/* AI monthly summary card */}
        {patientId != null && (
          <Card style={s.aiSummaryCard}>
            <View style={s.aiSummaryHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Feather name="cpu" size={16} color={colors.primary} />
                <Text style={[s.summaryTitle, { color: colors.foreground }]}>Resumo da IA do mês</Text>
              </View>
              <TouchableOpacity
                style={[s.actionBtn, { borderColor: colors.primary }, generateSummary.isPending && { opacity: 0.5 }]}
                onPress={handleGenerateAiSummary}
                disabled={generateSummary.isPending}
                activeOpacity={0.7}
              >
                {generateSummary.isPending ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <Feather name={displayedAiSummary ? "refresh-cw" : "zap"} size={12} color={colors.primary} />
                    <Text style={[s.actionBtnText, { color: colors.primary }]}>
                      {displayedAiSummary ? "Atualizar" : "Gerar"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {aiSummaryError && (
              <Text style={[s.aiSummaryError, { color: "#ef4444" }]}>{aiSummaryError}</Text>
            )}

            {displayedAiSummary ? (
              <Text style={[s.aiSummaryText, { color: colors.foreground }]}>{displayedAiSummary}</Text>
            ) : !generateSummary.isPending ? (
              <Text style={[s.aiSummaryEmpty, { color: colors.mutedForeground }]}>
                Gere um resumo com base nas suas notas e check-ins do mês. Você e seu profissional de saúde podem visualizá-lo.
              </Text>
            ) : null}
          </Card>
        )}

        {/* Calendar card */}
        <GestureDetector gesture={swipeGesture}>
          <Card style={s.calendarCard}>
            {/* Month navigation header */}
            <View style={s.monthHeader}>
              <TouchableOpacity onPress={goToPrevMonth} style={s.navBtn} activeOpacity={0.7}>
                <Feather name="chevron-left" size={20} color={colors.foreground} />
              </TouchableOpacity>
              <Text style={[s.monthLabel, { color: colors.foreground }]}>{monthLabel}</Text>
              <TouchableOpacity
                onPress={goToNextMonth}
                style={[s.navBtn, isCurrentMonth && { opacity: 0.3 }]}
                activeOpacity={isCurrentMonth ? 1 : 0.7}
                disabled={isCurrentMonth}
              >
                <Feather name="chevron-right" size={20} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            {isLoading ? (
              <View style={s.loadingContainer}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <Animated.View style={[s.calendarAnimatedWrap, animatedCalendarStyle]}>
                <CalendarGrid
                  year={selectedYear}
                  month={selectedMonth}
                  checkInMap={checkInMap}
                  onDayPress={setSelectedDate}
                  buildPhotoUri={buildPhotoUri}
                  colors={colors}
                  isCurrentMonth={isCurrentMonth}
                  containerWidth={SCREEN_W - 40 - 32}
                  waterByDate={waterByDate}
                  exerciseByDate={exerciseByDate}
                />
                {activeDayCount === 0 && (
                  <EmptyState
                    icon="calendar"
                    description={`Nenhum registro em ${MONTH_NAMES[selectedMonth].toLowerCase()}`}
                    size="tight"
                  />
                )}
              </Animated.View>
            )}
          </Card>
        </GestureDetector>
      </ScrollView>

      {/* Day detail bottom sheet — date-centric, built from all three sources */}
      <Modal
        visible={!!selectedDate}
        transparent
        animationType="slide"
        onRequestClose={closeSheet}
        statusBarTranslucent
      >
        <View style={s.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} />
          {selectedDate && (() => {
            const checkIn = checkInMap.get(selectedDate);
            const dayWaterMl = waterByDate.get(selectedDate) ?? 0;
            const dayExercises = exerciseByDate.get(selectedDate) ?? [];
            const dayMeals = calorieByDate.get(selectedDate) ?? [];
            const waterGoalMet = dayWaterMl >= WATER_GOAL_ML;
            const hasExercise = dayExercises.length > 0;

            const dayPhotoUri = checkIn ? buildPhotoUri(checkIn.photoUrl) : null;
            const foodUri = checkIn ? buildPhotoUri(checkIn.foodPhotoUrl) : null;
            const exercisePhotoUri = checkIn ? buildPhotoUri(checkIn.exercisePhotoUrl) : null;
            const thumbSize = (SCREEN_W - 40 - 20 - 28) / 2;

            return (
              <KeyboardAvoidingView
                behavior="padding"
                enabled={Platform.OS === "ios"}
              >
                <View style={[s.sheet, { backgroundColor: colors.card }]}>
                {/* Handle */}
                <View style={[s.handle, { backgroundColor: colors.border }]} />

                {/* Date title */}
                <View style={s.sheetHeader}>
                  <Text style={[s.sheetDate, { color: colors.foreground }]}>
                    {formatDateStr(selectedDate)}
                  </Text>
                  {(checkIn?.xpEarned ?? 0) > 0 && (
                    <Text style={[s.xpBadge, { color: colors.xp }]}>
                      +{checkIn!.xpEarned} XP
                    </Text>
                  )}
                  <TouchableOpacity onPress={closeSheet} style={s.sheetClose}>
                    <Feather name="x" size={18} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>

                {/* Scrollable body */}
                <KeyboardAwareScrollViewCompat
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: bottomInset + 16 }}
                  keyboardShouldPersistTaps="handled"
                  bottomOffset={96}
                >
                  {/* Goal chips — sourced from real tables */}
                  <View style={s.goalsRow}>
                    <GoalChip
                      done={hasExercise}
                      label={hasExercise ? `${dayExercises.length} exercício${dayExercises.length > 1 ? "s" : ""}` : "Exercício"}
                      icon="activity"
                      colors={colors}
                    />
                    <GoalChip
                      done={waterGoalMet}
                      label={dayWaterMl > 0 ? formatWaterMl(dayWaterMl) : "Água"}
                      icon="droplet"
                      colors={colors}
                    />
                    {checkIn && (
                      <GoalChip
                        done={checkIn.ateWell ?? false}
                        label="Nutrição"
                        icon="coffee"
                        colors={colors}
                      />
                    )}
                  </View>

                  {/* Calorie chips (from check-in AI analysis) */}
                  {checkIn && (checkIn.foodCalorieEstimate != null || checkIn.exerciseCalorieEstimate != null) && (
                    <View style={s.calorieRow}>
                      {checkIn.foodCalorieEstimate != null && (
                        <View style={[s.calChip, { backgroundColor: colors.secondary }]}>
                          <Feather name="pie-chart" size={11} color={colors.primary} />
                          <Text style={[s.calChipText, { color: colors.primary }]}>
                            {checkIn.foodCalorieEstimate} kcal
                          </Text>
                        </View>
                      )}
                      {checkIn.exerciseCalorieEstimate != null && (
                        <View style={[s.calChip, { backgroundColor: colors.secondary }]}>
                          <Feather name="zap" size={11} color={colors.primary} />
                          <Text style={[s.calChipText, { color: colors.primary }]}>
                            -{checkIn.exerciseCalorieEstimate} kcal
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Photos (from check-in) */}
                  {(dayPhotoUri || foodUri || exercisePhotoUri) && (
                    <View style={s.photosSection}>
                      {dayPhotoUri && (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => setLightboxUri(dayPhotoUri)}
                          style={[s.photoThumbWrap, { width: thumbSize, height: thumbSize }]}
                        >
                          <Image
                            source={{ uri: dayPhotoUri }}
                            style={[s.photoThumb, { width: thumbSize, height: thumbSize }]}
                            contentFit="cover"
                            transition={200}
                          />
                          <View style={s.photoLabel}>
                            <Feather name="camera" size={10} color="#fff" />
                            <Text style={s.photoLabelText}>Foto do dia</Text>
                          </View>
                        </TouchableOpacity>
                      )}
                      {foodUri && (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => setLightboxUri(foodUri)}
                          style={[s.photoThumbWrap, { width: thumbSize, height: thumbSize }]}
                        >
                          <Image
                            source={{ uri: foodUri }}
                            style={[s.photoThumb, { width: thumbSize, height: thumbSize }]}
                            contentFit="cover"
                            transition={200}
                          />
                          <View style={s.photoLabel}>
                            <Feather name="pie-chart" size={10} color="#fff" />
                            <Text style={s.photoLabelText}>Refeição</Text>
                          </View>
                        </TouchableOpacity>
                      )}
                      {exercisePhotoUri && (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => setLightboxUri(exercisePhotoUri)}
                          style={[s.photoThumbWrap, { width: thumbSize, height: thumbSize }]}
                        >
                          <Image
                            source={{ uri: exercisePhotoUri }}
                            style={[s.photoThumb, { width: thumbSize, height: thumbSize }]}
                            contentFit="cover"
                            transition={200}
                          />
                          <View style={s.photoLabel}>
                            <Feather name="activity" size={10} color="#fff" />
                            <Text style={s.photoLabelText}>Exercício</Text>
                          </View>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {/* Detail rows — unified from all sources */}
                  <View style={[s.detailsSection, { borderTopColor: colors.border }]}>
                    {/* Exercise entries */}
                    {dayExercises.map((ex) => (
                      <View key={ex.id} style={s.detailRow}>
                        <Feather name="activity" size={13} color={colors.primary} style={s.detailIcon} />
                        <View style={{ flex: 1 }}>
                          <Text style={[s.detailLabel, { color: colors.mutedForeground }]}>
                            Exercício{ex.durationMin ? ` · ${ex.durationMin} min` : ""}
                            {ex.calorieEstimate ? ` · ${ex.calorieEstimate} kcal` : ""}
                          </Text>
                          <Text style={[s.detailValue, { color: colors.foreground }]}>{ex.description}</Text>
                        </View>
                      </View>
                    ))}

                    {/* Water total */}
                    {dayWaterMl > 0 && (
                      <View style={s.detailRow}>
                        <Feather name="droplet" size={13} color="#3B82F6" style={s.detailIcon} />
                        <View style={{ flex: 1 }}>
                          <Text style={[s.detailLabel, { color: colors.mutedForeground }]}>Hidratação</Text>
                          <Text style={[s.detailValue, { color: colors.foreground }]}>
                            {formatWaterMl(dayWaterMl)}{waterGoalMet ? " ✓ Meta atingida" : ""}
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Nutrition from check-in */}
                    {checkIn?.ateWell && (
                      <View style={s.detailRow}>
                        <Feather name="coffee" size={13} color="#F59E0B" style={s.detailIcon} />
                        <Text style={[s.detailValue, { color: colors.foreground }]}>Dieta mantida ✓</Text>
                      </View>
                    )}

                    {/* Check-in note */}
                    {checkIn?.note ? (
                      <View style={s.detailRow}>
                        <Feather name="edit-3" size={13} color={colors.mutedForeground} style={s.detailIcon} />
                        <View style={{ flex: 1 }}>
                          <Text style={[s.detailLabel, { color: colors.mutedForeground }]}>Observações</Text>
                          <Text style={[s.detailValue, { color: colors.foreground }]}>{checkIn.note}</Text>
                        </View>
                        {selectedDate === todayDateStr && (
                          <TouchableOpacity
                            style={[s.actionBtn, { borderColor: colors.primary }]}
                            onPress={() => { closeSheet(); router.push("/log-checkin"); }}
                            activeOpacity={0.7}
                          >
                            <Feather name="edit-2" size={12} color={colors.primary} />
                            <Text style={[s.actionBtnText, { color: colors.primary }]}>Editar</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ) : selectedDate === todayDateStr ? (
                      <View style={s.detailRow}>
                        <Feather name="edit-3" size={13} color={colors.mutedForeground} style={s.detailIcon} />
                        <View style={{ flex: 1 }}>
                          <Text style={[s.detailLabel, { color: colors.mutedForeground }]}>Observações</Text>
                          <Text style={[s.detailValue, { color: colors.mutedForeground }]}>Nenhuma nota registrada hoje.</Text>
                        </View>
                        <TouchableOpacity
                          style={[s.actionBtn, { borderColor: colors.primary }]}
                          onPress={() => { closeSheet(); router.push("/log-checkin"); }}
                          activeOpacity={0.7}
                        >
                          <Feather name="plus" size={12} color={colors.primary} />
                          <Text style={[s.actionBtnText, { color: colors.primary }]}>Adicionar</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {/* Empty state for the detail section */}
                    {dayExercises.length === 0 && dayWaterMl === 0 && !checkIn && dayMeals.length === 0 && (
                      <Text style={[s.detailValue, { color: colors.mutedForeground, textAlign: "center", paddingVertical: 8 }]}>
                        Nenhum dado para este dia.
                      </Text>
                    )}
                  </View>

                  {/* Meals section */}
                  <View style={[s.mealsSection, { borderTopColor: colors.border }]}>
                    <View style={s.mealsSectionHeader}>
                      <Text style={[s.mealsSectionTitle, { color: colors.foreground }]}>Refeições</Text>
                      <TouchableOpacity
                        style={[s.addMealBtn, { backgroundColor: colors.primary }]}
                        onPress={() => openMealModal(selectedDate)}
                        hitSlop={8}
                      >
                        <Feather name="plus" size={14} color="#fff" />
                      </TouchableOpacity>
                    </View>

                    {dayMeals.length === 0 ? (
                      <Text style={[s.detailValue, { color: colors.mutedForeground }]}>
                        Nenhuma refeição registrada.
                      </Text>
                    ) : (
                      <View style={{ gap: 10 }}>
                        {dayMeals.map((entry) => {
                          const ml = (entry.mealLabel ?? "other") as MealLabel;
                          const cfg = MEAL_LABELS[ml] ?? MEAL_LABELS.other;
                          const imgUri = buildPhotoUri(entry.photoUrl);
                          return (
                            <View key={entry.id} style={[s.mealRow, { borderBottomColor: colors.border }]}>
                              {imgUri && (
                                <TouchableOpacity onPress={() => setLightboxUri(imgUri)} activeOpacity={0.85}>
                                  <Image source={{ uri: imgUri }} style={s.mealThumb} contentFit="cover" />
                                </TouchableOpacity>
                              )}
                              <View style={s.mealRowBody}>
                                <View style={[s.mealBadge, { backgroundColor: `${cfg.color}18` }]}>
                                  <Feather name={cfg.icon as any} size={10} color={cfg.color} />
                                  <Text style={[s.mealBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                                </View>
                                <Text style={[s.detailValue, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
                                  {entry.calories} kcal
                                </Text>
                                {entry.aiDescription ? (
                                  <Text
                                    style={[s.detailLabel, { color: colors.mutedForeground }]}
                                    numberOfLines={1}
                                  >
                                    {entry.aiDescription}
                                  </Text>
                                ) : null}
                              </View>
                              <TouchableOpacity
                                onPress={() => handleDeleteMeal(entry.id)}
                                hitSlop={10}
                                style={{ padding: 4 }}
                              >
                                <Feather name="trash-2" size={14} color="#ef4444" />
                              </TouchableOpacity>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>

                  {/* Quick-add water — only for today */}
                  {selectedDate === todayDateStr && (
                    <View style={[s.waterQuickSection, { borderTopColor: colors.border }]}>
                      {!showWaterPicker ? (
                        <TouchableOpacity
                          style={[s.waterAddBtn, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}
                          onPress={() => setShowWaterPicker(true)}
                          activeOpacity={0.75}
                        >
                          <Feather name="droplet" size={15} color="#3B82F6" />
                          <Text style={[s.waterAddBtnText, { color: "#3B82F6" }]}>+ Água</Text>
                        </TouchableOpacity>
                      ) : (
                        <View style={s.waterPickerBox}>
                          <View style={s.waterPickerHeader}>
                            <Feather name="droplet" size={13} color="#3B82F6" />
                            <Text style={[s.waterPickerTitle, { color: colors.foreground }]}>
                              Adicionar água
                            </Text>
                            <TouchableOpacity
                              onPress={() => { setShowWaterPicker(false); setWaterCustomAmount(""); }}
                              hitSlop={8}
                            >
                              <Feather name="x" size={14} color={colors.mutedForeground} />
                            </TouchableOpacity>
                          </View>

                          {/* Quick amounts */}
                          <View style={s.waterQuickRow}>
                            {WATER_QUICK_AMOUNTS.map((ml) => (
                              <TouchableOpacity
                                key={ml}
                                style={[
                                  s.waterQuickBtn,
                                  { backgroundColor: colors.card, borderColor: colors.border },
                                  (waterSaving || waterCooldown) && { opacity: 0.5 },
                                ]}
                                onPress={() => handleAddWater(ml)}
                                disabled={waterSaving || waterCooldown}
                                activeOpacity={0.7}
                              >
                                {waterSaving && !waterCooldown ? (
                                  <ActivityIndicator size="small" color="#3B82F6" />
                                ) : (
                                  <Text style={[s.waterQuickBtnText, { color: colors.foreground }]}>
                                    {ml} ml
                                  </Text>
                                )}
                              </TouchableOpacity>
                            ))}
                          </View>

                          {/* Custom amount row */}
                          <View style={s.waterCustomRow}>
                            <TextInput
                              style={[
                                s.waterCustomInput,
                                {
                                  backgroundColor: colors.muted,
                                  borderColor: colors.border,
                                  color: colors.foreground,
                                },
                              ]}
                              placeholder="Personalizado"
                              placeholderTextColor={colors.mutedForeground}
                              value={waterCustomAmount}
                              onChangeText={setWaterCustomAmount}
                              keyboardType="number-pad"
                              maxLength={4}
                            />
                            <Text style={[s.waterCustomUnit, { color: colors.mutedForeground }]}>ml</Text>
                            <TouchableOpacity
                              style={[
                                s.waterCustomSaveBtn,
                                { backgroundColor: "#3B82F6" },
                                (!waterCustomAmount || waterSaving) && { opacity: 0.5 },
                              ]}
                              onPress={handleAddWaterCustom}
                              disabled={!waterCustomAmount || waterSaving}
                              activeOpacity={0.8}
                            >
                              {waterSaving ? (
                                <ActivityIndicator color="#fff" size="small" />
                              ) : (
                                <Feather name="plus" size={16} color="#fff" />
                              )}
                            </TouchableOpacity>
                          </View>

                          {/* Error feedback */}
                          {waterError && (
                            <Text style={[s.waterErrorText, { color: "#ef4444" }]}>
                              {waterError}
                            </Text>
                          )}
                        </View>
                      )}
                    </View>
                  )}
                </KeyboardAwareScrollViewCompat>
              </View>
              </KeyboardAvoidingView>
            );
          })()}
        </View>
      </Modal>

      {/* Add meal modal */}
      <Modal
        visible={mealModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setMealModalOpen(false)}
      >
        <View style={[s.mealModal, { backgroundColor: colors.background }]}>
          <View style={[s.mealModalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setMealModalOpen(false)} hitSlop={8}>
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[s.mealModalTitle, { color: colors.foreground }]}>
              Registrar refeição{mealTargetDate ? ` · ${formatDateStr(mealTargetDate)}` : ""}
            </Text>
            <TouchableOpacity onPress={handleSaveMeal} disabled={mealSaving} hitSlop={8}>
              {mealSaving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[s.mealModalSaveText, { color: colors.primary }]}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollViewCompat
            style={{ flex: 1 }}
            contentContainerStyle={[s.mealModalBody, { paddingBottom: bottomInset + 40 }]}
            keyboardShouldPersistTaps="handled"
            bottomOffset={20}
          >
            {mealPhotoUri ? (
              <View style={s.mealPhotoPreview}>
                <Image source={{ uri: mealPhotoUri }} style={s.mealPhotoImg} contentFit="cover" />
                {(mealUploading || mealAnalyzing) && (
                  <View style={s.mealPhotoOverlay}>
                    <ActivityIndicator color="#fff" size="large" />
                    <Text style={s.mealPhotoOverlayText}>
                      {mealUploading ? "Enviando…" : "Analisando com IA…"}
                    </Text>
                  </View>
                )}
                <TouchableOpacity
                  style={s.mealPhotoRemove}
                  onPress={() => {
                    setMealPhotoUri(null);
                    setMealPhotoPath(null);
                    setMealAiEstimate(null);
                    setMealAiDescription("");
                    setMealCalInput("");
                  }}
                >
                  <Feather name="x" size={15} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={s.photoActions}>
                <TouchableOpacity
                  style={[s.photoActionBtn, { backgroundColor: colors.primary }]}
                  onPress={handleMealTakePhoto}
                  disabled={mealUploading}
                  activeOpacity={0.8}
                >
                  <Feather name="camera" size={20} color="#fff" />
                  <Text style={s.photoActionBtnText}>Tirar foto</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    s.photoActionBtn,
                    { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
                  ]}
                  onPress={handleMealPickPhoto}
                  disabled={mealUploading}
                  activeOpacity={0.8}
                >
                  <Feather name="image" size={20} color={colors.foreground} />
                  <Text style={[s.photoActionBtnText, { color: colors.foreground }]}>Galeria</Text>
                </TouchableOpacity>
              </View>
            )}

            {mealAiEstimate != null && (
              <View
                style={[s.aiResult, { backgroundColor: colors.secondary, borderColor: colors.primary }]}
              >
                <Feather name="zap" size={15} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.aiResultTitle, { color: colors.primary }]}>
                    IA estimou ~{mealAiEstimate} kcal
                  </Text>
                  {(mealAiProteinG != null || mealAiCarbG != null || mealAiFatG != null) && (
                    <View style={s.aiMacroRow}>
                      {mealAiProteinG != null && (
                        <Text style={[s.aiMacroChip, { color: "#3b82f6", backgroundColor: "#3b82f615" }]}>
                          P {mealAiProteinG}g
                        </Text>
                      )}
                      {mealAiCarbG != null && (
                        <Text style={[s.aiMacroChip, { color: "#f59e0b", backgroundColor: "#f59e0b15" }]}>
                          C {mealAiCarbG}g
                        </Text>
                      )}
                      {mealAiFatG != null && (
                        <Text style={[s.aiMacroChip, { color: "#10b981", backgroundColor: "#10b98115" }]}>
                          G {mealAiFatG}g
                        </Text>
                      )}
                    </View>
                  )}
                  {mealAiDescription ? (
                    <Text
                      style={[s.aiResultDesc, { color: colors.mutedForeground }]}
                      numberOfLines={3}
                    >
                      {mealAiDescription}
                    </Text>
                  ) : null}
                </View>
              </View>
            )}

            <Text style={[s.inputLabel, { color: colors.foreground }]}>Calorias (kcal)</Text>
            <TextInput
              style={[s.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="Ex: 450"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              value={mealCalInput}
              onChangeText={setMealCalInput}
            />

            <Text style={[s.inputLabel, { color: colors.foreground }]}>Tipo de refeição</Text>
            <View style={s.mealTypeRow}>
              {(Object.entries(MEAL_LABELS) as [MealLabel, (typeof MEAL_LABELS)[MealLabel]][]).map(
                ([key, cfg]) => (
                  <TouchableOpacity
                    key={key}
                    style={[
                      s.mealTypeBtn,
                      {
                        borderColor: mealLabel === key ? cfg.color : colors.border,
                        backgroundColor: mealLabel === key ? `${cfg.color}15` : colors.muted,
                      },
                    ]}
                    onPress={() => setMealLabel(key)}
                    activeOpacity={0.7}
                  >
                    <Feather
                      name={cfg.icon as any}
                      size={12}
                      color={mealLabel === key ? cfg.color : colors.mutedForeground}
                    />
                    <Text
                      style={[
                        s.mealTypeBtnText,
                        { color: mealLabel === key ? cfg.color : colors.mutedForeground },
                      ]}
                    >
                      {cfg.label}
                    </Text>
                  </TouchableOpacity>
                )
              )}
            </View>
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>

      {/* Lightbox */}
      <Modal
        visible={!!lightboxUri}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxUri(null)}
        statusBarTranslucent
      >
        <Pressable style={s.lightboxBg} onPress={() => setLightboxUri(null)}>
          {lightboxUri && (
            <Image
              source={{ uri: lightboxUri }}
              style={s.lightboxImage}
              contentFit="contain"
            />
          )}
          <TouchableOpacity style={s.lightboxClose} onPress={() => setLightboxUri(null)}>
            <Feather name="x" size={22} color="#fff" />
          </TouchableOpacity>
        </Pressable>
      </Modal>
    </View>
  );
}

function GoalChip({
  done,
  label,
  icon,
  colors,
}: {
  done: boolean;
  label: string;
  icon: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        backgroundColor: done ? colors.secondary : colors.muted,
      }}
    >
      <Feather name={icon as any} size={10} color={done ? colors.primary : colors.mutedForeground} />
      <Text
        style={{
          fontSize: 10,
          fontFamily: "Inter_500Medium",
          color: done ? colors.primary : colors.mutedForeground,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    loadingContainer: { height: 180, alignItems: "center", justifyContent: "center" },
    pageHeader: { paddingHorizontal: 20, paddingBottom: 16 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },

    todayNoteCard: {
      marginHorizontal: 20,
      marginBottom: 16,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      gap: 10,
    },
    todayNoteHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    todayNoteIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    todayNoteTitle: {
      flex: 1,
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
    },
    todayNoteBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
    },
    todayNoteBtnText: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
    todayNotePrompt: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 19,
    },
    todayNotePreview: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 19,
    },
    todayNoteBadge: {
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
    },
    todayNoteBadgeText: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
    },
    summaryCard: {
      marginHorizontal: 20,
      marginBottom: 16,
      gap: 14,
    },
    summaryTitle: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    aiSummaryCard: {
      marginHorizontal: 20,
      marginBottom: 16,
      gap: 10,
    },
    aiSummaryHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    aiSummaryText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 20,
    },
    aiSummaryEmpty: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      lineHeight: 18,
    },
    aiSummaryError: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    statsRow: {
      flexDirection: "row",
      gap: 8,
    },
    dividerLine: {
      height: 1,
    },
    summaryRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    summaryItem: {
      flex: 1,
      alignItems: "center",
      gap: 4,
    },
    summaryIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    summaryValue: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
    },
    summaryLabel: {
      fontSize: 10,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    summaryDivider: {
      width: 1,
      height: 40,
      marginHorizontal: 8,
    },

    calendarCard: {
      marginHorizontal: 20,
      gap: 12,
      overflow: "hidden",
    },
    calendarAnimatedWrap: {
      gap: 12,
    },
    monthHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    monthLabel: {
      fontSize: 15,
      fontFamily: "Inter_700Bold",
      textAlign: "center",
    },
    navBtn: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
    },

    sheetOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.45)",
    },
    sheet: {
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 20,
      paddingTop: 12,
      maxHeight: "85%",
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      alignSelf: "center",
      marginBottom: 16,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 14,
      gap: 8,
    },
    sheetDate: {
      flex: 1,
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      textTransform: "capitalize",
    },
    xpBadge: {
      fontSize: 13,
      fontFamily: "Inter_700Bold",
    },
    sheetClose: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    goalsRow: {
      flexDirection: "row",
      gap: 6,
      flexWrap: "wrap",
      marginBottom: 10,
    },
    calorieRow: {
      flexDirection: "row",
      gap: 6,
      flexWrap: "wrap",
      marginBottom: 12,
    },
    calChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    calChipText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
    },
    photosSection: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 14,
    },
    photoThumbWrap: {
      borderRadius: 10,
      overflow: "hidden",
      position: "relative",
    },
    photoThumb: {
      borderRadius: 10,
      backgroundColor: colors.muted,
    },
    photoLabel: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 5,
      backgroundColor: "rgba(0,0,0,0.48)",
    },
    photoLabelText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
    detailsSection: {
      borderTopWidth: 1,
      paddingTop: 12,
      gap: 10,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
    },
    detailIcon: { marginTop: 2 },
    detailLabel: {
      fontSize: 11,
      fontFamily: "Inter_400Regular",
      marginBottom: 2,
    },
    detailValue: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 18,
    },
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
    },
    actionBtnText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
    },

    waterQuickSection: {
      borderTopWidth: 1,
      paddingTop: 14,
      marginTop: 6,
    },
    waterAddBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      alignSelf: "flex-start",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
    },
    waterAddBtnText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
    },
    waterPickerBox: {
      gap: 10,
    },
    waterPickerHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    waterPickerTitle: {
      flex: 1,
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    waterQuickRow: {
      flexDirection: "row",
      gap: 8,
    },
    waterQuickBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    waterQuickBtnText: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
    },
    waterCustomRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    waterCustomInput: {
      flex: 1,
      borderRadius: 10,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      textAlign: "center",
    },
    waterCustomUnit: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
    },
    waterCustomSaveBtn: {
      width: 42,
      height: 42,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    waterErrorText: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },

    mealsSection: {
      borderTopWidth: 1,
      paddingTop: 14,
      paddingHorizontal: 16,
      paddingBottom: 4,
    },
    mealsSectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },
    mealsSectionTitle: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
    },
    addMealBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
    },
    mealRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingBottom: 10,
      borderBottomWidth: 1,
    },
    mealThumb: {
      width: 44,
      height: 44,
      borderRadius: 8,
    },
    mealRowBody: {
      flex: 1,
      gap: 3,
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

    mealModal: {
      flex: 1,
    },
    mealModalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
    },
    mealModalTitle: {
      fontSize: 15,
      fontFamily: "Inter_700Bold",
    },
    mealModalSaveText: {
      fontSize: 15,
      fontFamily: "Inter_700Bold",
    },
    mealModalBody: {
      padding: 16,
      gap: 12,
    },
    mealPhotoPreview: {
      width: "100%",
      height: 220,
      borderRadius: 14,
      overflow: "hidden",
      position: "relative",
    },
    mealPhotoImg: {
      width: "100%",
      height: "100%",
    },
    mealPhotoOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.55)",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    mealPhotoOverlayText: {
      color: "#fff",
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    mealPhotoRemove: {
      position: "absolute",
      top: 10,
      right: 10,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: "rgba(0,0,0,0.55)",
      alignItems: "center",
      justifyContent: "center",
    },
    photoActions: {
      flexDirection: "row",
      gap: 10,
    },
    photoActionBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: 12,
    },
    photoActionBtnText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
    aiResult: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
    },
    aiResultTitle: {
      fontSize: 13,
      fontFamily: "Inter_700Bold",
      marginBottom: 4,
    },
    aiResultDesc: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      marginTop: 4,
    },
    aiMacroRow: {
      flexDirection: "row",
      gap: 6,
      flexWrap: "wrap",
    },
    aiMacroChip: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6,
      overflow: "hidden",
    },
    inputLabel: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      marginBottom: -4,
    },
    input: {
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
      fontFamily: "Inter_500Medium",
    },
    mealTypeRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    mealTypeBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
      borderWidth: 1,
    },
    mealTypeBtnText: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
    },

    lightboxBg: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.92)",
      alignItems: "center",
      justifyContent: "center",
    },
    lightboxImage: {
      width: SCREEN_W,
      height: SCREEN_W,
    },
    lightboxClose: {
      position: "absolute",
      top: 56,
      right: 20,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
