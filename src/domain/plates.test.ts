import { describe, expect, it } from "vitest";
import { calculatePlates } from "./plates";
import { DEFAULT_PLATES } from "./defaults";
import type { PlateStock } from "../types";

describe("calculatePlates", () => {
  it("returns an exact symmetric solution and minimizes plate count", () => {
    const result = calculatePlates(100, 20, DEFAULT_PLATES);

    expect(result.status).toBe("exact");
    expect(result.exact?.totalKg).toBe(100);
    expect(result.exact?.sideKg).toBe(40);
    expect(result.exact?.plateCountPerSide).toBe(2);
    expect(result.exact?.plates).toEqual([
      { weightKg: 25, count: 1 },
      { weightKg: 15, count: 1 },
    ]);
  });

  it("uses heavier denominations first when plate counts tie", () => {
    const result = calculatePlates(90, 20, DEFAULT_PLATES);

    expect(result.status).toBe("exact");
    expect(result.exact?.plateCountPerSide).toBe(2);
    expect(result.exact?.plates).toEqual([
      { weightKg: 25, count: 1 },
      { weightKg: 10, count: 1 },
    ]);
  });

  it("never exceeds finite inventory when three 25kg plates per side are unavailable", () => {
    const limited: PlateStock[] = [{ weightKg: 25, count: 2 }];
    const result = calculatePlates(170, 20, limited);

    expect(result.status).toBe("unreachable");
    expect(result.exact).toBeUndefined();
    expect(result.below?.totalKg).toBe(70);
    expect(result.below?.differenceKg).toBe(-100);
    expect(result.below?.plates).toEqual([{ weightKg: 25, count: 1 }]);
    expect(result.above).toBeUndefined();
  });

  it("reports nearest below and above without changing a 62.5kg target", () => {
    const onlyFives: PlateStock[] = [{ weightKg: 5, count: 20 }];
    const result = calculatePlates(62.5, 20, onlyFives);

    expect(result.status).toBe("unreachable");
    expect(result.targetKg).toBe(62.5);
    expect(result.below?.totalKg).toBe(60);
    expect(result.below?.differenceKg).toBe(-2.5);
    expect(result.above?.totalKg).toBe(70);
    expect(result.above?.differenceKg).toBe(7.5);
  });

  it("uses a pair of 1.25kg plates for a 2.5kg total increment", () => {
    const result = calculatePlates(22.5, 20, [{ weightKg: 1.25, count: 2 }]);

    expect(result.status).toBe("exact");
    expect(result.exact?.totalKg).toBe(22.5);
    expect(result.exact?.plates).toEqual([{ weightKg: 1.25, count: 1 }]);
  });

  it("allows a bare bar exact solution", () => {
    const result = calculatePlates(20, 20, []);

    expect(result.status).toBe("exact");
    expect(result.exact?.plates).toEqual([]);
    expect(result.exact?.totalKg).toBe(20);
  });
});
