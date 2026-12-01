import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import type { LeadHoursOption } from "@/hooks/appointmentReminders";

interface AppointmentReminderLeadTimeRowProps {
  selected: number[];
  options: LeadHoursOption[];
  onToggle: (value: number) => void;
}

export function AppointmentReminderLeadTimeRow({ selected, options, onToggle }: AppointmentReminderLeadTimeRowProps) {
  const colors = useColors();
  const s = styles(colors);

  return (
    <View style={s.container}>
      <View style={s.row}>
        <View style={s.rowInfo}>
          <Feather name="calendar" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[s.label, { color: colors.foreground }]}>Lembrete de consulta</Text>
            <Text style={[s.description, { color: colors.mutedForeground }]}>
              Escolha quando avisar antes da consulta. Você pode marcar mais de um.
            </Text>
          </View>
        </View>
      </View>
      <View style={s.optionsRow} testID="appointment-reminder-lead-time-options">
        {options.map((opt) => {
          const isSelected = selected.includes(opt.value);
          return (
            <TouchableOpacity
              key={opt.value}
              testID={`appointment-reminder-lead-${opt.value}`}
              onPress={() => onToggle(opt.value)}
              activeOpacity={0.7}
              style={[
                s.chip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.muted,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
            >
              {isSelected && <Feather name="check" size={12} color="#fff" style={{ marginRight: 4 }} />}
              <Text style={[s.chipText, { color: isSelected ? "#fff" : colors.foreground }]}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { gap: 12 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    rowInfo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    label: { fontSize: 14, fontFamily: "Inter_500Medium" },
    description: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
    optionsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    chipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  });
}
