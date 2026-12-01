import React from "react";
import { Text, View } from "react-native";
import type { useColors } from "@/hooks/useColors";

export function TreatmentSection({
  colors,
  title,
  subtitle,
  children,
}: {
  colors: ReturnType<typeof useColors>;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 12, marginBottom: 22 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{subtitle}</Text> : null}
      </View>
      <View style={{ gap: 12 }}>{children}</View>
    </View>
  );
}
