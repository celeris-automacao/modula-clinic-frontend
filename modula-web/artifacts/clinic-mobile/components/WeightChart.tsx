import React, { useState, useCallback } from "react";
import { View, LayoutChangeEvent } from "react-native";
import _Svg, {
  Path as _Path,
  Defs as _Defs,
  LinearGradient as _LinearGradient,
  Stop as _Stop,
  Line as _Line,
  Text as _SvgText,
  Circle as _Circle,
} from "react-native-svg";
import { useColors } from "@/hooks/useColors";

const Svg = _Svg as unknown as React.FC<any>;
const Path = _Path as unknown as React.FC<any>;
const Defs = _Defs as unknown as React.FC<any>;
const LinearGradient = _LinearGradient as unknown as React.FC<any>;
const Stop = _Stop as unknown as React.FC<any>;
const Line = _Line as unknown as React.FC<any>;
const SvgText = _SvgText as unknown as React.FC<any>;
const Circle = _Circle as unknown as React.FC<any>;

export type WeightChartEntry = { weightKg: number | string; date: string };

function formatDateShort(dateStr: string) {
  const date = new Date(dateStr + "T12:00:00");
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

/**
 * Weight evolution line chart, extracted so it can be reused on both the
 * Weight tab and the home screen.
 *
 * Sizing is driven by `onLayout` on the wrapping View rather than a
 * module-level `Dimensions.get("window")` snapshot. The latter is captured
 * once at import time and never updates — on web (especially embedded in an
 * iframe/canvas preview) the window size at module-eval time can be 0 or
 * stale, and even natively it doesn't react to the container's actual
 * width (e.g. inside a Card with padding). Measuring the real container via
 * onLayout keeps the chart correctly sized across Android, iOS, and Web.
 */
export function WeightChart({
  data,
  height = 130,
  compact = false,
  goalWeight,
}: {
  data: WeightChartEntry[];
  colors?: ReturnType<typeof useColors>;
  height?: number;
  compact?: boolean;
  goalWeight?: number | null;
}) {
  const colors = useColors();
  const [containerW, setContainerW] = useState(0);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setContainerW(w);
  }, []);

  if (data.length === 0) return null;

  const padLeft = compact ? 30 : 38;
  const padRight = 8;
  const padTop = 12;
  const padBottom = compact ? 20 : 28;
  const chartH = height;
  const totalH = chartH + padTop + padBottom;

  // Render nothing sized until we have a measured width — avoids a flash
  // of a zero/garbage-width SVG before the first layout pass completes.
  if (containerW <= 0) {
    return <View onLayout={onLayout} style={{ width: "100%", height: totalH }} />;
  }

  const totalW = containerW;
  const chartW = Math.max(totalW - padLeft - padRight, 1);

  const vals = data.map((d) => Number(d.weightKg));
  const hasGoal = goalWeight != null && !isNaN(goalWeight);
  const allVals = hasGoal ? [...vals, goalWeight as number] : vals;
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const margin = Math.max((rawMax - rawMin) * 0.15, 0.5);
  const minVal = rawMin - margin;
  const maxVal = rawMax + margin;
  const range = maxVal - minVal || 1;

  const toX = (i: number) =>
    padLeft + (data.length === 1 ? chartW / 2 : (i / (vals.length - 1)) * chartW);
  const toY = (v: number) => padTop + (1 - (v - minVal) / range) * chartH;

  const lineParts = vals.map((v, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`);
  const linePath = lineParts.join(" ");
  const areaPath =
    linePath +
    ` L${toX(vals.length - 1).toFixed(1)},${(padTop + chartH).toFixed(1)}` +
    ` L${toX(0).toFixed(1)},${(padTop + chartH).toFixed(1)} Z`;

  const gridCount = compact ? 2 : 3;
  const gridVals =
    rawMax === rawMin
      ? [rawMin]
      : Array.from({ length: gridCount }, (_, i) =>
          rawMin + ((rawMax - rawMin) / (gridCount - 1)) * i
        );

  const xLabels: number[] = [0];
  if (data.length > 2 && !compact) xLabels.push(Math.floor((data.length - 1) / 2));
  xLabels.push(data.length - 1);
  const uniqueXLabels = [...new Set(xLabels)];

  const gradId = compact ? "weightAreaGradCompact" : "weightAreaGrad";

  return (
    <View onLayout={onLayout} style={{ width: "100%" }}>
      <Svg width={totalW} height={totalH} style={{ marginTop: compact ? 0 : 8 }}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.3" />
            <Stop offset="100%" stopColor={colors.primary} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {!compact &&
          gridVals.map((v, i) => (
            <React.Fragment key={i}>
              <Line
                x1={padLeft}
                y1={toY(v)}
                x2={padLeft + chartW}
                y2={toY(v)}
                stroke={colors.border}
                strokeWidth="1"
                strokeDasharray="4,3"
              />
              <SvgText
                x={padLeft - 4}
                y={toY(v) + 4}
                textAnchor="end"
                fontSize="9"
                fontFamily="Inter_400Regular"
                fill={colors.mutedForeground}
              >
                {v.toFixed(1)}
              </SvgText>
            </React.Fragment>
          ))}

        <Path d={areaPath} fill={`url(#${gradId})`} />

        <Path
          d={linePath}
          stroke={colors.primary}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {vals.map((v, i) => (
          <Circle
            key={i}
            cx={toX(i)}
            cy={toY(v)}
            r={i === vals.length - 1 ? 5 : 3.5}
            fill={i === vals.length - 1 ? colors.primary : colors.card}
            stroke={colors.primary}
            strokeWidth={i === vals.length - 1 ? 0 : 2}
          />
        ))}

        {uniqueXLabels.map((i) => (
          <SvgText
            key={i}
            x={toX(i)}
            y={totalH - 6}
            textAnchor="middle"
            fontSize="9"
            fontFamily="Inter_400Regular"
            fill={colors.mutedForeground}
          >
            {formatDateShort(data[i]!.date)}
          </SvgText>
        ))}

        {hasGoal && !compact && (
          <React.Fragment>
            <Line
              x1={padLeft}
              y1={toY(goalWeight as number)}
              x2={padLeft + chartW}
              y2={toY(goalWeight as number)}
              stroke="#F59E0B"
              strokeWidth="1.5"
              strokeDasharray="5,4"
            />
            <SvgText
              x={padLeft + chartW}
              y={toY(goalWeight as number) - 4}
              textAnchor="end"
              fontSize="9"
              fontFamily="Inter_600SemiBold"
              fill="#F59E0B"
            >
              {`Meta: ${(goalWeight as number).toFixed(1)}`}
            </SvgText>
          </React.Fragment>
        )}
      </Svg>
    </View>
  );
}
