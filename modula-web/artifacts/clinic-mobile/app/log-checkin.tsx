import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  TextInput,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListCheckIns,
  useCreateCheckIn,
  useUpdateCheckIn,
  useListSabotageNotes,
  useCreateSabotageNote,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { PhotoPicker } from "@/components/PhotoPicker";
import { isoToDisplayDate as formatDate } from "@/utils/dateFormat";

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

const REASON_OPTIONS = [
  { value: "Compulsão alimentar", icon: "alert-circle" },
  { value: "Refeição pulada", icon: "coffee" },
  { value: "Exercício pulado", icon: "activity" },
  { value: "Pressão social", icon: "users" },
  { value: "Estresse", icon: "zap" },
  { value: "Outro", icon: "more-horizontal" },
] as const;

export default function LogCheckInScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const today = todayISO();

  const { data: existing } = useListCheckIns(
    { startDate: today, endDate: today, limit: 1 },
    { query: { queryKey: ["checkin-today"] } }
  );
  const todayCheckIn = existing?.[0];

  const { data: existingSabotageNotes } = useListSabotageNotes(
    { limit: 50 },
    { query: { queryKey: ["sabotage-notes-today"] } }
  );
  const todaySabotageNote = existingSabotageNotes?.find((n) => n.date === today);

  const [note, setNote] = useState(todayCheckIn?.note ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(todayCheckIn?.photoUrl ?? null);
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [whatHappened, setWhatHappened] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current || !todayCheckIn) return;
    hydrated.current = true;
    setNote(todayCheckIn.note ?? "");
    setPhotoUrl(todayCheckIn.photoUrl ?? null);
  }, [todayCheckIn]);

  const hydratedReason = useRef(false);
  useEffect(() => {
    if (hydratedReason.current || !todaySabotageNote) return;
    hydratedReason.current = true;
    const isKnownReason = REASON_OPTIONS.some((opt) => opt.value === todaySabotageNote.reason);
    if (isKnownReason) {
      setReason(todaySabotageNote.reason);
    } else {
      setReason("Outro");
      setCustomReason(todaySabotageNote.reason);
    }
    setWhatHappened(todaySabotageNote.whatHappened ?? "");
  }, [todaySabotageNote]);

  const createCheckIn = useCreateCheckIn();
  const updateCheckIn = useUpdateCheckIn();
  const createSabotageNote = useCreateSabotageNote();

  async function handleSave() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (todayCheckIn) {
        await updateCheckIn.mutateAsync({
          checkInId: todayCheckIn.id,
          data: {
            note: note.trim() || undefined,
            photoUrl: photoUrl ?? undefined,
          },
        });
      } else {
        await createCheckIn.mutateAsync({
          data: {
            date: today,
            note: note.trim() || undefined,
            photoUrl: photoUrl ?? undefined,
          },
        });
      }

      const finalReason = reason === "Outro" ? customReason.trim() : reason;
      if (finalReason && !todaySabotageNote) {
        await createSabotageNote.mutateAsync({
          data: {
            date: today,
            reason: finalReason,
            whatHappened: whatHappened.trim() || undefined,
          },
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await queryClient.invalidateQueries();
      router.back();
    } catch {
      Alert.alert("Erro", "Não foi possível salvar o check-in.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const s = styles(colors);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[s.header, { paddingTop: topInset + 8 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={s.closeBtn}
          activeOpacity={0.7}
        >
          <Feather name="x" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Nota do dia</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={[s.content, { paddingBottom: bottomInset + 40 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={20}
      >
        <Text style={[s.dateLabel, { color: colors.mutedForeground }]}>
          {formatDate(today)}
        </Text>

        <Text style={s.sectionTitle}>Como foi seu dia?</Text>
        <TextInput
          style={[
            s.notesInput,
            {
              backgroundColor: colors.muted,
              borderColor: colors.border,
              color: colors.foreground,
            },
          ]}
          placeholder="Escreva suas observações, dificuldades ou conquistas do dia..."
          placeholderTextColor={colors.mutedForeground}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          autoFocus={!todayCheckIn}
        />

        <Text style={s.sectionTitle}>Foto de progresso (opcional)</Text>
        <PhotoPicker
          label="Foto do dia"
          description="Registre uma foto geral do seu progresso de hoje."
          value={photoUrl}
          onChange={setPhotoUrl}
        />

        <Text style={s.sectionTitle}>O que aconteceu?</Text>
        <View style={s.reasonGrid}>
          {REASON_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                s.reasonBtn,
                {
                  backgroundColor: reason === opt.value ? colors.secondary : colors.card,
                  borderColor: reason === opt.value ? colors.primary : colors.border,
                },
              ]}
              onPress={() => {
                setReason(reason === opt.value ? "" : opt.value);
                Haptics.selectionAsync();
              }}
              activeOpacity={0.7}
            >
              <Feather
                name={opt.icon as any}
                size={16}
                color={reason === opt.value ? colors.primary : colors.mutedForeground}
              />
              <Text
                style={[
                  s.reasonLabel,
                  { color: reason === opt.value ? colors.primary : colors.foreground },
                ]}
              >
                {opt.value}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {reason === "Outro" && (
          <>
            <Text style={s.label}>Descreva o motivo</Text>
            <TextInput
              style={[
                s.textInput,
                {
                  backgroundColor: colors.muted,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
              placeholder="Qual foi o motivo?"
              placeholderTextColor={colors.mutedForeground}
              value={customReason}
              onChangeText={setCustomReason}
            />
          </>
        )}

        <Text style={s.label}>O que exatamente aconteceu? (opcional)</Text>
        <TextInput
          style={[
            s.textAreaInput,
            {
              backgroundColor: colors.muted,
              borderColor: colors.border,
              color: colors.foreground,
            },
          ]}
          placeholder="Descreva a situação com mais detalhes..."
          placeholderTextColor={colors.mutedForeground}
          value={whatHappened}
          onChangeText={setWhatHappened}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
        />

        <View style={[s.activityLinks, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[s.activityLinksTitle, { color: colors.mutedForeground }]}>
            Registre suas atividades do dia:
          </Text>
          <TouchableOpacity
            style={s.activityLinkRow}
            onPress={() => router.push("/log-water")}
            activeOpacity={0.7}
          >
            <View style={[s.activityLinkIcon, { backgroundColor: "#3B82F620" }]}>
              <Feather name="droplet" size={16} color="#3B82F6" />
            </View>
            <Text style={[s.activityLinkText, { color: colors.foreground }]}>Registrar água</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <View style={[s.divider, { backgroundColor: colors.border }]} />
          <TouchableOpacity
            style={s.activityLinkRow}
            onPress={() => router.push("/log-exercise")}
            activeOpacity={0.7}
          >
            <View style={[s.activityLinkIcon, { backgroundColor: `${colors.primary}20` }]}>
              <Feather name="activity" size={16} color={colors.primary} />
            </View>
            <Text style={[s.activityLinkText, { color: colors.foreground }]}>Registrar treino</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <View style={[s.divider, { backgroundColor: colors.border }]} />
          <TouchableOpacity
            style={s.activityLinkRow}
            onPress={() => router.push("/calories")}
            activeOpacity={0.7}
            testID="log-checkin-calories-link"
          >
            <View style={[s.activityLinkIcon, { backgroundColor: "#F59E0B20" }]}>
              <Feather name="coffee" size={16} color="#F59E0B" />
            </View>
            <Text style={[s.activityLinkText, { color: colors.foreground }]}>Registrar refeição</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[s.saveBtn, { backgroundColor: colors.primary }, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.saveBtnText}>
              {todayCheckIn ? "Atualizar nota" : "Salvar nota"}
            </Text>
          )}
        </TouchableOpacity>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    content: { paddingHorizontal: 20, paddingTop: 16 },
    dateLabel: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      marginBottom: 20,
      textTransform: "capitalize",
    },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 12,
      marginTop: 4,
    },
    notesInput: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginBottom: 24,
      minHeight: 120,
    },
    label: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 10,
    },
    reasonGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 },
    reasonBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 10,
      borderWidth: 1.5,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    reasonLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
    textInput: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginBottom: 20,
    },
    textAreaInput: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginBottom: 24,
      minHeight: 110,
    },
    activityLinks: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      marginBottom: 24,
    },
    activityLinksTitle: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      marginBottom: 12,
    },
    activityLinkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
    },
    activityLinkIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    activityLinkText: {
      flex: 1,
      fontSize: 14,
      fontFamily: "Inter_500Medium",
    },
    divider: { height: 1, marginVertical: 2 },
    saveBtn: { borderRadius: 14, padding: 16, alignItems: "center" },
    saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  });
}
