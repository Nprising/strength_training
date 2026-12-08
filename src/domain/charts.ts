import type { WorkoutSession } from "../types";
import { getSessionVolume } from "./pr";

export interface ScaledSeries {
  x: number;
  y: number;
  value: number;
}

export interface ChartGeometry {
  width: number;
  height: number;
  topSeries: ScaledSeries[];
  estimateSeries: ScaledSeries[];
  minValue: number;
  maxValue: number;
}

export function buildLineChartGeometry(
  topWeights: number[],
  estimates: number[],
  width = 720,
  height = 260,
): ChartGeometry {
  const all = [...topWeights, ...estimates].filter(Number.isFinite);
  const left = 54;
  const right = 18;
  const top = 22;
  const bottom = 38;
  if (all.length === 0) {
    return {
      width,
      height,
      topSeries: [],
      estimateSeries: [],
      minValue: 0,
      maxValue: 0,
    };
  }

  const rawMin = Math.min(...all);
  const rawMax = Math.max(...all);
  const spread = rawMax - rawMin;
  const padding = spread === 0 ? Math.max(rawMax * 0.1, 5) : spread * 0.15;
  const minValue = Math.max(0, rawMin - padding);
  const maxValue = rawMax + padding;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const scale = (values: number[]): ScaledSeries[] =>
    values.map((value, index) => ({
      x:
        values.length === 1
          ? left + plotWidth / 2
          : left + (index / (values.length - 1)) * plotWidth,
      y:
        maxValue === minValue
          ? top + plotHeight / 2
          : top +
            ((maxValue - value) / (maxValue - minValue)) * plotHeight,
      value,
    }));

  return {
    width,
    height,
    topSeries: scale(topWeights),
    estimateSeries: scale(estimates),
    minValue,
    maxValue,
  };
}

export interface WeeklyVolumePoint {
  weekStart: string;
  volumeKg: number;
}

function dateToUtc(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function startOfWeek(dateString: string): string {
  const date = dateToUtc(dateString);
  const day = date.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + offset);
  return formatUtcDate(date);
}

export function buildWeeklyVolume(
  sessions: WorkoutSession[],
  currentDate: string,
  weekCount = 8,
): WeeklyVolumePoint[] {
  const currentWeekStart = startOfWeek(currentDate);
  const current = dateToUtc(currentWeekStart);
  const points: WeeklyVolumePoint[] = [];

  for (let offset = weekCount - 1; offset >= 0; offset -= 1) {
    const week = new Date(current);
    week.setUTCDate(week.getUTCDate() - offset * 7);
    const weekStart = formatUtcDate(week);
    const volumeKg = sessions
      .filter((session) => startOfWeek(session.date) === weekStart)
      .reduce((sum, session) => sum + getSessionVolume(session), 0);
    points.push({ weekStart, volumeKg });
  }
  return points;
}
