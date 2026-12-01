import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface LinearGoalBarProps {
  label: string;
  icon: string;
  color: string;
  current: number;
  goal: number;
  formatValue: (value: number) => string;
  editable?: boolean;
  onEditPress?: () => void;
}

export function LinearGoalBar({
  label,
  icon,
  color,
  current,
  goal,
  formatValue,
  editable = false,
  onEditPress,
}: LinearGoalBarProps) {
  const colors = useColors();
  const pct = goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
  const overGoal = goal > 0 && current > goal;

  const content = (
    <>
      <View style={s.headerRow}>
        <View style={s.labelRow}>
          <View style={[s.iconBox, { backgroundColor: `${color}20` }]}>
            <Feather name={icon as any} size={14} color={color} />
          </View>
          <Text style={[s.label, { color: colors.foreground }]}>{label}</Text>
        </View>
        <View style={s.valueRow}>
          <Text style={[s.value, { color: overGoal ? "#ef4444" : colors.foreground }]}>
            {formatValue(current)}
          </Text>
          <Text style={[s.goal, { color: colors.mutedForeground }]}>
            {" "}
            / {formatValue(goal)}
          </Text>
          {editable && (
            <Feather
              name="edit-2"
              size={12}
              color={colors.mutedForeground}
              style={{ marginLeft: 6 }}
            />
          )}
        </View>
      </View>
      <View style={[s.trackBg, { backgroundColor: colors.border }]}>
        <View
          style={[
            s.trackFg,
            {
              width: `${pct}%` as any,
              backgroundColor: overGoal ? "#ef4444" : color,
            },
          ]}
        />
      </View>
    </>
  );

  if (editable) {
    return (
      <TouchableOpacity style={s.wrapper} onPress={onEditPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={s.wrapper}>{content}</View>;
}

const s = StyleSheet.create({
  wrapper: { width: "100%", marginBottom: 14 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  valueRow: { flexDirection: "row", alignItems: "center" },
  value: { fontSize: 13, fontFamily: "Inter_700Bold" },
  goal: { fontSize: 12, fontFamily: "Inter_400Regular" },
  trackBg: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  trackFg: {
    height: "100%",
    borderRadius: 4,
  },
});
