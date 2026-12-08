import { describe, expect, it } from "vitest";
import { createInitialData, type AppData } from "../types";
import {
  parseAndValidateImport,
  serializeAppData,
  validateImportedData,
} from "./dataIO";

function validFixture(): AppData {
  const data = createInitialData();
  data.unit = "lb";
  data.templates = [
    {
      id: "template-1",
      name: "卧推 5×5",
      exerciseId: "ex-bench-press",
      createdAt: "2026-12-01T10:00:00.000Z",
      sets: [{ reps: 5, weightKg: 100, rpe: 8 }],
    },
  ];
  data.workouts = [
    {
      id: "workout-1",
      exerciseId: "ex-bench-press",
      date: "2026-12-06",
      createdAt: "2026-12-06T10:00:00.000Z",
      sets: [{ id: "set-1", reps: 5, weightKg: 100, rpe: 8.5 }],
    },
  ];
  return data;
}

describe("import schema validation", () => {
  it("接受合法文件并返回去除了多余字段的规范数据", () => {
    const result = validateImportedData(
      { ...validFixture(), unexpected: "ignored" },
      { today: "2026-12-08" },
    );

    expect(result.ok).toBe(true);
    expect(result.data?.workouts).toHaveLength(1);
    expect(result.data).not.toHaveProperty("unexpected");
  });

  it("定位重复 ID，并说明首次出现位置", () => {
    const data = validFixture();
    data.workouts.push({
      ...data.workouts[0],
      date: "2026-12-07",
      createdAt: "2026-12-07T10:00:00.000Z",
    });
    const result = validateImportedData(data, { today: "2026-12-08" });

    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('workouts[1].id: 重复 ID "workout-1"，首次出现在 workouts[0].id'),
      ]),
    );
  });

  it("定位负重量到具体训练记录与组", () => {
    const data = validFixture();
    data.workouts[0].sets[0].weightKg = -2.5;
    const result = validateImportedData(data, { today: "2026-12-08" });

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      "workouts[0].sets[0].weightKg: 重量必须是大于或等于 0 的有限数值",
    );
  });

  it("拒绝未来日期并指出具体记录", () => {
    const data = validFixture();
    data.workouts[0].date = "2026-12-09";
    const result = validateImportedData(data, { today: "2026-12-08" });

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      "workouts[0].date: 日期 2026-12-09 晚于今天 2026-12-08",
    );
  });

  it("JSON 语法错误会直接说明无法解析", () => {
    const result = parseAndValidateImport('{"version":1,', {
      today: "2026-12-08",
    });

    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("JSON 语法错误");
  });
});

describe("deterministic export", () => {
  it("使用固定键序且不包含导出生成时刻", () => {
    const serialized = serializeAppData(validFixture());
    const parsed = JSON.parse(serialized);

    expect(Object.keys(parsed)).toEqual([
      "version",
      "unit",
      "exercises",
      "templates",
      "workouts",
      "plateInventory",
    ]);
    expect(Object.keys(parsed.workouts[0])).toEqual([
      "id",
      "exerciseId",
      "date",
      "sets",
      "createdAt",
    ]);
    expect(serialized).not.toContain("exportedAt");
    expect(serialized).not.toContain("generatedAt");
  });
});
