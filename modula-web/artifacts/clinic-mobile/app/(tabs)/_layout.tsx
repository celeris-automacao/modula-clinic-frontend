import { BlurView as _BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import {
  Badge,
  Icon,
  Label,
  NativeTabs as _NativeTabs,
} from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useGetUnreadMessageCount, getGetUnreadMessageCountQueryKey } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useConsentGuard } from "@/hooks/useConsentGuard";
import { useMandatoryFormsGuard } from "@/hooks/useMandatoryFormsGuard";

// React 19.2 stricter class-component JSX check; cast to FC<any> to bypass.
const BlurView = _BlurView as unknown as React.FC<any>;
const NativeTabs = _NativeTabs as unknown as React.FC<any> & {
  Trigger: React.FC<any>;
};

function useUnreadMessageCount() {
  const { isSignedIn } = useAuth();
  const { data } = useGetUnreadMessageCount({
    query: {
      enabled: isSignedIn,
      refetchInterval: 15_000,
      queryKey: getGetUnreadMessageCountQueryKey(),
    },
  });
  return data?.count ?? 0;
}

function NativeTabLayout() {
  const unreadCount = useUnreadMessageCount();
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "house", selected: "house.fill" }} />
        <Label>Início</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="weight">
        <Icon sf={{ default: "scalemass", selected: "scalemass.fill" }} />
        <Label>Peso</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <Icon sf={{ default: "book.pages", selected: "book.pages.fill" }} />
        <Label>Diário</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="messages">
        <Icon sf={{ default: "message", selected: "message.fill" }} />
        <Label>Mensagens</Label>
        {unreadCount > 0 && <Badge>{unreadCount > 99 ? "99+" : String(unreadCount)}</Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="materials">
        <Icon sf={{ default: "folder.badge.plus", selected: "folder.fill.badge.plus" }} />
        <Label>Materiais</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="agenda">
        <Icon sf={{ default: "calendar", selected: "calendar" }} />
        <Label>Consultas</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const unreadCount = useUnreadMessageCount();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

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
        name="index"
        options={{
          title: "Início",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="house" tintColor={color} size={24} />
            ) : (
              <Feather name="home" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="weight"
        options={{
          title: "Peso",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="scalemass" tintColor={color} size={24} />
            ) : (
              <Feather name="trending-down" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Diário",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="book.pages" tintColor={color} size={24} />
            ) : (
              <Feather name="book-open" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Mensagens",
          tabBarBadge: unreadCount > 0 ? (unreadCount > 99 ? "99+" : unreadCount) : undefined,
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="message" tintColor={color} size={24} />
            ) : (
              <Feather name="message-circle" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="materials"
        options={{
          title: "Materiais",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="folder.badge.plus" tintColor={color} size={24} />
            ) : (
              <Feather name="folder" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: "Consultas",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="calendar" tintColor={color} size={24} />
            ) : (
              <Feather name="calendar" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.crop.circle" tintColor={color} size={24} />
            ) : (
              <Feather name="user" size={22} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  useConsentGuard();
  useMandatoryFormsGuard();
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
