import { describe, expect, it } from "vitest";
import type { WorkoutSession } from "../types";
import {
  estimateOneRepMax,
  getExerciseHistory,
  getExercisePR,
} from "./pr";
import { displayToKg } from "./units";

function session(
  id: string,
  date: string,
  sets: Array<{ id: string; reps: number; weightKg: number }>,
): WorkoutSession {
  return {
    id,
    date,
    title: "Test",
    exercises: [
      {
        id: `${id}-entry`,
        exerciseId: "squat",
        sets,
      },
    ],
  };
}

describe("PR rules and trends", () => {
  it("breaks equal weight ties by reps, then keeps the earliest exact tie", () => {
    const sessions = [
      session("s1", "2026-01-01", [{ id: "set-1", reps: 5, weightKg: 100 }]),
      session("s2", "2026-01-08", [{ id: "set-2", reps: 6, weightKg: 100 }]),
      session("s3", "2026-01-15", [{ id: "set-3", reps: 6, weightKg: 100 }]),
    ];

    const pr = getExercisePR(sessions, "squat");
    expect(pr.topSet?.id).toBe("set-2");
    expect(pr.topDate).toBe("2026-01-08");
  });

  it("calculates Epley estimated 1RM and independently tracks its maximum", () => {
    const sessions = [
      session("s1", "2026-01-01", [{ id: "set-1", reps: 1, weightKg: 110 }]),
      session("s2", "2026-01-08", [{ id: "set-2", reps: 5, weightKg: 100 }]),
    ];

    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.6666667, 6);
    const pr = getExercisePR(sessions, "squat");
    expect(pr.topSet?.weightKg).toBe(110);
    expect(pr.estimated1RmKg).toBeCloseTo(116.6666667, 6);
  });

  it("compares equal PR loads after an lb round trip using a kg tolerance", () => {
    const firstKg = displayToKg(225, "lb");
    const secondKg = displayToKg(225.0000000001, "lb");
    const sessions = [
      session("s1", "2026-01-01", [{ id: "set-1", reps: 3, weightKg: firstKg }]),
      session("s2", "2026-01-02", [{ id: "set-2", reps: 3, weightKg: secondKg }]),
    ];

    expect(getExercisePR(sessions, "squat").topSet?.id).toBe("set-1");
  });

  it("builds one chronological history point per session", () => {
    const history = getExerciseHistory(
      [
        session("s2", "2026-01-08", [{ id: "set-2", reps: 5, weightKg: 105 }]),
        session("s1", "2026-01-01", [{ id: "set-1", reps: 5, weightKg: 100 }]),
      ],
      "squat",
    );

    expect(history.map((point) => point.date)).toEqual([
      "2026-01-01",
      "2026-01-08",
    ]);
    expect(history[1].topWeightKg).toBe(105);
  });
});
