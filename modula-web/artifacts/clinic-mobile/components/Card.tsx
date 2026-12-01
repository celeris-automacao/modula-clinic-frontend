import React from "react";
import { View, ViewProps, StyleSheet } from "react-native";
import { useColors } from "@/hooks/useColors";

interface CardProps extends ViewProps {
  /** Use the accent (secondary/primary-border) treatment instead of the neutral card. */
  accent?: boolean;
  /** Reduce padding for denser layouts (e.g. list rows). */
  compact?: boolean;
}

/**
 * Shared section card — the rounded, bordered container used across the
 * patient app for stat blocks, summaries, and grouped content. Centralizing
 * it here keeps radius/border/padding consistent and avoids re-declaring
 * `{ borderRadius, borderWidth, padding, backgroundColor, borderColor }`
 * in every screen's stylesheet.
 */
export function Card({ accent, compact, style, children, ...rest }: CardProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        compact && styles.compact,
        {
          backgroundColor: accent ? colors.secondary : colors.card,
          borderColor: accent ? colors.primary : colors.border,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  compact: {
    borderRadius: 12,
    padding: 12,
  },
});
