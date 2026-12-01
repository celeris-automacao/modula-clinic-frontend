import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import { Platform } from "react-native";
import { useColors } from "@/hooks/useColors";

interface GoalCardProps {
  title: string;
  done: boolean;
  icon: string;
  sfSymbol: string;
  onPress?: () => void;
}

export function GoalCard({ title, done, icon, sfSymbol, onPress }: GoalCardProps) {
  const colors = useColors();
  const isIOS = Platform.OS === "ios";

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: done ? colors.secondary : colors.card,
          borderColor: done ? colors.primary : colors.border,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: done ? colors.primary : colors.muted },
        ]}
      >
        {isIOS ? (
          <SymbolView
            name={sfSymbol as SFSymbol}
            tintColor={done ? "#fff" : colors.mutedForeground}
            size={20}
          />
        ) : (
          <Feather
            name={icon as any}
            size={18}
            color={done ? "#fff" : colors.mutedForeground}
          />
        )}
      </View>
      <Text
        style={[
          styles.title,
          { color: done ? colors.primary : colors.foreground },
        ]}
      >
        {title}
      </Text>
      {done && (
        <View style={[styles.check, { backgroundColor: colors.primary }]}>
          <Feather name="check" size={12} color="#fff" />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    alignItems: "center",
    gap: 8,
    position: "relative",
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  check: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
});

interface GoalRowProps {
  title: string;
  description: string;
  done: boolean;
  accentColor: string;
  icon: string;
  sfSymbol: string;
  onPress?: () => void;
}

export function GoalRow({
  title,
  description,
  done,
  accentColor,
  icon,
  sfSymbol,
  onPress,
}: GoalRowProps) {
  const colors = useColors();
  const isIOS = Platform.OS === "ios";

  return (
    <TouchableOpacity
      style={[
        rowStyles.row,
        {
          backgroundColor: done ? `${accentColor}12` : colors.card,
          borderColor: done ? `${accentColor}50` : colors.border,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        style={[
          rowStyles.iconWrap,
          { backgroundColor: done ? accentColor : colors.muted },
        ]}
      >
        {isIOS ? (
          <SymbolView
            name={sfSymbol as SFSymbol}
            tintColor={done ? "#fff" : colors.mutedForeground}
            size={18}
          />
        ) : (
          <Feather
            name={icon as any}
            size={16}
            color={done ? "#fff" : colors.mutedForeground}
          />
        )}
      </View>

      <View style={rowStyles.content}>
        <Text
          style={[rowStyles.title, { color: done ? accentColor : colors.foreground }]}
        >
          {title}
        </Text>
        <Text
          style={[rowStyles.desc, { color: colors.mutedForeground }]}
          numberOfLines={1}
        >
          {description}
        </Text>
      </View>

      <View
        style={[
          rowStyles.xpBadge,
          { backgroundColor: done ? `${accentColor}20` : colors.muted },
        ]}
      >
        <Feather name="zap" size={10} color={done ? accentColor : colors.mutedForeground} />
        <Text
          style={[
            rowStyles.xpText,
            { color: done ? accentColor : colors.mutedForeground },
          ]}
        >
          50 XP
        </Text>
      </View>

      {done ? (
        <View style={[rowStyles.checkCircle, { backgroundColor: accentColor }]}>
          <Feather name="check" size={12} color="#fff" />
        </View>
      ) : (
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      )}
    </TouchableOpacity>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 12,
    marginBottom: 8,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  content: { flex: 1 },
  title: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  desc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  xpBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  xpText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
