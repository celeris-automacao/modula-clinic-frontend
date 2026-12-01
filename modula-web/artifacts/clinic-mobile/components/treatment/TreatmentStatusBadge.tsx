import React from "react";
import { Text, View } from "react-native";
import type { useColors } from "@/hooks/useColors";

const STATUS_MAP: Record<string, { label: string; background: string }> = {
  active: { label: "Em dia", background: "#DCFCE7" },
  paused: { label: "Atenção", background: "#FEF3C7" },
  delayed: { label: "Atrasado", background: "#FEE2E2" },
  completed: { label: "Concluído", background: "#DBEAFE" },
  cancelled: { label: "Cancelado", background: "#E5E7EB" },
};

export function TreatmentStatusBadge({
  colors,
  status,
}: {
  colors: ReturnType<typeof useColors>;
  status: string;
}) {
  const current = STATUS_MAP[status] ?? { label: status, background: colors.secondary };

  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: current.background,
      }}
    >
      <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{current.label}</Text>
    </View>
  );
}
