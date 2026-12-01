import React from "react";
import { View } from "react-native";
import type { useColors } from "@/hooks/useColors";
import { SkeletonBox } from "@/components/SkeletonBox";

export function TreatmentSkeleton({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={{ paddingHorizontal: 20, gap: 16 }}>
      <View
        style={{
          borderRadius: 20,
          padding: 18,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          gap: 12,
        }}
      >
        <SkeletonBox width={180} height={20} borderRadius={8} />
        <SkeletonBox width={120} height={14} borderRadius={6} />
        <SkeletonBox width={96} height={24} borderRadius={999} />
        <SkeletonBox width={200} height={16} borderRadius={6} />
      </View>
      <SkeletonBox width="100%" height={44} borderRadius={16} />
      <SkeletonBox width="100%" height={44} borderRadius={16} />
      <SkeletonBox width="100%" height={44} borderRadius={16} />
      <SkeletonBox width="100%" height={140} borderRadius={20} />
    </View>
  );
}
