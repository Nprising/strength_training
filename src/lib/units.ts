import type { Unit } from "../types";

export const LB_PER_KG = 2.2046226218487757;
export const GRAMS_PER_KG = 1000;

export function roundKg(valueKg: number): number {
  return Math.round(valueKg * GRAMS_PER_KG) / GRAMS_PER_KG;
}

export function weightToGrams(valueKg: number): number {
  return Math.round(valueKg * GRAMS_PER_KG);
}

export function displayToKg(value: number, unit: Unit): number {
  return roundKg(unit === "lb" ? value / LB_PER_KG : value);
}

export function kgToDisplay(valueKg: number, unit: Unit): number {
  return unit === "lb" ? valueKg * LB_PER_KG : valueKg;
}

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatWeight(valueKg: number, unit: Unit, digits?: number): string {
  const precision = digits ?? (unit === "lb" ? 3 : 3);
  return `${formatNumber(kgToDisplay(valueKg, unit), precision)} ${unit}`;
}

export function formatInputWeight(valueKg: number, unit: Unit): string {
  // Six decimal lb precision keeps one-gram canonical kg values reversible.
  const precision = unit === "lb" ? 6 : 3;
  return Number(kgToDisplay(valueKg, unit).toFixed(precision)).toString();
}

export function sameWeight(aKg: number, bKg: number): boolean {
  return weightToGrams(aKg) === weightToGrams(bKg);
}

export function compareWeights(aKg: number, bKg: number): number {
  return weightToGrams(aKg) - weightToGrams(bKg);
}

export function unitLabel(unit: Unit): string {
  return unit === "lb" ? "磅" : "千克";
}
