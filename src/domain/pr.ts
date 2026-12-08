import type { WorkoutSession, WorkoutSet } from "../types";
import { weightsEqual } from "./units";

export interface ExerciseHistoryPoint {
  date: string;
  sessionId: string;
  topWeightKg: number;
  estimated1RmKg: number;
  volumeKg: number;
}

export interface ExercisePR {
  topSet?: WorkoutSet;
  topDate?: string;
  estimated1RmKg?: number;
  estimatedDate?: string;
}

export function estimateOneRepMax(weightKg: number, reps: number): number {
  return weightKg * (1 + reps / 30);
}

function allSetsForExercise(
  sessions: WorkoutSession[],
  exerciseId: string,
): Array<{ date: string; sessionId: string; set: WorkoutSet }> {
  return sessions
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .flatMap((session) =>
      session.exercises
        .filter((exercise) => exercise.exerciseId === exerciseId)
        .flatMap((exercise) =>
          exercise.sets.map((set) => ({
            date: session.date,
            sessionId: session.id,
            set,
          })),
        ),
    );
}

export function getExercisePR(
  sessions: WorkoutSession[],
  exerciseId: string,
): ExercisePR {
  const sets = allSetsForExercise(sessions, exerciseId);
  let bestTop:
    | { date: string; sessionId: string; set: WorkoutSet }
    | undefined;
  let bestEstimated:
    | { date: string; sessionId: string; set: WorkoutSet; value: number }
    | undefined;

  for (const item of sets) {
    if (
      !bestTop ||
      item.set.weightKg > bestTop.set.weightKg + 1e-9 ||
      (weightsEqual(item.set.weightKg, bestTop.set.weightKg) &&
        item.set.reps > bestTop.set.reps)
    ) {
      bestTop = item;
    }

    const estimate = estimateOneRepMax(item.set.weightKg, item.set.reps);
    if (!bestEstimated || estimate > bestEstimated.value + 1e-9) {
      bestEstimated = { ...item, value: estimate };
    }
  }

  return {
    topSet: bestTop?.set,
    topDate: bestTop?.date,
    estimated1RmKg: bestEstimated?.value,
    estimatedDate: bestEstimated?.date,
  };
}

export function getExerciseHistory(
  sessions: WorkoutSession[],
  exerciseId: string,
): ExerciseHistoryPoint[] {
  return sessions
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .flatMap((session) => {
      const sets = session.exercises
        .filter((exercise) => exercise.exerciseId === exerciseId)
        .flatMap((exercise) => exercise.sets);
      if (sets.length === 0) return [];

      let top = sets[0];
      let estimated = estimateOneRepMax(top.weightKg, top.reps);
      for (const set of sets.slice(1)) {
        if (
          set.weightKg > top.weightKg + 1e-9 ||
          (weightsEqual(set.weightKg, top.weightKg) && set.reps > top.reps)
        ) {
          top = set;
        }
        estimated = Math.max(
          estimated,
          estimateOneRepMax(set.weightKg, set.reps),
        );
      }

      return [
        {
          date: session.date,
          sessionId: session.id,
          topWeightKg: top.weightKg,
          estimated1RmKg: estimated,
          volumeKg: sets.reduce(
            (sum, set) => sum + set.weightKg * set.reps,
            0,
          ),
        },
      ];
    });
}

export function getSessionVolume(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sessionTotal, exercise) =>
      sessionTotal +
      exercise.sets.reduce(
        (exerciseTotal, set) => exerciseTotal + set.weightKg * set.reps,
        0,
      ),
    0,
  );
}
