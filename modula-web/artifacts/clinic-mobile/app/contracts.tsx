import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useListPatientContracts, useGetMe } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";

function formatDate(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function formatCurrency(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function ContractsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuth();
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const { data: me } = useGetMe();
  const patientId = me?.patientId ?? null;

  const { data: contracts = [], isLoading, refetch } = useListPatientContracts(patientId ?? 0, {
    query: { enabled: patientId != null && isSignedIn, queryKey: ["contracts", patientId] },
  });

  const [refreshing, setRefreshing] = useState(false);
  async function onRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  const s = styles(colors);
  const pendingCount = contracts.filter((c) => c.status === "pending_signature").length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} activeOpacity={0.7}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: colors.foreground }]}>Contratos</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {pendingCount > 0 && (
          <View style={[s.banner, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
            <Feather name="alert-circle" size={16} color={colors.primary} />
            <Text style={[s.bannerText, { color: colors.primary }]}>
              {pendingCount === 1 ? "1 contrato pendente de assinatura" : `${pendingCount} contratos pendentes de assinatura`}
            </Text>
          </View>
        )}

        {isLoading ? (
          <View style={s.loading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : contracts.length === 0 ? (
          <EmptyState
            icon="file-text"
            description="Nenhum contrato disponível. Quando a clínica enviar um contrato, ele aparecerá aqui."
          />
        ) : (
          contracts.map((contract) => {
            const isPending = contract.status === "pending_signature";
            return (
              <TouchableOpacity
                key={contract.id}
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: "/contract-detail" as any,
                    params: { contractId: String(contract.id) },
                  })
                }
              >
                <Card style={s.contractCard}>
                  <View style={s.contractRow}>
                    <View style={[s.statusDot, { backgroundColor: isPending ? "#F59E0B" : "#22C55E" }]} />
                    <View style={s.contractInfo}>
                      <Text style={[s.contractTitle, { color: colors.foreground }]} numberOfLines={2}>
                        {contract.title}
                      </Text>
                      <Text style={[s.contractMeta, { color: colors.mutedForeground }]}>
                        {formatDate(contract.periodStart)} — {formatDate(contract.periodEnd)}
                      </Text>
                      <Text style={[s.contractValue, { color: colors.mutedForeground }]}>
                        {formatCurrency(contract.totalValueCents)}
                      </Text>
                    </View>
                    <View style={s.contractRight}>
                      {isPending ? (
                        <View style={[s.pendingBadge, { backgroundColor: "#F59E0B18", borderColor: "#F59E0B40" }]}>
                          <Feather name="edit-3" size={12} color="#F59E0B" />
                          <Text style={[s.pendingBadgeText, { color: "#F59E0B" }]}>Assinar</Text>
                        </View>
                      ) : (
                        <View style={[s.signedBadge, { backgroundColor: "#22C55E18", borderColor: "#22C55E40" }]}>
                          <Feather name="check-circle" size={12} color="#22C55E" />
                          <Text style={[s.signedBadgeText, { color: "#22C55E" }]}>Assinado</Text>
                        </View>
                      )}
                      <Feather name="chevron-right" size={16} color={colors.mutedForeground} style={{ marginTop: 8 }} />
                    </View>
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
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
    },
    content: {
      padding: 16,
      gap: 12,
    },
    loading: {
      paddingVertical: 40,
      alignItems: "center",
    },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderRadius: 10,
      borderWidth: 1,
      padding: 12,
      marginBottom: 4,
    },
    bannerText: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      flex: 1,
    },
    contractCard: {
      marginBottom: 0,
    },
    contractRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginTop: 5,
      flexShrink: 0,
    },
    contractInfo: {
      flex: 1,
      gap: 3,
    },
    contractTitle: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      lineHeight: 20,
    },
    contractMeta: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    contractValue: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
    },
    contractRight: {
      alignItems: "flex-end",
      gap: 4,
    },
    pendingBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderRadius: 8,
      borderWidth: 1,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    pendingBadgeText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
    },
    signedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderRadius: 8,
      borderWidth: 1,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    signedBadgeText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
    },
  });
}
