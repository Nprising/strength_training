import { useState } from "react";
import type {
  DraftSet,
  Exercise,
  TemplateSet,
  Unit,
  WorkoutDraft,
  WorkoutSet,
} from "../types";
import { makeId } from "../types";
import { localDateISO } from "../lib/date";
import { displayToKg, formatInputWeight, formatWeight } from "../lib/units";

export function makeDraftSet(
  set?: Partial<TemplateSet>,
  unit: Unit = "kg",
): DraftSet {
  return {
    id: makeId("set"),
    reps: String(set?.reps ?? 5),
    weight:
      set?.weightKg === undefined
        ? ""
        : formatInputWeight(set.weightKg, unit),
    rpe: set?.rpe === undefined ? "" : String(set.rpe),
  };
}

export function createDraft(exerciseId: string, unit: Unit = "kg"): WorkoutDraft {
  return {
    id: makeId("draft"),
    exerciseId,
    date: localDateISO(),
    sets: [makeDraftSet(undefined, unit)],
  };
}

interface WorkoutFormProps {
  unit: Unit;
  exercises: Exercise[];
  draft: WorkoutDraft;
  onDraftChange: (draft: WorkoutDraft) => void;
  onSave: (sets: WorkoutSet[]) => void;
  onCreateTemplate: (name: string, sets: TemplateSet[]) => void;
}

interface ParsedSet {
  reps: number;
  weightKg: number;
  rpe?: number;
}

function parseDraftSets(draft: WorkoutDraft, unit: Unit): {
  sets: ParsedSet[];
  error: string | null;
} {
  const parsed: ParsedSet[] = [];
  for (let index = 0; index < draft.sets.length; index += 1) {
    const set = draft.sets[index];
    const reps = Number(set.reps);
    const displayWeight = Number(set.weight);
    const rpe = set.rpe.trim() ? Number(set.rpe) : undefined;
    if (!Number.isInteger(reps) || reps <= 0) {
      return { sets: [], error: `第 ${index + 1} 组的次数必须大于 0。` };
    }
    if (!Number.isFinite(displayWeight) || displayWeight < 0 || !set.weight.trim()) {
      return { sets: [], error: `第 ${index + 1} 组的重量必须大于或等于 0。` };
    }
    if (rpe !== undefined && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10)) {
      return { sets: [], error: `第 ${index + 1} 组的 RPE 必须在 1 到 10 之间。` };
    }
    parsed.push({
      reps,
      weightKg: displayToKg(displayWeight, unit),
      ...(rpe === undefined ? {} : { rpe }),
    });
  }
  return { sets: parsed, error: null };
}

export function WorkoutForm({
  unit,
  exercises,
  draft,
  onDraftChange,
  onSave,
  onCreateTemplate,
}: WorkoutFormProps) {
  const [templateName, setTemplateName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const updateSet = (setId: string, patch: Partial<DraftSet>) => {
    onDraftChange({
      ...draft,
      sets: draft.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
    });
  };

  const addSet = () => {
    const last = draft.sets[draft.sets.length - 1];
    onDraftChange({
      ...draft,
      sets: [
        ...draft.sets,
        {
          id: makeId("set"),
          reps: last?.reps ?? "5",
          weight: last?.weight ?? "",
          rpe: "",
        },
      ],
    });
  };

  const removeSet = (setId: string) => {
    if (draft.sets.length === 1) return;
    onDraftChange({ ...draft, sets: draft.sets.filter((set) => set.id !== setId) });
  };

  const submitWorkout = () => {
    const parsed = parseDraftSets(draft, unit);
    if (!draft.exerciseId) {
      setError("请选择一个动作。");
      return;
    }
    if (!draft.date) {
      setError("请选择训练日期。");
      return;
    }
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    setError(null);
    onSave(
      parsed.sets.map((set) => ({
        id: makeId("set"),
        reps: set.reps,
        weightKg: set.weightKg,
        ...(set.rpe === undefined ? {} : { rpe: set.rpe }),
      })),
    );
  };

  const saveTemplate = () => {
    const parsed = parseDraftSets(draft, unit);
    if (!templateName.trim()) {
      setTemplateError("请给模板起一个名字。");
      return;
    }
    if (parsed.error) {
      setTemplateError(parsed.error);
      return;
    }
    setTemplateError(null);
    onCreateTemplate(
      templateName.trim(),
      parsed.sets.map((set) => ({
        reps: set.reps,
        weightKg: set.weightKg,
        ...(set.rpe === undefined ? {} : { rpe: set.rpe }),
      })),
    );
    setTemplateName("");
  };

  const exercise = exercises.find((item) => item.id === draft.exerciseId);
  const totalReps = draft.sets.reduce((sum, set) => sum + (Number(set.reps) || 0), 0);
  const estimatedVolume = draft.sets.reduce(
    (sum, set) =>
      sum + (Number(set.reps) || 0) * displayToKg(Number(set.weight) || 0, unit),
    0,
  );

  return (
    <section className="panel workout-card" id="log">
      <div className="section-heading">
        <div>
          <span className="eyebrow">TODAY'S WORK</span>
          <h2>记录训练</h2>
          <p>一组一行，重量统一存为千克。</p>
        </div>
        <span className="draft-badge">草稿自动保留在当前页面</span>
      </div>

      <div className="workout-meta">
        <label className="field">
          <span>动作</span>
          <select
            aria-label="选择训练动作"
            onChange={(event) =>
              onDraftChange({ ...draft, exerciseId: event.target.value })
            }
            value={draft.exerciseId}
          >
            {exercises.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>日期</span>
          <input
            aria-label="训练日期"
            max={localDateISO()}
            onChange={(event) => onDraftChange({ ...draft, date: event.target.value })}
            type="date"
            value={draft.date}
          />
        </label>
      </div>

      <div className="set-table">
        <div className="set-table-head" aria-hidden="true">
          <span>组</span>
          <span>次数</span>
          <span>重量 ({unit})</span>
          <span>RPE</span>
          <span />
        </div>
        {draft.sets.map((set, index) => (
          <div className="set-row" key={set.id}>
            <span className="set-number">{String(index + 1).padStart(2, "0")}</span>
            <label>
              <span className="mobile-field-label">次数</span>
              <input
                aria-label={`第 ${index + 1} 组次数`}
                inputMode="numeric"
                min="1"
                onChange={(event) => updateSet(set.id, { reps: event.target.value })}
                step="1"
                type="number"
                value={set.reps}
              />
            </label>
            <label>
              <span className="mobile-field-label">重量</span>
              <input
                aria-label={`第 ${index + 1} 组重量`}
                inputMode="decimal"
                min="0"
                onChange={(event) => updateSet(set.id, { weight: event.target.value })}
                placeholder="0"
                step="0.001"
                type="number"
                value={set.weight}
              />
            </label>
            <label>
              <span className="mobile-field-label">RPE</span>
              <input
                aria-label={`第 ${index + 1} 组 RPE`}
                inputMode="decimal"
                max="10"
                min="1"
                onChange={(event) => updateSet(set.id, { rpe: event.target.value })}
                placeholder="—"
                step="0.5"
                type="number"
                value={set.rpe}
              />
            </label>
            <button
              aria-label={`删除第 ${index + 1} 组`}
              className="icon-button remove-set"
              disabled={draft.sets.length === 1}
              onClick={() => removeSet(set.id)}
              type="button"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="set-summary">
        <button className="text-button add-set" onClick={addSet} type="button">
          <span>＋</span> 添加一组
        </button>
        <span>{draft.sets.length} 组 · {totalReps} 次 · 预计训练量 {formatWeight(estimatedVolume, unit, 3)}</span>
      </div>

      {error && <p className="inline-alert" role="alert">{error}</p>}

      <div className="workout-actions">
        <button className="button dark large" onClick={submitWorkout} type="button">
          完成并保存训练
          <span aria-hidden="true">↗</span>
        </button>
        {exercise?.equipment === "barbell" && (
          <a className="button ghost" href="#calculator">打开配重器</a>
        )}
      </div>

      <div className="template-save">
        <div>
          <strong>把本次结构存为模板</strong>
          <span>下次可从模板直接开练</span>
        </div>
        <input
          aria-label="模板名称"
          onChange={(event) => setTemplateName(event.target.value)}
          placeholder={`${exercise?.name ?? "训练"} · 5×5`}
          value={templateName}
        />
        <button className="button ghost small" onClick={saveTemplate} type="button">
          保存模板
        </button>
      </div>
      {templateError && <p className="inline-alert" role="alert">{templateError}</p>}
    </section>
  );
}
