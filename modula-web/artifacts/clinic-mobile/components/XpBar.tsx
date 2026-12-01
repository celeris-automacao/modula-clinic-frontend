import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useColors } from "@/hooks/useColors";

interface XpBarProps {
  totalXp: number;
  compact?: boolean;
}

const XP_PER_LEVEL = 500;

export function XpBar({ totalXp, compact = false }: XpBarProps) {
  const colors = useColors();
  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpInLevel = totalXp % XP_PER_LEVEL;
  const progress = xpInLevel / XP_PER_LEVEL;

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <View style={[styles.compactBadge, { backgroundColor: colors.xpLight }]}>
          <Text style={[styles.compactLevel, { color: colors.xp }]}>Nível {level}</Text>
        </View>
        <Text style={[styles.compactXp, { color: colors.mutedForeground }]}>
          {totalXp} XP
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={[styles.levelBadge, { backgroundColor: colors.xpLight }]}>
          <Text style={[styles.levelText, { color: colors.xp }]}>Nível {level}</Text>
        </View>
        <Text style={[styles.xpText, { color: colors.mutedForeground }]}>
          {xpInLevel}/{XP_PER_LEVEL} XP
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.muted }]}>
        <View
          style={[
            styles.fill,
            { width: `${progress * 100}%`, backgroundColor: colors.xp },
          ]}
        />
      </View>
      <Text style={[styles.totalText, { color: colors.mutedForeground }]}>
        {totalXp} XP total
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  levelBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  levelText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  xpText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 4 },
  totalText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  compactContainer: { flexDirection: "row", alignItems: "center", gap: 8 },
  compactBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  compactLevel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  compactXp: { fontSize: 11, fontFamily: "Inter_400Regular" },
});
