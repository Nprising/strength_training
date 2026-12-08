import type {
  AppData,
  Equipment,
  ValidationIssue,
  ValidationResult,
} from "../types";

const EQUIPMENT = new Set<Equipment>([
  "barbell",
  "dumbbell",
  "machine",
  "bodyweight",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function todayLocalString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function validateAppData(
  value: unknown,
  today = todayLocalString(),
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const ids = new Set<string>();

  const issue = (path: string, message: string) => {
    issues.push({ path, message });
  };

  const checkId = (path: string, id: unknown) => {
    if (!isNonEmptyString(id)) {
      issue(path, "ID 必须是非空字符串");
      return;
    }
    if (ids.has(id)) {
      issue(path, `ID「${id}」重复`);
    } else {
      ids.add(id);
    }
  };

  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [{ path: "$", message: "导入文件顶层必须是 JSON 对象" }],
    };
  }

  if (value.schemaVersion !== 1) {
    issue("$.schemaVersion", "仅支持 schemaVersion = 1");
  }

  if (!isRecord(value.settings)) {
    issue("$.settings", "缺少设置对象");
  } else {
    if (value.settings.unit !== "kg" && value.settings.unit !== "lb") {
      issue("$.settings.unit", "单位必须是 kg 或 lb");
    }
    if (
      typeof value.settings.barWeightKg !== "number" ||
      !Number.isFinite(value.settings.barWeightKg) ||
      value.settings.barWeightKg <= 0
    ) {
      issue("$.settings.barWeightKg", "杆重必须是大于 0 的有限数字");
    }
  }

  const exerciseIds = new Set<string>();
  if (!Array.isArray(value.exercises)) {
    issue("$.exercises", "动作库必须是数组");
  } else {
    value.exercises.forEach((exercise, exerciseIndex) => {
      const path = `$.exercises[${exerciseIndex}]`;
      if (!isRecord(exercise)) {
        issue(path, "动作必须是对象");
        return;
      }
      checkId(`${path}.id`, exercise.id);
      if (typeof exercise.id === "string") exerciseIds.add(exercise.id);
      if (!isNonEmptyString(exercise.name)) {
        issue(`${path}.name`, "动作名称不能为空");
      }
      if (!EQUIPMENT.has(exercise.equipment as Equipment)) {
        issue(`${path}.equipment`, "器械类型无效");
      }
      if (typeof exercise.custom !== "boolean") {
        issue(`${path}.custom`, "custom 必须是布尔值");
      }
    });
  }

  const checkExerciseReference = (path: string, exerciseId: unknown) => {
    if (typeof exerciseId !== "string" || !exerciseIds.has(exerciseId)) {
      issue(path, `引用了不存在的动作 ID「${String(exerciseId)}」`);
    }
  };

  const checkSet = (path: string, set: unknown) => {
    if (!isRecord(set)) {
      issue(path, "训练组必须是对象");
      return;
    }
    checkId(`${path}.id`, set.id);
    if (
      typeof set.reps !== "number" ||
      !Number.isInteger(set.reps) ||
      set.reps <= 0
    ) {
      issue(`${path}.reps`, "次数必须是大于 0 的整数");
    }
    if (
      typeof set.weightKg !== "number" ||
      !Number.isFinite(set.weightKg) ||
      set.weightKg < 0
    ) {
      issue(`${path}.weightKg`, "重量必须是非负有限数字");
    }
    if (
      set.rpe !== undefined &&
      (typeof set.rpe !== "number" ||
        !Number.isFinite(set.rpe) ||
        set.rpe < 1 ||
        set.rpe > 10)
    ) {
      issue(`${path}.rpe`, "RPE 必须在 1 到 10 之间");
    }
  };

  if (!Array.isArray(value.templates)) {
    issue("$.templates", "模板必须是数组");
  } else {
    value.templates.forEach((template, templateIndex) => {
      const path = `$.templates[${templateIndex}]`;
      if (!isRecord(template)) {
        issue(path, "模板必须是对象");
        return;
      }
      checkId(`${path}.id`, template.id);
      if (!isNonEmptyString(template.name)) {
        issue(`${path}.name`, "模板名称不能为空");
      }
      if (!Array.isArray(template.exercises)) {
        issue(`${path}.exercises`, "模板动作必须是数组");
        return;
      }
      template.exercises.forEach((exercise, exerciseIndex) => {
        const exercisePath = `${path}.exercises[${exerciseIndex}]`;
        if (!isRecord(exercise)) {
          issue(exercisePath, "模板动作必须是对象");
          return;
        }
        checkId(`${exercisePath}.id`, exercise.id);
        checkExerciseReference(`${exercisePath}.exerciseId`, exercise.exerciseId);
        if (!Array.isArray(exercise.sets) || exercise.sets.length === 0) {
          issue(`${exercisePath}.sets`, "模板动作至少需要一组");
          return;
        }
        exercise.sets.forEach((set, setIndex) => {
          const setPath = `${exercisePath}.sets[${setIndex}]`;
          if (!isRecord(set)) {
            issue(setPath, "模板训练组必须是对象");
            return;
          }
          if (
            typeof set.reps !== "number" ||
            !Number.isInteger(set.reps) ||
            set.reps <= 0
          ) {
            issue(`${setPath}.reps`, "次数必须是大于 0 的整数");
          }
          if (
            typeof set.weightKg !== "number" ||
            !Number.isFinite(set.weightKg) ||
            set.weightKg < 0
          ) {
            issue(`${setPath}.weightKg`, "重量必须是非负有限数字");
          }
          if (
            set.rpe !== undefined &&
            (typeof set.rpe !== "number" ||
              !Number.isFinite(set.rpe) ||
              set.rpe < 1 ||
              set.rpe > 10)
          ) {
            issue(`${setPath}.rpe`, "RPE 必须在 1 到 10 之间");
          }
        });
      });
    });
  }

  if (!Array.isArray(value.sessions)) {
    issue("$.sessions", "训练记录必须是数组");
  } else {
    value.sessions.forEach((session, sessionIndex) => {
      const path = `$.sessions[${sessionIndex}]`;
      if (!isRecord(session)) {
        issue(path, "训练记录必须是对象");
        return;
      }
      checkId(`${path}.id`, session.id);
      if (!isValidDateString(session.date)) {
        issue(`${path}.date`, "日期必须是有效的 YYYY-MM-DD");
      } else if (session.date > today) {
        issue(`${path}.date`, `日期 ${session.date} 晚于今天 ${today}`);
      }
      if (typeof session.title !== "string") {
        issue(`${path}.title`, "训练标题必须是字符串");
      }
      if (!Array.isArray(session.exercises) || session.exercises.length === 0) {
        issue(`${path}.exercises`, "训练记录至少需要一个动作");
        return;
      }
      session.exercises.forEach((exercise, exerciseIndex) => {
        const exercisePath = `${path}.exercises[${exerciseIndex}]`;
        if (!isRecord(exercise)) {
          issue(exercisePath, "训练动作必须是对象");
          return;
        }
        checkId(`${exercisePath}.id`, exercise.id);
        checkExerciseReference(`${exercisePath}.exerciseId`, exercise.exerciseId);
        if (!Array.isArray(exercise.sets) || exercise.sets.length === 0) {
          issue(`${exercisePath}.sets`, "训练动作至少需要一组");
          return;
        }
        exercise.sets.forEach((set, setIndex) => {
          checkSet(`${exercisePath}.sets[${setIndex}]`, set);
        });
      });
      if (session.notes !== undefined && typeof session.notes !== "string") {
        issue(`${path}.notes`, "备注必须是字符串");
      }
    });
  }

  if (!Array.isArray(value.plateInventory)) {
    issue("$.plateInventory", "铃片清单必须是数组");
  } else {
    const weights = new Set<number>();
    value.plateInventory.forEach((plate, plateIndex) => {
      const path = `$.plateInventory[${plateIndex}]`;
      if (!isRecord(plate)) {
        issue(path, "铃片条目必须是对象");
        return;
      }
      if (
        typeof plate.weightKg !== "number" ||
        !Number.isFinite(plate.weightKg) ||
        plate.weightKg <= 0
      ) {
        issue(`${path}.weightKg`, "铃片面额必须是大于 0 的有限数字");
      } else if (weights.has(plate.weightKg)) {
        issue(`${path}.weightKg`, `铃片面额 ${plate.weightKg} kg 重复`);
      } else {
        weights.add(plate.weightKg);
      }
      if (
        typeof plate.count !== "number" ||
        !Number.isInteger(plate.count) ||
        plate.count < 0
      ) {
        issue(`${path}.count`, "铃片数量必须是大于等于 0 的整数");
      }
    });
  }

  return issues.length === 0
    ? { ok: true, data: value as unknown as AppData, issues }
    : { ok: false, issues };
}

export function parseImportJson(
  text: string,
  today = todayLocalString(),
): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return {
      ok: false,
      issues: [
        {
          path: "$",
          message: `JSON 解析失败：${error instanceof Error ? error.message : "未知错误"}`,
        },
      ],
    };
  }
  return validateAppData(parsed, today);
}
