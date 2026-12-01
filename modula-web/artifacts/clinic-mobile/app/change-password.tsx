import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useChangePassword, useGetMe } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

export default function ChangePasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut, role } = useAuth();
  const queryClient = useQueryClient();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const { data: me } = useGetMe();
  const isTemporary = me?.isTemporaryPassword ?? true;

  const changePasswordMutation = useChangePassword();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { width: screenWidth } = useWindowDimensions();
  const isSmallScreen = screenWidth <= 375;

  async function handleChangePassword() {
    setSubmitAttempted(true);
    if (newPassword.length < 6) {
      return;
    }
    if (newPassword !== confirmPassword) {
      return;
    }

    changePasswordMutation.mutate(
      { data: { newPassword } },
      {
        onSuccess: async () => {
          await queryClient.invalidateQueries();
          const isStaff = role === "profissional_saude" || role === "clinic_owner";
          router.replace(isStaff ? ("/(staff-tabs)" as any) : "/(tabs)");
        },
        onError: (err: any) => {
          Alert.alert("Erro", err?.response?.data?.error ?? "Não foi possível alterar a senha.");
        },
      }
    );
  }

  const s = styles(colors, isSmallScreen);

  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        s.container,
        {
          paddingTop: topInset + (isSmallScreen ? 16 : 32),
          paddingBottom: bottomInset + (isSmallScreen ? 16 : 32),
        },
      ]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={isSmallScreen ? 24 : 96}
    >
      {/* Info banner */}
      {isTemporary && (
        <View style={[s.banner, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}35` }]}>
          <Feather name="shield" size={18} color={colors.primary} />
          <Text style={[s.bannerText, { color: colors.foreground }]}>
            Você entrou com uma senha temporária. Crie agora uma senha pessoal para proteger sua conta.
          </Text>
        </View>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>Criar senha pessoal</Text>
        <Text style={s.cardSubtitle}>
          Escolha uma senha fácil de lembrar, com pelo menos 6 caracteres.
        </Text>

        {/* New password */}
        <Text style={s.label}>Nova senha</Text>
        <View style={s.inputRow}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            placeholder="Mínimo 6 caracteres"
            placeholderTextColor={colors.mutedForeground}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showNew}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
          />
          <TouchableOpacity style={s.eyeBtn} onPress={() => setShowNew((v) => !v)} hitSlop={8}>
            <Feather name={showNew ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {/* Confirm password */}
        <Text style={s.label}>Confirmar senha</Text>
        <View style={s.inputRow}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            placeholder="Digite novamente"
            placeholderTextColor={colors.mutedForeground}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirm}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleChangePassword}
          />
          <TouchableOpacity style={s.eyeBtn} onPress={() => setShowConfirm((v) => !v)} hitSlop={8}>
            <Feather name={showConfirm ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {/* Strength hint / submit-time inline errors */}
        {(submitAttempted || newPassword.length > 0) && newPassword.length < 6 && (
          <Text style={s.weakText}>A senha é muito curta</Text>
        )}
        {(submitAttempted || confirmPassword.length > 0) && newPassword !== confirmPassword && (
          <Text style={s.weakText}>As senhas não coincidem</Text>
        )}

        <TouchableOpacity
          style={[s.button, changePasswordMutation.isPending && s.buttonDisabled]}
          onPress={handleChangePassword}
          disabled={changePasswordMutation.isPending}
          activeOpacity={0.8}
        >
          {changePasswordMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.buttonText}>Salvar senha</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAwareScrollViewCompat>
  );
}

function styles(colors: ReturnType<typeof useColors>, isSmallScreen = false) {
  return StyleSheet.create({
    container: { flexGrow: 1, paddingHorizontal: 24, alignItems: "stretch" },
    banner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      borderWidth: 1,
      borderRadius: 12,
      padding: isSmallScreen ? 10 : 14,
      marginBottom: isSmallScreen ? 12 : 20,
    },
    bannerText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: isSmallScreen ? 16 : 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 3,
    },
    cardTitle: {
      fontSize: isSmallScreen ? 17 : 20,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: isSmallScreen ? 4 : 8,
    },
    cardSubtitle: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      marginBottom: isSmallScreen ? 16 : 24,
      lineHeight: 20,
    },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 8 },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.muted,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: isSmallScreen ? 12 : 16,
      paddingRight: 12,
    },
    input: {
      paddingHorizontal: 14,
      paddingVertical: isSmallScreen ? 9 : 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
      minHeight: 44,
    },
    eyeBtn: {
      padding: 10,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    weakText: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#ef4444", marginTop: -8, marginBottom: isSmallScreen ? 10 : 14 },
    button: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: isSmallScreen ? 12 : 15,
      alignItems: "center",
      marginTop: 8,
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  });
}
