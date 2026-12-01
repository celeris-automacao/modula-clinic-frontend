import React, { useState, useRef, useEffect } from "react";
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
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListWaterEntries,
  useCreateWaterEntry,
  useDeleteWaterEntry,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { LogScreenHeader } from "@/components/LogScreenHeader";

function todayISO() {
  return new Date().toISOString().split("T")[0]!;
}

const QUICK_AMOUNTS = [150, 200, 350, 500];

export default function LogWaterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const today = todayISO();
  const [customAmount, setCustomAmount] = useState("");
  const [customUnit, setCustomUnit] = useState<"ml" | "L">("ml");
  const [saving, setSaving] = useState(false);
  const [quickCooldown, setQuickCooldown] = useState(false);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: todayEntries = [], refetch } = useListWaterEntries(
    { date: today },
    { query: { queryKey: ["water-today"] } }
  );

  const createEntry = useCreateWaterEntry();
  const deleteEntry = useDeleteWaterEntry();

  const totalMl = todayEntries.reduce((sum, e) => sum + (e.amountMl ?? 0), 0);
  const totalL = (totalMl / 1000).toFixed(2).replace(/\.?0+$/, "");

  useEffect(() => {
    return () => {
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
    };
  }, []);

  async function handleAdd(ml: number): Promise<boolean> {
    if (saving || quickCooldown) return false;
    setSaving(true);
    try {
      await createEntry.mutateAsync({ data: { date: today, amountMl: ml } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ["xp-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["water-today-home"] });
      await queryClient.invalidateQueries({ queryKey: ["day-log-water", today] });
      setQuickCooldown(true);
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(() => setQuickCooldown(false), 1000);
      return true;
    } catch {
      Alert.alert("Erro", "Não foi possível registrar a água.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleCustomAdd() {
    let ml: number;
    if (customUnit === "L") {
      const liters = parseFloat(customAmount.replace(",", "."));
      if (isNaN(liters)) {
        Alert.alert("Quantidade inválida", "Insira um valor entre 0.001 e 5 L.");
        return;
      }
      ml = Math.round(liters * 1000);
    } else {
      ml = parseInt(customAmount.replace(/\D/g, ""), 10);
    }
    if (isNaN(ml) || ml < 1 || ml > 5000) {
      Alert.alert("Quantidade inválida", "Insira um valor entre 1 e 5000 ml (ou 0.001 e 5 L).");
      return;
    }
    const saved = await handleAdd(ml);
    if (saved) setCustomAmount("");
  }

  async function handleDelete(id: number) {
    try {
      await deleteEntry.mutateAsync({ id });
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ["xp-summary"], refetchType: "all" });
      await queryClient.invalidateQueries({ queryKey: ["water-today-home"], refetchType: "all" });
      await queryClient.invalidateQueries({ queryKey: ["day-log-water", today], refetchType: "all" });
    } catch {
      Alert.alert("Erro", "Não foi possível remover o registro.");
    }
  }

  const s = styles(colors);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LogScreenHeader title="Registro de água" />

      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={[s.content, { paddingBottom: bottomInset + 40 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={20}
      >
        {/* Daily Total Card */}
        <View style={[s.totalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[s.waterIconBox, { backgroundColor: "#3B82F620" }]}>
            <Feather name="droplet" size={32} color="#3B82F6" />
          </View>
          <Text style={[s.totalAmount, { color: "#3B82F6" }]}>
            {totalMl > 0 ? `${totalL} L` : "0 ml"}
          </Text>
          <Text style={[s.totalLabel, { color: colors.mutedForeground }]}>consumidos hoje</Text>
          {totalMl >= 2000 && (
            <View style={[s.goalBadge, { backgroundColor: "#3B82F620" }]}>
              <Feather name="check-circle" size={14} color="#3B82F6" />
              <Text style={[s.goalBadgeText, { color: "#3B82F6" }]}>Meta de 2L atingida! 🎉</Text>
            </View>
          )}
        </View>

        {/* Quick Add Buttons */}
        <Text style={[s.sectionTitle, { color: colors.foreground }]}>Adicionar rapidamente</Text>
        <View style={s.quickRow}>
          {QUICK_AMOUNTS.map((ml) => (
            <TouchableOpacity
              key={ml}
              style={[
                s.quickBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
                (saving || quickCooldown) && { opacity: 0.5 },
              ]}
              onPress={() => handleAdd(ml)}
              disabled={saving || quickCooldown}
              activeOpacity={0.7}
            >
              <Feather name="droplet" size={16} color="#3B82F6" />
              <Text style={[s.quickBtnAmount, { color: colors.foreground }]}>{ml} ml</Text>
              {ml >= 1000 ? (
                <Text style={[s.quickBtnSub, { color: colors.mutedForeground }]}>
                  {(ml / 1000).toFixed(1)} L
                </Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom Amount */}
        <Text style={[s.sectionTitle, { color: colors.foreground }]}>Quantidade personalizada</Text>
        <View style={s.customRow}>
          <TextInput
            style={[
              s.customInput,
              {
                backgroundColor: colors.muted,
                borderColor: colors.border,
                color: colors.foreground,
              },
            ]}
            placeholder={customUnit === "L" ? "Ex: 0.5" : "Ex: 250"}
            placeholderTextColor={colors.mutedForeground}
            value={customAmount}
            onChangeText={setCustomAmount}
            keyboardType={customUnit === "L" ? "decimal-pad" : "number-pad"}
            maxLength={customUnit === "L" ? 5 : 4}
          />
          <View style={[s.unitToggle, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <TouchableOpacity
              style={[
                s.unitToggleOption,
                customUnit === "ml" && { backgroundColor: "#3B82F6" },
              ]}
              onPress={() => {
                setCustomUnit("ml");
                setCustomAmount("");
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  s.unitToggleText,
                  { color: customUnit === "ml" ? "#fff" : colors.mutedForeground },
                ]}
              >
                ml
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                s.unitToggleOption,
                customUnit === "L" && { backgroundColor: "#3B82F6" },
              ]}
              onPress={() => {
                setCustomUnit("L");
                setCustomAmount("");
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  s.unitToggleText,
                  { color: customUnit === "L" ? "#fff" : colors.mutedForeground },
                ]}
              >
                L
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[s.customAddBtn, { backgroundColor: "#3B82F6" }, saving && { opacity: 0.6 }]}
            onPress={handleCustomAdd}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Feather name="plus" size={20} color="#fff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Cup Size Hint */}
        <View style={[s.cupHint, { backgroundColor: "#3B82F620" }]}>
          <Feather name="info" size={14} color="#3B82F6" />
          <Text style={[s.cupHintText, { color: "#3B82F6" }]}>1 copo ≈ 200 ml</Text>
        </View>

        {/* Today's Log */}
        {todayEntries.length > 0 && (
          <>
            <Text style={[s.sectionTitle, { color: colors.foreground }]}>
              Registros de hoje ({todayEntries.length})
            </Text>
            {todayEntries.map((entry, i) => (
              <View
                key={entry.id}
                style={[s.entryRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[s.entryIconBox, { backgroundColor: "#3B82F620" }]}>
                  <Feather name="droplet" size={14} color="#3B82F6" />
                </View>
                <Text style={[s.entryText, { color: colors.foreground }]}>
                  {entry.amountMl} ml
                </Text>
                <Text style={[s.entrySeq, { color: colors.mutedForeground }]}>
                  #{todayEntries.length - i}
                </Text>
                <TouchableOpacity onPress={() => handleDelete(entry.id)} hitSlop={8}>
                  <Feather name="trash-2" size={14} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}

        {todayEntries.length === 0 && (
          <View style={s.emptyHint}>
            <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
              Nenhum registro ainda. Use os botões acima para adicionar!
            </Text>
          </View>
        )}

        {!todayEntries.some(() => true) || totalMl < 2000 ? (
          <View style={[s.xpHint, { backgroundColor: colors.xpLight }]}>
            <Feather name="star" size={14} color={colors.xp} />
            <Text style={[s.xpHintText, { color: colors.xp }]}>
              Primeiro registro de água do dia = +50 XP! 🎉
            </Text>
          </View>
        ) : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 20 },
    totalCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 24,
      alignItems: "center",
      marginBottom: 28,
    },
    waterIconBox: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    totalAmount: { fontSize: 48, fontFamily: "Inter_700Bold", lineHeight: 54 },
    totalLabel: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 4 },
    goalBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 6,
      marginTop: 12,
    },
    goalBadgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    sectionTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 12 },
    quickRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 24 },
    quickBtn: {
      flex: 1,
      minWidth: "22%",
      borderRadius: 14,
      borderWidth: 1,
      paddingVertical: 14,
      alignItems: "center",
      gap: 4,
    },
    quickBtnAmount: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    quickBtnSub: { fontSize: 11, fontFamily: "Inter_400Regular" },
    customRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 24 },
    customInput: {
      flex: 1,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      textAlign: "center",
    },
    customUnit: { fontSize: 16, fontFamily: "Inter_500Medium" },
    unitToggle: {
      flexDirection: "row",
      borderRadius: 10,
      borderWidth: 1,
      padding: 2,
      gap: 2,
    },
    unitToggleOption: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
    },
    unitToggleText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    cupHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 10,
      padding: 12,
      marginBottom: 24,
    },
    cupHintText: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 1 },
    customAddBtn: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    entryRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderRadius: 12,
      borderWidth: 1,
      padding: 12,
      marginBottom: 8,
    },
    entryIconBox: {
      width: 30,
      height: 30,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    entryText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
    entrySeq: { fontSize: 12, fontFamily: "Inter_400Regular" },
    emptyHint: { alignItems: "center", paddingVertical: 24 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
    xpHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 10,
      padding: 12,
      marginBottom: 16,
    },
    xpHintText: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 1 },
  });
}
