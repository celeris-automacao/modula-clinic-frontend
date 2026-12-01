import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useListPatients } from "@workspace/api-client-react";
import type { Patient } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { resolveAvatarUri } from "@/utils/avatarUrl";

function PatientAvatar({ patient, size = 44 }: { patient: Patient; size?: number }) {
  const colors = useColors();
  const initials = patient.name
    ? patient.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "P";

  const uri = resolveAvatarUri(patient.avatarUrl);
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#fff", fontSize: size * 0.35, fontFamily: "Inter_700Bold" }}>
        {initials}
      </Text>
    </View>
  );
}

export default function PatientsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  // Weight/XP are clinical data — not shown to secretaria, matching the web
  // cockpit where clinical fields are gated to profissional_saude only.
  const canViewClinicalData = role !== "secretaria";
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: patients, isLoading } = useListPatients(
    search ? { search } : undefined
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
    setRefreshing(false);
  }, [queryClient]);

  const s = styles(colors);

  function renderPatient({ item }: { item: Patient }) {
    return (
      <TouchableOpacity
        style={s.patientRow}
        onPress={() => router.push(("/(staff-tabs)/patient-detail?patientId=" + item.id) as any)}
        activeOpacity={0.75}
      >
        <PatientAvatar patient={item} size={46} />
        <View style={s.patientInfo}>
          <Text style={s.patientName}>{item.name}</Text>
          <View style={s.metaRow}>
            {canViewClinicalData && item.currentWeight != null && (
              <Text style={[s.metaTag, { color: colors.mutedForeground }]}>
                {item.currentWeight.toFixed(1)} kg
              </Text>
            )}
            {canViewClinicalData && (item.totalXp ?? 0) > 0 && (
              <Text style={[s.metaTag, { color: colors.primary }]}>
                ⚡ {item.totalXp} XP
              </Text>
            )}
          </View>
        </View>
        <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <View style={[s.header, { paddingTop: topInset + 16 }]}>
        <Text style={s.title}>Pacientes</Text>
        <View style={[s.searchRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[s.searchInput, { color: colors.foreground }]}
            placeholder="Buscar paciente..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={patients ?? []}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderPatient}
          contentContainerStyle={[
            s.list,
            { paddingBottom: bottomInset + 100 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          ItemSeparatorComponent={() => (
            <View style={[s.separator, { backgroundColor: colors.border }]} />
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Feather name="users" size={40} color={colors.border} />
              <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
                {search ? "Nenhum paciente encontrado." : "Nenhum paciente cadastrado."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    header: {
      paddingHorizontal: 20,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: 12,
    },
    title: {
      fontSize: 28,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 10,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
    },
    loading: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { paddingHorizontal: 20, paddingTop: 8 },
    patientRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 14,
      gap: 12,
    },
    patientInfo: { flex: 1 },
    patientName: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    metaRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 3,
      flexWrap: "wrap",
    },
    metaTag: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    separator: { height: StyleSheet.hairlineWidth },
    empty: {
      alignItems: "center",
      paddingTop: 60,
      gap: 12,
    },
    emptyText: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
  });
}
