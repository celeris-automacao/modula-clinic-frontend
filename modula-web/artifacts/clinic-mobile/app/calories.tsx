import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
  RefreshControl,
  Platform,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Image as _Image, type ImageProps } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMe, useGetNutritionGoals, getGetNutritionGoalsQueryKey, useListCalorieEntries, useCreateCalorieEntry, useDeleteCalorieEntry, useAnalyzeMeal, useUpdateNutritionGoals } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { uploadPhoto } from "@/utils/uploadPhoto";
import type { CalorieEntry } from "@workspace/api-client-react";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { isoToDisplayDate } from "@/utils/dateFormat";

// React 19.2 stricter class-component JSX check breaks expo-image 3.x;
// cast to FC to bypass the constructor-signature constraint.
const Image = _Image as unknown as React.FC<ImageProps>;

type Period = "day" | "week" | "month";
type MealLabel = "breakfast" | "lunch" | "dinner" | "snack" | "other";

const MEAL_LABELS: Record<MealLabel, { label: string; icon: string; color: string }> = {
  breakfast: { label: "Café da manhã", icon: "sunrise", color: "#f59e0b" },
  lunch:     { label: "Almoço",        icon: "sun",     color: "#10b981" },
  dinner:    { label: "Jantar",        icon: "moon",    color: "#8b5cf6" },
  snack:     { label: "Lanche",        icon: "coffee",  color: "#3b82f6" },
  other:     { label: "Outro",         icon: "more-horizontal", color: "#6b7280" },
};

const DEFAULT_DAILY_GOAL = 1600;

function todayStr() {
  return new Date().toISOString().split("T")[0];
}
function weekStart() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return d.toISOString().split("T")[0];
}
function monthStart() {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().split("T")[0];
}

export default function CaloriesScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const [period, setPeriod] = useState<Period>("day");
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Log form state
  const [logMode, setLogMode] = useState<"manual" | "ai" | null>(null);
  const [mealLabel, setMealLabel] = useState<MealLabel>("lunch");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiEstimate, setAiEstimate] = useState<number | null>(null);
  const [aiDescription, setAiDescription] = useState("");
  const [aiProteinG, setAiProteinG] = useState<number | null>(null);
  const [aiCarbG, setAiCarbG] = useState<number | null>(null);
  const [aiFatG, setAiFatG] = useState<number | null>(null);
  const [manualDescription, setManualDescription] = useState("");
  const [caloriesInput, setCaloriesInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Daily calorie goal form state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);

  const { data: me } = useGetMe();
  const patientId = me?.patientId ?? null;

  const { data: nutritionGoals } = useGetNutritionGoals(patientId ?? 0, {
    query: { enabled: patientId != null, queryKey: getGetNutritionGoalsQueryKey(patientId ?? 0) },
  });
  const DAILY_GOAL = nutritionGoals?.dailyCalorieGoal ?? DEFAULT_DAILY_GOAL;
  const updateGoal = useUpdateNutritionGoals();

  const dateFrom = period === "day" ? todayStr() : period === "week" ? weekStart() : monthStart();
  const dateTo = todayStr();

  const { data: entries = [], refetch } = useListCalorieEntries(
    { patientId: patientId ?? 0, dateFrom, dateTo },
    { query: { enabled: patientId != null, queryKey: ["calorie-entries", period, patientId] } }
  );

  const createEntry = useCreateCalorieEntry();
  const deleteEntry = useDeleteCalorieEntry();
  const analyzeMeal = useAnalyzeMeal();

  const totalCalories = entries.reduce((sum, e) => sum + (e.calories ?? 0), 0);
  const dailyEntries = entries.filter((e) => e.date === todayStr());
  const todayTotal = dailyEntries.reduce((sum, e) => sum + (e.calories ?? 0), 0);
  const todayProtein = dailyEntries.reduce((sum, e) => sum + (e.proteinG ?? 0), 0);
  const todayCarb = dailyEntries.reduce((sum, e) => sum + (e.carbG ?? 0), 0);
  const todayFat = dailyEntries.reduce((sum, e) => sum + (e.fatG ?? 0), 0);
  const hasTodayMacros = dailyEntries.some((e) => e.proteinG != null || e.carbG != null || e.fatG != null);

  // Each period tab compares consumption against a goal scaled from the
  // patient's daily calorie goal, so "Hoje/Semana/Mês" always shows a
  // matching (goal, consumed) pair instead of mixing a daily goal with a
  // weekly/monthly total.
  const daysInCurrentMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const periodGoal = period === "day" ? DAILY_GOAL : period === "week" ? DAILY_GOAL * 7 : DAILY_GOAL * daysInCurrentMonth;
  const periodConsumed = totalCalories;
  const periodNounLabel = period === "day" ? "dia" : period === "week" ? "semana" : "mês";
  const periodRingLabel = period === "day" ? "kcal hoje" : period === "week" ? "kcal na semana" : "kcal no mês";

  const pct = Math.min((periodConsumed / periodGoal) * 100, 100);
  const overGoal = periodConsumed > periodGoal;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  function resetForm() {
    setLogMode(null);
    setMealLabel("lunch");
    setPhotoUri(null);
    setPhotoPath(null);
    setAiEstimate(null);
    setAiDescription("");
    setAiProteinG(null);
    setAiCarbG(null);
    setAiFatG(null);
    setManualDescription("");
    setCaloriesInput("");
  }

  function openModal() {
    resetForm();
    setModalOpen(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function handleModeChange(mode: "manual" | "ai" | null) {
    if (mode === logMode) return;
    setLogMode(mode);
    // Switching modes clears the other mode's data so photo/AI results and
    // manual text never mix together in the same entry.
    setPhotoUri(null);
    setPhotoPath(null);
    setAiEstimate(null);
    setAiDescription("");
    setAiProteinG(null);
    setAiCarbG(null);
    setAiFatG(null);
    setManualDescription("");
    setCaloriesInput("");
    Haptics.selectionAsync();
  }

  function openGoalModal() {
    setGoalInput(nutritionGoals?.dailyCalorieGoal != null ? String(nutritionGoals.dailyCalorieGoal) : "");
    setGoalModalOpen(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  async function handleSaveGoal() {
    if (!patientId) return;
    const value = Number(goalInput);
    if (!goalInput || isNaN(value) || value <= 0) {
      Alert.alert("Atenção", "Informe uma meta de calorias válida.");
      return;
    }
    setSavingGoal(true);
    try {
      await updateGoal.mutateAsync({ patientId, data: { dailyCalorieGoal: value } });
      await queryClient.invalidateQueries({ queryKey: getGetNutritionGoalsQueryKey(patientId) });
      setGoalModalOpen(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Erro", "Não foi possível salvar a meta de calorias.");
    } finally {
      setSavingGoal(false);
    }
  }

  async function handlePickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso às fotos para continuar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPhotoUri(asset.uri);
    setUploadingPhoto(true);
    try {
      const path = await uploadPhoto(asset);
      setPhotoPath(path);
      // Auto-analyze after upload
      await handleAnalyze(path);
    } catch {
      Alert.alert("Erro", "Não foi possível enviar a foto.");
      setPhotoUri(null);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleTakePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso à câmera para continuar.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPhotoUri(asset.uri);
    setUploadingPhoto(true);
    try {
      const path = await uploadPhoto(asset);
      setPhotoPath(path);
      await handleAnalyze(path);
    } catch {
      Alert.alert("Erro", "Não foi possível enviar a foto.");
      setPhotoUri(null);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleAnalyze(path: string) {
    setAnalyzing(true);
    try {
      const result = await analyzeMeal.mutateAsync({ data: { foodPhotoUrl: path } });
      if (result.estimate != null) {
        setAiEstimate(result.estimate);
        setCaloriesInput(String(result.estimate));
      }
      if (result.text) setAiDescription(result.text);
      setAiProteinG(result.proteinG ?? null);
      setAiCarbG(result.carbG ?? null);
      setAiFatG(result.fatG ?? null);
    } catch {
      // ignore — user can enter manually
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleAnalyzeText() {
    if (!manualDescription.trim()) {
      Alert.alert("Atenção", "Descreva o que você comeu para a IA calcular as calorias.");
      return;
    }
    setAnalyzing(true);
    try {
      const result = await analyzeMeal.mutateAsync({ data: { mealDescription: manualDescription.trim() } });
      if (result.estimate != null) {
        setAiEstimate(result.estimate);
        setCaloriesInput(String(result.estimate));
      }
      if (result.text) setAiDescription(result.text);
      setAiProteinG(result.proteinG ?? null);
      setAiCarbG(result.carbG ?? null);
      setAiFatG(result.fatG ?? null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert(
        "Não foi possível estimar",
        "A IA não conseguiu calcular as calorias agora. Você ainda pode preencher o valor manualmente."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSave() {
    if (!patientId) return;
    const cal = Number(caloriesInput);
    if (!caloriesInput || isNaN(cal) || cal <= 0) {
      Alert.alert("Atenção", "Informe as calorias da refeição.");
      return;
    }
    if (logMode === "manual" && !manualDescription.trim()) {
      Alert.alert("Atenção", "Descreva o que você comeu.");
      return;
    }
    setSaving(true);
    try {
      await createEntry.mutateAsync({
        data: {
          patientId,
          date: todayStr(),
          mealLabel,
          photoUrl: logMode === "ai" ? photoPath ?? undefined : undefined,
          calories: cal,
          aiDescription: logMode === "manual" ? manualDescription.trim() : aiDescription || undefined,
          proteinG: aiProteinG ?? undefined,
          carbG: aiCarbG ?? undefined,
          fatG: aiFatG ?? undefined,
        },
      });
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ["xp-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["meals-today-home"] });
      setModalOpen(false);
      resetForm();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Erro", "Não foi possível salvar a refeição.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    Alert.alert("Excluir refeição", "Deseja remover este registro?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir", style: "destructive",
        onPress: async () => {
          await deleteEntry.mutateAsync({ id });
          await refetch();
          await queryClient.invalidateQueries({ queryKey: ["xp-summary"] });
          await queryClient.invalidateQueries({ queryKey: ["meals-today-home"] });
        },
      },
    ]);
  }

  const s = styles(colors);
  const circumference = 2 * Math.PI * 54;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 16 }]}>
        <View style={s.headerRow}>
          <View style={s.headerLeft}>
            <TouchableOpacity
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
              style={s.backBtn}
              activeOpacity={0.7}
              testID="calories-back-button"
            >
              <Feather name="arrow-left" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <View>
              <Text style={s.title}>Calorias</Text>
              <Text style={[s.sub, { color: colors.mutedForeground }]}>Acompanhamento nutricional com IA</Text>
            </View>
          </View>
          <TouchableOpacity style={[s.fab, { backgroundColor: colors.primary }]} onPress={openModal} activeOpacity={0.8}>
            <Feather name="plus" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Period selector */}
        <View style={[s.periodRow, { backgroundColor: colors.secondary }]}>
          {(["day", "week", "month"] as Period[]).map((p) => (
            <TouchableOpacity
              key={p}
              style={[s.periodBtn, period === p && { backgroundColor: colors.card }]}
              onPress={() => setPeriod(p)}
              activeOpacity={0.7}
            >
              <Text style={[s.periodText, { color: period === p ? colors.primary : colors.mutedForeground }]}>
                {p === "day" ? "Hoje" : p === "week" ? "Semana" : "Mês"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottomInset + 100 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Editable daily calorie goal — always shown in kcal/day terms, independent of the period tab */}
        <Card style={s.dailyGoalCard}>
          <View style={s.dailyGoalRow}>
            <View>
              <Text style={[s.dailyGoalLabel, { color: colors.mutedForeground }]}>Meta diária</Text>
              <Text style={[s.dailyGoalValue, { color: colors.foreground }]}>{DAILY_GOAL} kcal</Text>
            </View>
            <TouchableOpacity onPress={openGoalModal} hitSlop={8} style={[s.editGoalBtn, { borderColor: colors.primary }]}>
              <Feather name="edit-2" size={12} color={colors.primary} />
              <Text style={[s.editGoalText, { color: colors.primary }]}>Editar</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Ring + period summary */}
        <Card style={s.summaryCard}>
          {/* SVG Ring */}
          <View style={s.ringContainer}>
            <View style={s.ringInner}>
              <Text style={[s.ringCalories, { color: overGoal ? "#ef4444" : colors.foreground }]}>
                {periodConsumed > 0 ? periodConsumed.toLocaleString("pt-BR") : "—"}
              </Text>
              <Text style={[s.ringLabel, { color: colors.mutedForeground }]}>
                {periodConsumed > 0 ? periodRingLabel : "sem registro"}
              </Text>
            </View>
            {/* Simple arc using border trick */}
            <View style={[s.ringOuter, { borderColor: colors.border }]}>
              <View
                style={[
                  s.ringFill,
                  {
                    borderColor: overGoal ? "#ef4444" : colors.primary,
                    transform: [{ rotate: `-${90}deg` }],
                  },
                ]}
              />
            </View>
          </View>

          {/* Didactic goal-vs-consumed sentence, matched to the selected period */}
          <Text style={[s.periodSentence, { color: colors.mutedForeground }]}>
            Meta {period === "week" ? "da" : "do"} {periodNounLabel} é{" "}
            <Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold" }}>{periodGoal.toLocaleString("pt-BR")} kcal</Text>
            {" "}e você já consumiu{" "}
            <Text style={{ color: overGoal ? "#ef4444" : colors.primary, fontFamily: "Inter_700Bold" }}>{periodConsumed.toLocaleString("pt-BR")} kcal</Text>
          </Text>

          {/* Progress bar */}
          <View style={[s.progressBg, { backgroundColor: colors.border }]}>
            <View
              style={[
                s.progressFg,
                {
                  width: `${pct}%` as any,
                  backgroundColor: overGoal ? "#ef4444" : colors.primary,
                },
              ]}
            />
          </View>
          {overGoal && (
            <Text style={s.overGoalText}>
              +{(periodConsumed - periodGoal).toLocaleString("pt-BR")} kcal acima da meta {periodNounLabel === "mês" ? "do" : "da"} {periodNounLabel}
            </Text>
          )}
        </Card>

        {/* Macros goals + consumed */}
        {(nutritionGoals?.proteinGoalG != null || nutritionGoals?.carbGoalG != null || nutritionGoals?.fatGoalG != null) && (
          <Card style={s.macrosCard}>
            <View style={s.macrosTitleRow}>
              <Text style={[s.macrosTitle, { color: colors.foreground }]}>Macronutrientes</Text>
              {hasTodayMacros && (
                <Text style={[s.macrosSubtitle, { color: colors.mutedForeground }]}>hoje</Text>
              )}
            </View>
            <View style={s.macrosStack}>
              {nutritionGoals?.proteinGoalG != null && (
                <MacroRow
                  label="Proteínas"
                  color="#3b82f6"
                  consumed={hasTodayMacros ? todayProtein : null}
                  goal={nutritionGoals.proteinGoalG}
                  colors={colors}
                  s={s}
                />
              )}
              {nutritionGoals?.carbGoalG != null && (
                <MacroRow
                  label="Carboidratos"
                  color="#f59e0b"
                  consumed={hasTodayMacros ? todayCarb : null}
                  goal={nutritionGoals.carbGoalG}
                  colors={colors}
                  s={s}
                />
              )}
              {nutritionGoals?.fatGoalG != null && (
                <MacroRow
                  label="Gorduras"
                  color="#10b981"
                  consumed={hasTodayMacros ? todayFat : null}
                  goal={nutritionGoals.fatGoalG}
                  colors={colors}
                  s={s}
                />
              )}
            </View>
          </Card>
        )}

        {/* Professional nutrition notes */}
        {(nutritionGoals?.dietaryRestrictions || nutritionGoals?.nutritionNotes) && (
          <Card style={s.notesCard}>
            <View style={s.notesTitleRow}>
              <Feather name="clipboard" size={14} color={colors.primary} />
              <Text style={[s.notesTitle, { color: colors.foreground }]}>Orientações do profissional</Text>
            </View>
            {nutritionGoals?.dietaryRestrictions ? (
              <View style={s.notesBlock}>
                <Text style={[s.notesLabel, { color: colors.mutedForeground }]}>Restrições alimentares</Text>
                <Text style={[s.notesText, { color: colors.foreground }]}>{nutritionGoals.dietaryRestrictions}</Text>
              </View>
            ) : null}
            {nutritionGoals?.nutritionNotes ? (
              <View style={[s.notesBlock, nutritionGoals?.dietaryRestrictions ? s.notesBlockBorder : undefined, nutritionGoals?.dietaryRestrictions ? { borderTopColor: colors.border } : undefined]}>
                <Text style={[s.notesLabel, { color: colors.mutedForeground }]}>Observações</Text>
                <Text style={[s.notesText, { color: colors.foreground }]}>{nutritionGoals.nutritionNotes}</Text>
              </View>
            ) : null}
          </Card>
        )}

        {/* Meal list */}
        <Text style={[s.sectionTitle, { color: colors.foreground }]}>
          {period === "day" ? "Refeições de hoje" : period === "week" ? "Esta semana" : "Este mês"}
        </Text>

        {entries.length === 0 ? (
          <EmptyState
            icon="camera"
            title="Nenhum registro"
            description="Toque em + para escrever o que comeu ou fotografar a refeição e deixar a IA estimar as calorias."
          />
        ) : (
          entries.map((entry) => {
            const ml = (entry.mealLabel ?? "other") as MealLabel;
            const cfg = MEAL_LABELS[ml] ?? MEAL_LABELS.other;
            const imgUri = entry.photoUrl && process.env.EXPO_PUBLIC_DOMAIN
              ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/storage${entry.photoUrl}`
              : null;
            return (
              <View key={entry.id} style={[s.entryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {imgUri && (
                  <Image source={{ uri: imgUri }} style={s.entryImg} contentFit="cover" />
                )}
                <View style={s.entryBody}>
                  <View style={s.entryRow}>
                    <View style={[s.mealBadge, { backgroundColor: `${cfg.color}18` }]}>
                      <Feather name={cfg.icon as any} size={12} color={cfg.color} />
                      <Text style={[s.mealBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                    </View>
                    <Text style={[s.entryCal, { color: colors.primary }]}>{entry.calories} kcal</Text>
                  </View>
                  {entry.aiDescription ? (
                    <Text style={[s.entryDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
                      {entry.aiDescription}
                    </Text>
                  ) : null}
                  <View style={s.entryFooter}>
                    <Text style={[s.entryDate, { color: colors.mutedForeground }]}>
                      {entry.date === todayStr() ? "Hoje" : isoToDisplayDate(entry.date)}
                    </Text>
                    <TouchableOpacity onPress={() => handleDelete(entry.id)} hitSlop={8}>
                      <Feather name="trash-2" size={14} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Log Meal Modal */}
      <Modal visible={modalOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalOpen(false)}>
        <View style={[s.modal, { backgroundColor: colors.background }]}>
          {/* Modal header */}
          <View style={[s.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setModalOpen(false)} hitSlop={8}>
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[s.modalTitle, { color: colors.foreground }]}>Registrar refeição</Text>
            <TouchableOpacity onPress={handleSave} disabled={saving} hitSlop={8}>
              {saving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[s.saveBtn, { color: colors.primary }]}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollViewCompat style={{ flex: 1 }} contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled" bottomOffset={96}>
            {/* Mode choice: two equally prominent cards, neither pre-selected */}
            {logMode === null && (
              <View style={s.modeChoiceRow}>
                <TouchableOpacity
                  style={[s.modeChoiceCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => handleModeChange("ai")}
                  activeOpacity={0.8}
                  testID="mode-choice-photo"
                >
                  <View style={[s.modeChoiceIconWrap, { backgroundColor: `${colors.primary}18` }]}>
                    <Feather name="camera" size={24} color={colors.primary} />
                  </View>
                  <Text style={[s.modeChoiceTitle, { color: colors.foreground }]}>Tirar foto</Text>
                  <Text style={[s.modeChoiceDesc, { color: colors.mutedForeground }]}>IA estima as calorias pela imagem</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.modeChoiceCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => handleModeChange("manual")}
                  activeOpacity={0.8}
                  testID="mode-choice-manual"
                >
                  <View style={[s.modeChoiceIconWrap, { backgroundColor: `${colors.primary}18` }]}>
                    <Feather name="edit-3" size={24} color={colors.primary} />
                  </View>
                  <Text style={[s.modeChoiceTitle, { color: colors.foreground }]}>Escrever</Text>
                  <Text style={[s.modeChoiceDesc, { color: colors.mutedForeground }]}>IA estima as calorias pela descrição</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Change mode link — only shown once a mode has been picked */}
            {logMode !== null && (
              <TouchableOpacity style={s.changeModeRow} onPress={() => handleModeChange(null)} activeOpacity={0.7} testID="change-mode-button">
                <Feather name="repeat" size={13} color={colors.primary} />
                <Text style={[s.changeModeText, { color: colors.primary }]}>
                  {logMode === "ai" ? "Trocar para escrever o que comeu" : "Trocar para tirar foto"}
                </Text>
              </TouchableOpacity>
            )}

            {/* Manual description */}
            {logMode === "manual" && (
              <View style={s.field}>
                <Text style={[s.fieldLabel, { color: colors.foreground }]}>O que você comeu?</Text>
                <TextInput
                  style={[s.input, s.textArea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                  placeholder="Ex: 200g de arroz, 100g de batata"
                  placeholderTextColor={colors.mutedForeground}
                  value={manualDescription}
                  onChangeText={(text) => {
                    setManualDescription(text);
                    if (aiEstimate != null) {
                      setAiEstimate(null);
                      setAiDescription("");
                      setAiProteinG(null);
                      setAiCarbG(null);
                      setAiFatG(null);
                    }
                  }}
                  multiline
                  numberOfLines={3}
                  testID="manual-description-input"
                />
                <TouchableOpacity
                  style={[s.aiCalcBtn, { backgroundColor: colors.primary, opacity: analyzing || !manualDescription.trim() ? 0.6 : 1 }]}
                  onPress={handleAnalyzeText}
                  disabled={analyzing || !manualDescription.trim()}
                  activeOpacity={0.8}
                  testID="analyze-text-button"
                >
                  {analyzing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Feather name="zap" size={14} color="#fff" />
                  )}
                  <Text style={s.aiCalcBtnText}>{analyzing ? "Calculando com IA…" : "Calcular calorias com IA"}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* AI result — manual/text mode */}
            {logMode === "manual" && aiEstimate != null && !analyzing && (
              <View style={[s.aiResult, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
                <Feather name="zap" size={16} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.aiResultTitle, { color: colors.primary }]}>IA estimou ~{aiEstimate} kcal</Text>
                  {(aiProteinG != null || aiCarbG != null || aiFatG != null) && (
                    <View style={s.aiMacroRow}>
                      {aiProteinG != null && (
                        <Text style={[s.aiMacroChip, { color: "#3b82f6", backgroundColor: "#3b82f615" }]}>P {aiProteinG}g</Text>
                      )}
                      {aiCarbG != null && (
                        <Text style={[s.aiMacroChip, { color: "#f59e0b", backgroundColor: "#f59e0b15" }]}>C {aiCarbG}g</Text>
                      )}
                      {aiFatG != null && (
                        <Text style={[s.aiMacroChip, { color: "#10b981", backgroundColor: "#10b98115" }]}>G {aiFatG}g</Text>
                      )}
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Photo area */}
            {logMode === "ai" && (photoUri ? (
              <View style={s.photoPreviewBox}>
                <Image source={{ uri: photoUri }} style={s.photoPreview} contentFit="cover" />
                {(uploadingPhoto || analyzing) && (
                  <View style={s.photoOverlay}>
                    <ActivityIndicator color="#fff" size="large" />
                    <Text style={s.photoOverlayText}>
                      {uploadingPhoto ? "Enviando foto…" : "Analisando com IA…"}
                    </Text>
                  </View>
                )}
                <TouchableOpacity style={s.photoRemoveBtn} onPress={() => { setPhotoUri(null); setPhotoPath(null); setAiEstimate(null); setAiDescription(""); setAiProteinG(null); setAiCarbG(null); setAiFatG(null); setCaloriesInput(""); }}>
                  <Feather name="x" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={s.photoActions}>
                <TouchableOpacity style={[s.photoBtn, { backgroundColor: colors.primary }]} onPress={handleTakePhoto} activeOpacity={0.8}>
                  <Feather name="camera" size={22} color="#fff" />
                  <Text style={s.photoBtnText}>Tirar foto</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.photoBtn, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]} onPress={handlePickPhoto} activeOpacity={0.8}>
                  <Feather name="image" size={22} color={colors.foreground} />
                  <Text style={[s.photoBtnText, { color: colors.foreground }]}>Galeria</Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* AI result */}
            {logMode === "ai" && aiEstimate != null && !analyzing && (
              <View style={[s.aiResult, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
                <Feather name="zap" size={16} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.aiResultTitle, { color: colors.primary }]}>IA estimou ~{aiEstimate} kcal</Text>
                  {(aiProteinG != null || aiCarbG != null || aiFatG != null) && (
                    <View style={s.aiMacroRow}>
                      {aiProteinG != null && (
                        <Text style={[s.aiMacroChip, { color: "#3b82f6", backgroundColor: "#3b82f615" }]}>P {aiProteinG}g</Text>
                      )}
                      {aiCarbG != null && (
                        <Text style={[s.aiMacroChip, { color: "#f59e0b", backgroundColor: "#f59e0b15" }]}>C {aiCarbG}g</Text>
                      )}
                      {aiFatG != null && (
                        <Text style={[s.aiMacroChip, { color: "#10b981", backgroundColor: "#10b98115" }]}>G {aiFatG}g</Text>
                      )}
                    </View>
                  )}
                  {aiDescription ? (
                    <Text style={[s.aiResultDesc, { color: colors.mutedForeground }]} numberOfLines={3}>{aiDescription}</Text>
                  ) : null}
                </View>
              </View>
            )}

            {/* Calories input & meal label — shown once a registration mode is picked */}
            {logMode !== null && (
              <>
                <View style={s.field}>
                  <Text style={[s.fieldLabel, { color: colors.foreground }]}>Calorias (kcal)</Text>
                  <TextInput
                    style={[s.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                    placeholder="Ex: 450"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="numeric"
                    value={caloriesInput}
                    onChangeText={setCaloriesInput}
                  />
                </View>

                <View style={s.field}>
                  <Text style={[s.fieldLabel, { color: colors.foreground }]}>Refeição</Text>
                  <View style={s.mealLabelRow}>
                    {(Object.entries(MEAL_LABELS) as [MealLabel, typeof MEAL_LABELS[MealLabel]][]).map(([key, cfg]) => (
                      <TouchableOpacity
                        key={key}
                        style={[
                          s.mealLabelBtn,
                          { borderColor: mealLabel === key ? cfg.color : colors.border, backgroundColor: mealLabel === key ? `${cfg.color}15` : colors.card },
                        ]}
                        onPress={() => setMealLabel(key)}
                        activeOpacity={0.7}
                      >
                        <Feather name={cfg.icon as any} size={14} color={mealLabel === key ? cfg.color : colors.mutedForeground} />
                        <Text style={[s.mealLabelText, { color: mealLabel === key ? cfg.color : colors.mutedForeground }]}>
                          {cfg.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </>
            )}
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>

      {/* Daily calorie goal modal */}
      <Modal visible={goalModalOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setGoalModalOpen(false)}>
        <View style={[s.modal, { backgroundColor: colors.background }]}>
          <View style={[s.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setGoalModalOpen(false)} hitSlop={8}>
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[s.modalTitle, { color: colors.foreground }]}>Meta diária de calorias</Text>
            <TouchableOpacity onPress={handleSaveGoal} disabled={savingGoal} hitSlop={8}>
              {savingGoal ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[s.saveBtn, { color: colors.primary }]}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={s.modalBody}>
            <View style={[s.disclaimerBox, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Feather name="info" size={16} color={colors.mutedForeground} />
              <Text style={[s.disclaimerText, { color: colors.mutedForeground }]}>
                Você pode definir sua própria meta, mas o ideal é usar o valor indicado pelo seu endocrinologista em consulta — ele considera seu histórico e necessidades de forma individualizada.
              </Text>
            </View>

            <View style={s.field}>
              <Text style={[s.fieldLabel, { color: colors.foreground }]}>Calorias por dia (kcal)</Text>
              <TextInput
                style={[s.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                placeholder={`Ex: ${DEFAULT_DAILY_GOAL}`}
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                value={goalInput}
                onChangeText={setGoalInput}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    header: { paddingHorizontal: 20, paddingBottom: 12 },
    headerRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 },
    headerLeft: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: -2 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },
    sub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
    fab: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
    periodRow: { flexDirection: "row", borderRadius: 12, padding: 3, gap: 2 },
    periodBtn: { flex: 1, paddingVertical: 7, borderRadius: 10, alignItems: "center" },
    periodText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    dailyGoalCard: { padding: 16, marginBottom: 14, marginTop: 16 },
    dailyGoalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    dailyGoalLabel: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 2 },
    dailyGoalValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
    periodSentence: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19, textAlign: "center", marginBottom: 12 },
    summaryCard: { padding: 18, marginBottom: 20 },
    ringContainer: { alignItems: "center", marginBottom: 12 },
    ringOuter: { position: "absolute", width: 120, height: 120, borderRadius: 60, borderWidth: 10, opacity: 0.15 },
    ringFill: { width: 120, height: 120, borderRadius: 60, borderWidth: 10, borderRightColor: "transparent", borderBottomColor: "transparent" },
    ringInner: { width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center" },
    ringCalories: { fontSize: 22, fontFamily: "Inter_700Bold" },
    ringLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
    editGoalBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
    editGoalText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    disclaimerBox: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 20 },
    disclaimerText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
    progressBg: { height: 8, borderRadius: 4, overflow: "hidden" },
    progressFg: { height: 8, borderRadius: 4 },
    overGoalText: { fontSize: 11, fontFamily: "Inter_500Medium", color: "#ef4444", marginTop: 4, textAlign: "center" },
    sectionTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", marginBottom: 10 },
    entryCard: { borderRadius: 14, borderWidth: 1, marginBottom: 10, overflow: "hidden" },
    entryImg: { width: "100%", height: 140 },
    entryBody: { padding: 12 },
    entryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
    mealBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    mealBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
    entryCal: { fontSize: 16, fontFamily: "Inter_700Bold" },
    entryDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 16, marginBottom: 4 },
    entryFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
    entryDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
    modal: { flex: 1 },
    modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1 },
    modalTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
    saveBtn: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
    modalBody: { padding: 20, paddingBottom: 60 },
    photoActions: { flexDirection: "row", gap: 12, marginBottom: 20 },
    photoBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 14 },
    photoBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 15 },
    photoPreviewBox: { borderRadius: 14, overflow: "hidden", marginBottom: 16, position: "relative" },
    photoPreview: { width: "100%", height: 200 },
    photoOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", gap: 8 } as any,
    photoOverlayText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 },
    photoRemoveBtn: { position: "absolute", top: 10, right: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
    aiResult: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 16 },
    aiResultTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
    aiResultDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 16 },
    modeChoiceRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
    modeChoiceCard: { flex: 1, alignItems: "center", gap: 8, borderRadius: 16, borderWidth: 1.5, paddingVertical: 22, paddingHorizontal: 12 },
    modeChoiceIconWrap: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    modeChoiceTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
    modeChoiceDesc: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 16 },
    changeModeRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 16, paddingVertical: 4 },
    changeModeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    textArea: { minHeight: 90, textAlignVertical: "top", paddingTop: 12 },
    aiCalcBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, marginTop: 10 },
    aiCalcBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 },
    field: { marginBottom: 18 },
    fieldLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 8 },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: "Inter_400Regular" },
    mealLabelRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    mealLabelBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1.5 },
    mealLabelText: { fontSize: 12, fontFamily: "Inter_500Medium" },
    macrosCard: { padding: 16, marginBottom: 20 },
    macrosTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
    macrosTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    macrosSubtitle: { fontSize: 11, fontFamily: "Inter_400Regular" },
    macrosStack: { gap: 10 },
    macroRowContainer: { gap: 4 },
    macroLabelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    macroLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
    macroValue: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    macroBarBg: { height: 6, borderRadius: 3, overflow: "hidden" },
    macroBarFg: { height: 6, borderRadius: 3 },
    aiMacroRow: { flexDirection: "row", gap: 6, marginTop: 4, marginBottom: 2, flexWrap: "wrap" },
    aiMacroChip: { fontSize: 11, fontFamily: "Inter_600SemiBold", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
    notesCard: { padding: 16, marginBottom: 20 },
    notesTitleRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
    notesTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    notesBlock: { paddingTop: 0 },
    notesBlockBorder: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
    notesLabel: { fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
    notesText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  });
}

type MacroRowProps = {
  label: string;
  color: string;
  consumed: number | null;
  goal: number;
  colors: ReturnType<typeof useColors>;
  s: ReturnType<typeof styles>;
};

function MacroRow({ label, color, consumed, goal, colors, s }: MacroRowProps) {
  const pct = consumed != null ? Math.min((consumed / goal) * 100, 100) : 0;
  const over = consumed != null && consumed > goal;
  return (
    <View style={s.macroRowContainer}>
      <View style={s.macroLabelRow}>
        <Text style={[s.macroLabel, { color: colors.foreground }]}>{label}</Text>
        <Text style={[s.macroValue, { color: over ? "#ef4444" : colors.foreground }]}>
          {consumed != null ? `${consumed}g` : "—"}{" "}
          <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_400Regular" }}>/ {goal}g</Text>
        </Text>
      </View>
      <View style={[s.macroBarBg, { backgroundColor: colors.border }]}>
        <View style={[s.macroBarFg, { width: `${pct}%` as any, backgroundColor: over ? "#ef4444" : color }]} />
      </View>
    </View>
  );
}
