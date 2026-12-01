import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Platform,
  Image,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { useCachedBranding } from "@/hooks/useCachedBranding";
import { resolveLogoUri } from "@/utils/logoUrl";
import { SkeletonBox } from "@/components/SkeletonBox";
import { useRequestAccess, useResendAccess } from "@workspace/api-client-react";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

const appIcon = require("../assets/images/icon.png");

export default function WelcomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const isSmallScreen = screenHeight < 600;

  const params = useLocalSearchParams<{ mode?: string; email?: string }>();
  const isRecovery = params.mode === "recovery";

  const [email, setEmail] = useState(params.email ?? "");
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const { clinicName, logoUrl: rawLogoUrl, isLoading: brandingLoading } = useCachedBranding();
  const logoUri = resolveLogoUri(rawLogoUrl);

  const requestAccess = useRequestAccess();
  const resendAccess = useResendAccess();
  const isPending = requestAccess.isPending;

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  function handleResend() {
    const trimmed = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed)) return;
    setResendMsg(null);
    resendAccess.mutate(
      { data: { email: trimmed } },
      {
        onSuccess: () => {
          setResendMsg("E-mail reenviado! Verifique sua caixa de entrada e a pasta de spam.");
        },
        onError: (err: any) => {
          const status = err?.status;
          const msg = err?.data?.error;
          if (status === 429) {
            setResendMsg(msg ?? "Muitas tentativas. Aguarde 1 hora antes de tentar novamente.");
          } else {
            setResendMsg("Não foi possível reenviar o e-mail. Tente novamente.");
          }
        },
      }
    );
  }

  function handleSubmit() {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setErrorMsg("Por favor, informe seu e-mail.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setErrorMsg("Informe um e-mail válido.");
      return;
    }
    setErrorMsg(null);
    requestAccess.mutate(
      { data: { email: trimmed } },
      {
        onSuccess: () => {
          setShowSuccess(true);
        },
        onError: (err: any) => {
          const status = err?.status;
          const msg = err?.data?.error;
          if (status === 429) {
            setErrorMsg(msg ?? "Muitas tentativas. Aguarde 1 hora antes de tentar novamente.");
          } else {
            // For all other errors (network, server, etc.) show a generic message
            // — we never reveal whether the email exists or not.
            setErrorMsg("Não foi possível processar a solicitação. Tente novamente.");
          }
        },
      }
    );
  }

  const s = styles(colors, isSmallScreen);

  return (
    <>
      <KeyboardAwareScrollViewCompat
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={[
          s.container,
          { paddingTop: topInset + (isSmallScreen ? 8 : 24), paddingBottom: bottomInset + 40 },
        ]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={isSmallScreen ? 24 : 96}
      >
        <View style={s.logoContainer}>
          {brandingLoading ? (
            <SkeletonBox width={72} height={72} borderRadius={18} style={{ marginBottom: 16 }} />
          ) : (
            <Image source={logoUri ? { uri: logoUri } : appIcon} style={s.appIcon} />
          )}
          {brandingLoading ? (
            <SkeletonBox width={160} height={26} borderRadius={6} style={{ marginBottom: 4 }} />
          ) : (
            <Text style={s.appName}>{clinicName}</Text>
          )}
          <Text style={s.tagline}>Monte sua clínica do seu jeito</Text>
        </View>

        <View style={s.card}>
          <Text style={s.title}>{isRecovery ? "Recuperar senha 🔑" : "Bem-vindo(a)! 👋"}</Text>
          <Text style={s.subtitle}>
            {isRecovery
              ? "Informe seu e-mail e enviaremos uma senha temporária. Use-a para entrar e depois redefina uma senha de sua escolha."
              : "O acesso é exclusivo para pacientes cadastrados nas clínicas parceiras. Informe seu e-mail para receber sua senha de acesso."}
          </Text>

          <Text style={s.label}>E-mail</Text>
          <TextInput
            style={[s.input, !!errorMsg && s.inputError]}
            placeholder="seu@email.com"
            placeholderTextColor={colors.mutedForeground}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (errorMsg) setErrorMsg(null);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          {!!errorMsg && <Text style={s.errorText}>{errorMsg}</Text>}

          <TouchableOpacity
            style={[s.button, isPending && s.buttonDisabled]}
            onPress={handleSubmit}
            disabled={isPending}
            activeOpacity={0.85}
          >
            {isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.buttonText}>{isRecovery ? "Enviar senha temporária" : "Solicitar acesso"}</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={s.loginLink}
          onPress={() => router.replace("/auth")}
          activeOpacity={0.7}
        >
          <Text style={s.loginLinkText}>{isRecovery ? "Voltar ao login" : "Já tenho uma senha? Entrar"}</Text>
        </TouchableOpacity>
      </KeyboardAwareScrollViewCompat>

      <Modal
        visible={showSuccess}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowSuccess(false);
          router.replace("/auth");
        }}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalIcon}>✉️</Text>
            <Text style={s.modalTitle}>E-mail enviado!</Text>
            <Text style={s.modalBody}>
              Enviamos uma senha temporária para{" "}
              <Text style={{ fontFamily: "Inter_600SemiBold" }}>{email.trim().toLowerCase()}</Text>.
              {"\n\n"}
              Verifique sua caixa de entrada e também a pasta de spam — às vezes o e-mail acaba lá.
            </Text>
            {!!resendMsg && (
              <Text style={[s.modalBody, s.resendMsg]}>{resendMsg}</Text>
            )}
            <TouchableOpacity
              style={s.modalBtn}
              onPress={() => {
                setShowSuccess(false);
                router.replace("/auth");
              }}
              activeOpacity={0.85}
            >
              <Text style={s.modalBtnText}>OK, ir para o login</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.modalBtnSecondary, resendAccess.isPending && s.buttonDisabled]}
              onPress={handleResend}
              disabled={resendAccess.isPending}
              activeOpacity={0.7}
            >
              {resendAccess.isPending ? (
                <ActivityIndicator color="#6b7280" size="small" />
              ) : (
                <Text style={s.modalBtnSecondaryText}>Reenviar e-mail</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

function styles(colors: ReturnType<typeof useColors>, isSmallScreen = false) {
  return StyleSheet.create({
    container: { flexGrow: 1, paddingHorizontal: 24, alignItems: "stretch" },
    logoContainer: {
      alignItems: "center",
      marginBottom: isSmallScreen ? 12 : 32,
    },
    appIcon: {
      width: isSmallScreen ? 52 : 72,
      height: isSmallScreen ? 52 : 72,
      borderRadius: isSmallScreen ? 14 : 18,
      marginBottom: isSmallScreen ? 8 : 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    appName: {
      fontSize: isSmallScreen ? 20 : 26,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 4,
    },
    tagline: {
      fontSize: isSmallScreen ? 13 : 15,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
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
      marginBottom: isSmallScreen ? 16 : 24,
    },
    title: {
      fontSize: isSmallScreen ? 19 : 22,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 10,
    },
    subtitle: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      lineHeight: 21,
      marginBottom: isSmallScreen ? 16 : 24,
    },
    label: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 8,
    },
    input: {
      backgroundColor: colors.muted,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: isSmallScreen ? 9 : 12,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
      marginBottom: 4,
      minHeight: 44,
    },
    inputError: {
      borderColor: "#ef4444",
    },
    errorText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: "#ef4444",
      marginBottom: 12,
      lineHeight: 18,
    },
    button: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: isSmallScreen ? 12 : 15,
      alignItems: "center",
      marginTop: 16,
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: {
      color: "#fff",
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
    },
    loginLink: {
      alignItems: "center",
      paddingVertical: 12,
    },
    loginLinkText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    modalCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 28,
      width: "100%",
      maxWidth: 380,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 10,
    },
    modalIcon: { fontSize: 48, marginBottom: 12 },
    modalTitle: {
      fontSize: 20,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 10,
    },
    modalBody: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      lineHeight: 22,
      textAlign: "center",
      marginBottom: 16,
    },
    resendMsg: {
      color: colors.primary,
      marginBottom: 12,
    },
    modalBtn: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 32,
      alignItems: "center",
      width: "100%",
      marginBottom: 10,
    },
    modalBtnText: {
      color: "#fff",
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
    },
    modalBtnSecondary: {
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 32,
      alignItems: "center",
      width: "100%",
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 44,
      justifyContent: "center",
    },
    modalBtnSecondaryText: {
      color: colors.mutedForeground,
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
    },
  });
}
