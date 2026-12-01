import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface LogScreenHeaderProps {
  title: string;
  /** Optional right-side action instead of the default spacer (keeps the title centered). */
  rightSlot?: React.ReactNode;
  onClose?: () => void;
}

/**
 * Header used by every log-* modal screen (log-water, log-weight,
 * log-exercise): a close (X) button on the left, a centered title, and a
 * 36x36 spacer (or custom action) on the right so the title stays centered.
 */
export function LogScreenHeader({ title, rightSlot, onClose }: LogScreenHeaderProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View
      style={[
        styles.header,
        { paddingTop: topInset + 8, borderBottomColor: colors.border },
      ]}
    >
      <TouchableOpacity
        onPress={onClose ?? (() => router.back())}
        style={[styles.closeBtn, { backgroundColor: colors.muted }]}
        activeOpacity={0.7}
      >
        <Feather name="x" size={22} color={colors.foreground} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      {rightSlot ?? <View style={styles.spacer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  spacer: {
    width: 36,
  },
});
