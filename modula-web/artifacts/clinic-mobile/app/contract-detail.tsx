import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useGetContract } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

function formatDate(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function formatCurrency(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDatetime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function ContractDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuth();
  const { contractId } = useLocalSearchParams<{ contractId: string }>();
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const id = Number(contractId);

  const { data: contract, isLoading, error } = useGetContract(id, {
    query: { enabled: !!id && isSignedIn, queryKey: ["contract", id] },
  });

  const [termsExpanded, setTermsExpanded] = useState(false);

  const s = styles(colors);
  const isPending = contract?.status === "pending_signature";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} activeOpacity={0.7}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          {contract?.title ?? "Contrato"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {isLoading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !contract ? (
        <View style={s.loading}>
          <Feather name="alert-circle" size={28} color={colors.mutedForeground} />
          <Text style={[s.errorText, { color: colors.mutedForeground }]}>Não foi possível carregar o contrato.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Status banner */}
          {isPending ? (
            <View style={[s.pendingBanner, { backgroundColor: "#F59E0B18", borderColor: "#F59E0B50" }]}>
              <Feather name="clock" size={18} color="#F59E0B" />
              <View style={{ flex: 1 }}>
                <Text style={[s.pendingBannerTitle, { color: "#D97706" }]}>Pendente de assinatura</Text>
                <Text style={[s.pendingBannerSub, { color: "#D97706" }]}>
                  Revise os termos abaixo e assine o contrato.
                </Text>
              </View>
            </View>
          ) : (
            <View style={[s.signedBanner, { backgroundColor: "#22C55E18", borderColor: "#22C55E50" }]}>
              <Feather name="check-circle" size={18} color="#22C55E" />
              <View style={{ flex: 1 }}>
                <Text style={[s.signedBannerTitle, { color: "#16A34A" }]}>Contrato assinado</Text>
                {contract.signedAt && (
                  <Text style={[s.signedBannerSub, { color: "#16A34A" }]}>
                    em {formatDatetime(contract.signedAt)}
                  </Text>
                )}
              </View>
            </View>
          )}

          {/* Details */}
          <View style={[s.detailsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.detailRow}>
              <Text style={[s.detailLabel, { color: colors.mutedForeground }]}>Período</Text>
              <Text style={[s.detailValue, { color: colors.foreground }]}>
                {formatDate(contract.periodStart)} — {formatDate(contract.periodEnd)}
              </Text>
            </View>
            <View style={[s.separator, { backgroundColor: colors.border }]} />
            <View style={s.detailRow}>
              <Text style={[s.detailLabel, { color: colors.mutedForeground }]}>Valor total</Text>
              <Text style={[s.detailValue, { color: colors.foreground }]}>
                {formatCurrency(contract.totalValueCents)}
              </Text>
            </View>
          </View>

          {/* Terms */}
          <View style={[s.termsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TouchableOpacity
              onPress={() => setTermsExpanded((e) => !e)}
              activeOpacity={0.7}
              style={s.termsToggle}
            >
              <Text style={[s.termsToggleText, { color: colors.foreground }]}>Visualizar termos e condições</Text>
              <Feather name={termsExpanded ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
            {termsExpanded && (
              <Text style={[s.termsText, { color: colors.foreground, borderTopColor: colors.border }]}>
                {contract.termsContent}
              </Text>
            )}
          </View>

          {/* Signature section — shown for signed contracts */}
          {!isPending && contract.signatureImageUrl && (
            <View style={[s.signatureCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[s.signatureLabel, { color: colors.mutedForeground }]}>Assinatura registrada</Text>
              <Image
                source={{
                  uri: (() => {
                    const base = process.env.EXPO_PUBLIC_DOMAIN
                      ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
                      : "";
                    return `${base}/api/storage${contract.signatureImageUrl}`;
                  })(),
                }}
                style={[s.signatureImage, { borderColor: colors.border }]}
                resizeMode="contain"
              />
            </View>
          )}
        </ScrollView>
      )}

      {/* Sign button — fixed at bottom for pending contracts */}
      {isPending && (
        <View style={[s.footer, { paddingBottom: insets.bottom + 16, backgroundColor: colors.background, borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[s.signBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: "/contract-sign" as any,
                params: { contractId: String(contract!.id) },
              })
            }
          >
            <Feather name="edit-3" size={18} color="#fff" />
            <Text style={s.signBtnText}>Assinar contrato</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.background,
    },
    backBtn: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      flex: 1,
      textAlign: "center",
    },
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
    errorText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    content: {
      padding: 16,
      gap: 16,
    },
    pendingBanner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      borderRadius: 12,
      borderWidth: 1,
      padding: 14,
    },
    pendingBannerTitle: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      marginBottom: 2,
    },
    pendingBannerSub: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 18,
    },
    signedBanner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      borderRadius: 12,
      borderWidth: 1,
      padding: 14,
    },
    signedBannerTitle: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      marginBottom: 2,
    },
    signedBannerSub: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
    },
    detailsCard: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 16,
      paddingVertical: 4,
    },
    detailRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 12,
    },
    detailLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
    },
    detailValue: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      textAlign: "right",
      flex: 1,
      marginLeft: 16,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
    },
    termsCard: {
      borderRadius: 12,
      borderWidth: 1,
      overflow: "hidden",
    },
    termsToggle: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    termsToggleText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
    },
    termsText: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 20,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    signatureCard: {
      borderRadius: 12,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    signatureLabel: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
    },
    signatureImage: {
      width: "100%",
      height: 120,
      borderRadius: 8,
      borderWidth: 1,
      backgroundColor: "#fff",
    },
    footer: {
      padding: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    signBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderRadius: 12,
      paddingVertical: 14,
    },
    signBtnText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
}
