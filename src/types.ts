export type Unit = "kg" | "lb";

export type Equipment = "barbell" | "dumbbell" | "machine" | "bodyweight";

export interface Exercise {
  id: string;
  name: string;
  equipment: Equipment;
  custom: boolean;
}

export interface WorkoutSet {
  id: string;
  reps: number;
  weightKg: number;
  rpe?: number;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  date: string;
  title: string;
  exercises: WorkoutExercise[];
  notes?: string;
}

export interface TemplateExercise {
  id: string;
  exerciseId: string;
  sets: Array<{
    reps: number;
    weightKg: number;
    rpe?: number;
  }>;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exercises: TemplateExercise[];
}

export interface PlateStock {
  weightKg: number;
  count: number;
}

export interface AppSettings {
  unit: Unit;
  barWeightKg: number;
}

export interface AppData {
  schemaVersion: 1;
  settings: AppSettings;
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  plateInventory: PlateStock[];
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  data?: AppData;
  issues: ValidationIssue[];
}
