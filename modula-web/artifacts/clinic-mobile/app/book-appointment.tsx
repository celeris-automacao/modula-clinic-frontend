import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListDoctors,
  useGetDoctorSlots,
  useCreateAppointment,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { LogScreenHeader } from "@/components/LogScreenHeader";
import { Card } from "@/components/Card";
import { scheduleAppointmentReminder } from "@/hooks/appointmentReminders";

const specialtyLabels: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínico Geral",
  other: "Outro",
};

function todayISO(): string {
  return new Date().toISOString().split("T")[0]!;
}

function buildNextDays(count: number): { iso: string; label: string }[] {
  const days: { iso: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = d.toISOString().split("T")[0]!;
    const label = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
    days.push({ iso, label });
  }
  return days;
}

export default function BookAppointmentScreen() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const days = useMemo(() => buildNextDays(14), []);

  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [date, setDate] = useState(todayISO());
  const [startTime, setStartTime] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: doctors = [], isLoading: doctorsLoading } = useListDoctors();
  const { data: slots = [], isLoading: slotsLoading } = useGetDoctorSlots(
    doctorId ?? 0,
    { date },
    { query: { enabled: !!doctorId, queryKey: ["book-slots", doctorId, date] } }
  );
  const createMutation = useCreateAppointment();
  const selectedDoctor = doctors.find((d) => d.id === doctorId);

  function selectDoctor(id: number) {
    setDoctorId(id);
    setStartTime(null);
  }

  function selectDate(iso: string) {
    setDate(iso);
    setStartTime(null);
  }

  async function handleConfirm() {
    if (!doctorId || !startTime || saving) return;
    setSaving(true);
    try {
      const created = await createMutation.mutateAsync({ data: { doctorId, date, startTime } });
      await queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
      await queryClient.invalidateQueries({ queryKey: ["book-slots"] });
      await scheduleAppointmentReminder({
        id: created.id,
        date: created.date,
        startTime: created.startTime,
        status: created.status,
        doctorName: created.doctorName ?? selectedDoctor?.name ?? "",
      });
      Alert.alert("Consulta agendada", "Sua consulta foi marcada com sucesso.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível agendar. Tente outro horário.";
      Alert.alert("Erro ao agendar", message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LogScreenHeader title="Agendar Consulta" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Profissional</Text>
        {doctorsLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : doctors.length === 0 ? (
          <Text style={{ color: colors.mutedForeground }}>Nenhum profissional disponível na sua clínica.</Text>
        ) : (
          <View style={styles.chipsWrap}>
            {doctors.map((d) => (
              <TouchableOpacity
                key={d.id}
                onPress={() => selectDoctor(d.id)}
                testID={`doctor-option-${d.id}`}
                style={[
                  styles.chip,
                  {
                    backgroundColor: doctorId === d.id ? colors.primary : colors.card,
                    borderColor: doctorId === d.id ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: doctorId === d.id ? "#fff" : colors.foreground },
                  ]}
                >
                  {d.name}
                </Text>
                <Text
                  style={[
                    styles.chipSubText,
                    { color: doctorId === d.id ? "#fff" : colors.mutedForeground },
                  ]}
                >
                  {specialtyLabels[d.specialty] ?? d.specialty}
                </Text>
                {(d.reviewCount ?? 0) > 0 && (
                  <Text
                    style={[
                      styles.chipRating,
                      { color: doctorId === d.id ? "#fff" : colors.mutedForeground },
                    ]}
                  >
                    ★ {d.avgRating?.toFixed(1)} ({d.reviewCount})
                  </Text>
                )}
                {!!d.bio && (
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.chipBio,
                      { color: doctorId === d.id ? "#fff" : colors.mutedForeground },
                    ]}
                  >
                    {d.bio}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {doctorId && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>Data</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {days.map((d) => (
                <TouchableOpacity
                  key={d.iso}
                  onPress={() => selectDate(d.iso)}
                  testID={`date-option-${d.iso}`}
                  style={[
                    styles.dateChip,
                    {
                      backgroundColor: date === d.iso ? colors.primary : colors.card,
                      borderColor: date === d.iso ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: date === d.iso ? "#fff" : colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: 12 }}>
                    {d.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>Horário</Text>
            {slotsLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : slots.length === 0 ? (
              <Card compact>
                <Text style={{ color: colors.mutedForeground }}>
                  Nenhum horário disponível para esta data.
                </Text>
              </Card>
            ) : (
              <View style={styles.chipsWrap}>
                {slots.map((s) => (
                  <TouchableOpacity
                    key={s.startTime}
                    disabled={!s.available}
                    onPress={() => setStartTime(s.startTime)}
                    testID={`time-slot-${s.startTime}`}
                    style={[
                      styles.timeChip,
                      {
                        backgroundColor: !s.available
                          ? colors.muted
                          : startTime === s.startTime
                          ? colors.primary
                          : colors.card,
                        borderColor: startTime === s.startTime ? colors.primary : colors.border,
                        opacity: s.available ? 1 : 0.5,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: !s.available
                          ? colors.mutedForeground
                          : startTime === s.startTime
                          ? "#fff"
                          : colors.foreground,
                        fontFamily: "Inter_600SemiBold",
                        fontSize: 13,
                      }}
                    >
                      {s.startTime}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <TouchableOpacity
          onPress={handleConfirm}
          disabled={!doctorId || !startTime || saving}
          testID="confirm-appointment-button"
          style={[
            styles.confirmBtn,
            { backgroundColor: colors.primary, opacity: !doctorId || !startTime || saving ? 0.5 : 1 },
          ]}
        >
          <Text style={styles.confirmBtnText}>{saving ? "Agendando..." : "Confirmar agendamento"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 12 },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minWidth: 140 },
  chipText: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  chipSubText: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  chipRating: { fontFamily: "Inter_500Medium", fontSize: 11, marginTop: 4 },
  chipBio: { fontFamily: "Inter_400Regular", fontSize: 11, marginTop: 4 },
  dateChip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  timeChip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  footer: { padding: 20, borderTopWidth: 1 },
  confirmBtn: { borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  confirmBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 15 },
});
