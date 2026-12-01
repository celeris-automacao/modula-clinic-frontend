import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import type { useColors } from "@/hooks/useColors";

export function TodayTaskCard({
  colors,
  title,
  description,
  actionLabel,
  onAction,
}: {
  colors: ReturnType<typeof useColors>;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View
      style={{
        borderRadius: 18,
        padding: 16,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 10,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground }}>{title}</Text>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 18 }}>{description}</Text>
      </View>
      <TouchableOpacity
        onPress={onAction}
        style={{
          alignSelf: "flex-start",
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderRadius: 12,
          backgroundColor: colors.secondary,
        }}
      >
        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.primary }}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}
