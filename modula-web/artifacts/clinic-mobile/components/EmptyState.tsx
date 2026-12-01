import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface EmptyStateProps {
  icon: React.ComponentProps<typeof Feather>["name"];
  title?: string;
  description: string;
  ctaLabel?: string;
  onPressCta?: () => void;
  /** Vertical padding — "loose" for full-page empty screens, "tight" for inline sections. */
  size?: "loose" | "tight";
}

/**
 * Shared icon + title + description empty state, with an optional CTA
 * button. Used wherever a list/section has no data yet (calories, weight,
 * history, materials).
 */
export function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  onPressCta,
  size = "loose",
}: EmptyStateProps) {
  const colors = useColors();
  return (
    <View style={[styles.container, size === "tight" && styles.tight]}>
      <Feather name={icon} size={40} color={colors.border} />
      {title ? (
        <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      ) : null}
      <Text style={[styles.description, { color: colors.mutedForeground }]}>
        {description}
      </Text>
      {ctaLabel && onPressCta ? (
        <TouchableOpacity
          style={[styles.cta, { backgroundColor: colors.primary }]}
          onPress={onPressCta}
          activeOpacity={0.8}
        >
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  tight: {
    paddingVertical: 28,
  },
  title: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  cta: {
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 4,
  },
  ctaText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
});
