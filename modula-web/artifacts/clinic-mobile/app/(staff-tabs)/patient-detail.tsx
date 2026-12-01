import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetPatient,
  useGetPatientSummary,
  useListCheckIns,
  useListWeightEntries,
  useGetXpSummary,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { resolveAvatarUri } from "@/utils/avatarUrl";
import { XpBar } from "@/components/XpBar";
import { WeeklyCheckInChart, chartLegendItems } from "@/components/WeeklyCheckInChart";
import { isoToDisplayDate as formatDate } from "@/utils/dateFormat";

function StatCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: string | number;
  color?: string;
  icon: string;
}) {
  const colors = useColors();
  return (
    <View style={[statStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Feather name={icon as any} size={18} color={color ?? colors.primary} />
      <Text style={[statStyles.value, { color: color ?? colors.foreground }]}>{value}</Text>
      <Text style={[statStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 6,
    minWidth: 80,
  },
  value: { fontSize: 20, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
});

export default function PatientDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { patientId: patientIdStr } = useLocalSearchParams<{ patientId: string }>();
  const patientId = patientIdStr ? Number(patientIdStr) : 0;
  const { role } = useAuth();
  // Clinical data (check-ins, weight history, XP, progress summary) is only
  // shown to profissional_saude on the web cockpit — secretaria never sees
  // it there, so we mirror that on mobile.
  const canViewClinicalData = role !== "secretaria";

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const enabled = patientId > 0;
  const clinicalEnabled = enabled && canViewClinicalData;

  const { data: patient, isLoading: patientLoading } = useGetPatient(patientId, {
    query: { enabled, queryKey: ["/api/patients", patientId] },
  });
  const { data: summary } = useGetPatientSummary(patientId, {
    query: { enabled: clinicalEnabled, queryKey: ["/api/patients", patientId, "summary"] },
  });
  const { data: checkIns, isLoading: checkInsLoading } = useListCheckIns(
    { patientId, limit: 100 },
    { query: { enabled: clinicalEnabled, queryKey: ["/api/check-ins", "patient", patientId, 100] } }
  );
  const { data: weightEntries } = useListWeightEntries(
    { patientId, limit: 8 },
    { query: { enabled: clinicalEnabled, queryKey: ["/api/weight-entries", "patient", patientId] } }
  );
  const { data: xp } = useGetXpSummary(
    { patientId },
    { query: { enabled: clinicalEnabled, queryKey: ["/api/xp", "patient", patientId] } }
  );

  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const s = styles(colors);

  const isLoading = patientLoading || checkInsLoading;

  if (isLoading) {
    return (
      <View style={[s.loading, { paddingTop: topInset }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const initials = patient?.name
    ? patient.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "P";

  const avatarUri = resolveAvatarUri(patient?.avatarUrl);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[s.container, { paddingTop: topInset, paddingBottom: bottomInset + 100 }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={s.topBar}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(staff-tabs)/patients" as any))}
          style={[s.backBtn, { backgroundColor: colors.muted }]}
          activeOpacity={0.7}
        >
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <View style={s.profileSection}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={s.avatar} />
        ) : (
          <View style={[s.avatar, { backgroundColor: colors.primary }]}>
            <Text style={s.initials}>{initials}</Text>
          </View>
        )}
        <Text style={s.name}>{patient?.name ?? "Paciente"}</Text>
        <Text style={[s.email, { color: colors.mutedForeground }]}>{patient?.email ?? ""}</Text>
        {patient && (
          <View style={[s.paymentBadge, { backgroundColor: colors.muted }]}>
            <Feather name={patient.paymentType === "convenio" ? "shield" : "user"} size={12} color={colors.mutedForeground} />
            <Text style={[s.paymentBadgeText, { color: colors.mutedForeground }]}>
              {patient.paymentType === "convenio"
                ? `Convênio${patient.insuranceName ? ` — ${patient.insuranceName}` : ""}`
                : "Particular"}
            </Text>
          </View>
        )}
        {xp && <XpBar totalXp={xp.totalXp} compact />}
      </View>

      {(summary || xp) && (
        <>
          <Text style={s.sectionTitle}>Resumo</Text>
          <View style={s.statsRow}>
            {summary?.weightLostKg != null && (
              <StatCard
                label="Peso perdido"
                value={`${summary.weightLostKg.toFixed(1)} kg`}
                icon="trending-down"
                color="#16a34a"
              />
            )}
            {summary?.checkInCount != null && (
              <StatCard label="Check-ins" value={summary.checkInCount} icon="check-circle" />
            )}
            {xp?.totalXp != null && (
              <StatCard label="XP total" value={xp.totalXp} icon="zap" color={colors.primary} />
            )}
          </View>
          {(xp || summary) && (
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={s.cardTitle}>Progresso XP</Text>
              {xp && <XpBar totalXp={xp.totalXp} />}
              <View style={s.xpRow}>
                {xp && (
                  <>
                    <View style={s.xpCol}>
                      <Text style={[s.xpValue, { color: colors.primary }]}>{xp.weeklyXp}</Text>
                      <Text style={[s.xpLabel, { color: colors.mutedForeground }]}>XP esta semana</Text>
                    </View>
                    <View style={[s.xpDivider, { backgroundColor: colors.border }]} />
                    <View style={s.xpCol}>
                      <Text style={[s.xpValue, { color: colors.primary }]}>{xp.monthlyXp}</Text>
                      <Text style={[s.xpLabel, { color: colors.mutedForeground }]}>XP este mês</Text>
                    </View>
                  </>
                )}
                {summary?.currentStreak != null && (
                  <>
                    {xp && <View style={[s.xpDivider, { backgroundColor: colors.border }]} />}
                    <View style={s.xpCol}>
                      <Text style={[s.xpValue, { color: colors.foreground }]}>{summary.currentStreak}</Text>
                      <Text style={[s.xpLabel, { color: colors.mutedForeground }]}>dias seguidos</Text>
                    </View>
                  </>
                )}
              </View>
            </View>
          )}
        </>
      )}

      {canViewClinicalData && (
        <>
          <Text style={s.sectionTitle}>Progresso — últimas 4 semanas</Text>
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 4 }}>
              {chartLegendItems.map((item) => (
                <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: item.color }} />
                  <Text style={[s.chartLegend, { color: colors.mutedForeground, marginBottom: 0 }]}>
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
            <WeeklyCheckInChart checkIns={checkIns} />
          </View>
        </>
      )}

      {canViewClinicalData && (weightEntries?.length ?? 0) > 0 && (
        <>
          <Text style={s.sectionTitle}>Histórico de peso</Text>
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {(weightEntries ?? []).slice(0, 6).map((entry, i) => (
              <View key={entry.id}>
                {i > 0 && <View style={[s.divider, { backgroundColor: colors.border }]} />}
                <View style={s.weightRow}>
                  <Text style={[s.weightDate, { color: colors.mutedForeground }]}>
                    {formatDate(entry.date)}
                  </Text>
                  <Text style={[s.weightValue, { color: colors.foreground }]}>
                    {entry.weightKg.toFixed(1)} kg
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      {canViewClinicalData && (checkIns?.length ?? 0) > 0 && (
        <>
          <Text style={s.sectionTitle}>Check-ins recentes</Text>
          {(checkIns ?? []).map((checkIn) => (
            <View
              key={checkIn.id}
              style={[s.checkInCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={s.checkInHeader}>
                <Text style={[s.checkInDate, { color: colors.mutedForeground }]}>
                  {formatDate(checkIn.date)}
                </Text>
                <View style={s.checkInBadges}>
                  {checkIn.didExercise && (
                    <View style={[s.badge, { backgroundColor: colors.primary + "20" }]}>
                      <Feather name="activity" size={12} color={colors.primary} />
                    </View>
                  )}
                  {checkIn.drankWater && (
                    <View style={[s.badge, { backgroundColor: "#3B82F620" }]}>
                      <Feather name="droplet" size={12} color="#3B82F6" />
                    </View>
                  )}
                  {checkIn.ateWell && (
                    <View style={[s.badge, { backgroundColor: "#F59E0B20" }]}>
                      <Feather name="coffee" size={12} color="#F59E0B" />
                    </View>
                  )}
                </View>
              </View>
              {checkIn.note ? (
                <Text style={[s.checkInNote, { color: colors.foreground }]} numberOfLines={2}>
                  {checkIn.note}
                </Text>
              ) : null}
            </View>
          ))}
        </>
      )}

      {canViewClinicalData && (checkIns?.length ?? 0) === 0 && !isLoading && (
        <View style={s.empty}>
          <Feather name="inbox" size={32} color={colors.border} />
          <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
            Nenhum check-in registrado ainda.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    container: { paddingHorizontal: 20 },
    topBar: { marginBottom: 16 },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    profileSection: { alignItems: "center", marginBottom: 24, gap: 6 },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    initials: { fontSize: 30, fontFamily: "Inter_700Bold", color: "#fff" },
    name: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    email: { fontSize: 13, fontFamily: "Inter_400Regular" },
    paymentBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginTop: 8,
    },
    paymentBadgeText: { fontSize: 12, fontFamily: "Inter_500Medium" },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 10,
      marginTop: 4,
    },
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 16, flexWrap: "wrap" },
    card: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 20, gap: 12 },
    cardTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    xpRow: { flexDirection: "row", alignItems: "center" },
    xpCol: { flex: 1, alignItems: "center", gap: 2 },
    xpDivider: { width: 1, height: 36, marginHorizontal: 4 },
    xpValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
    xpLabel: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
    divider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
    weightRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    weightDate: { fontSize: 13, fontFamily: "Inter_400Regular" },
    weightValue: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    checkInCard: {
      borderRadius: 12,
      borderWidth: 1,
      padding: 14,
      marginBottom: 10,
      gap: 6,
    },
    checkInHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    checkInDate: { fontSize: 12, fontFamily: "Inter_400Regular" },
    checkInBadges: { flexDirection: "row", gap: 6 },
    badge: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
    checkInNote: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
    chartLegend: { fontSize: 11, fontFamily: "Inter_400Regular", marginBottom: 8 },
    empty: { alignItems: "center", paddingTop: 40, gap: 10 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  });
}
