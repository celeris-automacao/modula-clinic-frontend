import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Platform,
  ActivityIndicator,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useGetMe, useUpdateMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { resolveAvatarUri } from "@/utils/avatarUrl";

const ROLE_LABELS: Record<string, string> = {
  patient: "Paciente",
  doctor: "Profissional de Saúde",
  clinic_owner: "Dono de Clínica",
};

export default function StaffProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut, role } = useAuth();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const updateMe = useUpdateMe();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: me, isLoading: meLoading } = useGetMe();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  async function handlePickAvatar() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso às fotos para trocar seu avatar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;

    setAvatarUploading(true);
    try {
      const objectPath = await uploadPhoto(result.assets[0]);
      await updateMe.mutateAsync({ data: { avatarUrl: objectPath } });
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    } catch {
      Alert.alert("Erro", "Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function handleSignOut() {
    const doSignOut = async () => {
      await signOut();
      queryClient.clear();
      router.replace("/auth");
    };

    if (Platform.OS === "web") {
      if (window.confirm("Tem certeza que deseja sair?")) {
        await doSignOut();
      }
      return;
    }

    Alert.alert("Sair", "Tem certeza que deseja sair?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: doSignOut },
    ]);
  }

  const s = styles(colors);

  if (meLoading) {
    return (
      <View style={[s.loading, { paddingTop: topInset }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const initials = me?.name
    ? me.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "U";

  const avatarUri = resolveAvatarUri(me?.avatarUrl);

  const roleLabel = role ? (ROLE_LABELS[role] ?? role) : "";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[s.container, { paddingTop: topInset + 16, paddingBottom: bottomInset + 100 }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={s.avatarSection}>
        <TouchableOpacity onPress={handlePickAvatar} activeOpacity={0.8} style={s.avatarWrapper}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={s.avatar} />
          ) : (
            <View style={[s.avatar, { backgroundColor: colors.primary }]}>
              <Text style={s.initials}>{initials}</Text>
            </View>
          )}
          <View style={s.avatarEditBadge}>
            {avatarUploading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="camera" size={12} color="#fff" />
            )}
          </View>
        </TouchableOpacity>
        <Text style={s.name}>{me?.name ?? "Usuário"}</Text>
        <Text style={[s.email, { color: colors.mutedForeground }]}>{me?.email ?? ""}</Text>
        {roleLabel ? (
          <View style={[s.roleBadge, { backgroundColor: colors.primary + "20" }]}>
            <Text style={[s.roleText, { color: colors.primary }]}>{roleLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={[s.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={s.infoTitle}>Informações</Text>
        <View style={s.infoRow}>
          <Feather name="user" size={16} color={colors.mutedForeground} />
          <Text style={[s.infoLabel, { color: colors.mutedForeground }]}>Nome</Text>
          <Text style={[s.infoValue, { color: colors.foreground }]}>{me?.name ?? "—"}</Text>
        </View>
        <View style={[s.infoDivider, { backgroundColor: colors.border }]} />
        <View style={s.infoRow}>
          <Feather name="mail" size={16} color={colors.mutedForeground} />
          <Text style={[s.infoLabel, { color: colors.mutedForeground }]}>Email</Text>
          <Text style={[s.infoValue, { color: colors.foreground }]} numberOfLines={1}>
            {me?.email ?? "—"}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={[s.actionRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => router.push("/community")}
        activeOpacity={0.75}
        testID="button-open-community"
      >
        <Feather name="users" size={18} color={colors.foreground} />
        <Text style={[s.actionText, { color: colors.foreground }]}>Comunidade da clínica</Text>
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[s.actionRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => router.push("/change-password")}
        activeOpacity={0.75}
      >
        <Feather name="lock" size={18} color={colors.foreground} />
        <Text style={[s.actionText, { color: colors.foreground }]}>Alterar senha</Text>
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[s.actionRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => router.push("/sobre" as any)}
        activeOpacity={0.75}
        testID="button-sobre"
      >
        <Feather name="info" size={18} color={colors.foreground} />
        <Text style={[s.actionText, { color: colors.foreground }]}>Sobre</Text>
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[s.signOutBtn, { borderColor: colors.destructive }]}
        onPress={handleSignOut}
        activeOpacity={0.7}
      >
        <Feather name="log-out" size={16} color={colors.destructive} />
        <Text style={[s.signOutText, { color: colors.destructive }]}>Sair da conta</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    container: { paddingHorizontal: 20 },
    avatarSection: { alignItems: "center", marginBottom: 28, gap: 8 },
    avatarWrapper: { position: "relative", marginBottom: 4 },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarEditBadge: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "#fff",
    },
    initials: { fontSize: 30, fontFamily: "Inter_700Bold", color: "#fff" },
    name: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    email: { fontSize: 14, fontFamily: "Inter_400Regular" },
    roleBadge: {
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 4,
      marginTop: 4,
    },
    roleText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    infoCard: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 16,
      marginBottom: 16,
      gap: 12,
    },
    infoTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 4,
    },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular", width: 60 },
    infoValue: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "right" },
    infoDivider: { height: StyleSheet.hairlineWidth },
    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: 14,
      borderWidth: 1,
      padding: 16,
      marginBottom: 12,
    },
    actionText: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium" },
    signOutBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1.5,
      padding: 14,
      marginTop: 8,
    },
    signOutText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  });
}
