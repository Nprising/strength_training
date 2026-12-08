import type { Unit } from "../types";

export const LB_PER_KG = 2.2046226218487757;
export const WEIGHT_EPSILON_KG = 1e-6;

export function roundKg(value: number): number {
  return Math.round((value + Number.EPSILON) * 1_000_000) / 1_000_000;
}

export function displayToKg(value: number, unit: Unit): number {
  const kg = unit === "kg" ? value : value / LB_PER_KG;
  return roundKg(kg);
}

export function kgToDisplay(valueKg: number, unit: Unit): number {
  return unit === "kg" ? valueKg : valueKg * LB_PER_KG;
}

export function formatWeight(valueKg: number, unit: Unit): string {
  const value = kgToDisplay(valueKg, unit);
  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: unit === "kg" ? 2 : 1,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatWeightWithUnit(valueKg: number, unit: Unit): string {
  return `${formatWeight(valueKg, unit)} ${unit}`;
}

export function weightsEqual(aKg: number, bKg: number): boolean {
  return Math.abs(aKg - bKg) <= WEIGHT_EPSILON_KG;
}

export function formatSignedWeight(valueKg: number, unit: Unit): string {
  const sign = valueKg > 0 ? "+" : valueKg < 0 ? "−" : "";
  return `${sign}${formatWeight(Math.abs(valueKg), unit)} ${unit}`;
}

export function displayInputValue(valueKg: number, unit: Unit): string {
  const value = kgToDisplay(valueKg, unit);
  return String(Number(value.toFixed(unit === "kg" ? 3 : 2)));
}
