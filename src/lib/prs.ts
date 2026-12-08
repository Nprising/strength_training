import type { Workout } from "../types";
import { compareWeights, roundKg } from "./units";

export interface ExerciseHistoryPoint {
  workoutId: string;
  date: string;
  createdAt: string;
  topWeightKg: number;
  estimated1RmKg: number;
  isWeightPr: boolean;
  isEstimated1RmPr: boolean;
}

export interface CurrentPrs {
  heaviest: ExerciseHistoryPoint | null;
  estimated1Rm: ExerciseHistoryPoint | null;
}

export interface WeeklyVolume {
  weekStart: string;
  label: string;
  volumeKg: number;
}

export function epley1Rm(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps) || reps <= 0) return 0;
  return roundKg(reps === 1 ? weightKg : weightKg * (1 + reps / 30));
}

function sortWorkoutsChronologically(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => {
    const dateOrder = a.date.localeCompare(b.date);
    if (dateOrder !== 0) return dateOrder;
    const createdOrder = a.createdAt.localeCompare(b.createdAt);
    if (createdOrder !== 0) return createdOrder;
    return a.id.localeCompare(b.id);
  });
}

export function getExerciseHistory(
  exerciseId: string,
  workouts: Workout[],
): ExerciseHistoryPoint[] {
  let heaviestSeen: number | null = null;
  let estimatedSeen: number | null = null;

  return sortWorkoutsChronologically(
    workouts.filter((workout) => workout.exerciseId === exerciseId && workout.sets.length > 0),
  ).map((workout) => {
    let topWeightKg = 0;
    let estimated1RmKg = 0;
    workout.sets.forEach((set) => {
      if (compareWeights(set.weightKg, topWeightKg) > 0) topWeightKg = roundKg(set.weightKg);
      const estimate = epley1Rm(set.weightKg, set.reps);
      if (compareWeights(estimate, estimated1RmKg) > 0) estimated1RmKg = estimate;
    });

    const isWeightPr =
      heaviestSeen === null || compareWeights(topWeightKg, heaviestSeen) > 0;
    const isEstimated1RmPr =
      estimatedSeen === null || compareWeights(estimated1RmKg, estimatedSeen) > 0;

    // Equal PRs do not replace the first achievement. The earliest workout in
    // chronological order therefore remains the owner of a tied PR.
    if (isWeightPr) heaviestSeen = topWeightKg;
    if (isEstimated1RmPr) estimatedSeen = estimated1RmKg;

    return {
      workoutId: workout.id,
      date: workout.date,
      createdAt: workout.createdAt,
      topWeightKg,
      estimated1RmKg,
      isWeightPr,
      isEstimated1RmPr,
    };
  });
}

export function getCurrentPrs(history: ExerciseHistoryPoint[]): CurrentPrs {
  let heaviest: ExerciseHistoryPoint | null = null;
  let estimated1Rm: ExerciseHistoryPoint | null = null;

  history.forEach((point) => {
    if (point.isWeightPr) heaviest = point;
    if (point.isEstimated1RmPr) estimated1Rm = point;
  });

  return { heaviest, estimated1Rm };
}

function toDateAtNoon(dateISO: string): Date {
  const [year, month, day] = dateISO.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function weekStartISO(date: Date): string {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = result.getDay();
  const distance = weekday === 0 ? 6 : weekday - 1;
  result.setDate(result.getDate() - distance);
  const year = result.getFullYear();
  const month = String(result.getMonth() + 1).padStart(2, "0");
  const day = String(result.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getWeeklyVolume(
  workouts: Workout[],
  weeks = 8,
  today = new Date(),
): WeeklyVolume[] {
  const currentWeekDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const currentDay = currentWeekDate.getDay();
  currentWeekDate.setDate(currentWeekDate.getDate() - (currentDay === 0 ? 6 : currentDay - 1));

  const volumeByWeek = new Map<string, number>();
  workouts.forEach((workout) => {
    const key = weekStartISO(toDateAtNoon(workout.date));
    const volume = workout.sets.reduce(
      (sum, set) => sum + set.reps * set.weightKg,
      0,
    );
    volumeByWeek.set(key, (volumeByWeek.get(key) ?? 0) + volume);
  });

  return Array.from({ length: weeks }, (_, index) => {
    const offset = index - (weeks - 1);
    const date = new Date(currentWeekDate);
    date.setDate(date.getDate() + offset * 7);
    const key = weekStartISO(date);
    return {
      weekStart: key,
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      volumeKg: roundKg(volumeByWeek.get(key) ?? 0),
    };
  });
}
