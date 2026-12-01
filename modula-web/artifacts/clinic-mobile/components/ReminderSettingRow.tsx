import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Switch, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useColors } from "@/hooks/useColors";
import type { FrequencyOption } from "@/hooks/reminders";

function formatTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function timeToDate(hour: number, minute: number) {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
}

interface ReminderSettingRowProps {
  icon: React.ComponentProps<typeof Feather>["name"];
  iconColor: string;
  label: string;
  description: string;
  enabled: boolean;
  hour: number;
  minute: number;
  onToggle: (value: boolean) => void;
  onTimeChange: (hour: number, minute: number) => void;
  testIDPrefix: string;
  /** True when the reminder is off because the OS notification permission was denied. */
  permissionBlocked?: boolean;
  frequency?: number;
  frequencyOptions?: FrequencyOption[];
  onFrequencyChange?: (frequency: number) => void;
}

export function ReminderSettingRow({
  icon,
  iconColor,
  label,
  description,
  enabled,
  hour,
  minute,
  onToggle,
  onTimeChange,
  testIDPrefix,
  permissionBlocked = false,
  frequency,
  frequencyOptions,
  onFrequencyChange,
}: ReminderSettingRowProps) {
  const colors = useColors();
  const s = styles(colors);
  const [showPicker, setShowPicker] = useState(false);

  function handleChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (Platform.OS === "android") {
      setShowPicker(false);
    }
    if (event.type === "dismissed" || !selectedDate) return;
    onTimeChange(selectedDate.getHours(), selectedDate.getMinutes());
  }

  return (
    <View style={s.container}>
      <View style={s.row}>
        <View style={s.rowInfo}>
          <Feather
            name={permissionBlocked ? "alert-triangle" : icon}
            size={18}
            color={permissionBlocked ? colors.destructive : iconColor}
          />
          <View style={{ flex: 1 }}>
            <Text style={[s.label, { color: colors.foreground }]}>{label}</Text>
            <Text style={[s.description, { color: colors.mutedForeground }]}>{description}</Text>
            {permissionBlocked && (
              <Text
                testID={`${testIDPrefix}-blocked-warning`}
                style={[s.blockedText, { color: colors.destructive }]}
              >
                Bloqueado nas configurações do sistema
              </Text>
            )}
          </View>
        </View>
        <Switch
          testID={`${testIDPrefix}-toggle`}
          value={enabled}
          onValueChange={onToggle}
          trackColor={{
            false: permissionBlocked ? colors.destructive : colors.border,
            true: colors.primary,
          }}
          thumbColor="#fff"
        />
      </View>
      {enabled && frequencyOptions && frequencyOptions.length > 0 && (
        <View style={[s.frequencyRow, { borderColor: colors.border }]} testID={`${testIDPrefix}-frequency-row`}>
          <Text style={[s.timeLabel, { color: colors.mutedForeground }]}>Frequência</Text>
          <View style={s.frequencyOptions}>
            {frequencyOptions.map((opt) => {
              const selected = opt.value === frequency;
              return (
                <TouchableOpacity
                  key={opt.value}
                  testID={`${testIDPrefix}-frequency-${opt.value}`}
                  onPress={() => onFrequencyChange?.(opt.value)}
                  activeOpacity={0.7}
                  style={[
                    s.frequencyChip,
                    {
                      backgroundColor: selected ? colors.primary : colors.muted,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.frequencyChipText,
                      { color: selected ? "#fff" : colors.foreground },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
      {enabled && (
        <View style={[s.timeRow, { borderColor: colors.border }]} testID={`${testIDPrefix}-time-row`}>
          <Text style={[s.timeLabel, { color: colors.mutedForeground }]}>Horário do lembrete</Text>
          {Platform.OS === "android" ? (
            <TouchableOpacity
              testID={`${testIDPrefix}-time-value`}
              onPress={() => setShowPicker(true)}
              style={[s.timeValueBtn, { backgroundColor: colors.muted }]}
              activeOpacity={0.7}
            >
              <Text style={[s.timeText, { color: colors.foreground }]}>{formatTime(hour, minute)}</Text>
            </TouchableOpacity>
          ) : (
            <DateTimePicker
              testID={`${testIDPrefix}-time-value`}
              value={timeToDate(hour, minute)}
              mode="time"
              display="compact"
              onChange={handleChange}
            />
          )}
          {Platform.OS === "android" && showPicker && (
            <DateTimePicker
              testID={`${testIDPrefix}-time-picker`}
              value={timeToDate(hour, minute)}
              mode="time"
              display="default"
              onChange={handleChange}
            />
          )}
        </View>
      )}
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
    blockedText: { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 3 },
    timeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingTop: 12,
    },
    timeLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
    frequencyRow: {
      gap: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingTop: 12,
    },
    frequencyOptions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    frequencyChip: {
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    frequencyChipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
    timeValueBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    timeText: { fontSize: 15, fontFamily: "Inter_600SemiBold", minWidth: 48, textAlign: "center" },
  });
}
