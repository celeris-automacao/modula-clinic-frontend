import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { Image as _Image, type ImageProps } from "expo-image";
import type { CheckIn, ExerciseEntry } from "@workspace/api-client-react";
import type { useColors } from "@/hooks/useColors";

const Image = _Image as unknown as React.FC<ImageProps>;

const H_GAP = 4;
const V_GAP = 7;

const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const WATER_GOAL_ML = 2000;

const DOT_WATER_COLOR = "#3B82F6";
const DOT_EXERCISE_COLOR = "#10B981";

interface CalendarGridProps {
  year: number;
  month: number;
  checkInMap: Map<string, CheckIn>;
  onDayPress: (dateStr: string) => void;
  buildPhotoUri: (path: string | null | undefined) => string | null;
  colors: ReturnType<typeof useColors>;
  isCurrentMonth: boolean;
  containerWidth: number;
  waterByDate?: Map<string, number>;
  exerciseByDate?: Map<string, ExerciseEntry[]>;
}

function padISO(n: number) {
  return String(n).padStart(2, "0");
}

export function CalendarGrid({
  year,
  month,
  checkInMap,
  onDayPress,
  buildPhotoUri,
  colors,
  isCurrentMonth,
  containerWidth,
  waterByDate,
  exerciseByDate,
}: CalendarGridProps) {
  const CELL_SIZE = Math.floor((containerWidth - H_GAP * 6) / 7);

  const today = new Date();
  const todayDay = today.getDate();
  const todayMonth = today.getMonth();
  const todayYear = today.getFullYear();

  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = firstDayOfMonth.getDay();

  const cells: (number | null)[] = [
    ...Array(startWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7).concat(Array(7).fill(null)).slice(0, 7));
  }

  const avatarSize = CELL_SIZE - 4;

  return (
    <View style={{ gap: V_GAP }}>
      {/* Day-of-week header */}
      <View style={[styles.weekRow, { gap: H_GAP }]}>
        {DAY_LABELS.map((d) => (
          <Text
            key={d}
            style={[styles.weekLabel, { width: CELL_SIZE, color: colors.foreground, opacity: 0.5 }]}
          >
            {d}
          </Text>
        ))}
      </View>

      {/* Grid */}
      {weeks.map((week, wi) => (
        <View key={wi} style={[styles.weekRow, { gap: H_GAP }]}>
          {week.map((day, di) => {
            if (!day) {
              return <View key={di} style={{ width: CELL_SIZE, height: CELL_SIZE }} />;
            }

            const dateStr = `${year}-${padISO(month + 1)}-${padISO(day)}`;
            const checkIn = checkInMap.get(dateStr);
            const waterMl = waterByDate?.get(dateStr) ?? 0;
            const exerciseCount = exerciseByDate?.get(dateStr)?.length ?? 0;

            const isToday =
              day === todayDay &&
              month === todayMonth &&
              year === todayYear;
            const isFuture =
              isCurrentMonth &&
              (year > todayYear ||
                (year === todayYear && month > todayMonth) ||
                (year === todayYear && month === todayMonth && day > todayDay));
            const isPast = !isCurrentMonth && year <= todayYear;
            const muted = isFuture || isPast;

            const hasWaterOrExercise = waterMl > 0 || exerciseCount > 0;
            const hasCheckIn = !!checkIn;
            const hasAnyActivity = hasCheckIn || hasWaterOrExercise;

            // Case 1: Water/exercise activity but NO check-in → faint dot indicator
            if (hasAnyActivity && !hasCheckIn) {
              return (
                <TouchableOpacity
                  key={di}
                  activeOpacity={0.7}
                  onPress={() => onDayPress(dateStr)}
                  style={{ width: CELL_SIZE, height: CELL_SIZE, alignItems: "center", justifyContent: "center" }}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      {
                        color: isToday ? colors.primary : muted ? colors.border : colors.foreground,
                        fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular",
                      },
                    ]}
                  >
                    {day}
                  </Text>
                  {/* Faint activity dots */}
                  <View style={styles.dotsRow}>
                    {waterMl > 0 && (
                      <View style={[styles.activityDot, { backgroundColor: DOT_WATER_COLOR, opacity: 0.7 }]} />
                    )}
                    {exerciseCount > 0 && (
                      <View style={[styles.activityDot, { backgroundColor: DOT_EXERCISE_COLOR, opacity: 0.7 }]} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }

            // Case 2: Has a check-in (possibly also has water/exercise)
            if (hasCheckIn) {
              const allDone =
                (checkIn.ateWell ?? false) &&
                waterMl >= WATER_GOAL_ML &&
                exerciseCount > 0;
              const anyDone =
                (checkIn.ateWell ?? false) ||
                waterMl > 0 ||
                exerciseCount > 0;

              const foodUri = buildPhotoUri(checkIn.foodPhotoUrl);
              const exerciseUri = buildPhotoUri(checkIn.exercisePhotoUrl);
              const photoUri = foodUri ?? exerciseUri;

              if (photoUri) {
                return (
                  <TouchableOpacity
                    key={di}
                    activeOpacity={0.8}
                    onPress={() => onDayPress(dateStr)}
                    style={{ width: CELL_SIZE, height: CELL_SIZE, alignItems: "center", justifyContent: "center" }}
                  >
                    <View
                      style={{
                        width: avatarSize,
                        height: avatarSize,
                        borderRadius: avatarSize / 2,
                        overflow: "hidden",
                        position: "relative",
                      }}
                    >
                      <Image
                        source={{ uri: photoUri }}
                        style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }}
                        contentFit="cover"
                        transition={150}
                      />
                      {isToday && (
                        <View
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            borderRadius: avatarSize / 2,
                            borderWidth: 2,
                            borderColor: colors.primary,
                          }}
                        />
                      )}
                    </View>
                    <Text style={[styles.dayNumPhoto, { color: colors.foreground }]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              }

              const circleColor = allDone
                ? colors.primary
                : anyDone
                ? colors.warning
                : colors.border;
              const numColor = allDone
                ? colors.primaryForeground
                : anyDone
                ? "#fff"
                : colors.foreground;

              return (
                <TouchableOpacity
                  key={di}
                  activeOpacity={0.8}
                  onPress={() => onDayPress(dateStr)}
                  style={{ width: CELL_SIZE, height: CELL_SIZE, alignItems: "center", justifyContent: "center" }}
                >
                  <View
                    style={{
                      width: avatarSize,
                      height: avatarSize,
                      borderRadius: avatarSize / 2,
                      backgroundColor: circleColor,
                      borderWidth: isToday ? 2 : 0,
                      borderColor: isToday ? colors.primary : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={[styles.circleNum, { color: numColor }]}>
                      {day}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }

            // Case 3: No activity at all
            const dayNumText = (
              <Text
                style={[
                  styles.dayNum,
                  {
                    color: isToday
                      ? colors.primary
                      : muted
                      ? colors.border
                      : colors.foreground,
                    fontFamily: isToday
                      ? "Inter_700Bold"
                      : "Inter_400Regular",
                  },
                ]}
              >
                {day}
              </Text>
            );

            if (isFuture) {
              return (
                <View key={di} style={{ width: CELL_SIZE, height: CELL_SIZE, alignItems: "center", justifyContent: "center" }}>
                  {dayNumText}
                </View>
              );
            }

            return (
              <TouchableOpacity
                key={di}
                activeOpacity={0.7}
                onPress={() => onDayPress(dateStr)}
                style={{ width: CELL_SIZE, height: CELL_SIZE, alignItems: "center", justifyContent: "center" }}
              >
                {dayNumText}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      {/* Color legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>Completo</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>Parcial</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDotsInline]}>
            <View style={[styles.legendMiniDot, { backgroundColor: DOT_WATER_COLOR }]} />
            <View style={[styles.legendMiniDot, { backgroundColor: DOT_EXERCISE_COLOR }]} />
          </View>
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>Só água/exercício</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  weekRow: {
    flexDirection: "row",
  },
  weekLabel: {
    textAlign: "center",
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    paddingBottom: 2,
  },
  dayNumPhoto: {
    position: "absolute",
    bottom: 0,
    right: 2,
    fontSize: 8,
    fontFamily: "Inter_700Bold",
    backgroundColor: "rgba(0,0,0,0.45)",
    color: "#fff",
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
  circleNum: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  dayNum: {
    fontSize: 13,
    textAlign: "center",
  },
  dotsRow: {
    flexDirection: "row",
    gap: 2,
    marginTop: 2,
    alignItems: "center",
    justifyContent: "center",
    height: 5,
  },
  activityDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  legend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    paddingTop: 4,
    flexWrap: "wrap",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendDotsInline: {
    flexDirection: "row",
    gap: 2,
    alignItems: "center",
  },
  legendMiniDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    opacity: 0.75,
  },
  legendLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
});
