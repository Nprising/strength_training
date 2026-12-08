import type { AppData, Exercise, PlateStock, WorkoutSession } from "../types";
import { makeId } from "./id";

export const BUILTIN_EXERCISES: Exercise[] = [
  { id: "builtin-back-squat", name: "深蹲", equipment: "barbell", custom: false },
  { id: "builtin-bench-press", name: "卧推", equipment: "barbell", custom: false },
  { id: "builtin-deadlift", name: "硬拉", equipment: "barbell", custom: false },
  { id: "builtin-overhead-press", name: "站姿推举", equipment: "barbell", custom: false },
  { id: "builtin-barbell-row", name: "杠铃划船", equipment: "barbell", custom: false },
  { id: "builtin-dumbbell-bench", name: "哑铃卧推", equipment: "dumbbell", custom: false },
  { id: "builtin-dumbbell-row", name: "单臂哑铃划船", equipment: "dumbbell", custom: false },
  { id: "builtin-walking-lunge", name: "哑铃行走箭步蹲", equipment: "dumbbell", custom: false },
  { id: "builtin-leg-press", name: "腿举", equipment: "machine", custom: false },
  { id: "builtin-lat-pulldown", name: "高位下拉", equipment: "machine", custom: false },
  { id: "builtin-pull-up", name: "引体向上", equipment: "bodyweight", custom: false },
  { id: "builtin-push-up", name: "俯卧撑", equipment: "bodyweight", custom: false },
];

export const DEFAULT_PLATES: PlateStock[] = [
  { weightKg: 25, count: 4 },
  { weightKg: 20, count: 2 },
  { weightKg: 15, count: 2 },
  { weightKg: 10, count: 4 },
  { weightKg: 5, count: 4 },
  { weightKg: 2.5, count: 4 },
  { weightKg: 1.25, count: 4 },
];

export function createDefaultAppData(): AppData {
  return {
    schemaVersion: 1,
    settings: {
      unit: "kg",
      barWeightKg: 20,
    },
    exercises: BUILTIN_EXERCISES.map((exercise) => ({ ...exercise })),
    templates: [],
    sessions: [],
    plateInventory: DEFAULT_PLATES.map((plate) => ({ ...plate })),
  };
}

export function createEmptySession(date: string): WorkoutSession {
  return {
    id: makeId("session"),
    date,
    title: "力量训练",
    exercises: [],
  };
}
