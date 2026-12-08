import { useMemo, useState } from "react";
import type { PlateStock, Unit } from "../types";
import { calculatePlates, type PlateSolution } from "../domain/plates";
import {
  displayInputValue,
  displayToKg,
  formatSignedWeight,
  formatWeight,
} from "../domain/units";
import { PlusIcon, TrashIcon } from "./Icons";

interface PlateCalculatorProps {
  unit: Unit;
  barWeightKg: number;
  inventory: PlateStock[];
  onBarChange: (kg: number) => void;
  onInventoryChange: (inventory: PlateStock[]) => void;
}

export function PlateCalculator({
  unit,
  barWeightKg,
  inventory,
  onBarChange,
  onInventoryChange,
}: PlateCalculatorProps) {
  const [targetText, setTargetText] = useState("100");
  const [newWeightText, setNewWeightText] = useState("");
  const [newCountText, setNewCountText] = useState("2");
  const targetDisplay = Number(targetText);
  const targetKg = Number.isFinite(targetDisplay)
    ? displayToKg(targetDisplay, unit)
    : Number.NaN;
  const result = useMemo(
    () => calculatePlates(targetKg, barWeightKg, inventory),
    [barWeightKg, inventory, targetKg],
  );

  const updateStock = (index: number, count: number) => {
    onInventoryChange(
      inventory.map((plate, plateIndex) =>
        plateIndex === index ? { ...plate, count: Math.max(0, Math.floor(count || 0)) } : plate,
      ),
    );
  };

  const addDenomination = () => {
    const displayWeight = Number(newWeightText);
    const count = Math.floor(Number(newCountText));
    if (!Number.isFinite(displayWeight) || displayWeight <= 0 || !Number.isFinite(count) || count < 0) {
      return;
    }
    const weightKg = displayToKg(displayWeight, unit);
    const existing = inventory.findIndex((plate) => plate.weightKg === weightKg);
    if (existing >= 0) {
      updateStock(existing, inventory[existing].count + count);
    } else {
      onInventoryChange(
        [...inventory, { weightKg, count }].sort((a, b) => b.weightKg - a.weightKg),
      );
    }
    setNewWeightText("");
  };

  return (
    <div className="calculator-layout">
      <section className="panel calculator-controls">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">LOADOUT / 对称装片</p>
            <h2>输入目标，算出每侧</h2>
          </div>
          <span className="status-chip">精确解优先</span>
        </div>

        <div className="calculator-target">
          <label className="field">
            <span>目标总重</span>
            <div className="large-input-wrap">
              <input
                aria-label="配重目标总重"
                min="0"
                onChange={(event) => setTargetText(event.target.value)}
                step={unit === "kg" ? "0.25" : "0.5"}
                type="number"
                value={targetText}
              />
              <b>{unit}</b>
            </div>
          </label>
          <div className="bar-choice">
            <span>杆重</span>
            <div className="segmented">
              {[20, 15].map((barKg) => (
                <button
                  className={barWeightKg === barKg ? "active" : ""}
                  key={barKg}
                  onClick={() => onBarChange(barKg)}
                  type="button"
                >
                  {barKg} kg
                </button>
              ))}
            </div>
            <small>当前 {formatWeight(barWeightKg, unit)} {unit}</small>
          </div>
        </div>

        <div className="inventory-heading">
          <div>
            <h3>可用铃片清单</h3>
            <p>数量为两馆总库存，左右必须成对消耗。</p>
          </div>
        </div>
        <div className="inventory-grid">
          {inventory.map((plate, index) => (
            <div className="inventory-item" key={plate.weightKg}>
              <span className="plate-value">
                <i style={{ "--plate-size": `${Math.max(styleSize(plate.weightKg), 34)}px` } as React.CSSProperties} />
                {formatWeight(plate.weightKg, unit)} <small>{unit}</small>
              </span>
              <label>
                <span>库存</span>
                <input
                  aria-label={`${formatWeight(plate.weightKg, unit)} ${unit} 铃片库存数`}
                  min="0"
                  onChange={(event) => updateStock(index, Number(event.target.value))}
                  type="number"
                  value={plate.count}
                />
              </label>
              <button
                aria-label={`删除 ${formatWeight(plate.weightKg, unit)} ${unit} 面额`}
                className="row-delete"
                onClick={() =>
                  onInventoryChange(inventory.filter((_, plateIndex) => plateIndex !== index))
                }
                type="button"
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="add-plate-row">
          <label className="field">
            <span>新增面额</span>
            <div className="inline-unit">
              <input
                aria-label="新增铃片面额"
                onChange={(event) => setNewWeightText(event.target.value)}
                placeholder={unit === "kg" ? "例如 1.25" : "例如 2.5"}
                step={unit === "kg" ? "0.25" : "0.5"}
                type="number"
                value={newWeightText}
              />
              <b>{unit}</b>
            </div>
          </label>
          <label className="field compact-field">
            <span>库存数</span>
            <input
              aria-label="新增铃片库存数"
              min="0"
              onChange={(event) => setNewCountText(event.target.value)}
              type="number"
              value={newCountText}
            />
          </label>
          <button className="button button-secondary" onClick={addDenomination} type="button">
            <PlusIcon size={16} /> 添加
          </button>
        </div>
      </section>

      <section className={`panel result-panel result-${result.status}`} aria-live="polite">
        <p className="eyebrow">CALCULATED / 装片结果</p>
        {result.status === "invalid" ? (
          <div className="result-invalid">
            <strong>无法计算</strong>
            <p>{result.reason}</p>
          </div>
        ) : result.status === "exact" && result.exact ? (
          <ExactResult
            solution={result.exact}
            targetKg={targetKg}
            unit={unit}
            barWeightKg={barWeightKg}
          />
        ) : (
          <UnreachableResult result={result} targetKg={targetKg} unit={unit} />
        )}
      </section>
    </div>
  );
}

function ExactResult({
  solution,
  targetKg,
  unit,
  barWeightKg,
}: {
  solution: PlateSolution;
  targetKg: number;
  unit: Unit;
  barWeightKg: number;
}) {
  return (
    <>
      <div className="result-headline">
        <div>
          <span className="result-kicker success">精确可达</span>
          <h2>{formatWeight(solution.totalKg, unit)} <small>{unit}</small></h2>
          <p>目标 {formatWeight(targetKg, unit)} {unit} · 零差额</p>
        </div>
        <span className="result-count">{solution.plateCountPerSide}<small>片 / 侧</small></span>
      </div>
      <BarbellVisualization solution={solution} unit={unit} />
      <div className="load-summary">
        <div>
          <span>杆重</span>
          <strong>{formatWeight(barWeightKg, unit)} {unit}</strong>
        </div>
        <div>
          <span>每侧铃片</span>
          <strong>{formatWeight(solution.sideKg, unit)} {unit}</strong>
        </div>
      </div>
      <div className="plate-breakdown">
        {solution.plates.length === 0 ? (
          <p>空杆即可达到目标。</p>
        ) : (
          solution.plates.map((plate) => (
            <span key={plate.weightKg}>
              <b>{formatWeight(plate.weightKg, unit)}</b> {unit} × {plate.count}
            </span>
          ))
        )}
      </div>
      <p className="deterministic-note">方案按「每侧片数最少 → 同片数时更重面额优先」选定。</p>
    </>
  );
}

function UnreachableResult({
  result,
  targetKg,
  unit,
}: {
  result: ReturnType<typeof calculatePlates>;
  targetKg: number;
  unit: Unit;
}) {
  return (
    <>
      <div className="result-headline unreachable-headline">
        <div>
          <span className="result-kicker warning">无法精确达到</span>
          <h2>{formatWeight(targetKg, unit)} <small>{unit}</small></h2>
          <p>{result.reason}</p>
        </div>
      </div>
      <div className="neighbor-results">
        <NeighborCard title="最近下方" solution={result.below} unit={unit} tone="below" />
        <NeighborCard title="最近上方" solution={result.above} unit={unit} tone="above" />
      </div>
      <p className="deterministic-note">目标重量保持原值不变；请自行决定采用上方或下方方案。</p>
    </>
  );
}

function NeighborCard({
  title,
  solution,
  unit,
  tone,
}: {
  title: string;
  solution?: PlateSolution;
  unit: Unit;
  tone: "below" | "above";
}) {
  if (!solution) {
    return (
      <div className={`neighbor-card ${tone}`}>
        <span>{title}</span>
        <strong>无可行方案</strong>
        <p>当前库存内没有这一侧解。</p>
      </div>
    );
  }
  return (
    <div className={`neighbor-card ${tone}`}>
      <span>{title}</span>
      <strong>{formatWeight(solution.totalKg, unit)} <small>{unit}</small></strong>
      <p>{formatSignedWeight(solution.differenceKg, unit)}</p>
      <div className="mini-load">
        {solution.plates.map((plate) => (
          <i key={plate.weightKg}>{formatWeight(plate.weightKg, unit)}×{plate.count}</i>
        ))}
        {solution.plates.length === 0 && <i>空杆</i>}
      </div>
    </div>
  );
}

function BarbellVisualization({
  solution,
  unit,
}: {
  solution: PlateSolution;
  unit: Unit;
}) {
  const plateItems = solution.plates.flatMap((plate) =>
    Array.from({ length: plate.count }, (_, index) => ({
      weightKg: plate.weightKg,
      key: `${plate.weightKg}-${index}`,
    })),
  );
  const renderPlates = (side: "left" | "right") => (
    <div className={`barbell-plates ${side}`}>
      {(side === "left" ? plateItems.slice().reverse() : plateItems).map((plate) => (
        <i
          className="plate-disc"
          key={`${side}-${plate.key}`}
          style={{ "--plate-size": `${Math.max(styleSize(plate.weightKg), 38)}px` } as React.CSSProperties}
          title={`${formatWeight(plate.weightKg, unit)} ${unit}`}
        >
          <span>{formatWeight(plate.weightKg, unit)}</span>
        </i>
      ))}
    </div>
  );

  return (
    <div className="barbell-stage" aria-label="左右对称装片示意">
      <span className="bar-end" />
      {renderPlates("left")}
      <span className="bar-shaft" />
      {renderPlates("right")}
      <span className="bar-end" />
    </div>
  );
}

function styleSize(weightKg: number): number {
  return 32 + Math.min(44, weightKg * 1.6);
}
