import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { useColors } from "@/hooks/useColors";

export function TreatmentEmptyState({
  colors,
  title,
  description,
  icon,
  actionLabel,
  onAction,
}: {
  colors: ReturnType<typeof useColors>;
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        borderRadius: 20,
        padding: 18,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        gap: 8,
      }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.secondary,
        }}
      >
        <Feather name={icon} size={20} color={colors.primary} />
      </View>
      <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground, textAlign: "center" }}>{title}</Text>
      <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center", lineHeight: 18 }}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          style={{
            marginTop: 4,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: colors.primary,
          }}
        >
          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#fff" }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
