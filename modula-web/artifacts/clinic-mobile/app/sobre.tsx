import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  Platform,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useColors } from "@/hooks/useColors";
import { useCachedBranding } from "@/hooks/useCachedBranding";
import { resolveLogoUri } from "@/utils/logoUrl";
import { useRequestDataDeletion } from "@workspace/api-client-react";

const PLATFORM_DEFAULTS = {
  privacyPolicyUrl: "https://modulaclinic.com.br/privacidade",
  termsUrl: "https://modulaclinic.com.br/termos",
  copyrightUrl: "https://modulaclinic.com.br/direitos-autorais",
  contactUrl: "https://modulaclinic.com.br/contato",
};

function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function resolveUrl(clinicUrl: string | null | undefined, fallback: string): string {
  if (clinicUrl && isValidUrl(clinicUrl)) return clinicUrl;
  return fallback;
}

async function openUrl(url: string) {
  if (Platform.OS === "web") {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      // If the URL fails to open (e.g. malformed), silently ignore —
      // the caller should have already resolved a valid fallback.
    }
  }
}

export default function SobreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { clinicName, logoUrl: rawLogoUrl, branding } = useCachedBranding();
  const logoUrl = resolveLogoUri(rawLogoUrl);
  const requestDeletionMutation = useRequestDataDeletion();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const appVersion = Constants.expoConfig?.version ?? "—";

  const privacyUrl = resolveUrl(branding?.privacyPolicyUrl, PLATFORM_DEFAULTS.privacyPolicyUrl);
  const termsUrl = resolveUrl(branding?.termsUrl, PLATFORM_DEFAULTS.termsUrl);
  const copyrightUrl = resolveUrl(branding?.copyrightUrl, PLATFORM_DEFAULTS.copyrightUrl);
  const contactUrl = resolveUrl(branding?.contactUrl, PLATFORM_DEFAULTS.contactUrl);
  const customDeletionUrl =
    branding?.deletionRequestUrl && isValidUrl(branding.deletionRequestUrl)
      ? branding.deletionRequestUrl
      : null;

  function handleRequestDeletion() {
    if (customDeletionUrl) {
      void openUrl(customDeletionUrl);
      return;
    }

    const doRequest = async () => {
      try {
        await requestDeletionMutation.mutateAsync();
        if (Platform.OS === "web") {
          window.alert("Solicitação de exclusão registrada. Nossa equipe entrará em contato em até 30 dias.");
        } else {
          Alert.alert(
            "Solicitação registrada",
            "Solicitação de exclusão registrada. Nossa equipe entrará em contato em até 30 dias."
          );
        }
      } catch (err: any) {
        const msg =
          err?.response?.status === 409
            ? "Já existe uma solicitação de exclusão pendente."
            : "Não foi possível registrar sua solicitação.";
        if (Platform.OS === "web") {
          window.alert(msg);
        } else {
          Alert.alert("Erro", msg);
        }
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Deseja solicitar a exclusão dos seus dados? Nossa equipe entrará em contato em até 30 dias.")) {
        void doRequest();
      }
      return;
    }

    Alert.alert(
      "Solicitar exclusão de dados",
      "Deseja solicitar a exclusão dos seus dados? Nossa equipe entrará em contato em até 30 dias.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Solicitar", style: "destructive", onPress: doRequest },
      ]
    );
  }

  const s = styles(colors);

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <View style={[s.header, { paddingTop: topInset + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} style={s.backBtn}>
          <Feather name="chevron-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: colors.foreground }]}>Sobre</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.logoSection}>
          {logoUrl ? (
            <Image source={{ uri: logoUrl }} style={s.logo} resizeMode="contain" />
          ) : (
            <View style={[s.logoPlaceholder, { backgroundColor: colors.primary + "20" }]}>
              <Feather name="activity" size={36} color={colors.primary} />
            </View>
          )}
          {clinicName ? (
            <Text style={[s.clinicName, { color: colors.foreground }]}>{clinicName}</Text>
          ) : null}
          <Text style={[s.poweredBy, { color: colors.mutedForeground }]}>
            Plataforma Modula Clinic
          </Text>
        </View>

        <View style={s.section}>
          <Text style={[s.sectionLabel, { color: colors.mutedForeground }]}>Links legais</Text>

          {!!privacyUrl && (
            <LinkRow
              icon="lock"
              label="Política de Privacidade"
              onPress={() => void openUrl(privacyUrl)}
              colors={colors}
            />
          )}

          {!!termsUrl && (
            <LinkRow
              icon="file-text"
              label="Termos de Uso"
              onPress={() => void openUrl(termsUrl)}
              colors={colors}
            />
          )}

          {!!copyrightUrl && (
            <LinkRow
              icon="award"
              label="Direitos Autorais"
              onPress={() => void openUrl(copyrightUrl)}
              colors={colors}
            />
          )}

          {!!contactUrl && (
            <LinkRow
              icon="mail"
              label={clinicName ? `Contato com a ${clinicName}` : "Contato com a Modula Clinic"}
              onPress={() => void openUrl(contactUrl)}
              colors={colors}
            />
          )}

          <LinkRow
            icon="trash-2"
            label="Exclusão de dados"
            onPress={handleRequestDeletion}
            colors={colors}
            destructive
          />
        </View>

        <View style={s.versionSection}>
          <Text style={[s.versionLabel, { color: colors.mutedForeground }]}>
            Versão do aplicativo
          </Text>
          <Text style={[s.versionValue, { color: colors.foreground }]}>{appVersion}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
  colors,
  destructive = false,
  loading = false,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
  destructive?: boolean;
  loading?: boolean;
}) {
  const tint = destructive ? colors.destructive : colors.foreground;
  const s = StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 15,
      paddingHorizontal: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    label: {
      flex: 1,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: tint,
    },
  });

  return (
    <TouchableOpacity
      style={s.row}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Feather name={icon as any} size={18} color={tint} />
      <Text style={s.label}>{label}</Text>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    headerTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
    },
    backBtn: {
      width: 36,
      alignItems: "center",
    },
    content: {
      paddingTop: 24,
      paddingHorizontal: 20,
      gap: 24,
    },
    logoSection: {
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
    },
    logo: {
      width: 72,
      height: 72,
      borderRadius: 16,
    },
    logoPlaceholder: {
      width: 72,
      height: 72,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    clinicName: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      marginTop: 4,
    },
    poweredBy: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    section: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      overflow: "hidden",
    },
    sectionLabel: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 4,
    },
    versionSection: {
      alignItems: "center",
      gap: 2,
      paddingVertical: 8,
    },
    versionLabel: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    versionValue: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
    },
  });
}
