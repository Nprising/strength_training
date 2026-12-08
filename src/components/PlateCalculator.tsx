import { useEffect, useRef, useState } from "react";
import type { PlateInventoryItem, Unit } from "../types";
import {
  calculatePlateSolution,
  type PlateSolution,
} from "../lib/plates";
import {
  displayToKg,
  formatNumber,
  formatWeight,
  kgToDisplay,
  weightToGrams,
} from "../lib/units";

interface PlateCalculatorProps {
  unit: Unit;
  inventory: PlateInventoryItem[];
  onInventoryChange: (inventory: PlateInventoryItem[]) => void;
}

function SolutionCard({
  solution,
  targetKg,
  unit,
  tone,
}: {
  solution: PlateSolution;
  targetKg: number;
  unit: Unit;
  tone: "exact" | "lower" | "upper";
}) {
  const differenceGrams = weightToGrams(solution.differenceKg);
  const targetGrams = weightToGrams(targetKg);
  const actualGrams = weightToGrams(solution.totalKg);
  const differenceLabel =
    differenceGrams === 0
      ? "精确命中"
      : targetGrams > actualGrams
        ? `低于目标 ${formatWeight(Math.abs(solution.differenceKg), unit, 3)}`
        : `高于目标 ${formatWeight(solution.differenceKg, unit, 3)}`;

  return (
    <article className={`solution-card ${tone}`}>
      <div className="solution-status">
        <span>{tone === "exact" ? "EXACT" : tone === "lower" ? "最近下方" : "最近上方"}</span>
        <strong>{differenceLabel}</strong>
      </div>
      <div className="solution-total">
        <span>实际总重</span>
        <strong>{formatWeight(solution.totalKg, unit, 3)}</strong>
      </div>
      <p className="solution-subline">
        杆重 {formatWeight(solution.barKg, unit, 3)} · 每侧{" "}
        {solution.plateCountPerSide} 片
      </p>
      <div className="plate-stack" aria-label="每侧铃片方案">
        {solution.platesPerSide.length === 0 ? (
          <span className="empty-plates">空杆</span>
        ) : (
          solution.platesPerSide.map((plate) => (
            <span className="plate-chip" key={plate.denominationKg}>
              <b>{plate.countPerSide}×</b>
              {formatNumber(kgToDisplay(plate.denominationKg, unit), 3)}
              {unit}
            </span>
          ))
        )}
      </div>
      <div className="symmetry-note">
        <span aria-hidden="true">↔</span> 左右各相同
      </div>
    </article>
  );
}

export function PlateCalculator({
  unit,
  inventory,
  onInventoryChange,
}: PlateCalculatorProps) {
  const [targetText, setTargetText] = useState("100");
  const [barKg, setBarKg] = useState(20);
  const [submitted, setSubmitted] = useState(false);
  const previousUnitRef = useRef<Unit>(unit);

  useEffect(() => {
    if (previousUnitRef.current === unit) return;
    const numeric = Number(targetText);
    if (targetText.trim() && Number.isFinite(numeric)) {
      const kg = displayToKg(numeric, previousUnitRef.current);
      setTargetText(String(Number(kgToDisplay(kg, unit).toFixed(6))));
    }
    previousUnitRef.current = unit;
    setSubmitted(false);
  }, [targetText, unit]);

  const numericTarget = Number(targetText);
  const targetKg =
    Number.isFinite(numericTarget) && numericTarget > 0
      ? displayToKg(numericTarget, unit)
      : null;
  const calculation = targetKg === null ? null : calculatePlateSolution({
    targetKg,
    barKg,
    inventory,
  });

  const updateCount = (index: number, count: number) => {
    onInventoryChange(
      inventory.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, count: Math.max(0, Math.floor(Number.isFinite(count) ? count : 0)) }
          : item,
      ),
    );
    setSubmitted(false);
  };

  const totalPieces = inventory.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className="panel calculator-card" id="calculator">
      <div className="section-heading calculator-heading">
        <div>
          <span className="eyebrow">LOADOUT / 对称优先</span>
          <h2>杠铃配重计算器</h2>
          <p>有限库存内检索全部可行组合；片数最少，再按重片优先确定唯一解。</p>
        </div>
        <div className="inventory-summary">
          <strong>{totalPieces}</strong>
          <span>片库存</span>
        </div>
      </div>

      <div className="calculator-inputs">
        <label className="field target-field">
          <span>目标总重</span>
          <div className="input-with-unit">
            <input
              aria-label="目标总重"
              inputMode="decimal"
              min="0"
              onChange={(event) => {
                setTargetText(event.target.value);
                setSubmitted(false);
              }}
              step="0.001"
              type="number"
              value={targetText}
            />
            <b>{unit}</b>
          </div>
          <small>目标值不会被自动修改</small>
        </label>

        <fieldset className="field bar-field">
          <legend>杆重</legend>
          {[20, 15].map((value) => (
            <label className={barKg === value ? "choice active" : "choice"} key={value}>
              <input
                checked={barKg === value}
                name="bar-weight"
                onChange={() => {
                  setBarKg(value);
                  setSubmitted(false);
                }}
                type="radio"
              />
              <span>{value} kg</span>
              <small>{formatNumber(kgToDisplay(value, unit), 3)} {unit}</small>
            </label>
          ))}
        </fieldset>
      </div>

      <div className="inventory-block">
        <div className="inventory-title">
          <h3>可用铃片清单</h3>
          <span>数量为左右总库存；每侧最多取 floor(数量 / 2)</span>
        </div>
        <div className="inventory-grid">
          {inventory.map((item, index) => (
            <label className="inventory-item" key={item.denominationKg}>
              <span className="plate-denomination">
                {formatNumber(kgToDisplay(item.denominationKg, unit), 3)}
                <small>{unit}</small>
              </span>
              <input
                aria-label={`${item.denominationKg} 千克铃片数量`}
                inputMode="numeric"
                min="0"
                onChange={(event) => updateCount(index, Number(event.target.value))}
                step="1"
                type="number"
                value={item.count}
              />
              <span>片</span>
            </label>
          ))}
        </div>
      </div>

      <button
        className="button primary calculate-button"
        disabled={targetKg === null}
        onClick={() => setSubmitted(true)}
        type="button"
      >
        计算对称方案
        <span aria-hidden="true">→</span>
      </button>

      {targetKg === null && (
        <p className="inline-alert" role="alert">目标总重必须是大于 0 的数值。</p>
      )}

      {submitted && calculation && targetKg !== null && (
        <div className="calculator-results" aria-live="polite">
          {calculation.exact ? (
            <>
              <div className="result-banner success">
                <span>目标可达</span>
                <strong>已找到唯一最优精确解</strong>
              </div>
              <div className="solution-grid single">
                <SolutionCard
                  solution={calculation.exact}
                  targetKg={targetKg}
                  tone="exact"
                  unit={unit}
                />
              </div>
            </>
          ) : (
            <>
              <div className="result-banner warning">
                <span>目标不可达</span>
                <strong>库存最大可达 {formatWeight(calculation.maxTotalKg, unit, 3)}，差额已明确标示</strong>
              </div>
              <div className="solution-grid">
                {calculation.lower && (
                  <SolutionCard
                    solution={calculation.lower}
                    targetKg={targetKg}
                    tone="lower"
                    unit={unit}
                  />
                )}
                {calculation.upper && (
                  <SolutionCard
                    solution={calculation.upper}
                    targetKg={targetKg}
                    tone="upper"
                    unit={unit}
                  />
                )}
                {!calculation.lower && !calculation.upper && (
                  <p className="inline-alert">当前杆重和库存没有可展示的方案。</p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
