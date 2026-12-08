import type { AppData, ValidationResult } from "../types";
import { createDefaultAppData } from "./defaults";
import { parseImportJson, validateAppData } from "./validation";

export const STORAGE_KEY = "iron-log.app-data.v1";

function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (typeof value !== "object" || value === null) return value;
  return Object.keys(value)
    .sort()
    .reduce<Record<string, unknown>>((result, key) => {
      result[key] = sortObjectKeys((value as Record<string, unknown>)[key]);
      return result;
    }, {});
}

export function serializeAppData(data: AppData): string {
  return `${JSON.stringify(sortObjectKeys(data), null, 2)}\n`;
}

export function importAppData(text: string, today?: string): ValidationResult {
  return parseImportJson(text, today);
}

export function saveLocalData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, serializeAppData(data));
}

export function loadLocalData(): { data: AppData; error?: string } {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { data: createDefaultAppData() };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      data: createDefaultAppData(),
      error: "本地数据不是有效 JSON，已加载空白数据。",
    };
  }

  const result = validateAppData(parsed);
  if (!result.ok || !result.data) {
    return {
      data: createDefaultAppData(),
      error: `本地数据校验失败（${result.issues[0]?.path ?? "$"}）：${
        result.issues[0]?.message ?? "未知问题"
      }`,
    };
  }
  return { data: result.data };
}
