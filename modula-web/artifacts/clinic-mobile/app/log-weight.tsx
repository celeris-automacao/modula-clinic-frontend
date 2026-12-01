import React, { useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateWeightEntry, useListWeightEntries } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { PhotoPicker } from "@/components/PhotoPicker";
import { LogScreenHeader } from "@/components/LogScreenHeader";

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

export default function LogWeightScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const createEntry = useCreateWeightEntry();
  const { data: recentEntries } = useListWeightEntries({ limit: 1 });
  const alreadyLoggedToday =
    recentEntries != null &&
    recentEntries.length > 0 &&
    recentEntries[0]!.date === todayISO();

  async function handleSave() {
    const w = parseFloat(weight.replace(",", "."));
    if (isNaN(w) || w < 20 || w > 500) {
      Alert.alert("Peso inválido", "Por favor, insira um peso válido em kg (20–500).");
      return;
    }
    setSaving(true);
    try {
      await createEntry.mutateAsync({
        data: {
          date: todayISO(),
          weightKg: w,
          note: note.trim() || undefined,
          photoUrl: photoUrl ?? undefined,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await queryClient.invalidateQueries();
      router.back();
    } catch (err: any) {
      const status = err?.response?.status ?? err?.status;
      if (status === 409) {
        Alert.alert(
          "Peso já registrado",
          "Você já registrou seu peso hoje. É permitido apenas um registro por dia."
        );
      } else {
        Alert.alert("Erro", "Não foi possível salvar o peso. Tente novamente.");
      }
    } finally {
      setSaving(false);
    }
  }

  const s = styles(colors);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LogScreenHeader title="Registrar peso" />

      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={[s.content, { paddingBottom: bottomInset + 40 }]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        {alreadyLoggedToday && (
          <View style={[s.warningBanner, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
            <Feather name="check-circle" size={16} color={colors.primary} />
            <Text style={[s.warningText, { color: colors.foreground }]}>
              Você já registrou seu peso hoje. Volte amanhã para um novo registro.
            </Text>
          </View>
        )}

        <View
          style={[s.weightCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[s.weightCardLabel, { color: colors.mutedForeground }]}>
            Seu peso hoje
          </Text>
          <View style={s.weightInputRow}>
            <TextInput
              style={[s.weightInput, { color: colors.foreground }]}
              placeholder="00.0"
              placeholderTextColor={colors.border}
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              autoFocus
              maxLength={6}
            />
            <Text style={[s.kgLabel, { color: colors.mutedForeground }]}>kg</Text>
          </View>
          <Text style={[s.hint, { color: colors.mutedForeground }]}>
            Pese-se uma vez por semana, preferencialmente ao acordar, ainda em jejum.
          </Text>
        </View>

        <Text style={s.label}>Observações (opcional)</Text>
        <TextInput
          style={[
            s.notesInput,
            {
              backgroundColor: colors.muted,
              borderColor: colors.border,
              color: colors.foreground,
            },
          ]}
          placeholder="Alguma anotação sobre esta medição?"
          placeholderTextColor={colors.mutedForeground}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />

        <PhotoPicker
          label="Foto (opcional)"
          description="Anexe uma foto da balança ou do seu progresso."
          value={photoUrl}
          onChange={setPhotoUrl}
        />

        <TouchableOpacity
          style={[
            s.saveBtn,
            { backgroundColor: colors.primary },
            (saving || alreadyLoggedToday) && { opacity: 0.4 },
          ]}
          onPress={handleSave}
          disabled={saving || alreadyLoggedToday}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.saveBtnText}>Salvar peso</Text>
          )}
        </TouchableOpacity>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 20 },
    weightCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 24,
      alignItems: "center",
      marginBottom: 24,
    },
    weightCardLabel: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 8 },
    weightInputRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 6,
    },
    weightInput: {
      fontSize: 64,
      fontFamily: "Inter_700Bold",
      minWidth: 120,
      textAlign: "center",
    },
    kgLabel: { fontSize: 24, fontFamily: "Inter_500Medium", marginBottom: 8 },
    hint: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      marginTop: 12,
      lineHeight: 16,
    },
    label: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 8,
    },
    notesInput: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginBottom: 24,
      minHeight: 80,
    },
    saveBtn: { borderRadius: 14, padding: 16, alignItems: "center" },
    saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
    warningBanner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1,
      padding: 12,
      marginBottom: 20,
    },
    warningText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  });
}
