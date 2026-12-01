import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
  Image,
  Alert,
  TextInput,
  Modal,
  Dimensions,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMe,
  useGetMyTreatments,
  getGetMyTreatmentsQueryKey,
  useGetXpSummary,
  useGetPatient,
  getGetPatientQueryKey,
  useListWaterEntries,
  useListExerciseEntries,
  useListCalorieEntries,
  useListCheckIns,
  useGetNutritionGoals,
  getGetNutritionGoalsQueryKey,
  useUpdateNutritionGoals,
  useGetUnreadGoalCount,
  getGetUnreadGoalCountQueryKey,
} from "@workspace/api-client-react";
import { useCachedBranding } from "@/hooks/useCachedBranding";
import { useColors } from "@/hooks/useColors";
import { resolveLogoUri } from "@/utils/logoUrl";
import { resolveAvatarUri } from "@/utils/avatarUrl";
import { useTodayDate } from "@/hooks/useDateChangeWatcher";
import { isoToDisplayDate } from "@/utils/dateFormat";
import { useProfileEditor } from "@/hooks/useProfileEditor";
import { XpBar } from "@/components/XpBar";
import { GoalRow } from "@/components/GoalCard";
import { SkeletonBox } from "@/components/SkeletonBox";
import { LinearGoalBar } from "@/components/LinearGoalBar";
import { StreakBadge } from "@/components/StreakBadge";
import { WeeklyCheckInChart, chartLegendItems } from "@/components/WeeklyCheckInChart";
import { Card } from "@/components/Card";
import { DotProgress } from "@/components/DotProgress";
import { ProfileEditModal } from "@/components/ProfileEditModal";

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  // `today` is React state — it updates at midnight and on foreground resume,
  // which causes all queries keyed by it to refetch with the new date.
  const today = useTodayDate();

  const {
    me,
    avatarUploading,
    handlePickAvatar,
    editProfileOpen,
    editDob,
    setEditDob,
    editPhone,
    setEditPhone,
    editSaving,
    editError,
    openEditProfile,
    closeEditProfile,
    handleSaveProfile,
  } = useProfileEditor(false);
  const meLoading = !me;
  const patientId = me?.patientId ?? null;
  const { data: xp, isLoading: xpLoading } = useGetXpSummary(
    {},
    { query: { enabled: !!me, queryKey: ["xp-summary"] } }
  );
  const { data: patient, isLoading: patientLoading } = useGetPatient(patientId ?? 0, {
    query: { enabled: patientId != null, queryKey: getGetPatientQueryKey(patientId ?? 0) },
  });

  const { data: todayWater, isLoading: waterLoading } = useListWaterEntries(
    { date: today },
    { query: { enabled: !!me, queryKey: ["water-today-home", today] } }
  );
  const { data: todayExercise, isLoading: exerciseLoading } = useListExerciseEntries(
    { date: today },
    { query: { enabled: !!me, queryKey: ["exercise-today-home", today] } }
  );
  const { data: todayMeals = [], isLoading: mealsLoading } = useListCalorieEntries(
    { patientId: patientId ?? 0, dateFrom: today, dateTo: today },
    { query: { enabled: !!me && patientId != null, queryKey: ["meals-today-home", patientId, today] } }
  );
  const { data: checkIns } = useListCheckIns(
    { patientId: patientId ?? 0, limit: 28 },
    { query: { enabled: !!me && patientId != null, queryKey: ["check-ins-home-chart", patientId] } }
  );
  const { data: nutritionGoals } = useGetNutritionGoals(patientId ?? 0, {
    query: { enabled: patientId != null, queryKey: getGetNutritionGoalsQueryKey(patientId ?? 0) },
  });
  const DAILY_GOAL = nutritionGoals?.dailyCalorieGoal ?? 1600;
  const WATER_GOAL_ML = nutritionGoals?.dailyWaterGoalMl ?? 2000;
  const EXERCISE_CAL_GOAL = nutritionGoals?.dailyExerciseCalorieGoal ?? 300;
  const updateNutritionGoals = useUpdateNutritionGoals();

  const { data: unreadGoals } = useGetUnreadGoalCount({
    query: {
      enabled: !!me && me.role === "patient",
      queryKey: getGetUnreadGoalCountQueryKey(),
      refetchOnWindowFocus: true,
    },
  });
  const unreadGoalCount = unreadGoals?.count ?? 0;

  const { clinicName, logoUrl: rawLogoUrl, isLoading: brandingLoading } = useCachedBranding();
  const clinicLogoUrl = resolveLogoUri(rawLogoUrl);

  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const todayMealTotal = todayMeals.reduce((s, e) => s + (e.calories ?? 0), 0);

  // ── Goal edit modal state (calorias) ─────────────────────────────────────
  // Água e exercício deixaram de ser metas fixas editáveis pelo paciente —
  // agora são definidas pelo profissional de saúde via o sistema de Metas.
  type GoalField = "calories";
  const [goalEditField, setGoalEditField] = useState<GoalField | null>(null);
  const [goalEditInput, setGoalEditInput] = useState("");
  const [goalSaving, setGoalSaving] = useState(false);

  const GOAL_FIELD_CONFIG: Record<GoalField, { title: string; unit: string; current: number }> = {
    calories: { title: "Meta diária de calorias", unit: "kcal", current: DAILY_GOAL },
  };

  function openGoalEditor(field: GoalField) {
    setGoalEditField(field);
    setGoalEditInput(String(GOAL_FIELD_CONFIG[field].current));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  async function handleSaveGoalEdit() {
    if (!patientId || !goalEditField) return;
    const value = Number(goalEditInput);
    if (!goalEditInput || isNaN(value) || value <= 0) {
      Alert.alert("Atenção", "Informe um valor válido.");
      return;
    }
    setGoalSaving(true);
    try {
      const data = { dailyCalorieGoal: value };
      await updateNutritionGoals.mutateAsync({ patientId, data });
      await queryClient.invalidateQueries({ queryKey: getGetNutritionGoalsQueryKey(patientId) });
      setGoalEditField(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Erro", "Não foi possível salvar a meta.");
    } finally {
      setGoalSaving(false);
    }
  }

  const { data: treatments, isLoading: treatmentsLoading, isError: treatmentsIsError } = useGetMyTreatments({
    query: {
      enabled: !!me && me.role === "patient",
      queryKey: getGetMyTreatmentsQueryKey(),
    },
  });

  const isLoading =
    meLoading || treatmentsLoading || xpLoading || waterLoading || exerciseLoading || mealsLoading || patientLoading;

  // Dual-source goal flags — priority order is intentional:
  //
  //   1. Local entry list  (length > 0)  — used for *immediate feedback* after the
  //      patient logs an activity.  The entry appears in the list before the XP
  //      summary query has had a chance to revalidate, so checking local data first
  //      avoids a one-request lag where the ring looks incomplete right after saving.
  //
  //   2. xp.todayGoals    (server truth) — fallback when no local entry has been
  //      fetched yet (undefined → treated as 0).  This covers the normal loading
  //      path: XP resolves quickly and drives the rings until the entry-list queries
  //      settle.  Because the fallback is OR-based, a true from XP can never be
  //      downgraded to false by an empty/undefined entry list, so there is no
  //      "flash down" when the two sources arrive at different times.
  //
  //   Staggered-load guarantee: if XP resolves before the entry queries, the rings
  //   show whatever XP reports (e.g. 2/3).  When entries arrive they can only move
  //   a goal from false → true (immediate-feedback path), never from true → false.
  //   This means the counter is monotonically non-decreasing within a single load
  //   cycle and will never flash "all done" prematurely.
  const waterDone = (todayWater?.length ?? 0) > 0 || (xp?.todayGoals?.water ?? false);
  const exerciseDone = (todayExercise?.length ?? 0) > 0 || (xp?.todayGoals?.exercise ?? false);
  const nutritionDone = (todayMeals?.length ?? 0) > 0 || (xp?.todayGoals?.nutrition ?? false);
  const allDone = exerciseDone && waterDone && nutritionDone;

  // Detect if the user just completed all 3 goals this session (for streak pulse)
  const justCompleted = allDone && (xp?.currentStreak ?? 0) > 0;

  const totalWaterMl = (todayWater ?? []).reduce((s, e) => s + (e.amountMl ?? 0), 0);
  const totalWaterL = totalWaterMl > 0 ? `${(totalWaterMl / 1000).toFixed(1).replace(/\.0$/, "")} L` : null;
  const totalExerciseMins = (todayExercise ?? []).reduce((s, e) => s + (e.durationMin ?? 0), 0);
  const totalExerciseCal = (todayExercise ?? []).reduce((s, e) => s + (e.calorieEstimate ?? 0), 0);

  const greeting = getGreeting();
  const firstName = me?.name?.split(" ")[0] ?? "Paciente";
  const initials = me?.name
    ? me.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "P";
  const resolvedAvatarUri = resolveAvatarUri(me?.avatarUrl);

  const s = styles(colors);

  if (isLoading) {
    return (
      <View style={[s.loadingContainer, { paddingTop: topInset }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <>
      <KeyboardAwareScrollViewCompat
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={[
          s.container,
          { paddingTop: topInset + 16, paddingBottom: bottomInset + 100 },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        {/* Header */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            {brandingLoading ? (
              <View style={[s.clinicBadge, { marginBottom: 6 }]}>
                <SkeletonBox width={16} height={16} borderRadius={4} />
                <SkeletonBox width={96} height={11} borderRadius={4} />
              </View>
            ) : (
              <View style={s.clinicBadge}>
                {clinicLogoUrl ? (
                  <Image
                    source={{ uri: clinicLogoUrl }}
                    style={s.clinicLogo}
                  />
                ) : null}
                <Text style={[s.clinicName, { color: colors.mutedForeground }]}>{clinicName}</Text>
              </View>
            )}
            <Text style={s.greeting}>{greeting}</Text>
            <Text style={s.name}>{firstName} 👋</Text>
          </View>
          <View style={s.headerRight}>
            {xp && <XpBar totalXp={xp.totalXp} compact />}
            <TouchableOpacity
              style={[s.avatarBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              onPress={openEditProfile}
              activeOpacity={0.7}
              testID="home-avatar-btn"
            >
              {resolvedAvatarUri ? (
                <Image source={{ uri: resolvedAvatarUri }} style={s.avatarBtnImage} />
              ) : (
                <Text style={[s.avatarBtnInitials, { color: colors.primary }]}>{initials}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {me?.role === "patient" && (
          <View style={s.treatmentsSection}>
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>Meus tratamentos</Text>
              <Text style={s.sectionSubtitle}>Organizados por clínica</Text>
            </View>

            {treatmentsIsError ? (
              <View style={s.emptyCard}>
                <Text style={s.emptyTitle}>Não foi possível carregar seus tratamentos.</Text>
                <Text style={s.emptyDescription}>Tente novamente em instantes.</Text>
              </View>
            ) : (treatments?.clinics?.length ?? 0) === 0 ? (
              <View style={s.emptyCard}>
                <Text style={s.emptyTitle}>Você ainda não possui tratamentos ativos.</Text>
                <Text style={s.emptyDescription}>Quando houver um novo tratamento, ele aparecerá aqui.</Text>
              </View>
            ) : (
              (treatments?.clinics ?? []).map((clinic) => (
                <View key={clinic.clinicId} style={s.clinicGroupCard}>
                  <View style={s.clinicGroupHeader}>
                    <Text style={s.clinicGroupName}>{clinic.clinicName}</Text>
                    <Text style={s.clinicGroupCount}>{clinic.treatments.length} tratamento(s)</Text>
                  </View>
                  {clinic.treatments.map((treatment) => (
                    <TouchableOpacity
                      key={treatment.enrollmentId}
                      style={s.treatmentRow}
                      activeOpacity={0.82}
                      onPress={() => router.push({ pathname: "/treatment-detail", params: { enrollmentId: String(treatment.enrollmentId) } } as any)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.treatmentName}>{treatment.packageName}</Text>
                        {!!treatment.packageDescription && (
                          <Text style={s.treatmentDescription}>{treatment.packageDescription}</Text>
                        )}
                        <Text style={s.treatmentMeta}>
                          Início: {isoToDisplayDate(treatment.startDate)} · Fim: {isoToDisplayDate(treatment.endDate)}
                        </Text>
                        <Text style={s.treatmentMeta}>Status: {treatment.status === "active" ? "Ativo" : treatment.status}</Text>
                        <Text style={s.treatmentMeta}>
                          Profissionais: {treatment.doctors.length > 0 ? treatment.doctors.map((d) => d.doctorName).join(", ") : "Não informado"}
                        </Text>
                      </View>
                      <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                    </TouchableOpacity>
                  ))}
                </View>
              ))
            )}
          </View>
        )}

        {/* Daily progress bars + Streak */}
        <Card style={s.ringsCard}>
          <Text style={[s.ringsTitle, { color: colors.foreground }]}>Progresso de hoje</Text>
          <LinearGoalBar
            label="Água"
            icon="droplet"
            color="#3B82F6"
            current={totalWaterMl}
            goal={WATER_GOAL_ML}
            formatValue={(v) => `${(v / 1000).toFixed(1).replace(/\.0$/, "")} L`}
          />
          <LinearGoalBar
            label="Calorias consumidas"
            icon="pie-chart"
            color="#F59E0B"
            current={todayMealTotal}
            goal={DAILY_GOAL}
            formatValue={(v) => `${v.toLocaleString("pt-BR")} kcal`}
            editable
            onEditPress={() => openGoalEditor("calories")}
          />
          <LinearGoalBar
            label="Calorias queimadas"
            icon="activity"
            color={colors.primary}
            current={totalExerciseCal}
            goal={EXERCISE_CAL_GOAL}
            formatValue={(v) => `${v.toLocaleString("pt-BR")} kcal`}
          />
          <View style={s.streakRow}>
            <StreakBadge
              streak={xp?.currentStreak ?? 0}
              justCompleted={justCompleted}
            />
          </View>
        </Card>

        {/* Goals */}
        <View style={s.goalsSectionHeader}>
          <Text style={s.sectionTitle}>Objetivos de hoje</Text>
          <DotProgress
            count={3}
            filled={[exerciseDone, waterDone, nutritionDone].filter(Boolean).length}
            size={8}
          />
          <Text style={[s.goalsCount, { color: colors.mutedForeground }]}>
            {[exerciseDone, waterDone, nutritionDone].filter(Boolean).length}/3
          </Text>
        </View>
        <View style={s.goalsStack}>
          <GoalRow
            title="Exercício"
            description={
              exerciseDone
                ? `${todayExercise?.length ?? 0} treino${(todayExercise?.length ?? 0) !== 1 ? "s" : ""}${totalExerciseMins > 0 ? ` · ${totalExerciseMins} min` : ""} ✓`
                : "Registre seu treino de hoje"
            }
            done={exerciseDone}
            accentColor={colors.primary}
            icon="activity"
            sfSymbol="figure.run"
            onPress={() => router.push("/log-exercise")}
          />
          <GoalRow
            title="Água"
            description={
              waterDone
                ? `${totalWaterL ?? ""} consumidos hoje ✓`
                : "Registre sua ingestão de água"
            }
            done={waterDone}
            accentColor="#3B82F6"
            icon="droplet"
            sfSymbol="drop.fill"
            onPress={() => router.push("/log-water")}
          />
          <GoalRow
            title="Nutrição"
            description={
              nutritionDone
                ? `${todayMeals?.length ?? 0} refeição${(todayMeals?.length ?? 0) !== 1 ? "s" : ""} registrada${(todayMeals?.length ?? 0) !== 1 ? "s" : ""} ✓`
                : "Registre suas refeições do dia"
            }
            done={nutritionDone}
            accentColor="#F59E0B"
            icon="coffee"
            sfSymbol="fork.knife"
            onPress={() => router.push("/(tabs)/history")}
          />
        </View>

        <TouchableOpacity
          style={[s.myGoalsLink, { borderColor: colors.border, backgroundColor: colors.card }]}
          onPress={() => router.push("/goals" as any)}
          activeOpacity={0.7}
        >
          <View style={[s.myGoalsIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="flag" size={16} color={colors.primary} />
          </View>
          <Text style={[s.myGoalsText, { color: colors.foreground }]}>Minhas Metas</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {unreadGoalCount > 0 && (
              <View style={[s.goalsBadge, { backgroundColor: colors.primary }]}>
                <Text style={s.goalsBadgeText}>{unreadGoalCount}</Text>
              </View>
            )}
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </View>
        </TouchableOpacity>

        {/* Stats */}
        {xp && (
          <>
            <Text style={s.sectionTitle}>Resumo da semana</Text>
            <Card style={s.weekCard}>
              <View style={s.weekRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.weekStatLabel, { color: colors.mutedForeground }]}>Dias perfeitos</Text>
                  <View style={s.weekStatValueRow}>
                    <Text style={[s.weekStatValue, { color: (xp.currentWeekGoalsCompleted ?? 0) >= 5 ? colors.primary : colors.foreground }]}>
                      {xp.currentWeekGoalsCompleted ?? 0}
                    </Text>
                    <Text style={[s.weekStatTotal, { color: colors.mutedForeground }]}> / 7 dias</Text>
                  </View>
                </View>
                <DotProgress count={7} filled={xp.currentWeekGoalsCompleted ?? 0} size={10} />
              </View>

              <View style={[s.divider, { backgroundColor: colors.border }]} />

              <View style={s.xpRow}>
                <View style={s.xpCol}>
                  <Feather name="zap" size={14} color={colors.primary} />
                  <Text style={[s.xpValue, { color: colors.foreground }]}>{xp.weeklyXp}</Text>
                  <Text style={[s.xpLabel, { color: colors.mutedForeground }]}>XP esta semana</Text>
                </View>
                <View style={[s.xpDivider, { backgroundColor: colors.border }]} />
                <View style={s.xpCol}>
                  <Feather name="calendar" size={14} color={colors.mutedForeground} />
                  <Text style={[s.xpValue, { color: colors.foreground }]}>{xp.monthlyXp}</Text>
                  <Text style={[s.xpLabel, { color: colors.mutedForeground }]}>XP este mês</Text>
                </View>
              </View>
            </Card>
          </>
        )}

        {/* 4-week check-in chart — always shown so new patients see the feature */}
        {patientId != null && (
          <>
            <Text style={s.sectionTitle}>Progresso — últimas 4 semanas</Text>
            <Card style={s.chartCard}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 4 }}>
                {chartLegendItems.map((item) => (
                  <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: item.color }} />
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                      {item.label}
                    </Text>
                  </View>
                ))}
              </View>
              <WeeklyCheckInChart checkIns={checkIns ?? []} />
            </Card>
          </>
        )}

      </KeyboardAwareScrollViewCompat>

      <ProfileEditModal
        visible={editProfileOpen}
        onClose={closeEditProfile}
        avatarUrl={me?.avatarUrl}
        initials={initials}
        avatarUploading={avatarUploading}
        onPickAvatar={handlePickAvatar}
        editDob={editDob}
        setEditDob={setEditDob}
        editPhone={editPhone}
        setEditPhone={setEditPhone}
        editSaving={editSaving}
        editError={editError}
        onSave={handleSaveProfile}
        showMedicalFields={false}
      />

      {/* ── GOAL EDIT MODAL (água / calorias / exercício) ────────────────────── */}
      <Modal
        visible={goalEditField != null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setGoalEditField(null)}
      >
        <View style={[s.mealModal, { backgroundColor: colors.background }]}>
          <View style={[s.mealModalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setGoalEditField(null)} hitSlop={8}>
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[s.mealModalTitle, { color: colors.foreground }]}>
              {goalEditField ? GOAL_FIELD_CONFIG[goalEditField].title : ""}
            </Text>
            <TouchableOpacity onPress={handleSaveGoalEdit} disabled={goalSaving} hitSlop={8}>
              {goalSaving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[s.mealModalSaveText, { color: colors.primary }]}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={s.mealModalBody}>
            <View style={[s.goalNudgeBox, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Feather name="info" size={16} color={colors.mutedForeground} />
              <Text style={[s.goalNudgeText, { color: colors.mutedForeground }]}>
                Você pode definir sua própria meta, mas o ideal é alinhar esse valor com seu profissional de saúde — ele considera seu histórico e necessidades de forma individualizada.
              </Text>
            </View>

            <View>
              <Text style={[s.inputLabel, { color: colors.foreground }]}>
                {goalEditField ? `Meta (${GOAL_FIELD_CONFIG[goalEditField].unit})` : ""}
              </Text>
              <TextInput
                style={[s.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                keyboardType="numeric"
                value={goalEditInput}
                onChangeText={setGoalEditInput}
                testID="goal-edit-input"
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia,";
  if (h < 18) return "Boa tarde,";
  return "Boa noite,";
}

function SectionCard({
  title,
  icon,
  children,
  colors,
  right,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
  colors: ReturnType<typeof useColors>;
  right?: React.ReactNode;
}) {
  return (
    <View style={[cardStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={cardStyles.header}>
        <View style={cardStyles.titleRow}>
          <Feather name={icon as any} size={15} color={colors.primary} />
          <Text style={[cardStyles.title, { color: colors.foreground }]}>{title}</Text>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  title: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    treatmentsSection: {
      marginBottom: 20,
      gap: 12,
    },
    container: { paddingHorizontal: 20 },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    headerRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    avatarBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarBtnImage: {
      width: 38,
      height: 38,
      borderRadius: 19,
    },
    avatarBtnInitials: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
    },
    clinicBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 6,
    },
    clinicLogo: {
      width: 16,
      height: 16,
      borderRadius: 4,
    },
    clinicName: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      letterSpacing: 0.2,
    },
    greeting: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
    name: { fontSize: 24, fontFamily: "Inter_700Bold", color: colors.foreground },
    ringsCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 20,
      alignItems: "center",
      gap: 16,
      marginBottom: 24,
    },
    ringsTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      alignSelf: "flex-start",
    },
    streakRow: {
      width: "100%",
    },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 12,
    },
    sectionHeader: {
      gap: 2,
    },
    sectionSubtitle: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: colors.mutedForeground,
    },
    emptyCard: {
      borderRadius: 20,
      padding: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    emptyTitle: {
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    emptyDescription: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
    clinicGroupCard: {
      borderRadius: 20,
      padding: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    clinicGroupHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    clinicGroupName: {
      flex: 1,
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    clinicGroupCount: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      color: colors.mutedForeground,
    },
    treatmentRow: {
      borderRadius: 16,
      padding: 14,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    treatmentName: {
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    treatmentDescription: {
      marginTop: 2,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
    treatmentMeta: {
      marginTop: 4,
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      color: colors.mutedForeground,
    },
    goalsSectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    },
    goalsCount: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    goalsStack: { marginBottom: 24 },
    myGoalsLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderRadius: 14,
      borderWidth: 1.5,
      padding: 14,
      marginBottom: 24,
    },
    myGoalsIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    myGoalsText: { flex: 1, fontSize: 14, fontFamily: "Inter_600SemiBold" },
    goalsBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 5,
    },
    goalsBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#fff" },
    weekCard: { marginBottom: 24 },
    weekRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
    weekStatLabel: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 4 },
    weekStatValueRow: { flexDirection: "row", alignItems: "baseline" },
    weekStatValue: { fontSize: 32, fontFamily: "Inter_700Bold", lineHeight: 36 },
    weekStatTotal: { fontSize: 14, fontFamily: "Inter_400Regular" },
    divider: { height: 1, marginBottom: 14 },
    xpRow: { flexDirection: "row", alignItems: "center" },
    xpCol: { flex: 1, alignItems: "center", gap: 4 },
    xpDivider: { width: 1, height: 40, marginHorizontal: 4 },
    xpValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
    xpLabel: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
    chartCard: { marginBottom: 24, gap: 12 },
    chartHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    chartTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    chartSub: { fontSize: 11, fontFamily: "Inter_400Regular" },

    goalNudgeBox: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      borderRadius: 10,
      borderWidth: 1,
      padding: 12,
      marginBottom: 16,
    },
    goalNudgeText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
    inputLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginBottom: 6 },
    input: {
      borderRadius: 10,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      marginBottom: 10,
    },
    textArea: {
      borderRadius: 10,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginBottom: 12,
      minHeight: 70,
    },
    errorText: { color: "#EF4444", fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 6 },
    rowBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
    primaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      padding: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
    outlineBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: 10,
      borderWidth: 1.5,
      padding: 12,
    },
    outlineBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },

    mealModal: { flex: 1 },
    mealModalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
    },
    mealModalTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
    mealModalSaveText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    mealModalBody: { padding: 20 },
  });
}
