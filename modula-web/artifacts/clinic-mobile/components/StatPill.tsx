import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface StatPillProps {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  value: string;
  color: string;
  bg: string;
}

/**
 * Small stacked stat pill (icon + value + label) used in row groups such
 * as the history month summary. `color`/`bg` stay caller-provided since
 * each usage picks a different accent per metric.
 */
export function StatPill({ icon, label, value, color, bg }: StatPillProps) {
  const colors = useColors();
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Feather name={icon} size={13} color={color} />
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    gap: 2,
  },
  value: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  label: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
