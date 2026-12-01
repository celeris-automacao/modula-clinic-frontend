import React, { useState, useRef } from "react";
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
import {
  useListExerciseEntries,
  useCreateExerciseEntry,
  useDeleteExerciseEntry,
  useAnalyzeActivity,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { PhotoPicker } from "@/components/PhotoPicker";
import { LogScreenHeader } from "@/components/LogScreenHeader";

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h${remainder}min`;
}

export default function LogExerciseScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const today = todayISO();

  const [description, setDescription] = useState("");
  const [durationValue, setDurationValue] = useState("");
  const [durationUnit, setDurationUnit] = useState<"min" | "hour">("min");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [calorieEstimate, setCalorieEstimate] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const { data: todayEntries = [], refetch } = useListExerciseEntries(
    { date: today },
    { query: { queryKey: ["exercise-today"] } }
  );

  const createEntry = useCreateExerciseEntry();
  const deleteEntry = useDeleteExerciseEntry();
  const analyzeActivity = useAnalyzeActivity();

  const isFirstEntry = todayEntries.length === 0;

  function handleUnitChange(unit: "min" | "hour") {
    if (unit === durationUnit) return;
    const raw = durationValue.trim();
    if (raw) {
      const numeric = parseFloat(raw.replace(",", "."));
      if (!isNaN(numeric)) {
        const converted = unit === "hour" ? numeric / 60 : numeric * 60;
        const rounded = Math.round(converted * 100) / 100;
        setDurationValue(
          rounded % 1 === 0 ? String(rounded) : String(rounded).replace(".", ",")
        );
      }
    }
    setDurationUnit(unit);
  }

  async function handleAnalyze() {
    if (!description.trim()) {
      Alert.alert("Descreva o treino", "Escreva o que você fez antes de analisar.");
      return;
    }
    try {
      const res = await analyzeActivity.mutateAsync({
        data: { exerciseDescription: description.trim() },
      });
      if (res.estimate != null) {
        setCalorieEstimate(res.estimate);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {
      Alert.alert("Erro", "Não foi possível analisar o treino agora.");
    }
  }

  async function handleSave() {
    if (savingRef.current) return;
    if (!description.trim()) {
      Alert.alert("Descreva o treino", "Por favor, descreva o que você fez.");
      return;
    }
    let duration: number | undefined;
    if (durationValue.trim()) {
      const rawValue = parseFloat(durationValue.replace(",", "."));
      if (isNaN(rawValue) || rawValue <= 0) {
        Alert.alert("Duração inválida", "Insira um valor de duração válido.");
        return;
      }
      duration = Math.round(durationUnit === "hour" ? rawValue * 60 : rawValue);
      if (duration < 1 || duration > 1440) {
        Alert.alert(
          "Duração inválida",
          durationUnit === "hour"
            ? "Insira um valor entre 0,02 e 24 horas."
            : "Insira um valor entre 1 e 1440 minutos."
        );
        return;
      }
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await createEntry.mutateAsync({
        data: {
          date: today,
          description: description.trim(),
          durationMin: duration,
          photoUrl: photoUrl ?? undefined,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDescription("");
      setDurationValue("");
      setPhotoUrl(null);
      setCalorieEstimate(null);
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ["xp-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["exercise-today-home"] });
      await queryClient.invalidateQueries({ queryKey: ["day-log-exercise", today] });
    } catch {
      Alert.alert("Erro", "Não foi possível salvar o treino.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    Alert.alert("Remover treino", "Deseja remover este registro?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          await deleteEntry.mutateAsync({ id });
          await refetch();
          await queryClient.invalidateQueries({ queryKey: ["xp-summary"], refetchType: "all" });
          await queryClient.invalidateQueries({ queryKey: ["exercise-today-home"], refetchType: "all" });
          await queryClient.invalidateQueries({ queryKey: ["day-log-exercise", today], refetchType: "all" });
        },
      },
    ]);
  }

  const s = styles(colors);
  const totalCalories = todayEntries.reduce((sum, e) => sum + (e.calorieEstimate ?? 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LogScreenHeader title="Registro de treino" />

      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={[s.content, { paddingBottom: bottomInset + 40 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={20}
      >
        {/* Today Summary */}
        {todayEntries.length > 0 && (
          <View style={[s.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.summaryRow}>
              <View style={[s.iconBox, { backgroundColor: `${colors.primary}20` }]}>
                <Feather name="activity" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.summaryCount, { color: colors.foreground }]}>
                  {todayEntries.length} treino{todayEntries.length !== 1 ? "s" : ""} hoje
                </Text>
                {totalCalories > 0 && (
                  <Text style={[s.summaryCalories, { color: colors.mutedForeground }]}>
                    ~{totalCalories} kcal gastos estimados
                  </Text>
                )}
              </View>
            </View>
          </View>
        )}

        {/* New Workout Form */}
        <Text style={[s.sectionTitle, { color: colors.foreground }]}>
          {isFirstEntry ? "Registrar primeiro treino" : "Registrar mais um treino"}
        </Text>

        <Text style={[s.label, { color: colors.foreground }]}>O que você fez? *</Text>
        <TextInput
          style={[
            s.textArea,
            { backgroundColor: colors.muted, borderColor: colors.border, color: colors.foreground },
          ]}
          placeholder="Ex: corrida 5km, musculação 40min, natação..."
          placeholderTextColor={colors.mutedForeground}
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            setCalorieEstimate(null);
          }}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />

        <Text style={[s.label, { color: colors.foreground }]}>Duração (opcional)</Text>
        <View style={s.durationRow}>
          <TextInput
            style={[
              s.durationInput,
              { backgroundColor: colors.muted, borderColor: colors.border, color: colors.foreground },
            ]}
            placeholder={durationUnit === "hour" ? "Ex: 1,5" : "Ex: 45"}
            placeholderTextColor={colors.mutedForeground}
            value={durationValue}
            onChangeText={setDurationValue}
            keyboardType="decimal-pad"
            maxLength={6}
          />
          <View style={[s.unitToggle, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <TouchableOpacity
              style={[
                s.unitToggleOption,
                durationUnit === "min" && { backgroundColor: colors.primary },
              ]}
              onPress={() => handleUnitChange("min")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  s.unitToggleText,
                  { color: durationUnit === "min" ? "#fff" : colors.mutedForeground },
                ]}
              >
                min
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                s.unitToggleOption,
                durationUnit === "hour" && { backgroundColor: colors.primary },
              ]}
              onPress={() => handleUnitChange("hour")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  s.unitToggleText,
                  { color: durationUnit === "hour" ? "#fff" : colors.mutedForeground },
                ]}
              >
                horas
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* AI Analysis */}
        <TouchableOpacity
          style={[s.analyzeBtn, { borderColor: colors.primary }]}
          onPress={handleAnalyze}
          disabled={analyzeActivity.isPending}
          activeOpacity={0.7}
        >
          {analyzeActivity.isPending ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <>
              <Feather name="zap" size={16} color={colors.primary} />
              <Text style={[s.analyzeBtnText, { color: colors.primary }]}>
                Estimar gasto calórico com IA
              </Text>
            </>
          )}
        </TouchableOpacity>

        {calorieEstimate != null && (
          <View style={[s.estimateBadge, { backgroundColor: colors.secondary }]}>
            <Feather name={"flame" as any} size={14} color={colors.primary} />
            <Text style={[s.estimateText, { color: colors.primary }]}>
              Estimativa: ~{calorieEstimate} kcal gastos
            </Text>
          </View>
        )}

        <PhotoPicker
          label="Foto do treino (opcional)"
          description="Registre uma foto do seu exercício."
          value={photoUrl}
          onChange={setPhotoUrl}
        />

        {isFirstEntry && (
          <View style={[s.xpHint, { backgroundColor: colors.xpLight }]}>
            <Feather name="star" size={14} color={colors.xp} />
            <Text style={[s.xpHintText, { color: colors.xp }]}>
              Primeiro treino do dia = +50 XP! 💪
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[s.saveBtn, { backgroundColor: colors.primary }, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.saveBtnText}>Salvar treino</Text>
          )}
        </TouchableOpacity>

        {/* Today's Exercises */}
        {todayEntries.length > 0 && (
          <>
            <Text style={[s.sectionTitle, { color: colors.foreground, marginTop: 8 }]}>
              Treinos registrados hoje
            </Text>
            {todayEntries.map((entry) => (
              <View
                key={entry.id}
                style={[s.entryCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={s.entryHeader}>
                  <View style={[s.iconBox, { backgroundColor: `${colors.primary}15` }]}>
                    <Feather name="activity" size={16} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.entryDesc, { color: colors.foreground }]} numberOfLines={2}>
                      {entry.description}
                    </Text>
                    <View style={s.entryMeta}>
                      {entry.durationMin != null && (
                        <Text style={[s.entryMetaText, { color: colors.mutedForeground }]}>
                          {formatDuration(entry.durationMin)}
                        </Text>
                      )}
                      {entry.calorieEstimate != null && (
                        <Text style={[s.entryMetaText, { color: colors.mutedForeground }]}>
                          ~{entry.calorieEstimate} kcal
                        </Text>
                      )}
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => handleDelete(entry.id)} hitSlop={8}>
                    <Feather name="trash-2" size={14} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 20 },
    summaryCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 24 },
    summaryRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryCount: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
    summaryCalories: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
    sectionTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 12 },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginBottom: 6 },
    textArea: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginBottom: 16,
      minHeight: 90,
    },
    durationRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
    durationInput: {
      flex: 1,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      textAlign: "center",
    },
    durationUnit: { fontSize: 14, fontFamily: "Inter_500Medium" },
    unitToggle: {
      flexDirection: "row",
      borderRadius: 10,
      borderWidth: 1,
      padding: 3,
      gap: 2,
    },
    unitToggleOption: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 8,
    },
    unitToggleText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    analyzeBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: "dashed",
      paddingVertical: 12,
      marginBottom: 12,
    },
    analyzeBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    estimateBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 10,
      padding: 12,
      marginBottom: 12,
    },
    estimateText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    xpHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 10,
      padding: 12,
      marginBottom: 16,
    },
    xpHintText: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 1 },
    saveBtn: { borderRadius: 14, padding: 16, alignItems: "center", marginBottom: 24 },
    saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
    entryCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 8 },
    entryHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    entryDesc: { fontSize: 14, fontFamily: "Inter_500Medium", flex: 1 },
    entryMeta: { flexDirection: "row", gap: 8, marginTop: 4 },
    entryMetaText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  });
}
