import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import type { CheckIn } from "@workspace/api-client-react";

function goalColor(count: number, hasCheckIn: boolean) {
  if (!hasCheckIn) return "#e5e7eb";
  if (count === 3) return "#16a34a";
  if (count === 2) return "#eab308";
  if (count === 1) return "#dc2626";
  return "#d1d5db";
}

export type DaySlot = {
  dateStr: string;
  checkIn: CheckIn | null;
  goals: number;
};

export function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildLast28Days(checkIns: CheckIn[] | null | undefined): DaySlot[] {
  const today = new Date();
  const windowStart = localDateStr(
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - 27)
  );

  const byDate = new Map<string, CheckIn>();
  for (const ci of checkIns ?? []) {
    if (ci.date >= windowStart) {
      byDate.set(ci.date, ci);
    }
  }

  const days: DaySlot[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const dateStr = localDateStr(d);
    const ci = byDate.get(dateStr) ?? null;
    const goals = ci
      ? (ci.didExercise ? 1 : 0) + (ci.drankWater ? 1 : 0) + (ci.ateWell ? 1 : 0)
      : 0;
    days.push({ dateStr, checkIn: ci, goals });
  }
  return days;
}

const WEEK_LABELS = ["D", "S", "T", "Q", "Q", "S", "S"];

function GoalBadge({
  icon,
  label,
  done,
  colors,
}: {
  icon: string;
  label: string;
  done: boolean;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: done ? "#16a34a20" : colors.border + "40",
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
      }}
    >
      <Feather name={icon as any} size={11} color={done ? "#16a34a" : colors.mutedForeground} />
      <Text
        style={{
          fontSize: 11,
          fontFamily: "Inter_400Regular",
          color: done ? "#16a34a" : colors.mutedForeground,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function WeeklyCheckInChart({ checkIns }: { checkIns: CheckIn[] | null | undefined }) {
  const colors = useColors();
  const [selected, setSelected] = useState<DaySlot | null>(null);

  const days = buildLast28Days(checkIns);
  const hasAnyCheckIn = days.some((d) => d.checkIn !== null);
  const maxBarH = 52;

  const weeks: DaySlot[][] = [
    days.slice(0, 7),
    days.slice(7, 14),
    days.slice(14, 21),
    days.slice(21, 28),
  ];

  function handleBarPress(slot: DaySlot) {
    setSelected((prev) => (prev?.dateStr === slot.dateStr ? null : slot));
  }

  const weekLabels = ["4 sem. atrás", "3 sem. atrás", "2 sem. atrás", "Esta semana"];

  return (
    <View style={{ gap: 16 }}>
      {weeks.map((week, wi) => (
        <View key={wi} style={{ gap: 6 }}>
          <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
            {weekLabels[wi]}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4 }}>
            {week.map((slot) => {
              const barH = slot.checkIn
                ? slot.goals === 0
                  ? 6
                  : Math.round((slot.goals / 3) * maxBarH)
                : 4;
              const isSelected = selected?.dateStr === slot.dateStr;
              const dayOfWeek = new Date(slot.dateStr + "T12:00:00").getDay();
              const color = goalColor(slot.goals, slot.checkIn !== null);

              return (
                <TouchableOpacity
                  key={slot.dateStr}
                  testID={`streak-bar-${slot.dateStr}`}
                  style={{ flex: 1, alignItems: "center", gap: 4 }}
                  onPress={() => handleBarPress(slot)}
                  activeOpacity={0.7}
                >
                  <View
                    style={{
                      width: "100%",
                      height: barH,
                      backgroundColor: color,
                      borderRadius: 4,
                      opacity: slot.checkIn === null ? 0.35 : 1,
                      borderWidth: isSelected ? 2 : 0,
                      borderColor: isSelected ? colors.primary : "transparent",
                    }}
                  />
                  <Text
                    style={{
                      fontSize: 9,
                      fontFamily: isSelected ? "Inter_600SemiBold" : "Inter_400Regular",
                      color: isSelected ? colors.primary : "#9ca3af",
                    }}
                  >
                    {WEEK_LABELS[dayOfWeek]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ))}

      {!hasAnyCheckIn && (
        <Text
          style={{
            fontSize: 12,
            fontFamily: "Inter_400Regular",
            color: colors.mutedForeground,
            textAlign: "center",
            paddingTop: 4,
          }}
        >
          Faça seu primeiro check-in para ver seu progresso aqui
        </Text>
      )}

      {selected && (
        <View
          style={{
            backgroundColor: colors.muted,
            borderRadius: 10,
            padding: 12,
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>
            {new Date(selected.dateStr + "T12:00:00").toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </Text>
          {selected.checkIn ? (
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                {selected.goals} de 3 metas concluídas
              </Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                <GoalBadge
                  icon="activity"
                  label="Exercício"
                  done={!!selected.checkIn.didExercise}
                  colors={colors}
                />
                <GoalBadge
                  icon="droplet"
                  label="Água"
                  done={!!selected.checkIn.drankWater}
                  colors={colors}
                />
                <GoalBadge
                  icon="coffee"
                  label="Alimentação"
                  done={!!selected.checkIn.ateWell}
                  colors={colors}
                />
              </View>
            </View>
          ) : (
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
              Sem check-in neste dia
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

export const chartLegendItems = [
  { color: "#16a34a", label: "3 metas" },
  { color: "#eab308", label: "2 metas" },
  { color: "#dc2626", label: "1 meta" },
  { color: "#e5e7eb", label: "sem check-in" },
] as const;
