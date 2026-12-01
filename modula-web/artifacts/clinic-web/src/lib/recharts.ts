/**
 * Recharts compatibility shims for recharts 2.x + TypeScript strict mode.
 *
 * Problem: recharts 2.x ships component props typed with `SVGProps` mixed with
 * custom recharts props. Under strict TypeScript the JSX factory rejects many
 * valid props (e.g. `dataKey`, `stroke`, `tickFormatter`) with "no overload
 * matches this call". The fix is to cast each problematic component to a loose
 * `React.FC<Record<string, unknown>>` so callers can pass any recharts prop
 * without TS complaints.
 *
 * Usage — import from here instead of "recharts" directly:
 *
 *   import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "@/lib/recharts";
 *
 * Container/chart components (AreaChart, BarChart, LineChart, etc.) don't need
 * casting and are re-exported verbatim for a single import source.
 */

import React from "react";
import {
  XAxis as XAxisRaw,
  YAxis as YAxisRaw,
  Tooltip as TooltipRaw,
  Legend as LegendRaw,
  Area as AreaRaw,
  Bar as BarRaw,
  Line as LineRaw,
  ReferenceLine as ReferenceLineRaw,
  Cell as CellRaw,
  LabelList as LabelListRaw,
  // pass-through exports (no casting needed)
  AreaChart,
  BarChart,
  LineChart,
  PieChart,
  RadarChart,
  ComposedChart,
  CartesianGrid,
  ResponsiveContainer,
  Pie,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";

type RC = React.FC<Record<string, unknown>>;

export const XAxis = XAxisRaw as unknown as RC;
export const YAxis = YAxisRaw as unknown as RC;
export const Tooltip = TooltipRaw as unknown as RC;
export const Legend = LegendRaw as unknown as RC;
export const Area = AreaRaw as unknown as RC;
export const Bar = BarRaw as unknown as RC;
export const Line = LineRaw as unknown as RC;
export const ReferenceLine = ReferenceLineRaw as unknown as RC;
export const Cell = CellRaw as unknown as RC;
export const LabelList = LabelListRaw as unknown as RC;

export {
  AreaChart,
  BarChart,
  LineChart,
  PieChart,
  RadarChart,
  ComposedChart,
  CartesianGrid,
  ResponsiveContainer,
  Pie,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
};
