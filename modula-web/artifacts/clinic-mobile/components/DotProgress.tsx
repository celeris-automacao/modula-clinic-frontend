import React from "react";
import { View, StyleSheet } from "react-native";
import { useColors } from "@/hooks/useColors";

interface DotProgressProps {
  /** Total number of dots to render. */
  count: number;
  /** Number of dots (from the start) that should render as "filled". */
  filled: number;
  /** Diameter of each dot in px. Defaults to 8. */
  size?: number;
  /** Color used for filled dots. Defaults to the primary color. */
  color?: string;
}

/**
 * Small row of dots representing discrete progress (e.g. daily goals
 * completed, days met in a week). Used on the home screen for the goals
 * summary and the weekly check-in recap.
 */
export function DotProgress({ count, filled, size = 8, color }: DotProgressProps) {
  const colors = useColors();
  const fillColor = color ?? colors.primary;

  return (
    <View style={styles.row}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: i < filled ? fillColor : colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
