import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  AppState,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListAppointments,
  useCancelAppointment,
  useCreateAppointmentReview,
} from "@workspace/api-client-react";
import type { Appointment } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import {
  cancelAppointmentReminder,
  hasNotificationPermission,
  syncAppointmentReminders,
} from "@/hooks/appointmentReminders";

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
}

const modalityLabels: Record<string, string> = {
  presencial: "Presencial",
  teleconsulta: "Teleconsulta",
};

function handleOpenMeetingLink(url: string) {
  Linking.openURL(url).catch(() => {
    Alert.alert("Erro", "Não foi possível abrir o link da reunião.");
  });
}

export default function AgendaScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [refreshing, setRefreshing] = useState(false);
  const [remindersBlocked, setRemindersBlocked] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const { data: appointments = [], isLoading, refetch } = useListAppointments(
    undefined,
    { query: { queryKey: ["my-appointments"] } }
  );
  const cancelMutation = useCancelAppointment();
  const reviewMutation = useCreateAppointmentReview();

  const [reviewTarget, setReviewTarget] = useState<Appointment | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  function openReview(appt: Appointment) {
    setReviewTarget(appt);
    setRating(5);
    setComment("");
  }

  function closeReview() {
    if (submittingReview) return;
    setReviewTarget(null);
  }

  async function submitReview() {
    if (!reviewTarget || submittingReview) return;
    setSubmittingReview(true);
    try {
      await reviewMutation.mutateAsync({
        appointmentId: reviewTarget.id,
        data: { rating, comment: comment.trim() || undefined },
      });
      await refetch();
      setReviewTarget(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível enviar sua avaliação.";
      Alert.alert("Erro ao avaliar", message);
    } finally {
      setSubmittingReview(false);
    }
  }

  useEffect(() => {
    if (appointments.length > 0) {
      void syncAppointmentReminders(appointments);
    }
  }, [appointments]);

  const upcoming = appointments
    .filter((a) => a.status === "scheduled")
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const past = appointments
    .filter((a) => a.status !== "scheduled")
    .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));

  const checkReminderPermission = useCallback(async () => {
    const granted = await hasNotificationPermission();
    setRemindersBlocked(!granted);
  }, []);

  useEffect(() => {
    void checkReminderPermission();
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void checkReminderPermission();
      }
    });
    return () => subscription.remove();
  }, [checkReminderPermission]);

  const showReminderBanner = remindersBlocked && upcoming.length > 0 && !bannerDismissed;

  async function handleRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  function handleCancel(appt: Appointment) {
    Alert.alert(
      "Cancelar consulta",
      `Deseja cancelar a consulta com ${appt.doctorName} em ${formatDate(appt.date)} às ${appt.startTime}?`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Cancelar consulta",
          style: "destructive",
          onPress: () => {
            cancelMutation.mutate(
              { appointmentId: appt.id },
              {
                onSuccess: async () => {
                  await cancelAppointmentReminder(appt.id);
                  await refetch();
                  await queryClient.invalidateQueries({ queryKey: ["activity-feed"] });
                },
                onError: () => {
                  Alert.alert("Erro", "Não foi possível cancelar a consulta. Tente novamente.");
                },
              }
            );
          },
        },
      ]
    );
  }

  function renderItem({ item }: { item: Appointment }) {
    const isPast = item.status !== "scheduled";
    return (
      <Card compact style={styles.row} testID={`appointment-${item.id}`}>
        <View style={styles.rowLeft}>
          <View style={[styles.dateBadge, { backgroundColor: colors.secondary }]}>
            <Feather name="calendar" size={16} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.doctorName, { color: colors.foreground }]}>{item.doctorName}</Text>
            <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
              {formatDate(item.date)} · {item.startTime}
            </Text>
            <View style={styles.modalityRow}>
              <Feather
                name={item.modality === "teleconsulta" ? "video" : "map-pin"}
                size={12}
                color={colors.mutedForeground}
              />
              <Text style={[styles.modalityText, { color: colors.mutedForeground }]}>
                {modalityLabels[item.modality] ?? item.modality}
              </Text>
            </View>
            {item.modality === "teleconsulta" && !isPast && (
              item.meetingLink ? (
                <TouchableOpacity
                  onPress={() => handleOpenMeetingLink(item.meetingLink!)}
                  style={[styles.meetingLinkBtn, { borderColor: colors.primary }]}
                  testID={`open-meeting-link-${item.id}`}
                >
                  <Feather name="external-link" size={12} color={colors.primary} />
                  <Text style={[styles.meetingLinkBtnText, { color: colors.primary }]}>Entrar na chamada</Text>
                </TouchableOpacity>
              ) : (
                <Text
                  style={[styles.meetingLinkPending, { color: colors.mutedForeground }]}
                  testID={`meeting-link-pending-${item.id}`}
                >
                  Link da reunião ainda será enviado
                </Text>
              )
            )}
            {item.status === "cancelled" && (
              <Text style={[styles.statusText, { color: colors.destructive }]}>Cancelada</Text>
            )}
            {item.status === "completed" && (
              <Text style={[styles.statusText, { color: colors.mutedForeground }]}>Concluída</Text>
            )}
            {item.status === "completed" && item.review && (
              <Text style={[styles.reviewText, { color: colors.primary }]}>
                Sua avaliação: {"★".repeat(item.review.rating)}
                {"☆".repeat(5 - item.review.rating)}
              </Text>
            )}
          </View>
        </View>
        {!isPast && (
          <TouchableOpacity
            onPress={() => handleCancel(item)}
            style={[styles.cancelBtn, { borderColor: colors.destructive }]}
            testID={`cancel-appointment-${item.id}`}
          >
            <Text style={[styles.cancelBtnText, { color: colors.destructive }]}>Cancelar</Text>
          </TouchableOpacity>
        )}
        {item.status === "completed" && !item.review && (
          <TouchableOpacity
            onPress={() => openReview(item)}
            style={[styles.reviewBtn, { borderColor: colors.primary }]}
            testID={`review-appointment-${item.id}`}
          >
            <Text style={[styles.reviewBtnText, { color: colors.primary }]}>Avaliar</Text>
          </TouchableOpacity>
        )}
      </Card>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Minhas Consultas</Text>
        <TouchableOpacity
          onPress={() => router.push("/book-appointment")}
          style={[styles.newBtn, { backgroundColor: colors.primary }]}
          testID="new-appointment-button"
        >
          <Feather name="plus" size={16} color="#fff" />
          <Text style={styles.newBtnText}>Agendar</Text>
        </TouchableOpacity>
      </View>

      {showReminderBanner && (
        <View
          style={[styles.reminderBanner, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          testID="reminders-off-banner"
        >
          <Feather name="bell-off" size={16} color={colors.mutedForeground} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.reminderBannerText, { color: colors.foreground }]}>
              Lembretes de consulta desativados
            </Text>
            <Text style={[styles.reminderBannerSubText, { color: colors.mutedForeground }]}>
              Ative as notificações do app nas configurações do sistema para receber avisos antes das suas consultas.
            </Text>
            <TouchableOpacity onPress={() => Linking.openSettings()} testID="open-settings-button">
              <Text style={[styles.reminderBannerLink, { color: colors.primary }]}>Abrir configurações</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={() => setBannerDismissed(true)}
            testID="dismiss-reminders-banner"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="x" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      )}

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={[...upcoming, ...past]}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 20, paddingBottom: bottomInset + 90, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <EmptyState
              icon="calendar"
              title="Nenhuma consulta agendada"
              description="Toque em “Agendar” para marcar uma consulta com um profissional da sua clínica."
            />
          }
        />
      )}

      <Modal visible={!!reviewTarget} transparent animationType="fade" onRequestClose={closeReview}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.background }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Avaliar consulta com {reviewTarget?.doctorName}
            </Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setRating(n)} testID={`review-star-${n}`}>
                  <Text style={[styles.starText, { color: n <= rating ? colors.primary : colors.border }]}>★</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Comentário (opcional)"
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[
                styles.commentInput,
                { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card },
              ]}
              testID="review-comment-input"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={closeReview} style={styles.modalCancelBtn} disabled={submittingReview}>
                <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_600SemiBold" }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitReview}
                disabled={submittingReview}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary, opacity: submittingReview ? 0.6 : 1 }]}
                testID="submit-review-button"
              >
                <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold" }}>
                  {submittingReview ? "Enviando..." : "Enviar avaliação"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  reminderBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  reminderBannerText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  reminderBannerSubText: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2, lineHeight: 16 },
  reminderBannerLink: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginTop: 6 },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  newBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  dateBadge: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  doctorName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  dateText: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  statusText: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  modalityRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  modalityText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  meetingLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
  },
  meetingLinkBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  meetingLinkPending: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 4, fontStyle: "italic" },
  cancelBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  cancelBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  reviewBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  reviewBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  reviewText: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 20 },
  modalCard: { width: "100%", maxWidth: 420, borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", marginBottom: 16 },
  starsRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  starText: { fontSize: 32 },
  commentInput: { borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 80, fontFamily: "Inter_400Regular", fontSize: 14, textAlignVertical: "top" },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 16, marginTop: 20 },
  modalCancelBtn: { paddingVertical: 10, paddingHorizontal: 8 },
  modalSubmitBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10 },
});
