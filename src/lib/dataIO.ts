import type {
  AppData,
  EquipmentType,
  Exercise,
  ImportValidationResult,
  PlateInventoryItem,
  TemplateSet,
  Unit,
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from "../types";
import { createInitialData } from "../types";
import { isValidDateISO, localDateISO } from "./date";

export const STORAGE_KEY = "forge-strength-log:v1";

const EQUIPMENT_TYPES: EquipmentType[] = ["barbell", "dumbbell", "machine", "bodyweight"];
const UNITS: Unit[] = ["kg", "lb"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function checkId(
  value: unknown,
  path: string,
  errors: string[],
  ids: Map<string, string>,
): string | null {
  if (!isNonEmptyString(value)) {
    errors.push(`${path}: ID 必须是非空字符串`);
    return null;
  }
  const firstPath = ids.get(value);
  if (firstPath) {
    errors.push(`${path}: 重复 ID "${value}"，首次出现在 ${firstPath}`);
  } else {
    ids.set(value, path);
  }
  return value;
}

function validateSets(
  value: unknown,
  path: string,
  errors: string[],
  ids: Map<string, string>,
): WorkoutSet[] {
  if (!Array.isArray(value)) {
    errors.push(`${path}: 必须是数组`);
    return [];
  }
  if (value.length === 0) {
    errors.push(`${path}: 至少需要一组训练`);
  }

  const sets: WorkoutSet[] = [];
  value.forEach((rawSet, setIndex) => {
    const setPath = `${path}[${setIndex}]`;
    if (!isRecord(rawSet)) {
      errors.push(`${setPath}: 必须是对象`);
      return;
    }
    const id = checkId(rawSet.id, `${setPath}.id`, errors, ids);
    if (!Number.isInteger(rawSet.reps) || (rawSet.reps as number) <= 0) {
      errors.push(`${setPath}.reps: 次数必须是大于 0 的整数`);
    }
    if (!isFiniteNumber(rawSet.weightKg) || rawSet.weightKg < 0) {
      errors.push(`${setPath}.weightKg: 重量必须是大于或等于 0 的有限数值`);
    }
    if (
      rawSet.rpe !== undefined &&
      (!isFiniteNumber(rawSet.rpe) || rawSet.rpe < 1 || rawSet.rpe > 10)
    ) {
      errors.push(`${setPath}.rpe: RPE 必须是 1 到 10 之间的数值`);
    }
    if (
      id &&
      Number.isInteger(rawSet.reps) &&
      (rawSet.reps as number) > 0 &&
      isFiniteNumber(rawSet.weightKg) &&
      rawSet.weightKg >= 0
    ) {
      const set: WorkoutSet = {
        id,
        reps: rawSet.reps as number,
        weightKg: rawSet.weightKg,
      };
      if (isFiniteNumber(rawSet.rpe)) set.rpe = rawSet.rpe;
      sets.push(set);
    }
  });
  return sets;
}

function validateTemplateSets(
  value: unknown,
  path: string,
  errors: string[],
): TemplateSet[] {
  if (!Array.isArray(value)) {
    errors.push(`${path}: 必须是数组`);
    return [];
  }
  if (value.length === 0) {
    errors.push(`${path}: 模板至少需要一组`);
  }
  const sets: TemplateSet[] = [];
  value.forEach((rawSet, setIndex) => {
    const setPath = `${path}[${setIndex}]`;
    if (!isRecord(rawSet)) {
      errors.push(`${setPath}: 必须是对象`);
      return;
    }
    if (!Number.isInteger(rawSet.reps) || (rawSet.reps as number) <= 0) {
      errors.push(`${setPath}.reps: 次数必须是大于 0 的整数`);
    }
    if (!isFiniteNumber(rawSet.weightKg) || rawSet.weightKg < 0) {
      errors.push(`${setPath}.weightKg: 重量必须是大于或等于 0 的有限数值`);
    }
    if (
      rawSet.rpe !== undefined &&
      (!isFiniteNumber(rawSet.rpe) || rawSet.rpe < 1 || rawSet.rpe > 10)
    ) {
      errors.push(`${setPath}.rpe: RPE 必须是 1 到 10 之间的数值`);
    }
    if (
      Number.isInteger(rawSet.reps) &&
      (rawSet.reps as number) > 0 &&
      isFiniteNumber(rawSet.weightKg) &&
      rawSet.weightKg >= 0
    ) {
      const set: TemplateSet = {
        reps: rawSet.reps as number,
        weightKg: rawSet.weightKg,
      };
      if (isFiniteNumber(rawSet.rpe)) set.rpe = rawSet.rpe;
      sets.push(set);
    }
  });
  return sets;
}

export function validateImportedData(
  value: unknown,
  options: { today?: string } = {},
): ImportValidationResult {
  const errors: string[] = [];
  const today = options.today ?? localDateISO();
  const ids = new Map<string, string>();

  if (!isRecord(value)) {
    return { ok: false, errors: ["根节点: 必须是 JSON 对象"] };
  }
  if (value.version !== 1) {
    errors.push("version: 仅支持版本 1");
  }
  if (!UNITS.includes(value.unit as Unit)) {
    errors.push('unit: 必须是 "kg" 或 "lb"');
  }

  const exercises: Exercise[] = [];
  if (!Array.isArray(value.exercises)) {
    errors.push("exercises: 必须是数组");
  } else {
    value.exercises.forEach((rawExercise, index) => {
      const path = `exercises[${index}]`;
      if (!isRecord(rawExercise)) {
        errors.push(`${path}: 必须是对象`);
        return;
      }
      const id = checkId(rawExercise.id, `${path}.id`, errors, ids);
      if (!isNonEmptyString(rawExercise.name)) {
        errors.push(`${path}.name: 动作名称必须是非空字符串`);
      }
      if (!EQUIPMENT_TYPES.includes(rawExercise.equipment as EquipmentType)) {
        errors.push(`${path}.equipment: 器械类型无效`);
      }
      if (typeof rawExercise.builtIn !== "boolean") {
        errors.push(`${path}.builtIn: 必须是布尔值`);
      }
      if (
        id &&
        isNonEmptyString(rawExercise.name) &&
        EQUIPMENT_TYPES.includes(rawExercise.equipment as EquipmentType) &&
        typeof rawExercise.builtIn === "boolean"
      ) {
        exercises.push({
          id,
          name: rawExercise.name.trim(),
          equipment: rawExercise.equipment as EquipmentType,
          builtIn: rawExercise.builtIn,
        });
      }
    });
  }

  const exerciseIds = new Set(exercises.map((exercise) => exercise.id));
  const workouts: Workout[] = [];
  if (!Array.isArray(value.workouts)) {
    errors.push("workouts: 必须是数组");
  } else {
    value.workouts.forEach((rawWorkout, index) => {
      const path = `workouts[${index}]`;
      if (!isRecord(rawWorkout)) {
        errors.push(`${path}: 必须是对象`);
        return;
      }
      const id = checkId(rawWorkout.id, `${path}.id`, errors, ids);
      const exerciseId = isNonEmptyString(rawWorkout.exerciseId)
        ? rawWorkout.exerciseId
        : null;
      if (!exerciseId) {
        errors.push(`${path}.exerciseId: 必须是非空字符串`);
      } else if (!exerciseIds.has(exerciseId)) {
        errors.push(`${path}.exerciseId: 引用了不存在的动作 "${exerciseId}"`);
      }
      if (!isValidDateISO(rawWorkout.date as string)) {
        errors.push(`${path}.date: 必须是有效的 YYYY-MM-DD 日期`);
      } else if ((rawWorkout.date as string) > today) {
        errors.push(`${path}.date: 日期 ${rawWorkout.date as string} 晚于今天 ${today}`);
      }
      if (
        typeof rawWorkout.createdAt !== "string" ||
        !isFiniteNumber(Date.parse(rawWorkout.createdAt))
      ) {
        errors.push(`${path}.createdAt: 必须是有效的日期时间字符串`);
      }
      const sets = validateSets(rawWorkout.sets, `${path}.sets`, errors, ids);
      if (
        id &&
        exerciseId &&
        exerciseIds.has(exerciseId) &&
        isValidDateISO(rawWorkout.date as string) &&
        (rawWorkout.date as string) <= today &&
        typeof rawWorkout.createdAt === "string" &&
        isFiniteNumber(Date.parse(rawWorkout.createdAt))
      ) {
        workouts.push({
          id,
          exerciseId,
          date: rawWorkout.date as string,
          sets,
          createdAt: rawWorkout.createdAt,
        });
      }
    });
  }

  const templates: WorkoutTemplate[] = [];
  if (!Array.isArray(value.templates)) {
    errors.push("templates: 必须是数组");
  } else {
    value.templates.forEach((rawTemplate, index) => {
      const path = `templates[${index}]`;
      if (!isRecord(rawTemplate)) {
        errors.push(`${path}: 必须是对象`);
        return;
      }
      const id = checkId(rawTemplate.id, `${path}.id`, errors, ids);
      if (!isNonEmptyString(rawTemplate.name)) {
        errors.push(`${path}.name: 模板名称必须是非空字符串`);
      }
      const exerciseId = isNonEmptyString(rawTemplate.exerciseId)
        ? rawTemplate.exerciseId
        : null;
      if (!exerciseId) {
        errors.push(`${path}.exerciseId: 必须是非空字符串`);
      } else if (!exerciseIds.has(exerciseId)) {
        errors.push(`${path}.exerciseId: 引用了不存在的动作 "${exerciseId}"`);
      }
      if (
        typeof rawTemplate.createdAt !== "string" ||
        !isFiniteNumber(Date.parse(rawTemplate.createdAt))
      ) {
        errors.push(`${path}.createdAt: 必须是有效的日期时间字符串`);
      }
      const sets = validateTemplateSets(rawTemplate.sets, `${path}.sets`, errors);
      if (
        id &&
        isNonEmptyString(rawTemplate.name) &&
        exerciseId &&
        exerciseIds.has(exerciseId) &&
        typeof rawTemplate.createdAt === "string" &&
        isFiniteNumber(Date.parse(rawTemplate.createdAt))
      ) {
        templates.push({
          id,
          name: rawTemplate.name.trim(),
          exerciseId,
          sets,
          createdAt: rawTemplate.createdAt,
        });
      }
    });
  }

  const plateInventory: PlateInventoryItem[] = [];
  if (!Array.isArray(value.plateInventory)) {
    errors.push("plateInventory: 必须是数组");
  } else {
    const denominations = new Map<number, number>();
    value.plateInventory.forEach((rawPlate, index) => {
      const path = `plateInventory[${index}]`;
      if (!isRecord(rawPlate)) {
        errors.push(`${path}: 必须是对象`);
        return;
      }
      if (!isFiniteNumber(rawPlate.denominationKg) || rawPlate.denominationKg <= 0) {
        errors.push(`${path}.denominationKg: 铃片面额必须是大于 0 的有限数值`);
      }
      if (!Number.isInteger(rawPlate.count) || (rawPlate.count as number) < 0) {
        errors.push(`${path}.count: 铃片数量必须是大于或等于 0 的整数`);
      }
      if (
        isFiniteNumber(rawPlate.denominationKg) &&
        rawPlate.denominationKg > 0 &&
        Number.isInteger(rawPlate.count) &&
        (rawPlate.count as number) >= 0
      ) {
        const existing = denominations.get(rawPlate.denominationKg);
        if (existing !== undefined) {
          errors.push(
            `${path}.denominationKg: 面额 ${rawPlate.denominationKg}kg 重复，首次出现在 plateInventory[${existing}]`,
          );
        } else {
          denominations.set(rawPlate.denominationKg, index);
        }
        plateInventory.push({
          denominationKg: rawPlate.denominationKg,
          count: rawPlate.count as number,
        });
      }
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    data: {
      version: 1,
      unit: value.unit as Unit,
      exercises,
      workouts,
      templates,
      plateInventory,
    },
  };
}

export function parseAndValidateImport(
  text: string,
  options: { today?: string } = {},
): ImportValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return {
      ok: false,
      errors: [
        `JSON 语法错误: ${error instanceof Error ? error.message : "无法解析文件"}`,
      ],
    };
  }
  return validateImportedData(parsed, options);
}

export function serializeAppData(data: AppData): string {
  const stable = {
    version: data.version,
    unit: data.unit,
    exercises: data.exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      equipment: exercise.equipment,
      builtIn: exercise.builtIn,
    })),
    templates: data.templates.map((template) => ({
      id: template.id,
      name: template.name,
      exerciseId: template.exerciseId,
      sets: template.sets.map((set) => {
        const stableSet: TemplateSet = {
          reps: set.reps,
          weightKg: set.weightKg,
        };
        if (set.rpe !== undefined) stableSet.rpe = set.rpe;
        return stableSet;
      }),
      createdAt: template.createdAt,
    })),
    workouts: data.workouts.map((workout) => ({
      id: workout.id,
      exerciseId: workout.exerciseId,
      date: workout.date,
      sets: workout.sets.map((set) => {
        const stableSet: WorkoutSet = {
          id: set.id,
          reps: set.reps,
          weightKg: set.weightKg,
        };
        if (set.rpe !== undefined) stableSet.rpe = set.rpe;
        return stableSet;
      }),
      createdAt: workout.createdAt,
    })),
    plateInventory: data.plateInventory.map((item) => ({
      denominationKg: item.denominationKg,
      count: item.count,
    })),
  };
  return JSON.stringify(stable, null, 2);
}

export function loadStoredData(): {
  data: AppData;
  errors: string[];
  restored: boolean;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: createInitialData(), errors: [], restored: false };
    const validation = parseAndValidateImport(raw);
    if (validation.ok && validation.data) {
      return { data: validation.data, errors: [], restored: true };
    }
    return {
      data: createInitialData(),
      errors: validation.errors,
      restored: false,
    };
  } catch (error) {
    return {
      data: createInitialData(),
      errors: [`无法读取本地数据: ${error instanceof Error ? error.message : "未知错误"}`],
      restored: false,
    };
  }
}

export function saveStoredData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, serializeAppData(data));
}
