import type { PlateStock } from "../types";
import { roundKg } from "./units";

export interface PlatePlanItem {
  weightKg: number;
  count: number;
}

export interface PlateSolution {
  totalKg: number;
  sideKg: number;
  plates: PlatePlanItem[];
  plateCountPerSide: number;
  differenceKg: number;
}

export interface PlateCalculation {
  status: "exact" | "unreachable" | "invalid";
  targetKg: number;
  barWeightKg: number;
  exact?: PlateSolution;
  below?: PlateSolution;
  above?: PlateSolution;
  reason?: string;
}

interface Denomination {
  weightG: number;
  capacityPerSide: number;
  originalWeightKg: number;
}

type CountVector = number[];

function buildSolution(
  sideG: number,
  counts: CountVector,
  denominations: Denomination[],
  barWeightKg: number,
  targetKg: number,
): PlateSolution {
  const plates = denominations
    .map((denomination, index) => ({
      weightKg: denomination.originalWeightKg,
      count: counts[index] ?? 0,
    }))
    .filter((plate) => plate.count > 0);

  return {
    totalKg: roundKg(barWeightKg + (sideG * 2) / 1000),
    sideKg: roundKg(sideG / 1000),
    plates,
    plateCountPerSide: counts.reduce((sum, count) => sum + count, 0),
    differenceKg: roundKg(barWeightKg + (sideG * 2) / 1000 - targetKg),
  };
}

function isBetterPlan(
  candidate: CountVector,
  current: CountVector | undefined,
): boolean {
  if (!current) return true;
  const candidateCount = candidate.reduce((sum, count) => sum + count, 0);
  const currentCount = current.reduce((sum, count) => sum + count, 0);
  if (candidateCount !== currentCount) return candidateCount < currentCount;

  for (let index = 0; index < candidate.length; index += 1) {
    if (candidate[index] !== current[index]) {
      return candidate[index] > current[index];
    }
  }
  return false;
}

function findBestForLowerTarget(
  plans: Map<number, CountVector>,
  targetSideG: number,
): [number, CountVector] | undefined {
  let best: [number, CountVector] | undefined;
  for (const entry of plans) {
    if (entry[0] <= targetSideG) best = entry;
  }
  return best;
}

function findBestForUpperTarget(
  plans: Map<number, CountVector>,
  targetSideG: number,
): [number, CountVector] | undefined {
  let best: [number, CountVector] | undefined;
  for (const entry of plans) {
    if (entry[0] >= targetSideG && (!best || entry[0] < best[0])) {
      best = entry;
    }
  }
  return best;
}

/**
 * Inventory counts are total physical plates. A symmetric pair is required,
 * so only floor(count / 2) plates per side are available.
 */
export function calculatePlates(
  targetKg: number,
  barWeightKg: number,
  inventory: PlateStock[],
): PlateCalculation {
  if (!Number.isFinite(targetKg) || targetKg <= 0) {
    return {
      status: "invalid",
      targetKg,
      barWeightKg,
      reason: "目标总重必须是大于 0 的数字",
    };
  }
  if (!Number.isFinite(barWeightKg) || barWeightKg <= 0) {
    return {
      status: "invalid",
      targetKg,
      barWeightKg,
      reason: "杆重必须是大于 0 的数字",
    };
  }
  if (targetKg < barWeightKg) {
    return {
      status: "invalid",
      targetKg,
      barWeightKg,
      reason: "目标总重不能小于杆重",
    };
  }

  const grouped = new Map<number, number>();
  for (const plate of inventory) {
    if (!Number.isFinite(plate.weightKg) || plate.weightKg <= 0) continue;
    if (!Number.isInteger(plate.count) || plate.count <= 0) continue;
    const weightG = Math.round(plate.weightKg * 1000);
    grouped.set(weightG, (grouped.get(weightG) ?? 0) + plate.count);
  }

  const denominations: Denomination[] = [...grouped.entries()]
    .map(([weightG, count]) => ({
      weightG,
      capacityPerSide: Math.floor(count / 2),
      originalWeightKg: weightG / 1000,
    }))
    .sort((a, b) => b.weightG - a.weightG);

  const targetSideG = Math.round((targetKg - barWeightKg) * 500);
  const maximumSideG = denominations.reduce(
    (sum, denomination) =>
      sum + denomination.weightG * denomination.capacityPerSide,
    0,
  );
  const largestG = denominations[0]?.weightG ?? 0;
  const searchLimitG = Math.min(maximumSideG, targetSideG + largestG);
  let plans = new Map<number, CountVector>();
  plans.set(0, denominations.map(() => 0));

  for (let index = 0; index < denominations.length; index += 1) {
    const denomination = denominations[index];
    const previous = plans;
    const next = new Map(previous);
    const maxCopies = Math.min(
      denomination.capacityPerSide,
      Math.floor(searchLimitG / denomination.weightG),
    );

    for (let copies = 1; copies <= maxCopies; copies += 1) {
      const addedWeight = copies * denomination.weightG;
      for (const [sum, counts] of previous) {
        const newSum = sum + addedWeight;
        if (newSum > searchLimitG) continue;
        const candidate = [...counts];
        candidate[index] += copies;
        if (isBetterPlan(candidate, next.get(newSum))) {
          next.set(newSum, candidate);
        }
      }
    }
    plans = next;
  }

  const exactEntry = plans.get(targetSideG);
  if (exactEntry) {
    const exact = buildSolution(
      targetSideG,
      exactEntry,
      denominations,
      barWeightKg,
      targetKg,
    );
    return {
      status: "exact",
      targetKg,
      barWeightKg,
      exact,
    };
  }

  const belowEntry = findBestForLowerTarget(plans, targetSideG);
  const aboveEntry =
    targetSideG > maximumSideG
      ? undefined
      : findBestForUpperTarget(plans, targetSideG);

  const below = belowEntry
    ? buildSolution(
        belowEntry[0],
        belowEntry[1],
        denominations,
        barWeightKg,
        targetKg,
      )
    : undefined;
  const above = aboveEntry
    ? buildSolution(
        aboveEntry[0],
        aboveEntry[1],
        denominations,
        barWeightKg,
        targetKg,
      )
    : undefined;

  return {
    status: "unreachable",
    targetKg,
    barWeightKg,
    below,
    above,
    reason:
      targetSideG > maximumSideG
        ? "目标超过当前库存可配出的最大重量"
        : "当前铃片面额无法精确凑出目标总重",
  };
}
