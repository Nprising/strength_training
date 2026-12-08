import { describe, expect, it } from "vitest";
import { createDefaultAppData } from "./defaults";
import { serializeAppData } from "./storage";
import { parseImportJson, validateAppData } from "./validation";

function dataWithSession() {
  const data = createDefaultAppData();
  data.sessions.push({
    id: "session-1",
    date: "2026-01-02",
    title: "深蹲日",
    exercises: [
      {
        id: "session-1-entry",
        exerciseId: "builtin-back-squat",
        sets: [{ id: "set-1", reps: 5, weightKg: 100 }],
      },
    ],
  });
  return data;
}

describe("import validation", () => {
  it("reports duplicate IDs with the exact record path", () => {
    const data = dataWithSession();
    data.sessions.push({
      ...data.sessions[0],
      id: "session-1",
      exercises: [
        {
          id: "session-2-entry",
          exerciseId: "builtin-back-squat",
          sets: [{ id: "set-2", reps: 5, weightKg: 90 }],
        },
      ],
    });

    const result = validateAppData(data, "2026-01-10");
    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual({
      path: "$.sessions[1].id",
      message: "ID「session-1」重复",
    });
  });

  it("rejects negative weight and points to the offending set", () => {
    const data = dataWithSession();
    data.sessions[0].exercises[0].sets[0].weightKg = -1;

    const result = validateAppData(data, "2026-01-10");
    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual({
      path: "$.sessions[0].exercises[0].sets[0].weightKg",
      message: "重量必须是非负有限数字",
    });
  });

  it("rejects a future training date", () => {
    const data = dataWithSession();
    data.sessions[0].date = "2026-02-01";

    const result = validateAppData(data, "2026-01-10");
    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual({
      path: "$.sessions[0].date",
      message: "日期 2026-02-01 晚于今天 2026-01-10",
    });
  });

  it("parses a valid export and reports JSON syntax errors", () => {
    const data = dataWithSession();
    expect(parseImportJson(serializeAppData(data), "2026-01-10").ok).toBe(true);

    const bad = parseImportJson("{not-json", "2026-01-10");
    expect(bad.ok).toBe(false);
    expect(bad.issues[0].path).toBe("$");
    expect(bad.issues[0].message).toContain("JSON 解析失败");
  });
});

describe("deterministic export", () => {
  it("sorts object keys recursively and contains no generated timestamp", () => {
    const data = dataWithSession();
    const first = serializeAppData(data);
    const second = serializeAppData(data);

    expect(first).toBe(second);
    expect(first.indexOf('"exercises"')).toBeLessThan(first.indexOf('"plateInventory"'));
    expect(first.indexOf('"schemaVersion"')).toBeLessThan(first.indexOf('"sessions"'));
    expect(first).not.toContain("exportedAt");
    expect(first).not.toContain("generatedAt");
  });
});
