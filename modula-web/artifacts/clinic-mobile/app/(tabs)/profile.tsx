import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Platform,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import {
  useGetXpSummary,
  useGetXpHeatmap,
  useListSabotageNotes,
  useListAppointments,
  useGetClinicPublicPageLink,
  useGetMyConsent,
  useGrantConsent,
  useRevokeConsent,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { resolveLogoUri } from "@/utils/logoUrl";
import { resolveAvatarUri } from "@/utils/avatarUrl";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";
import { XpBar } from "@/components/XpBar";
import { StreakBadge } from "@/components/StreakBadge";
import { StreakHeatmap } from "@/components/StreakHeatmap";
import { useCachedBranding } from "@/hooks/useCachedBranding";
import { useWeightReminder } from "@/hooks/useWeightReminder";
import { useWaterReminder } from "@/hooks/useWaterReminder";
import { useAppointmentReminderLeadTime } from "@/hooks/useAppointmentReminderLeadTime";
import { syncAppointmentReminders } from "@/hooks/appointmentReminders";
import { useProfileEditor } from "@/hooks/useProfileEditor";
import { ReminderSettingRow } from "@/components/ReminderSettingRow";
import { AppointmentReminderLeadTimeRow } from "@/components/AppointmentReminderLeadTimeRow";
import { ProfileEditModal } from "@/components/ProfileEditModal";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { formatDisplayDate as formatDate } from "@/utils/dateFormat";

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut, token } = useAuth();
  const queryClient = useQueryClient();
  const { width: windowWidth } = useWindowDimensions();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [refreshing, setRefreshing] = useState(false);
  const weightReminder = useWeightReminder();
  const waterReminder = useWaterReminder();
  const { data: myAppointments, isSuccess: myAppointmentsLoaded } = useListAppointments(undefined, {
    query: { queryKey: ["my-appointments"], enabled: Platform.OS !== "web" },
  });
  const appointmentReminderLeadTime = useAppointmentReminderLeadTime(() => {
    if (!myAppointmentsLoaded) return;
    void syncAppointmentReminders(myAppointments);
  });

  const {
    me,
    patient,
    avatarUploading,
    handlePickAvatar,
    editProfileOpen,
    editDob,
    setEditDob,
    editPhone,
    setEditPhone,
    editAllergies,
    setEditAllergies,
    editHasAllergies,
    setEditHasAllergies,
    editMedicalConditions,
    setEditMedicalConditions,
    editDietaryRestrictions,
    setEditDietaryRestrictions,
    editHasDietaryRestrictions,
    setEditHasDietaryRestrictions,
    editPsychologyNotes,
    setEditPsychologyNotes,
    editPhysicalActivityNotes,
    setEditPhysicalActivityNotes,
    editEndocrinologyNotes,
    setEditEndocrinologyNotes,
    editCpf,
    setEditCpf,
    editRg,
    setEditRg,
    editAddressStreet,
    setEditAddressStreet,
    editAddressNumber,
    setEditAddressNumber,
    editAddressComplement,
    setEditAddressComplement,
    editAddressNeighborhood,
    setEditAddressNeighborhood,
    editAddressCity,
    setEditAddressCity,
    editAddressState,
    setEditAddressState,
    editAddressZip,
    setEditAddressZip,
    editSaving,
    editError,
    openEditProfile,
    closeEditProfile,
    handleSaveProfile,
  } = useProfileEditor(true);

  const now = useMemo(() => new Date(), []);
  const [heatmapOffset, setHeatmapOffset] = useState(0);

  const heatmapYear = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth() - heatmapOffset, 1);
    return d.getFullYear();
  }, [now, heatmapOffset]);

  const heatmapMonth = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth() - heatmapOffset, 1);
    return d.getMonth();
  }, [now, heatmapOffset]);

  const heatmapFrom = useMemo(
    () => `${heatmapYear}-${String(heatmapMonth + 1).padStart(2, "0")}-01`,
    [heatmapYear, heatmapMonth],
  );

  const heatmapTo = useMemo(() => {
    const lastDay = new Date(heatmapYear, heatmapMonth + 1, 0).getDate();
    return `${heatmapYear}-${String(heatmapMonth + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  }, [heatmapYear, heatmapMonth]);

  const meLoading = !me;
  const { data: xp } = useGetXpSummary({}, { query: { enabled: !!me, queryKey: ["xp-summary"] } });
  const { data: notes } = useListSabotageNotes({ limit: 5 });
  const { data: heatmapDays, isLoading: heatmapLoading, isError: heatmapError } = useGetXpHeatmap(
    { from: heatmapFrom, to: heatmapTo },
    { query: { enabled: !!me, queryKey: ["xp-heatmap", heatmapFrom, heatmapTo] } },
  );
  const { clinicName, logoUrl: rawLogoUrl, isLoading: brandingLoading } = useCachedBranding();
  const clinicLogoUrl = resolveLogoUri(rawLogoUrl);
  const { data: publicPageLink } = useGetClinicPublicPageLink({
    query: { enabled: !!me, queryKey: ["clinic-public-page-link"] },
  });

  const { data: consentStatus, isFetched: consentFetched, refetch: refetchConsent } = useGetMyConsent({
    query: { enabled: !!me, queryKey: ["my-consent"] },
  });
  const grantConsentMutation = useGrantConsent();
  const revokeConsentMutation = useRevokeConsent();
  const [exportLoading, setExportLoading] = useState(false);

  function handleOpenPublicPage() {
    if (!publicPageLink?.slug) return;
    const base = resolveApiBaseUrl();
    Linking.openURL(`${base}/p/${publicPageLink.slug}`);
  }

  function handleRevokeConsent() {
    const doRevoke = async () => {
      try {
        await revokeConsentMutation.mutateAsync({});
        await refetchConsent();
        if (Platform.OS === "web") {
          window.alert("Consentimento revogado com sucesso.");
        } else {
          Alert.alert("Consentimento revogado", "Seu consentimento foi revogado. Você pode regratar a qualquer momento.");
        }
      } catch {
        if (Platform.OS === "web") {
          window.alert("Não foi possível revogar o consentimento.");
        } else {
          Alert.alert("Erro", "Não foi possível revogar o consentimento.");
        }
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Deseja revogar seu consentimento de uso de dados? Você pode re-consentir a qualquer momento.")) {
        void doRevoke();
      }
      return;
    }

    Alert.alert(
      "Revogar consentimento",
      "Deseja revogar seu consentimento de uso de dados? Você pode re-consentir a qualquer momento.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Revogar", style: "destructive", onPress: doRevoke },
      ]
    );
  }

  function handleGrantConsent() {
    const doGrant = async () => {
      try {
        await grantConsentMutation.mutateAsync({ data: { version: "1.0" } });
        await refetchConsent();
        if (Platform.OS === "web") {
          window.alert("Consentimento concedido com sucesso.");
        } else {
          Alert.alert("Consentimento concedido", "Seu consentimento foi registrado com sucesso.");
        }
      } catch {
        if (Platform.OS === "web") {
          window.alert("Não foi possível registrar o consentimento.");
        } else {
          Alert.alert("Erro", "Não foi possível registrar o consentimento.");
        }
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Deseja conceder novamente seu consentimento de uso de dados?")) {
        void doGrant();
      }
      return;
    }

    Alert.alert(
      "Conceder consentimento",
      "Deseja conceder novamente seu consentimento de uso de dados?",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Conceder", onPress: doGrant },
      ]
    );
  }

  async function handleExportData() {
    if (!token) return;
    setExportLoading(true);
    try {
      const baseUrl = resolveApiBaseUrl();
      const resp = await fetch(`${baseUrl}/api/patients/me/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error("Erro ao exportar dados");
      const json = await resp.json();
      const jsonStr = JSON.stringify(json, null, 2);

      if (Platform.OS === "web") {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "meus-dados.json";
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const { cacheDirectory, writeAsStringAsync } = await import("expo-file-system/legacy");
        const fileUri = `${cacheDirectory}meus-dados.json`;
        await writeAsStringAsync(fileUri, jsonStr, { encoding: "utf8" });
        const Sharing = await import("expo-sharing");
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(fileUri, {
            mimeType: "application/json",
            dialogTitle: "Exportar meus dados",
            UTI: "public.json",
          });
        } else {
          Alert.alert("Indisponível", "Compartilhamento não disponível neste dispositivo.");
        }
      }
    } catch {
      if (Platform.OS === "web") {
        window.alert("Não foi possível exportar seus dados.");
      } else {
        Alert.alert("Erro", "Não foi possível exportar seus dados.");
      }
    } finally {
      setExportLoading(false);
    }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  async function handleSignOut() {
    const doSignOut = async () => {
      await signOut();
      queryClient.clear();
      router.replace("/auth");
    };

    if (Platform.OS === "web") {
      if (window.confirm("Tem certeza que deseja sair?")) {
        await doSignOut();
      }
      return;
    }

    Alert.alert("Sair", "Tem certeza que deseja sair?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: doSignOut },
    ]);
  }

  const s = styles(colors);

  if (meLoading) {
    return (
      <View style={[s.loadingContainer, { paddingTop: topInset }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const initials = me?.name
    ? me.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "P";

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        s.container,
        { paddingTop: topInset + 16, paddingBottom: bottomInset + 100 },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Avatar */}
      <View style={s.avatarSection}>
        <TouchableOpacity onPress={handlePickAvatar} activeOpacity={0.8} style={s.avatarWrapper}>
          {resolveAvatarUri(me?.avatarUrl) ? (
            <Image
              source={{ uri: resolveAvatarUri(me?.avatarUrl)! }}
              style={s.avatar}
            />
          ) : (
            <View style={[s.avatar, { backgroundColor: colors.primary }]}>
              <Text style={s.initials}>{initials}</Text>
            </View>
          )}
          <View style={s.avatarEditBadge}>
            {avatarUploading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="camera" size={12} color="#fff" />
            )}
          </View>
        </TouchableOpacity>
        <Text style={s.name}>{me?.name ?? "Paciente"}</Text>
        <Text style={[s.email, { color: colors.mutedForeground }]}>
          {me?.email ?? ""}
        </Text>
        {!!me?.patientId && (
          <TouchableOpacity
            onPress={openEditProfile}
            activeOpacity={0.7}
            style={[s.editProfileBtn, { borderColor: colors.border }]}
          >
            <Feather name="edit-2" size={13} color={colors.primary} />
            <Text style={[s.editProfileBtnText, { color: colors.primary }]}>Editar perfil</Text>
          </TouchableOpacity>
        )}
        {xp && <XpBar totalXp={xp.totalXp} compact />}
      </View>

      {/* XP card */}
      {xp && (
        <Card style={s.card}>
          <Text style={s.cardTitle}>Progresso XP</Text>
          <XpBar totalXp={xp.totalXp} />
          <StreakBadge streak={xp.currentStreak ?? 0} />
          <View style={s.xpStatsRow}>
            <View style={s.xpStat}>
              <Text style={[s.xpStatValue, { color: colors.primary }]}>
                {xp.currentWeekGoalsCompleted ?? 0}
              </Text>
              <Text style={[s.xpStatLabel, { color: colors.mutedForeground }]}>
                dias perfeitos
              </Text>
            </View>
            <View style={s.xpStat}>
              <Text style={[s.xpStatValue, { color: colors.primary }]}>
                {xp.weeklyXp}
              </Text>
              <Text style={[s.xpStatLabel, { color: colors.mutedForeground }]}>
                XP esta semana
              </Text>
            </View>
            <View style={s.xpStat}>
              <Text style={[s.xpStatValue, { color: colors.primary }]}>
                {xp.level}
              </Text>
              <Text style={[s.xpStatLabel, { color: colors.mutedForeground }]}>
                nível
              </Text>
            </View>
          </View>
        </Card>
      )}

      {/* Streak heatmap */}
      <Card style={s.card}>
        <View style={s.heatmapHeader}>
          <Text style={s.cardTitle}>Histórico de metas</Text>
          <View style={s.heatmapNav}>
            <TouchableOpacity
              onPress={() => setHeatmapOffset((o) => o + 1)}
              activeOpacity={0.7}
              style={s.navBtn}
            >
              <Feather name="chevron-left" size={18} color={colors.foreground} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setHeatmapOffset((o) => Math.max(0, o - 1))}
              activeOpacity={0.7}
              style={[s.navBtn, { opacity: heatmapOffset === 0 ? 0.3 : 1 }]}
              disabled={heatmapOffset === 0}
            >
              <Feather name="chevron-right" size={18} color={colors.foreground} />
            </TouchableOpacity>
          </View>
        </View>
        {heatmapLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : heatmapError ? (
          <View style={{ alignItems: "center", paddingVertical: 16, gap: 8 }}>
            <Feather name="wifi-off" size={22} color={colors.mutedForeground} />
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
              Não foi possível carregar o histórico.
            </Text>
            <TouchableOpacity
              onPress={() => queryClient.invalidateQueries({ queryKey: ["xp-heatmap", heatmapFrom, heatmapTo] })}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: colors.primary }}>
                Tentar novamente
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <StreakHeatmap
            year={heatmapYear}
            month={heatmapMonth}
            days={heatmapDays ?? []}
            colors={colors}
            containerWidth={windowWidth - 40 - 32}
            onDayPress={(date) => router.push({ pathname: "/day-log" as any, params: { date } })}
          />
        )}
      </Card>

      {/* Documents & Address */}
      {!!me?.patientId && (
        <Card style={s.card}>
          <View style={s.infoCardHeader}>
            <Text style={s.cardTitle}>Documentos e endereço</Text>
            <TouchableOpacity onPress={openEditProfile} activeOpacity={0.7} testID="button-edit-docs">
              <Feather name="edit-2" size={15} color={colors.primary} />
            </TouchableOpacity>
          </View>
          <View style={s.infoRow}>
            <Text style={[s.infoLabel, { color: colors.mutedForeground }]}>CPF</Text>
            <Text style={[s.infoValue, { color: patient?.cpf ? colors.foreground : colors.mutedForeground }]}>
              {patient?.cpf ?? "Não informado"}
            </Text>
          </View>
          <View style={s.infoRow}>
            <Text style={[s.infoLabel, { color: colors.mutedForeground }]}>RG</Text>
            <Text style={[s.infoValue, { color: patient?.rg ? colors.foreground : colors.mutedForeground }]}>
              {patient?.rg ?? "Não informado"}
            </Text>
          </View>
          {(patient?.addressStreet || patient?.addressNumber || patient?.addressComplement || patient?.addressNeighborhood || patient?.addressCity || patient?.addressState || patient?.addressZip) ? (
            <View style={s.infoRow}>
              <Text style={[s.infoLabel, { color: colors.mutedForeground }]}>Endereço</Text>
              <Text style={[s.infoValue, { color: colors.foreground, flex: 1, textAlign: "right" }]} numberOfLines={3}>
                {[
                  [patient.addressStreet, patient.addressNumber].filter(Boolean).join(", "),
                  patient.addressComplement,
                  patient.addressNeighborhood,
                  [patient.addressCity, patient.addressState].filter(Boolean).join(" - "),
                  patient.addressZip,
                ].filter(Boolean).join("\n")}
              </Text>
            </View>
          ) : (
            <View style={s.infoRow}>
              <Text style={[s.infoLabel, { color: colors.mutedForeground }]}>Endereço</Text>
              <Text style={[s.infoValue, { color: colors.mutedForeground }]}>Não informado</Text>
            </View>
          )}
        </Card>
      )}

      {/* Sabotage notes */}
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>Notas de reflexão</Text>
        <TouchableOpacity
          onPress={() => router.push("/log-checkin")}
          activeOpacity={0.7}
        >
          <Feather name="plus" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {notes && notes.length > 0 ? (
        notes.map((note) => (
          <Card key={note.id} compact style={s.noteCard}>
            <Text style={[s.noteDate, { color: colors.mutedForeground }]}>
              {formatDate(note.createdAt)}
            </Text>
            <Text
              style={[s.noteText, { color: colors.foreground }]}
              numberOfLines={3}
            >
              {note.reason}
            </Text>
            {note.whatHappened && (
              <Text
                style={[s.noteDetail, { color: colors.mutedForeground }]}
                numberOfLines={2}
              >
                {note.whatHappened}
              </Text>
            )}
          </Card>
        ))
      ) : (
        <EmptyState
          icon="edit-3"
          description="Nenhuma nota ainda. Registre seus pensamentos e reflexões."
          size="tight"
        />
      )}

      {/* Notifications settings */}
      {Platform.OS !== "web" && (
        <Card style={s.settingsCard}>
          <Text style={s.settingsTitle}>Notificações</Text>
          <ReminderSettingRow
            testIDPrefix="water-reminder"
            icon="droplet"
            iconColor="#3B82F6"
            label="Lembrete de água"
            description="Requer permissão de notificação. Escolha o horário inicial e a frequência ao longo do dia."
            enabled={waterReminder.enabled ?? false}
            hour={waterReminder.hour}
            minute={waterReminder.minute}
            onToggle={waterReminder.toggle}
            onTimeChange={waterReminder.setTime}
            permissionBlocked={waterReminder.permissionBlocked}
            frequency={waterReminder.frequency}
            frequencyOptions={waterReminder.frequencyOptions}
            onFrequencyChange={waterReminder.setFrequency}
          />
          <View style={[s.settingsDivider, { borderColor: colors.border }]} />
          <ReminderSettingRow
            testIDPrefix="weight-reminder"
            icon="bell"
            iconColor={colors.primary}
            label="Lembrete de pesagem"
            description="Requer permissão de notificação. Escolha o horário e a frequência do lembrete."
            enabled={weightReminder.enabled ?? false}
            hour={weightReminder.hour}
            minute={weightReminder.minute}
            onToggle={weightReminder.toggle}
            onTimeChange={weightReminder.setTime}
            permissionBlocked={weightReminder.permissionBlocked}
            frequency={weightReminder.frequency}
            frequencyOptions={weightReminder.frequencyOptions}
            onFrequencyChange={weightReminder.setFrequency}
          />
          <View style={[s.settingsDivider, { borderColor: colors.border }]} />
          <AppointmentReminderLeadTimeRow
            selected={appointmentReminderLeadTime.selected}
            options={appointmentReminderLeadTime.options}
            onToggle={appointmentReminderLeadTime.toggle}
          />
        </Card>
      )}

      {/* Contracts shortcut */}
      <TouchableOpacity
        style={[s.publicPageBtn, { borderColor: colors.border }]}
        onPress={() => router.push("/contracts" as any)}
        activeOpacity={0.7}
        testID="button-open-contracts"
      >
        <Feather name="file-text" size={16} color={colors.primary} />
        <Text style={[s.publicPageBtnText, { color: colors.primary }]}>
          Meus contratos
        </Text>
      </TouchableOpacity>

      {/* Community shortcut */}
      <TouchableOpacity
        style={[s.publicPageBtn, { borderColor: colors.border }]}
        onPress={() => router.push("/community")}
        activeOpacity={0.7}
        testID="button-open-community"
      >
        <Feather name="users" size={16} color={colors.primary} />
        <Text style={[s.publicPageBtnText, { color: colors.primary }]}>
          Comunidade da clínica
        </Text>
      </TouchableOpacity>

      {/* Clinic public page shortcut */}
      {publicPageLink?.published && publicPageLink.slug && (
        <TouchableOpacity
          style={[s.publicPageBtn, { borderColor: colors.border }]}
          onPress={handleOpenPublicPage}
          activeOpacity={0.7}
          testID="button-open-public-page"
        >
          <Feather name="globe" size={16} color={colors.primary} />
          <Text style={[s.publicPageBtnText, { color: colors.primary }]}>
            Ver página da clínica
          </Text>
        </TouchableOpacity>
      )}

      {/* Privacy & LGPD */}
      <Card style={[s.card, { marginTop: 16 }]}>
        <View style={s.lgpdHeader}>
          <Feather name="shield" size={16} color={colors.primary} />
          <Text style={s.cardTitle}>{"Privacidade & LGPD"}</Text>
        </View>

        {/* Consent status */}
        <View style={[s.lgpdRow, { borderColor: colors.border }]}>
          <View style={s.lgpdRowLeft}>
            <Text style={[s.lgpdLabel, { color: colors.foreground }]}>Consentimento de dados</Text>
            <Text style={[s.lgpdSub, { color: colors.mutedForeground }]}>
              {consentStatus?.hasConsent
                ? `Ativo desde ${consentStatus.grantedAt ? new Date(consentStatus.grantedAt).toLocaleDateString("pt-BR") : "—"}`
                : "Não concedido"}
            </Text>
          </View>
          <View style={[s.lgpdBadge, { backgroundColor: consentStatus?.hasConsent ? colors.primary + "20" : colors.muted }]}>
            <Text style={[s.lgpdBadgeText, { color: consentStatus?.hasConsent ? colors.primary : colors.mutedForeground }]}>
              {consentStatus?.hasConsent ? "Ativo" : "Inativo"}
            </Text>
          </View>
        </View>

        {/* Grant consent — shown only when consent is confirmed inactive */}
        {consentFetched && !consentStatus?.hasConsent && (
          <TouchableOpacity
            style={[s.lgpdBtn, { borderColor: colors.primary, backgroundColor: colors.primary + "10" }]}
            onPress={handleGrantConsent}
            activeOpacity={0.7}
            disabled={grantConsentMutation.isPending}
            testID="button-grant-consent"
          >
            {grantConsentMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Feather name="check-circle" size={15} color={colors.primary} />
            )}
            <Text style={[s.lgpdBtnText, { color: colors.primary }]}>
              Conceder consentimento
            </Text>
          </TouchableOpacity>
        )}

        {/* Revoke consent */}
        <TouchableOpacity
          style={[s.lgpdBtn, { borderColor: colors.border }]}
          onPress={handleRevokeConsent}
          activeOpacity={0.7}
          disabled={revokeConsentMutation.isPending || !consentStatus?.hasConsent}
          testID="button-revoke-consent"
        >
          {revokeConsentMutation.isPending ? (
            <ActivityIndicator size="small" color={colors.mutedForeground} />
          ) : (
            <Feather name="x-circle" size={15} color={consentStatus?.hasConsent ? colors.foreground : colors.mutedForeground} />
          )}
          <Text style={[s.lgpdBtnText, { color: consentStatus?.hasConsent ? colors.foreground : colors.mutedForeground }]}>
            Revogar consentimento
          </Text>
        </TouchableOpacity>

        {/* Export data */}
        <TouchableOpacity
          style={[s.lgpdBtn, { borderColor: colors.border }]}
          onPress={handleExportData}
          activeOpacity={0.7}
          disabled={exportLoading}
          testID="button-export-data"
        >
          {exportLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Feather name="download" size={15} color={colors.primary} />
          )}
          <Text style={[s.lgpdBtnText, { color: colors.primary }]}>
            Baixar meus dados
          </Text>
        </TouchableOpacity>

        <Text style={[s.lgpdFootnote, { color: colors.mutedForeground }]}>
          Em conformidade com a LGPD — Lei 13.709/2018, Art. 18
        </Text>
      </Card>

      {/* Sobre */}
      <TouchableOpacity
        style={[s.publicPageBtn, { borderColor: colors.border }]}
        onPress={() => router.push("/sobre" as any)}
        activeOpacity={0.7}
        testID="button-sobre"
      >
        <Feather name="info" size={16} color={colors.primary} />
        <Text style={[s.publicPageBtnText, { color: colors.primary }]}>
          Sobre
        </Text>
      </TouchableOpacity>

      {/* Sign out */}
      <TouchableOpacity
        style={[s.signOutBtn, { borderColor: colors.destructive }]}
        onPress={handleSignOut}
        activeOpacity={0.7}
      >
        <Feather name="log-out" size={16} color={colors.destructive} />
        <Text style={[s.signOutText, { color: colors.destructive }]}>Sair da conta</Text>
      </TouchableOpacity>

      {/* Clinic branding footer */}
      {!brandingLoading && (
        <View style={s.brandingFooter}>
          {clinicLogoUrl ? (
            <Image source={{ uri: clinicLogoUrl }} style={s.brandingLogo} />
          ) : null}
          <Text style={[s.brandingName, { color: colors.mutedForeground }]}>
            {clinicName}
          </Text>
        </View>
      )}
    </ScrollView>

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
      editAllergies={editAllergies}
      setEditAllergies={setEditAllergies}
      editHasAllergies={editHasAllergies}
      setEditHasAllergies={setEditHasAllergies}
      editMedicalConditions={editMedicalConditions}
      setEditMedicalConditions={setEditMedicalConditions}
      editDietaryRestrictions={editDietaryRestrictions}
      setEditDietaryRestrictions={setEditDietaryRestrictions}
      editHasDietaryRestrictions={editHasDietaryRestrictions}
      setEditHasDietaryRestrictions={setEditHasDietaryRestrictions}
      editPsychologyNotes={editPsychologyNotes}
      setEditPsychologyNotes={setEditPsychologyNotes}
      editPhysicalActivityNotes={editPhysicalActivityNotes}
      setEditPhysicalActivityNotes={setEditPhysicalActivityNotes}
      editEndocrinologyNotes={editEndocrinologyNotes}
      setEditEndocrinologyNotes={setEditEndocrinologyNotes}
      editCpf={editCpf}
      setEditCpf={setEditCpf}
      editRg={editRg}
      setEditRg={setEditRg}
      editAddressStreet={editAddressStreet}
      setEditAddressStreet={setEditAddressStreet}
      editAddressNumber={editAddressNumber}
      setEditAddressNumber={setEditAddressNumber}
      editAddressComplement={editAddressComplement}
      setEditAddressComplement={setEditAddressComplement}
      editAddressNeighborhood={editAddressNeighborhood}
      setEditAddressNeighborhood={setEditAddressNeighborhood}
      editAddressCity={editAddressCity}
      setEditAddressCity={setEditAddressCity}
      editAddressState={editAddressState}
      setEditAddressState={setEditAddressState}
      editAddressZip={editAddressZip}
      setEditAddressZip={setEditAddressZip}
      editSaving={editSaving}
      editError={editError}
      onSave={handleSaveProfile}
      showMedicalFields
    />
    </>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    container: { paddingHorizontal: 20 },
    avatarSection: { alignItems: "center", marginBottom: 24, gap: 8 },
    avatarWrapper: {
      position: "relative",
      marginBottom: 4,
    },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarEditBadge: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "#fff",
    },
    initials: { fontSize: 32, fontFamily: "Inter_700Bold", color: "#fff" },
    name: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    email: { fontSize: 14, fontFamily: "Inter_400Regular" },
    editProfileBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 6,
      marginTop: 4,
    },
    editProfileBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    card: {
      marginBottom: 24,
      gap: 14,
    },
    cardTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    xpStatsRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      marginTop: 4,
    },
    xpStat: { alignItems: "center", gap: 2 },
    xpStatValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
    xpStatLabel: {
      fontSize: 11,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    noteCard: {
      marginBottom: 10,
      gap: 4,
    },
    noteDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
    noteText: { fontSize: 14, fontFamily: "Inter_600SemiBold", lineHeight: 20 },
    noteDetail: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
    heatmapHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    heatmapNav: {
      flexDirection: "row",
      gap: 4,
    },
    navBtn: {
      width: 32,
      height: 32,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    publicPageBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1.5,
      padding: 14,
      marginTop: 8,
    },
    publicPageBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    signOutBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1.5,
      padding: 14,
      marginTop: 8,
    },
    signOutText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    brandingFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 32,
      paddingTop: 20,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    brandingLogo: {
      width: 20,
      height: 20,
      borderRadius: 4,
      resizeMode: "contain",
    },
    brandingName: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    settingsCard: {
      marginBottom: 16,
      gap: 12,
    },
    settingsTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    settingsDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    infoCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
      paddingVertical: 2,
    },
    infoLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      flexShrink: 0,
    },
    infoValue: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      textAlign: "right",
    },
    lgpdHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    lgpdRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    lgpdRowLeft: { flex: 1, gap: 2 },
    lgpdLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
    lgpdSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
    lgpdBadge: {
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    lgpdBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    lgpdBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 10,
      paddingVertical: 11,
      paddingHorizontal: 14,
    },
    lgpdBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },
    lgpdFootnote: {
      fontSize: 11,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      marginTop: 4,
    },
  });
}
