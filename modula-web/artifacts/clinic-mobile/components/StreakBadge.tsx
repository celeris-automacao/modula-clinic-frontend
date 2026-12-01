import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useColors } from "@/hooks/useColors";

interface StreakBadgeProps {
  streak: number;
  compact?: boolean;
  justCompleted?: boolean;
}

export function StreakBadge({ streak, compact = false, justCompleted = false }: StreakBadgeProps) {
  const colors = useColors();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!justCompleted) return;
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.18, duration: 180, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0.92, duration: 120, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1.08, duration: 100, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  }, [justCompleted]);

  if (compact) {
    return (
      <Animated.View
        style={[
          s.compactBadge,
          { backgroundColor: streak > 0 ? "#FEF3C7" : colors.muted },
          { transform: [{ scale: pulseAnim }] },
        ]}
      >
        <Text style={s.compactIcon}>{streak > 0 ? "🔥" : "🌱"}</Text>
        <Text style={[s.compactText, { color: streak > 0 ? "#D97706" : colors.mutedForeground }]}>
          {streak > 0 ? `${streak} dia${streak !== 1 ? "s" : ""}` : "Comece!"}
        </Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        s.badge,
        { backgroundColor: streak > 0 ? "#FEF3C7" : colors.muted, borderColor: streak > 0 ? "#FCD34D" : colors.border },
        { transform: [{ scale: pulseAnim }] },
      ]}
    >
      <Text style={s.icon}>{streak > 0 ? "🔥" : "🌱"}</Text>
      <View style={s.textCol}>
        <Text style={[s.count, { color: streak > 0 ? "#92400E" : colors.foreground }]}>
          {streak > 0 ? `${streak} dia${streak !== 1 ? "s" : ""} seguido${streak !== 1 ? "s" : ""}` : "Comece hoje!"}
        </Text>
        <Text style={[s.sub, { color: streak > 0 ? "#D97706" : colors.mutedForeground }]}>
          {streak > 0 ? "sequência atual" : "Complete os 3 objetivos"}
        </Text>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  icon: {
    fontSize: 28,
  },
  textCol: {
    gap: 2,
  },
  count: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  sub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  compactBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  compactIcon: {
    fontSize: 13,
  },
  compactText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
});
