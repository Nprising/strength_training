import { describe, expect, it } from "vitest";
import {
  displayToKg,
  formatWeight,
  kgToDisplay,
  weightsEqual,
} from "./units";

describe("units", () => {
  it("round-trips lb to kg and back without changing PR equality", () => {
    const originalLb = 225;
    const storedKg = displayToKg(originalLb, "lb");
    const roundTripLb = kgToDisplay(storedKg, "lb");

    expect(roundTripLb).toBeCloseTo(originalLb, 5);
    expect(formatWeight(storedKg, "lb")).toBe("225");

    const anotherCopyKg = displayToKg(Number(roundTripLb.toFixed(10)), "lb");
    expect(weightsEqual(storedKg, anotherCopyKg)).toBe(true);
  });

  it("does not treat tiny floating point noise as a different PR", () => {
    expect(weightsEqual(100, 100.0000004)).toBe(true);
    expect(weightsEqual(100, 100.001)).toBe(false);
  });
});
