export type Unit = "kg" | "lb";

export type EquipmentType = "barbell" | "dumbbell" | "machine" | "bodyweight";

export interface Exercise {
  id: string;
  name: string;
  equipment: EquipmentType;
  builtIn: boolean;
}

export interface WorkoutSet {
  id: string;
  reps: number;
  weightKg: number;
  rpe?: number;
}

export interface Workout {
  id: string;
  exerciseId: string;
  date: string;
  sets: WorkoutSet[];
  createdAt: string;
}

export interface TemplateSet {
  reps: number;
  weightKg: number;
  rpe?: number;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exerciseId: string;
  sets: TemplateSet[];
  createdAt: string;
}

export interface PlateInventoryItem {
  denominationKg: number;
  count: number;
}

export interface AppData {
  version: 1;
  unit: Unit;
  exercises: Exercise[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  plateInventory: PlateInventoryItem[];
}

export interface ImportValidationResult {
  ok: boolean;
  data?: AppData;
  errors: string[];
}

export interface DraftSet {
  id: string;
  reps: string;
  weight: string;
  rpe: string;
}

export interface WorkoutDraft {
  id: string;
  exerciseId: string;
  date: string;
  sets: DraftSet[];
}

export const EQUIPMENT_LABELS: Record<EquipmentType, string> = {
  barbell: "杠铃",
  dumbbell: "哑铃",
  machine: "固定器械",
  bodyweight: "自重",
};

export const BUILT_IN_EXERCISES: Exercise[] = [
  { id: "ex-barbell-squat", name: "杠铃深蹲", equipment: "barbell", builtIn: true },
  { id: "ex-bench-press", name: "杠铃卧推", equipment: "barbell", builtIn: true },
  { id: "ex-deadlift", name: "杠铃硬拉", equipment: "barbell", builtIn: true },
  { id: "ex-overhead-press", name: "杠铃推举", equipment: "barbell", builtIn: true },
  { id: "ex-barbell-row", name: "杠铃划船", equipment: "barbell", builtIn: true },
  { id: "ex-dumbbell-curl", name: "哑铃弯举", equipment: "dumbbell", builtIn: true },
  { id: "ex-leg-press", name: "腿举", equipment: "machine", builtIn: true },
  { id: "ex-pull-up", name: "引体向上", equipment: "bodyweight", builtIn: true },
];

export const DEFAULT_INVENTORY: PlateInventoryItem[] = [
  { denominationKg: 25, count: 4 },
  { denominationKg: 20, count: 4 },
  { denominationKg: 15, count: 2 },
  { denominationKg: 10, count: 4 },
  { denominationKg: 5, count: 4 },
  { denominationKg: 2.5, count: 4 },
  { denominationKg: 1.25, count: 4 },
];

export function createInitialData(): AppData {
  return {
    version: 1,
    unit: "kg",
    exercises: BUILT_IN_EXERCISES.map((exercise) => ({ ...exercise })),
    workouts: [],
    templates: [],
    plateInventory: DEFAULT_INVENTORY.map((item) => ({ ...item })),
  };
}

export function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
