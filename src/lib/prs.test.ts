import { describe, expect, it } from "vitest";
import type { Workout } from "../types";
import {
  epley1Rm,
  getExerciseHistory,
  getWeeklyVolume,
} from "./prs";

function workout(
  id: string,
  date: string,
  weightKg: number,
  reps = 5,
  createdAt = `${date}T10:00:00.000Z`,
): Workout {
  return {
    id,
    exerciseId: "ex-bench-press",
    date,
    createdAt,
    sets: [{ id: `${id}-set`, reps, weightKg }],
  };
}

describe("PR history", () => {
  it("Epley 对单次按原重量计算，多次则按公式估算", () => {
    expect(epley1Rm(100, 1)).toBe(100);
    expect(epley1Rm(100, 5)).toBe(116.667);
  });

  it("并列最重组保留最早达成记录，后续相等不重复标记 PR", () => {
    const history = getExerciseHistory("ex-bench-press", [
      workout("w1", "2026-11-01", 100),
      workout("w2", "2026-11-08", 100),
    ]);

    expect(history[0].isWeightPr).toBe(true);
    expect(history[1].isWeightPr).toBe(false);
    expect(history[0].isEstimated1RmPr).toBe(true);
    expect(history[1].isEstimated1RmPr).toBe(false);
  });

  it("只有单条历史时，图表数据点同时成为重量与 1RM PR", () => {
    const history = getExerciseHistory("ex-bench-press", [
      workout("w1", "2026-11-08", 100, 5),
    ]);

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      topWeightKg: 100,
      estimated1RmKg: 116.667,
      isWeightPr: true,
      isEstimated1RmPr: true,
    });
  });

  it("空历史返回空数组", () => {
    expect(getExerciseHistory("ex-bench-press", [])).toEqual([]);
  });

  it("周训练量按重量 × 次数汇总并保留空周", () => {
    const weeks = getWeeklyVolume(
      [
        workout("w1", "2026-11-30", 100, 5),
        workout("w2", "2026-11-30", 80, 10),
      ],
      2,
      new Date(2026, 11, 8, 12),
    );

    expect(weeks).toHaveLength(2);
    expect(weeks[0].volumeKg).toBe(1300);
    expect(weeks[1].volumeKg).toBe(0);
  });
});
