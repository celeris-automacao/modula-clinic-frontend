import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { useColors } from "@/hooks/useColors";

export function DailyMissionCard({
  colors,
  title,
  subtitle,
  loading,
  empty,
  completedCount,
  totalCount,
  children,
}: {
  colors: ReturnType<typeof useColors>;
  title: string;
  subtitle: string;
  loading: boolean;
  empty: boolean;
  completedCount: number;
  totalCount: number;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        borderRadius: 20,
        padding: 18,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 14,
        marginTop: 16,
      }}
    >
      <MissionHeader colors={colors} title={title} subtitle={subtitle} />
      <MissionProgress colors={colors} completedCount={completedCount} totalCount={totalCount} />
      {loading ? (
        <MissionSkeleton colors={colors} />
      ) : empty ? (
        <MissionEmptyState colors={colors} />
      ) : (
        <View style={{ gap: 10 }}>{children}</View>
      )}
    </View>
  );
}

export function MissionHeader({ colors, title, subtitle }: { colors: ReturnType<typeof useColors>; title: string; subtitle: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground }}>{title}</Text>
      <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{subtitle}</Text>
    </View>
  );
}

export function MissionProgress({ colors, completedCount, totalCount }: { colors: ReturnType<typeof useColors>; completedCount: number; totalCount: number }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>
        {completedCount} de {totalCount} concluída(s)
      </Text>
      <View style={{ height: 8, borderRadius: 999, backgroundColor: colors.secondary, overflow: "hidden" }}>
        <View
          style={{
            width: `${totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0}%`,
            height: "100%",
            backgroundColor: colors.primary,
          }}
        />
      </View>
    </View>
  );
}

export function MissionItem({
  colors,
  title,
  description,
  icon,
  status,
  badge,
  onPress,
}: {
  colors: ReturnType<typeof useColors>;
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  status: "pending" | "done";
  badge?: string;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      style={{
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: status === "done" ? "#DCFCE7" : colors.secondary,
        }}
      >
        <Feather name={icon} size={18} color={status === "done" ? "#15803D" : colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground }}>{title}</Text>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 18 }}>{description}</Text>
        {badge ? (
          <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary }}>{badge}</Text>
        ) : null}
      </View>
      {status === "done" ? <Feather name="check-circle" size={18} color="#15803D" /> : <Feather name="chevron-right" size={18} color={colors.mutedForeground} />}
    </TouchableOpacity>
  );
}

export function MissionEmptyState({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 10 }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.secondary }}>
        <Feather name="check" size={20} color={colors.primary} />
      </View>
      <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, textAlign: "center" }}>
        Tudo concluído por hoje
      </Text>
      <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
        A missão vai refletir novas atividades assim que o tratamento ganhar pendências.
      </Text>
    </View>
  );
}

export function MissionSkeleton({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ height: 14, borderRadius: 7, backgroundColor: colors.muted, opacity: 0.45 }} />
      <View style={{ height: 14, borderRadius: 7, backgroundColor: colors.muted, opacity: 0.3 }} />
      <View style={{ height: 14, borderRadius: 7, backgroundColor: colors.muted, opacity: 0.2 }} />
      <View style={{ alignItems: "center", paddingVertical: 6 }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    </View>
  );
}

export function MissionBadge({ colors, label }: { colors: ReturnType<typeof useColors>; label: string }) {
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.secondary }}>
      <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{label}</Text>
    </View>
  );
}
