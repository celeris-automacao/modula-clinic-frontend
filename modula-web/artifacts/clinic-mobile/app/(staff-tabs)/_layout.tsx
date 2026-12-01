import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, useColorScheme } from "react-native";
import { BlurView as _BlurView } from "expo-blur";
import { SymbolView } from "expo-symbols";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

const BlurView = _BlurView as unknown as React.FC<any>;

export default function StaffTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const { role } = useAuth();
  const isOwner = role === "clinic_owner";
  // AI summaries are clinical data — on the web cockpit they are only
  // ever shown to profissional_saude (see patient-detail.tsx isDoctor gate),
  // so secretaria staff should not see this tab on mobile either.
  const canViewSummaries = role !== "secretaria";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarPosition: isWeb ? "top" : "bottom",
        tabBarStyle: isWeb
          ? {
              backgroundColor: colors.card,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
              borderTopWidth: 0,
              elevation: 0,
              shadowOpacity: 0,
              height: 52,
            }
          : {
              position: "absolute",
              backgroundColor: isIOS ? "transparent" : colors.background,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              elevation: 0,
            },
        tabBarLabelStyle: isWeb
          ? { fontSize: 13, fontFamily: "Inter_500Medium", textTransform: "none" }
          : undefined,
        tabBarBackground: () =>
          isIOS && !isWeb ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="patients"
        options={{
          title: "Pacientes",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.2" tintColor={color} size={24} />
            ) : (
              <Feather name="users" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="summaries"
        options={{
          title: "Resumos",
          tabBarButton: canViewSummaries ? undefined : () => null,
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="doc.text" tintColor={color} size={24} />
            ) : (
              <Feather name="file-text" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="clinic"
        options={{
          title: "Clínica",
          tabBarButton: isOwner ? undefined : () => null,
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="building.2" tintColor={color} size={24} />
            ) : (
              <Feather name="home" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.circle" tintColor={color} size={24} />
            ) : (
              <Feather name="user" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="patient-detail"
        options={{
          title: "Paciente",
          tabBarButton: () => null,
        }}
      />
    </Tabs>
  );
}
