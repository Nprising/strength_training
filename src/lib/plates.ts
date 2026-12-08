import type { PlateInventoryItem } from "../types";
import { weightToGrams } from "./units";

export interface PlateSelection {
  denominationKg: number;
  countPerSide: number;
}

export interface PlateSolution {
  totalKg: number;
  barKg: number;
  differenceKg: number;
  platesPerSide: PlateSelection[];
  plateCountPerSide: number;
}

export interface PlateCalculation {
  targetKg: number;
  barKg: number;
  exact: PlateSolution | null;
  lower: PlateSolution | null;
  upper: PlateSolution | null;
  maxTotalKg: number;
}

interface SideState {
  sumGrams: number;
  count: number;
  counts: number[];
}

function isBetterSideState(candidate: SideState, current: SideState): boolean {
  if (candidate.count !== current.count) return candidate.count < current.count;

  // Denominations are processed from heavy to light. At equal total pieces,
  // a larger count on the first differing, heavier denomination wins.
  for (let index = 0; index < candidate.counts.length; index += 1) {
    if (candidate.counts[index] !== current.counts[index]) {
      return candidate.counts[index] > current.counts[index];
    }
  }
  return false;
}

function enumerateSides(
  inventory: Array<{ grams: number; capacityPerSide: number }>,
): Map<number, SideState> {
  let states = new Map<number, SideState>();
  states.set(0, {
    sumGrams: 0,
    count: 0,
    counts: inventory.map(() => 0),
  });

  inventory.forEach((plate, index) => {
    const next = new Map<number, SideState>();
    states.forEach((state) => {
      for (let amount = 0; amount <= plate.capacityPerSide; amount += 1) {
        const counts = [...state.counts];
        counts[index] = amount;
        const candidate: SideState = {
          sumGrams: state.sumGrams + amount * plate.grams,
          count: state.count + amount,
          counts,
        };
        const current = next.get(candidate.sumGrams);
        if (!current || isBetterSideState(candidate, current)) {
          next.set(candidate.sumGrams, candidate);
        }
      }
    });
    states = next;
  });

  return states;
}

function toSolution(
  state: SideState,
  inventory: Array<{ grams: number; denominationKg: number }>,
  barGrams: number,
  targetGrams: number,
): PlateSolution {
  const totalGrams = barGrams + state.sumGrams * 2;
  return {
    totalKg: totalGrams / 1000,
    barKg: barGrams / 1000,
    differenceKg: (totalGrams - targetGrams) / 1000,
    platesPerSide: inventory
      .map((plate, index) => ({
        denominationKg: plate.denominationKg,
        countPerSide: state.counts[index],
      }))
      .filter((plate) => plate.countPerSide > 0),
    plateCountPerSide: state.count,
  };
}

export function calculatePlateSolution(input: {
  targetKg: number;
  barKg: number;
  inventory: PlateInventoryItem[];
}): PlateCalculation {
  const targetGrams = weightToGrams(input.targetKg);
  const barGrams = weightToGrams(input.barKg);
  const normalized = new Map<number, number>();

  input.inventory.forEach((item) => {
    const grams = weightToGrams(item.denominationKg);
    if (grams > 0 && Number.isFinite(grams) && Number.isFinite(item.count)) {
      normalized.set(grams, (normalized.get(grams) ?? 0) + Math.max(0, Math.floor(item.count)));
    }
  });

  const inventory = [...normalized.entries()]
    .sort(([a], [b]) => b - a)
    .map(([grams, count]) => ({
      grams,
      denominationKg: grams / 1000,
      capacityPerSide: Math.floor(count / 2),
    }));

  const sideStates = enumerateSides(inventory);
  const reachable = [...sideStates.values()]
    .map((state) => ({
      state,
      totalGrams: barGrams + state.sumGrams * 2,
    }))
    .sort((a, b) => a.totalGrams - b.totalGrams);

  const exactState = sideStates.get(Math.max(0, targetGrams - barGrams) / 2);
  const exact =
    targetGrams >= barGrams && (targetGrams - barGrams) % 2 === 0 && exactState
      ? toSolution(exactState, inventory, barGrams, targetGrams)
      : null;

  let lower: PlateSolution | null = null;
  let upper: PlateSolution | null = null;

  if (!exact) {
    for (const item of reachable) {
      if (item.totalGrams <= targetGrams) {
        lower = toSolution(item.state, inventory, barGrams, targetGrams);
      }
      if (item.totalGrams > targetGrams && !upper) {
        upper = toSolution(item.state, inventory, barGrams, targetGrams);
      }
      if (item.totalGrams > targetGrams) break;
    }
  }

  const maxState = reachable[reachable.length - 1]?.state;

  return {
    targetKg: targetGrams / 1000,
    barKg: barGrams / 1000,
    exact,
    lower,
    upper,
    maxTotalKg: maxState ? (barGrams + maxState.sumGrams * 2) / 1000 : barGrams / 1000,
  };
}
