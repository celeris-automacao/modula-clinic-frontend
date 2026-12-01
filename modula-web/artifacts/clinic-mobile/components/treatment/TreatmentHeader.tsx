import React from "react";
import { Text, View } from "react-native";
import type { useColors } from "@/hooks/useColors";
import { TreatmentStatusBadge } from "./TreatmentStatusBadge";

export function TreatmentHeader({
  colors,
  treatmentName,
  clinicName,
  teamMembers,
  progressPercent,
  status,
}: {
  colors: ReturnType<typeof useColors>;
  treatmentName: string;
  clinicName: string;
  teamMembers: string[];
  progressPercent: number;
  status: string;
}) {
  return (
    <View
      style={{
        borderRadius: 20,
        padding: 18,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 10,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground }}>{treatmentName}</Text>
        <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>{clinicName}</Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <TreatmentStatusBadge colors={colors} status={status} />
        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{progressPercent}%</Text>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground }}>Equipe principal</Text>
        <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground }}>
          {teamMembers.length > 0 ? teamMembers.join(", ") : "Ainda não há profissionais vinculados"}
        </Text>
      </View>
    </View>
  );
}
