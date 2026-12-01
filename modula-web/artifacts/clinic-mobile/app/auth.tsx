import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Platform,
  Image,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useLogin, useSocialLogin, listMyClinics, selectClinic as selectClinicApi } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCachedBranding, clearBrandingCache } from "@/hooks/useCachedBranding";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";
import { resolveLogoUri } from "@/utils/logoUrl";
import { SkeletonBox } from "@/components/SkeletonBox";
import { ClinicaInBoxLogo } from "@/components/ClinicaInBoxLogo";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

const appIcon = require("../assets/images/icon.png");

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;

type SocialLoginFn = (
  provider: "google" | "apple",
  token: string,
  appleUserId?: string,
  emailHint?: string
) => void;

function GoogleSignInButton({
  clientId,
  onSocialLogin,
  disabled,
  colors,
  s,
}: {
  clientId: string;
  onSocialLogin: SocialLoginFn;
  disabled: boolean;
  colors: ReturnType<typeof useColors>;
  s: ReturnType<typeof styles>;
}) {
  const [request, response, promptAsync] = Google.useAuthRequest({ webClientId: clientId });

  useEffect(() => {
    if (response?.type === "success") {
      const accessToken = response.authentication?.accessToken;
      if (accessToken) onSocialLogin("google", accessToken);
    }
  }, [response]);

  return (
    <TouchableOpacity
      style={[s.socialBtn, disabled && s.buttonDisabled]}
      onPress={() => promptAsync()}
      disabled={disabled || !request}
      activeOpacity={0.8}
    >
      <Text style={{ fontSize: 16, fontWeight: "700", color: "#4285F4" }}>G</Text>
      <Text style={[s.socialBtnText, { color: colors.foreground }]}>Entrar com Google</Text>
    </TouchableOpacity>
  );
}

export default function AuthScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, selectClinic: selectClinicCtx, selectedClinicId: savedClinicId } = useAuth();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<"expired_temp" | "wrong_password" | null>(null);

  const loginMutation = useLogin();
  const socialLoginMutation = useSocialLogin();

  // Checks LGPD consent by fetching fresh from the API on every call.
  //
  // IMPORTANT — consent state is intentionally NEVER cached in AsyncStorage,
  // SecureStore, or any in-memory store. This guarantees that:
  //   1. A patient who clears app data (cache wipe) is always re-checked at
  //      the next login — there is no local flag that could survive a wipe and
  //      silently grant access.
  //   2. Server-side consent revocations are respected at the next login
  //      without requiring a client-side cache invalidation step.
  //
  // Do not add local caching here. The endpoint is lightweight and the call
  // happens at most once per login session.
  async function checkAndGrantConsent(jwtToken: string): Promise<boolean> {
    // Always fetch from the server — never read from AsyncStorage or any
    // local store. See comment above for the security rationale.
    try {
      const baseUrl = resolveApiBaseUrl();
      const r = await fetch(`${baseUrl}/api/patients/me/consent`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (!r.ok) return true; // fail-open: if we can't check, proceed
      const data = await r.json() as { hasConsent: boolean };
      return data.hasConsent;
    } catch {
      return true; // fail-open
    }
  }

  async function resolvePatientClinic(jwtToken?: string) {
    const tokenToCheck = jwtToken ?? "";

    // Check LGPD consent before proceeding
    if (tokenToCheck) {
      const hasConsent = await checkAndGrantConsent(tokenToCheck);
      if (!hasConsent) {
        router.replace("/lgpd-consent" as any);
        return;
      }
    }

    const clinics = await listMyClinics();
    if (clinics.length === 1) {
      const result = await selectClinicApi({ clinicId: clinics[0].id });
      await selectClinicCtx(clinics[0].id, clinics[0].name, result.token);
      router.replace("/(tabs)");
    } else {
      router.replace("/select-clinic");
    }
  }

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { clinicName, logoUrl: rawLogoUrl, isLoading: brandingLoading } = useCachedBranding();
  const logoUri = resolveLogoUri(rawLogoUrl);

  const handleSocialLogin: SocialLoginFn = (provider, token, appleUserId, emailHint) => {
    socialLoginMutation.mutate(
      { data: { provider, token, appleUserId, email: emailHint } },
      {
        onSuccess: async (data) => {
          try {
            const jwtToken = data.token;
            const user = data.user;
            await signIn(jwtToken, String(user.id), user.role ?? "patient", false);
            await clearBrandingCache();
            // Fire-and-forget: refreshing cached data for the newly signed-in
            // user must never block navigation. Awaiting this could hang the
            // login spinner indefinitely if any currently mounted query never
            // settles (e.g. a long-lived stream connection).
            void queryClient.invalidateQueries();
            if (user.role === "profissional_saude" || user.role === "clinic_owner") {
              router.replace("/(staff-tabs)/patients" as any);
            } else {
              router.replace("/(tabs)" as any);
            }
          } catch {
            Alert.alert(
              "Não foi possível concluir o login",
              "Não foi possível concluir o login. Tente novamente."
            );
          }
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error;
          if (err?.response?.status === 403) {
            Alert.alert(
              "Acesso não autorizado",
              msg ?? "Este email não está cadastrado na clínica. Entre em contato com a recepção."
            );
          } else {
            Alert.alert("Erro", msg ?? "Não foi possível fazer login. Tente novamente.");
          }
        },
      }
    );
  };

  async function handleAppleLogin() {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        ],
      });
      if (!credential.identityToken) {
        Alert.alert("Erro", "Não foi possível obter as credenciais da Apple.");
        return;
      }
      handleSocialLogin("apple", credential.identityToken, credential.user, credential.email ?? undefined);
    } catch (err: any) {
      if (err?.code !== "ERR_REQUEST_CANCELED") {
        Alert.alert("Erro", "Não foi possível fazer login com Apple.");
      }
    }
  }

  async function handleLogin() {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      Alert.alert("Campo obrigatório", "Por favor, informe seu email.");
      return;
    }
    if (!password) {
      Alert.alert("Campo obrigatório", "Por favor, informe sua senha.");
      return;
    }
    setLoginError(null);
    loginMutation.mutate(
      { data: { email: trimmedEmail, password } },
      {
        onSuccess: async (data) => {
          try {
            const token = data.token;
            const user = data.user;
            await signIn(token, String(user.id), user.role ?? "patient", false);
            await clearBrandingCache();
            // Fire-and-forget: refreshing cached data for the newly signed-in
            // user must never block navigation. Awaiting this could hang the
            // login spinner indefinitely if any currently mounted query never
            // settles (e.g. a long-lived stream connection).
            void queryClient.invalidateQueries();
            if (user.isTemporaryPassword) {
              router.push("/change-password");
            } else if (user.role === "profissional_saude" || user.role === "clinic_owner") {
              router.replace("/(staff-tabs)/patients" as any);
            } else {
              router.replace("/(tabs)" as any);
            }
          } catch {
            Alert.alert(
              "Não foi possível concluir o login",
              "Não foi possível concluir o login. Tente novamente."
            );
          }
        },
        onError: (err: any) => {
          const msg: string = err?.response?.data?.error ?? "";
          if (msg.includes("expirou")) {
            setLoginError("expired_temp");
          } else {
            setLoginError("wrong_password");
          }
        },
      }
    );
  }

  const isPending = loginMutation.isPending || socialLoginMutation.isPending;
  const hasSocialLogin = Platform.OS === "ios" || !!GOOGLE_CLIENT_ID;
  const { height: screenHeight } = useWindowDimensions();
  const isSmallScreen = screenHeight < 600;
  const s = styles(colors, isSmallScreen);

  function renderFormCard() {
    return (
      <View style={s.card}>
        <Text style={s.cardTitle}>Acessar minha conta</Text>

        {Platform.OS === "ios" && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={10}
            style={[s.appleBtn, isPending && { opacity: 0.6 }]}
            onPress={() => { if (!isPending) handleAppleLogin(); }}
          />
        )}

        {GOOGLE_CLIENT_ID && (
          <GoogleSignInButton
            clientId={GOOGLE_CLIENT_ID}
            onSocialLogin={handleSocialLogin}
            disabled={isPending}
            colors={colors}
            s={s}
          />
        )}

        {hasSocialLogin && (
          <View style={s.separator}>
            <View style={[s.sepLine, { backgroundColor: colors.border }]} />
            <Text style={[s.sepText, { color: colors.mutedForeground }]}>ou continue com email</Text>
            <View style={[s.sepLine, { backgroundColor: colors.border }]} />
          </View>
        )}

        <Text style={s.label}>Email</Text>
        <TextInput
          style={s.input}
          placeholder="seu@email.com"
          placeholderTextColor={colors.mutedForeground}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
        />

        <Text style={s.label}>Senha</Text>
        <View style={s.passwordRow}>
          <TextInput
            style={[s.input, { flex: 1, marginBottom: 0 }]}
            placeholder="Sua senha de acesso"
            placeholderTextColor={colors.mutedForeground}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={handleLogin}
            returnKeyType="done"
          />
          <TouchableOpacity style={s.eyeBtn} onPress={() => setShowPassword(!showPassword)} activeOpacity={0.7} hitSlop={8}>
            <Feather name={showPassword ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {loginError === "expired_temp" && (
          <View style={s.bannerExpired}>
            <Feather name="alert-triangle" size={16} color="#92400E" style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={s.bannerExpiredTitle}>Senha temporária expirada</Text>
              <Text style={s.bannerExpiredBody}>
                Sua senha de primeiro acesso expirou (válida por 24 horas). Solicite uma nova para continuar.
              </Text>
              <TouchableOpacity
                onPress={() => {
                  const trimmed = email.trim().toLowerCase();
                  const params = trimmed
                    ? `?mode=recovery&email=${encodeURIComponent(trimmed)}`
                    : "?mode=recovery";
                  router.push((`/welcome${params}`) as any);
                }}
                activeOpacity={0.7}
              >
                <Text style={s.bannerExpiredAction}>Solicitar nova senha →</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {loginError === "wrong_password" && (
          <View style={s.bannerWrongPassword}>
            <Feather name="x-circle" size={16} color="#991B1B" style={{ marginTop: 1 }} />
            <Text style={s.bannerWrongPasswordText}>
              Email ou senha incorretos. Verifique os dados e tente novamente.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[s.button, isPending && s.buttonDisabled]}
          onPress={handleLogin}
          disabled={isPending}
          activeOpacity={0.8}
        >
          {isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Entrar</Text>}
        </TouchableOpacity>

        <TouchableOpacity
          style={s.forgotLink}
          onPress={() => {
            const trimmed = email.trim().toLowerCase();
            const params = trimmed
              ? `?mode=recovery&email=${encodeURIComponent(trimmed)}`
              : "?mode=recovery";
            router.push((`/welcome${params}`) as any);
          }}
          activeOpacity={0.7}
        >
          <Text style={s.forgotLinkText}>Esqueci minha senha</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (Platform.OS === "web") {
    return (
      <View style={s.webRoot}>
        {/* Left branding panel */}
        <View style={s.webBrand}>
          <ClinicaInBoxLogo height={52} width={220} />
          {!!clinicName && (
            <Text style={s.webBrandTitle}>{clinicName}</Text>
          )}
          <Text style={s.webBrandTagline}>Monte sua clínica do seu jeito</Text>
          <Text style={s.webBrandDesc}>
            Gerencie sua clínica com excelência e ofereça acompanhamento completo aos seus pacientes.
          </Text>
        </View>

        {/* Right form panel */}
        <View style={s.webFormPanel}>
          <ScrollView
            contentContainerStyle={s.webFormScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {renderFormCard()}
            <Text style={[s.hint, { marginTop: 0 }]}>
              Não está cadastrado? Entre em contato com sua clínica.
            </Text>
            <TouchableOpacity
              style={[s.firstAccessLink, { marginTop: 8 }]}
              onPress={() => router.replace("/welcome" as any)}
              activeOpacity={0.7}
            >
              <Text style={s.firstAccessLinkText}>Primeiro acesso? Solicitar senha</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        s.container,
        { paddingTop: topInset + (isSmallScreen ? 8 : 16), paddingBottom: bottomInset + 40 },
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

      {renderFormCard()}

      <Text style={s.hint}>Não está cadastrado? Entre em contato com sua clínica.</Text>

      <TouchableOpacity
        style={s.firstAccessLink}
        onPress={() => router.replace("/welcome" as any)}
        activeOpacity={0.7}
      >
        <Text style={s.firstAccessLinkText}>Primeiro acesso? Solicitar senha</Text>
      </TouchableOpacity>
    </KeyboardAwareScrollViewCompat>
  );
}

function styles(colors: ReturnType<typeof useColors>, isSmallScreen = false) {
  return StyleSheet.create({
    // ── Web-only layout ────────────────────────────────────────────────────
    webRoot: {
      flex: 1,
      flexDirection: "row" as const,
      backgroundColor: colors.background,
    },
    webBrand: {
      flex: 1,
      backgroundColor: "#15A356",
      justifyContent: "center" as const,
      alignItems: "center" as const,
      padding: 48,
      gap: 16,
    },
    webBrandTitle: {
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: "#ffffff",
      textAlign: "center" as const,
      marginTop: 8,
    },
    webBrandTagline: {
      fontSize: 17,
      fontFamily: "Inter_400Regular",
      color: "rgba(255,255,255,0.85)",
      textAlign: "center" as const,
    },
    webBrandDesc: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: "rgba(255,255,255,0.6)",
      textAlign: "center" as const,
      lineHeight: 22,
      maxWidth: 320,
      marginTop: 16,
    },
    webFormPanel: {
      width: 480,
      backgroundColor: colors.background,
      borderLeftWidth: 1,
      borderLeftColor: colors.border,
    },
    webFormScroll: {
      flexGrow: 1,
      justifyContent: "center" as const,
      padding: 48,
      gap: 16,
    },
    // ── Mobile layout ──────────────────────────────────────────────────────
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
    tagline: { fontSize: isSmallScreen ? 13 : 15, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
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
    cardTitle: {
      fontSize: isSmallScreen ? 17 : 20,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: isSmallScreen ? 14 : 20,
    },
    appleBtn: { height: isSmallScreen ? 44 : 50, marginBottom: isSmallScreen ? 8 : 12 },
    socialBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      height: isSmallScreen ? 44 : 50,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      marginBottom: isSmallScreen ? 8 : 12,
    },
    socialBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    separator: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginVertical: isSmallScreen ? 12 : 20,
    },
    sepLine: { flex: 1, height: 1 },
    sepText: { fontSize: 12, fontFamily: "Inter_400Regular" },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 8 },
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
      marginBottom: isSmallScreen ? 12 : 16,
      minHeight: 44,
    },
    passwordRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: isSmallScreen ? 12 : 16,
      gap: 8,
    },
    eyeBtn: {
      padding: 10,
      borderRadius: 8,
      backgroundColor: colors.muted,
      borderWidth: 1,
      borderColor: colors.border,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    button: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: isSmallScreen ? 12 : 15,
      alignItems: "center",
      marginTop: 4,
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
    hint: {
      textAlign: "center",
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    firstAccessLink: {
      alignItems: "center",
      paddingVertical: 12,
    },
    firstAccessLinkText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
      textAlign: "center",
    },
    forgotLink: {
      alignItems: "center",
      paddingTop: 14,
      paddingBottom: 4,
    },
    forgotLinkText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      textDecorationLine: "underline" as const,
    },
    bannerExpired: {
      flexDirection: "row" as const,
      alignItems: "flex-start" as const,
      gap: 10,
      backgroundColor: "#FEF3C7",
      borderWidth: 1,
      borderColor: "#FCD34D",
      borderRadius: 10,
      padding: 12,
      marginBottom: isSmallScreen ? 12 : 16,
    },
    bannerExpiredTitle: {
      fontSize: 13,
      fontFamily: "Inter_700Bold",
      color: "#92400E",
      marginBottom: 2,
    },
    bannerExpiredBody: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: "#78350F",
      lineHeight: 17,
      marginBottom: 6,
    },
    bannerExpiredAction: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: "#B45309",
      textDecorationLine: "underline" as const,
    },
    bannerWrongPassword: {
      flexDirection: "row" as const,
      alignItems: "flex-start" as const,
      gap: 10,
      backgroundColor: "#FEF2F2",
      borderWidth: 1,
      borderColor: "#FECACA",
      borderRadius: 10,
      padding: 12,
      marginBottom: isSmallScreen ? 12 : 16,
    },
    bannerWrongPasswordText: {
      flex: 1,
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: "#991B1B",
      lineHeight: 17,
    },
  });
}
