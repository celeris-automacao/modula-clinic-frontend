import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Image,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useGetClinicBranding, useListDoctors, useGetClinicDashboard } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { resolveLogoUri } from "@/utils/logoUrl";
import { resolveAvatarUri } from "@/utils/avatarUrl";

function StatBox({ label, value, icon }: { label: string; value: string | number; icon: string }) {
  const colors = useColors();
  return (
    <View style={[statStyles.box, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Feather name={icon as any} size={20} color={colors.primary} />
      <Text style={[statStyles.value, { color: colors.foreground }]}>{value}</Text>
      <Text style={[statStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  box: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    alignItems: "center",
    gap: 6,
    minWidth: 90,
  },
  value: { fontSize: 22, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
});

export default function ClinicScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: branding, isLoading: brandingLoading } = useGetClinicBranding();
  const { data: doctors, isLoading: doctorsLoading } = useListDoctors();
  const { data: dashboard } = useGetClinicDashboard();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const isLoading = brandingLoading || doctorsLoading;
  const s = styles(colors);

  const logoUri = resolveLogoUri(branding?.logoUrl);

  if (role !== "clinic_owner") {
    return (
      <View style={[s.root, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }]}>
        <Feather name="lock" size={40} color={colors.border} />
        <Text style={[s.restrictedText, { color: colors.mutedForeground }]}>
          Apenas donos de clínica podem acessar esta seção.
        </Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={[s.root, s.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[s.container, { paddingTop: topInset + 16, paddingBottom: bottomInset + 100 }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      <Text style={s.title}>Clínica</Text>

      <View style={[s.brandingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={s.brandingRow}>
          {logoUri ? (
            <Image source={{ uri: logoUri }} style={s.logo} resizeMode="contain" />
          ) : (
            <View style={[s.logoPlaceholder, { backgroundColor: colors.primary + "20" }]}>
              <Feather name="home" size={24} color={colors.primary} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[s.clinicName, { color: colors.foreground }]}>
              {branding?.clinicName ?? "Clínica"}
            </Text>
          </View>
        </View>
      </View>

      {dashboard && (
        <>
          <Text style={s.sectionTitle}>Visão geral</Text>
          <View style={s.statsRow}>
            <StatBox label="Pacientes" value={dashboard.totalPatients ?? 0} icon="users" />
            <StatBox label="Profissionais" value={dashboard.totalDoctors ?? 0} icon="user-check" />
            <StatBox label="Ativos (semana)" value={dashboard.activeThisWeek ?? 0} icon="trending-up" />
          </View>
        </>
      )}

      <Text style={s.sectionTitle}>Profissionais</Text>
      {(doctors?.length ?? 0) === 0 ? (
        <View style={s.empty}>
          <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
            Nenhum profissional cadastrado.
          </Text>
        </View>
      ) : (
        <View style={[s.doctorsList, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {(doctors ?? []).map((doctor, i) => {
            const initials = doctor.name
              ? doctor.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
              : "M";
            const avatarUri = resolveAvatarUri(doctor.avatarUrl);

            return (
              <View key={doctor.id}>
                {i > 0 && <View style={[s.divider, { backgroundColor: colors.border }]} />}
                <View style={s.doctorRow}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={s.doctorAvatar} />
                  ) : (
                    <View style={[s.doctorAvatar, { backgroundColor: colors.secondary }]}>
                      <Text style={[s.doctorInitials, { color: colors.primary }]}>{initials}</Text>
                    </View>
                  )}
                  <View style={s.doctorInfo}>
                    <Text style={[s.doctorName, { color: colors.foreground }]}>{doctor.name}</Text>
                    <Text style={[s.doctorEmail, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {doctor.email}
                    </Text>
                    <Text style={[s.specialty, { color: colors.mutedForeground }]}>
                      {doctor.specialty}
                    </Text>
                  </View>
                  <Text style={[s.patientCount, { color: colors.mutedForeground }]}>
                    {doctor.patientCount} pac.
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    center: { justifyContent: "center", alignItems: "center" },
    container: { paddingHorizontal: 20 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 16 },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginTop: 8,
      marginBottom: 10,
    },
    brandingCard: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 16,
      marginBottom: 20,
    },
    brandingRow: { flexDirection: "row", alignItems: "center", gap: 14 },
    logo: { width: 60, height: 60, borderRadius: 12 },
    logoPlaceholder: {
      width: 60,
      height: 60,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    clinicName: { fontSize: 18, fontFamily: "Inter_700Bold" },
    colorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
    colorDot: { width: 14, height: 14, borderRadius: 7 },
    colorLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 20, flexWrap: "wrap" },
    doctorsList: {
      borderRadius: 14,
      borderWidth: 1,
      overflow: "hidden",
      marginBottom: 20,
    },
    doctorRow: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      gap: 12,
    },
    doctorAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    doctorInitials: { fontSize: 14, fontFamily: "Inter_700Bold" },
    doctorInfo: { flex: 1 },
    doctorName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    doctorEmail: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
    specialty: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
    patientCount: { fontSize: 12, fontFamily: "Inter_400Regular" },
    divider: { height: StyleSheet.hairlineWidth },
    empty: { alignItems: "center", paddingVertical: 24 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
    restrictedText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      marginTop: 16,
      paddingHorizontal: 40,
    },
  });
}
