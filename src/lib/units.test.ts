import { describe, expect, it } from "vitest";
import {
  compareWeights,
  displayToKg,
  formatInputWeight,
  sameWeight,
} from "./units";
import { epley1Rm, getExerciseHistory } from "./prs";
import type { Workout } from "../types";

describe("unit conversion and PR equality", () => {
  it("lb → kg → lb 往返后，PR 重量仍按一致单位判等", () => {
    const enteredPounds = 225;
    const storedKg = displayToKg(enteredPounds, "lb");
    const roundTrippedPounds = Number(formatInputWeight(storedKg, "lb"));
    const roundTrippedKg = displayToKg(roundTrippedPounds, "lb");

    expect(sameWeight(storedKg, roundTrippedKg)).toBe(true);
    expect(compareWeights(storedKg, roundTrippedKg)).toBe(0);
  });

  it("估算 1RM 换算到 lb 再回到 kg 后仍与 kg PR 判等", () => {
    const kgEstimate = epley1Rm(102.058, 5);
    const pounds = kgEstimate * 2.2046226218487757;
    const convertedBack = displayToKg(pounds, "lb");
    const workout: Workout = {
      id: "w1",
      exerciseId: "ex",
      date: "2026-12-01",
      createdAt: "2026-12-01T10:00:00.000Z",
      sets: [{ id: "s1", reps: 5, weightKg: 102.058 }],
    };
    const history = getExerciseHistory("ex", [workout]);

    const sameEstimate = getExerciseHistory("ex", [workout])[0].estimated1RmKg;
    expect(sameWeight(convertedBack, sameEstimate)).toBe(true);
    expect(sameWeight(storedValueFromPounds(), history[0].topWeightKg)).toBe(true);
  });

  it("浮点换算噪声不会把相同重量判成不等", () => {
    const a = 100 / 2.2046226218487757;
    const b = 45.359237;
    expect(sameWeight(a, b)).toBe(true);
  });
});

function storedValueFromPounds(): number {
  const enteredPounds = 225;
  const storedKg = displayToKg(enteredPounds, "lb");
  const roundTrippedPounds = Number(formatInputWeight(storedKg, "lb"));
  return displayToKg(roundTrippedPounds, "lb");
}
