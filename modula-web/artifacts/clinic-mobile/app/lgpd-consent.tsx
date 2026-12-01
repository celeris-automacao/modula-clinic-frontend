import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMyConsentQueryKey } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

const CONSENT_VERSION = "1.0";

export default function LgpdConsentScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { token, signOut } = useAuth();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const s = styles(colors);

  async function handleAccept() {
    if (!token) return;
    setLoading(true);
    try {
      const baseUrl = resolveApiBaseUrl();
      const r = await fetch(`${baseUrl}/api/patients/me/consent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ version: CONSENT_VERSION }),
      });
      if (!r.ok) {
        const err = await r.json();
        throw new Error(err.error ?? "Erro ao registrar consentimento");
      }
      // Update the consent query cache so the guard in (tabs)/_layout does not
      // bounce the user back to this screen the moment the tab group mounts.
      queryClient.setQueryData(getGetMyConsentQueryKey(), { hasConsent: true });
      router.replace("/(tabs)" as any);
    } catch (err: any) {
      Alert.alert("Erro", err.message ?? "Não foi possível registrar seu consentimento.");
    } finally {
      setLoading(false);
    }
  }

  function handleDecline() {
    Alert.alert(
      "Cancelar acesso",
      "Sem consentimento não é possível usar o aplicativo. Deseja sair?",
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Sair",
          style: "destructive",
          onPress: () => signOut(),
        },
      ]
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <View style={s.iconWrap}>
          <Feather name="shield" size={28} color={colors.primary} />
        </View>
        <Text style={s.title}>Aviso de Privacidade</Text>
        <Text style={s.subtitle}>
          Em conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018)
        </Text>
      </View>

      <ScrollView
        style={s.scrollArea}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Section
          title="Dados coletados"
          icon="database"
          colors={colors}
          items={[
            "Nome, e-mail e foto de perfil",
            "CPF, RG e data de nascimento",
            "Endereço e telefone",
            "Dados de saúde: peso, registros diários, metas",
            "Notas clínicas (psicologia, nutrição, endocrinologia)",
            "Mensagens trocadas com profissionais de saúde",
          ]}
        />

        <Section
          title="Finalidade do tratamento"
          icon="target"
          colors={colors}
          items={[
            "Acompanhamento e monitoramento da sua saúde",
            "Comunicação com sua equipe de saúde",
            "Geração de relatórios de progresso",
            "Envio de lembretes e notificações de saúde",
          ]}
        />

        <Section
          title="Quem acessa seus dados"
          icon="users"
          colors={colors}
          items={[
            "Profissionais de saúde atribuídos ao seu cuidado",
            "Administradores da clínica (para gestão operacional)",
            "Nunca são compartilhados com terceiros sem seu consentimento",
          ]}
        />

        <Section
          title="Período de retenção"
          icon="clock"
          colors={colors}
          items={[
            "Seus dados são mantidos enquanto você tiver vínculo ativo com a clínica",
            "Após o encerramento, os dados são retidos por até 5 anos conforme obrigações legais",
          ]}
        />

        <Section
          title="Seus direitos (Art. 18 LGPD)"
          icon="check-circle"
          colors={colors}
          items={[
            "Confirmar a existência de tratamento de dados",
            "Acessar seus dados pessoais",
            "Corrigir dados incompletos ou desatualizados",
            "Solicitar a exclusão dos seus dados",
            "Revogar este consentimento a qualquer momento",
            "Portabilidade dos dados para outro serviço",
          ]}
        />

        <View style={s.controllerBox}>
          <Feather name="info" size={14} color={colors.mutedForeground} style={{ marginTop: 2 }} />
          <Text style={s.controllerText}>
            A clínica é a <Text style={s.bold}>controladora de dados</Text> responsável pelo tratamento das suas informações, nos termos do Art. 5º, VI da LGPD.
          </Text>
        </View>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 16 }]}>
        <TouchableOpacity
          style={[s.btnAccept, loading && { opacity: 0.6 }]}
          onPress={handleAccept}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Feather name="check" size={18} color="#fff" />
              <Text style={s.btnAcceptText}>Concordar e continuar</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={s.btnDecline} onPress={handleDecline} activeOpacity={0.7}>
          <Text style={s.btnDeclineText}>Não concordar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Section({
  title,
  icon,
  items,
  colors,
}: {
  title: string;
  icon: string;
  items: string[];
  colors: ReturnType<typeof useColors>;
}) {
  const s = sectionStyles(colors);
  return (
    <View style={s.section}>
      <View style={s.sectionHeader}>
        <Feather name={icon as any} size={16} color={colors.primary} />
        <Text style={s.sectionTitle}>{title}</Text>
      </View>
      {items.map((item, i) => (
        <View key={i} style={s.item}>
          <View style={s.bullet} />
          <Text style={s.itemText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: {
      alignItems: "center",
      paddingHorizontal: 24,
      paddingTop: 24,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    iconWrap: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: colors.primary + "15",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    title: {
      fontSize: 22,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      textAlign: "center",
      marginBottom: 6,
    },
    subtitle: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      textAlign: "center",
      lineHeight: 18,
    },
    scrollArea: { flex: 1 },
    scrollContent: { padding: 20, gap: 12 },
    controllerBox: {
      flexDirection: "row",
      gap: 8,
      backgroundColor: colors.muted,
      borderRadius: 10,
      padding: 12,
      marginTop: 4,
    },
    controllerText: {
      flex: 1,
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    bold: { fontFamily: "Inter_600SemiBold", color: colors.foreground },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    btnAccept: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    btnAcceptText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
    btnDecline: {
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
    },
    btnDeclineText: { color: colors.mutedForeground, fontSize: 14, fontFamily: "Inter_400Regular" },
  });
}

function sectionStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    section: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 4,
    },
    sectionTitle: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    item: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    bullet: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.primary,
      marginTop: 6,
      flexShrink: 0,
    },
    itemText: {
      flex: 1,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      lineHeight: 19,
    },
  });
}
