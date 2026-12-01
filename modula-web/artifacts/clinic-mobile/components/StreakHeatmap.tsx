import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import type { XpHeatmapDay } from "@workspace/api-client-react";
import type { useColors } from "@/hooks/useColors";

const DAY_LABELS = ["D", "S", "T", "Q", "Q", "S", "S"];
const H_GAP = 3;
const V_GAP = 3;

interface StreakHeatmapProps {
  year: number;
  month: number;
  days: XpHeatmapDay[];
  colors: ReturnType<typeof useColors>;
  containerWidth: number;
  onDayPress?: (date: string) => void;
}

function padISO(n: number) {
  return String(n).padStart(2, "0");
}

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export function StreakHeatmap({
  year,
  month,
  days,
  colors,
  containerWidth,
  onDayPress,
}: StreakHeatmapProps) {
  const CELL_SIZE = Math.max(1, Math.floor((containerWidth - H_GAP * 6) / 7));

  const dayMap = new Map<string, number>();
  for (const d of days) {
    dayMap.set(d.date, d.level);
  }

  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = firstDayOfMonth.getDay();

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0]!;

  const cells: (number | null)[] = [
    ...Array(startWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7).concat(Array(7).fill(null)).slice(0, 7));
  }

  function getCellColor(dateStr: string): string {
    const level = dayMap.get(dateStr) ?? 0;
    if (level === 2) return colors.primary;
    if (level === 1) return colors.warning;
    return colors.muted;
  }

  return (
    <View style={{ gap: V_GAP }}>
      <Text style={[styles.monthLabel, { color: colors.foreground }]}>
        {MONTH_NAMES[month]} {year}
      </Text>

      <View style={[styles.weekRow, { gap: H_GAP }]}>
        {DAY_LABELS.map((d, i) => (
          <Text
            key={i}
            style={[styles.dayLabel, { width: CELL_SIZE, color: colors.mutedForeground }]}
          >
            {d}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={[styles.weekRow, { gap: H_GAP }]}>
          {week.map((day, di) => {
            if (!day) {
              return <View key={di} style={{ width: CELL_SIZE, height: CELL_SIZE }} />;
            }

            const dateStr = `${year}-${padISO(month + 1)}-${padISO(day)}`;
            const isFuture = dateStr > todayStr;
            const isToday = dateStr === todayStr;
            const bg = isFuture ? "transparent" : getCellColor(dateStr);

            const cellContent = (
              <Text
                style={{
                  fontSize: CELL_SIZE > 28 ? 10 : 8,
                  fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular",
                  color: isFuture
                    ? colors.border
                    : (dayMap.get(dateStr) ?? 0) === 0
                    ? colors.mutedForeground
                    : colors.primaryForeground,
                }}
              >
                {day}
              </Text>
            );

            const cellStyle = {
              width: CELL_SIZE,
              height: CELL_SIZE,
              borderRadius: 3,
              backgroundColor: isFuture ? "transparent" : bg,
              borderWidth: isToday ? 2 : 0,
              borderColor: isToday ? colors.primary : "transparent",
              alignItems: "center" as const,
              justifyContent: "center" as const,
            };

            if (isFuture || !onDayPress) {
              return (
                <View key={di} style={cellStyle}>
                  {cellContent}
                </View>
              );
            }

            return (
              <TouchableOpacity
                key={di}
                style={cellStyle}
                onPress={() => onDayPress(dateStr)}
                activeOpacity={0.65}
              >
                {cellContent}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendCell, { backgroundColor: colors.primary }]} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>Completo</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendCell, { backgroundColor: colors.warning }]} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>Parcial</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendCell, { backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.border }]} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>Nenhum</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  monthLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  weekRow: {
    flexDirection: "row",
  },
  dayLabel: {
    textAlign: "center",
    fontSize: 9,
    fontFamily: "Inter_400Regular",
  },
  legend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    paddingTop: 6,
    flexWrap: "wrap",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendCell: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
});
