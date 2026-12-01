import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Image,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useListMyClinics, useGetMe, useSelectClinic } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { resolveLogoUri } from "@/utils/logoUrl";

type ClinicItem = {
  id: number;
  name: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
};

const RAINBOW = ["#FF6B6B", "#FFD93D", "#6BCB77", "#4ECDC4", "#45B7D1", "#A78BFA", "#F472B6"];

function ClinicLogo({ clinic }: { clinic: ClinicItem }) {
  const initials = clinic.name.slice(0, 2).toUpperCase();
  const bg = clinic.primaryColor ?? "#16a34a";

  const uri = resolveLogoUri(clinic.logoUrl);
  if (uri) {
    return <Image source={{ uri }} style={logoStyles.img} resizeMode="cover" />;
  }
  return (
    <View style={[logoStyles.placeholder, { backgroundColor: bg }]}>
      <Text style={logoStyles.initials}>{initials}</Text>
    </View>
  );
}

const logoStyles = StyleSheet.create({
  img: { width: 52, height: 52, borderRadius: 12 },
  placeholder: { width: 52, height: 52, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#ffffff" },
});

export default function SelectClinicScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { selectClinic, signOut, role, selectedClinicId: savedClinicId } = useAuth();
  const [selected, setSelected] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [autoSelecting, setAutoSelecting] = useState(false);
  const autoAttemptedRef = useRef(false);

  const { data: clinics, isLoading: clinicsLoading } = useListMyClinics();
  const { data: me, isLoading: meLoading } = useGetMe();
  const selectClinicMutation = useSelectClinic();

  const isStaff = role === "clinic_owner" || role === "profissional_saude";
  const homeRoute = isStaff ? "/(staff-tabs)" : "/(tabs)";

  async function doSelectClinic(clinicId: number, clinicName: string) {
    setConfirming(true);
    try {
      const result = await selectClinicMutation.mutateAsync({ data: { clinicId } });
      await selectClinic(clinicId, clinicName, result.token);
      router.replace(homeRoute as never);
    } catch (err: any) {
      setConfirming(false);
      const msg = err?.response?.data?.error;
      Alert.alert("Erro", msg ?? "Não foi possível selecionar a clínica. Tente novamente.");
    }
  }

  useEffect(() => {
    if (!clinics || autoAttemptedRef.current) return;

    if (clinics.length === 0) {
      router.replace(homeRoute as never);
    } else if (clinics.length === 1) {
      autoAttemptedRef.current = true;
      setSelected(clinics[0].id);
      setAutoSelecting(true);
      doSelectClinic(clinics[0].id, clinics[0].name).finally(() => {
        setAutoSelecting(false);
      });
    } else if (savedClinicId !== null && clinics.some((c) => c.id === savedClinicId)) {
      setSelected(savedClinicId);
    }
  }, [clinics]);

  async function handleContinue() {
    if (selected === null || !clinics || confirming || autoSelecting) return;
    const clinic = clinics.find((c) => c.id === selected);
    if (!clinic) return;
    await doSelectClinic(clinic.id, clinic.name);
  }

  async function handleBack() {
    await signOut();
    router.replace("/auth");
  }

  const s = makeStyles(colors);
  const isLoading = clinicsLoading || meLoading;
  const patientName = me?.name ?? "";

  if (isLoading || autoSelecting || confirming) {
    return (
      <View style={[s.loadingContainer, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.header}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={handleBack}
          activeOpacity={0.7}
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Selecione um perfil</Text>
      </View>

      <View style={s.rainbowBar}>
        {RAINBOW.map((c) => (
          <View key={c} style={[s.rainbowSegment, { backgroundColor: c }]} />
        ))}
      </View>

      <FlatList
        data={clinics ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={s.listContent}
        renderItem={({ item }) => {
          const isSelected = selected === item.id;
          return (
            <TouchableOpacity
              style={[s.clinicRow, isSelected && s.clinicRowSelected]}
              onPress={() => setSelected(item.id)}
              activeOpacity={0.8}
            >
              <ClinicLogo clinic={item} />
              <View style={s.clinicInfo}>
                <Text style={s.clinicName}>{item.name.toUpperCase()}</Text>
                {patientName ? <Text style={s.patientName}>{patientName}</Text> : null}
              </View>
              <View style={[s.radio, isSelected && s.radioSelected]}>
                {isSelected && <View style={s.radioDot} />}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyText}>
              Você ainda não está inscrito em nenhuma clínica.
            </Text>
          </View>
        }
      />

      {(clinics?.length ?? 0) > 0 && (
        <View style={s.footer}>
          <TouchableOpacity
            style={[s.continueBtn, (!selected || confirming) && s.continueBtnDisabled]}
            onPress={handleContinue}
            disabled={!selected || confirming}
            activeOpacity={0.85}
          >
            <Text style={s.continueBtnText}>Escolha para continuar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 16,
      gap: 16,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    rainbowBar: {
      flexDirection: "row",
      height: 4,
      marginHorizontal: 20,
      borderRadius: 2,
      overflow: "hidden",
      marginBottom: 24,
    },
    rainbowSegment: { flex: 1 },
    listContent: { paddingHorizontal: 20, gap: 12 },
    clinicRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: colors.border,
      padding: 14,
    },
    clinicRowSelected: {
      borderColor: colors.primary,
    },
    clinicInfo: { flex: 1 },
    clinicName: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      letterSpacing: 0.4,
    },
    patientName: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginTop: 2,
    },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    radioSelected: { borderColor: colors.primary },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    empty: {
      alignItems: "center",
      paddingTop: 60,
      paddingHorizontal: 32,
    },
    emptyText: {
      textAlign: "center",
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      lineHeight: 22,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 16,
    },
    continueBtn: {
      backgroundColor: colors.foreground,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
    },
    continueBtnDisabled: { opacity: 0.35 },
    continueBtnText: {
      color: colors.background,
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
    },
  });
}
