import React from "react";
import { View } from "react-native";
import type { useColors } from "@/hooks/useColors";

export function WorkspaceContainer({
  colors,
  insetsTop,
  children,
}: {
  colors: ReturnType<typeof useColors>;
  insetsTop: number;
  children: React.ReactNode;
}) {
  return <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insetsTop }}>{children}</View>;
}
