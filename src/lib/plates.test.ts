import { describe, expect, it } from "vitest";
import type { PlateInventoryItem } from "../types";
import { calculatePlateSolution } from "./plates";

const inventory = (items: Array<[number, number]>): PlateInventoryItem[] =>
  items.map(([denominationKg, count]) => ({ denominationKg, count }));

describe("calculatePlateSolution", () => {
  it("只使用库存中实际存在的 2 片 25kg 铃片，不为凑目标虚构第 3 片", () => {
    const result = calculatePlateSolution({
      targetKg: 170,
      barKg: 20,
      inventory: inventory([[25, 2]]),
    });

    expect(result.exact).toBeNull();
    expect(result.lower?.totalKg).toBe(70);
    expect(result.lower?.platesPerSide).toEqual([
      { denominationKg: 25, countPerSide: 1 },
    ]);
    expect(result.lower?.differenceKg).toBe(-100);
    expect(result.upper).toBeNull();
  });

  it("只有 5kg 片时，62.5kg 目标不可达并给出上下最近方案", () => {
    const result = calculatePlateSolution({
      targetKg: 62.5,
      barKg: 20,
      inventory: inventory([[5, 10]]),
    });

    expect(result.exact).toBeNull();
    expect(result.lower?.totalKg).toBe(60);
    expect(result.lower?.differenceKg).toBe(-2.5);
    expect(result.lower?.platesPerSide).toEqual([
      { denominationKg: 5, countPerSide: 4 },
    ]);
    expect(result.upper?.totalKg).toBe(70);
    expect(result.upper?.differenceKg).toBe(7.5);
    expect(result.upper?.platesPerSide).toEqual([
      { denominationKg: 5, countPerSide: 5 },
    ]);
  });

  it("左右各一片 1.25kg 可精确增加 2.5kg 总重", () => {
    const result = calculatePlateSolution({
      targetKg: 22.5,
      barKg: 20,
      inventory: inventory([[1.25, 4]]),
    });

    expect(result.exact).not.toBeNull();
    expect(result.exact?.totalKg).toBe(22.5);
    expect(result.exact?.platesPerSide).toEqual([
      { denominationKg: 1.25, countPerSide: 1 },
    ]);
    expect(result.exact?.differenceKg).toBe(0);
  });

  it("同片数时优先使用更重面额，结果唯一且稳定", () => {
    const result = calculatePlateSolution({
      targetKg: 100,
      barKg: 20,
      inventory: inventory([
        [25, 4],
        [20, 4],
        [15, 4],
      ]),
    });

    expect(result.exact?.platesPerSide).toEqual([
      { denominationKg: 25, countPerSide: 1 },
      { denominationKg: 15, countPerSide: 1 },
    ]);
    expect(result.exact?.plateCountPerSide).toBe(2);
  });

  it("先最小化片数，再比较重片数量", () => {
    const result = calculatePlateSolution({
      targetKg: 70,
      barKg: 20,
      inventory: inventory([
        [10, 12],
        [5, 4],
      ]),
    });

    // 25kg 每侧既可由 10+10+5 组成，也可由 5×5 组成；前者片数更少。
    expect(result.exact?.plateCountPerSide).toBe(3);
    expect(result.exact?.platesPerSide[0]).toEqual({
      denominationKg: 10,
      countPerSide: 2,
    });
  });

  it("总库存为奇数时只把成对部分纳入对称方案", () => {
    const result = calculatePlateSolution({
      targetKg: 30,
      barKg: 20,
      inventory: inventory([[5, 3]]),
    });

    expect(result.exact?.totalKg).toBe(30);
    expect(result.exact?.platesPerSide).toEqual([
      { denominationKg: 5, countPerSide: 1 },
    ]);
  });
});
