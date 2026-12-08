import { useState } from "react";
import type { Exercise, Unit, WorkoutSession } from "../types";
import { displayInputValue, displayToKg } from "../domain/units";
import { makeId } from "../domain/id";
import { PlusIcon, TrashIcon } from "./Icons";

interface SessionEditorProps {
  session: WorkoutSession;
  exercises: Exercise[];
  unit: Unit;
  today: string;
  onChange: (session: WorkoutSession) => void;
  onSave: () => void;
  onDiscard: () => void;
  onSaveTemplate: (name: string) => void;
}

export function SessionEditor({
  session,
  exercises,
  unit,
  today,
  onChange,
  onSave,
  onDiscard,
  onSaveTemplate,
}: SessionEditorProps) {
  const [exerciseToAdd, setExerciseToAdd] = useState(exercises[0]?.id ?? "");
  const [templateName, setTemplateName] = useState("");
  const exerciseCount = session.exercises.length;
  const setCount = session.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  const hasContent = exerciseCount > 0 && setCount > 0;

  const updateExercise = (exerciseIndex: number, updater: (current: WorkoutSession["exercises"][number]) => WorkoutSession["exercises"][number]) => {
    const nextExercises = session.exercises.map((exercise, index) =>
      index === exerciseIndex ? updater(exercise) : exercise,
    );
    onChange({ ...session, exercises: nextExercises });
  };

  const addExercise = () => {
    const exercise = exercises.find((item) => item.id === exerciseToAdd);
    if (!exercise) return;
    onChange({
      ...session,
      exercises: [
        ...session.exercises,
        {
          id: makeId("workout-exercise"),
          exerciseId: exercise.id,
          sets: [{ id: makeId("set"), reps: 5, weightKg: 0 }],
        },
      ],
    });
  };

  const getExercise = (exerciseId: string) =>
    exercises.find((exercise) => exercise.id === exerciseId);

  return (
    <section className="panel editor-panel" aria-labelledby="editor-title">
      <div className="panel-heading editor-heading">
        <div>
          <p className="eyebrow">SESSION / 本次训练</p>
          <h2 id="editor-title">{exerciseCount > 0 ? "记录每一组" : "建立今天的训练"}</h2>
        </div>
        <div className="session-mini-metrics">
          <span><strong>{exerciseCount}</strong> 动作</span>
          <span><strong>{setCount}</strong> 组</span>
        </div>
      </div>

      <div className="session-meta-grid">
        <label className="field">
          <span>训练名称</span>
          <input
            aria-label="训练名称"
            onChange={(event) => onChange({ ...session, title: event.target.value })}
            value={session.title}
          />
        </label>
        <label className="field">
          <span>训练日期</span>
          <input
            aria-label="训练日期"
            max={today}
            onChange={(event) => onChange({ ...session, date: event.target.value })}
            type="date"
            value={session.date}
          />
        </label>
      </div>

      <div className="add-exercise-row">
        <label className="field field-grow">
          <span>选择动作</span>
          <select
            aria-label="选择要添加的动作"
            onChange={(event) => setExerciseToAdd(event.target.value)}
            value={exerciseToAdd}
          >
            {exercises.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.name} · {equipmentLabel(exercise.equipment)}
              </option>
            ))}
          </select>
        </label>
        <button className="button button-dark" onClick={addExercise} type="button">
          <PlusIcon size={17} /> 添加动作
        </button>
      </div>

      {session.exercises.length === 0 ? (
        <div className="editor-empty">
          <div className="barbell-illustration">
            <span /><span /><i /><span /><span />
          </div>
          <strong>从上方选择一个动作</strong>
          <p>添加动作、填写次数与重量。保存后会进入历史、PR 与趋势。</p>
        </div>
      ) : (
        <div className="exercise-stack">
          {session.exercises.map((exerciseEntry, exerciseIndex) => {
            const exercise = getExercise(exerciseEntry.exerciseId);
            return (
              <article className="exercise-block" key={exerciseEntry.id}>
                <header>
                  <div>
                    <span className="equipment-chip">{exercise ? equipmentLabel(exercise.equipment) : "未知动作"}</span>
                    <h3>{exercise?.name ?? "未知动作"}</h3>
                  </div>
                  <button
                    aria-label={`移除 ${exercise?.name ?? "动作"}`}
                    className="icon-button"
                    onClick={() =>
                      onChange({
                        ...session,
                        exercises: session.exercises.filter((_, index) => index !== exerciseIndex),
                      })
                    }
                    type="button"
                  >
                    <TrashIcon size={17} />
                  </button>
                </header>

                <div className="set-table" role="table" aria-label={`${exercise?.name ?? "动作"}训练组`}>
                  <div className="set-row set-header" role="row">
                    <span>组</span><span>次数</span><span>重量 ({unit})</span><span>RPE</span><span />
                  </div>
                  {exerciseEntry.sets.map((set, setIndex) => (
                    <div className="set-row" key={set.id} role="row">
                      <span className="set-number">{setIndex + 1}</span>
                      <input
                        aria-label={`${exercise?.name} 第 ${setIndex + 1} 组次数`}
                        min="1"
                        onChange={(event) =>
                          updateExercise(exerciseIndex, (current) => ({
                            ...current,
                            sets: current.sets.map((item) =>
                              item.id === set.id
                                ? { ...item, reps: Number(event.target.value) }
                                : item,
                            ),
                          }))
                        }
                        type="number"
                        value={set.reps}
                      />
                      <WeightInput
                        ariaLabel={`${exercise?.name} 第 ${setIndex + 1} 组重量`}
                        onChange={(weightKg) =>
                          updateExercise(exerciseIndex, (current) => ({
                            ...current,
                            sets: current.sets.map((item) =>
                              item.id === set.id ? { ...item, weightKg } : item,
                            ),
                          }))
                        }
                        unit={unit}
                        valueKg={set.weightKg}
                      />
                      <input
                        aria-label={`${exercise?.name} 第 ${setIndex + 1} 组 RPE`}
                        max="10"
                        min="1"
                        onChange={(event) =>
                          updateExercise(exerciseIndex, (current) => ({
                            ...current,
                            sets: current.sets.map((item) =>
                              item.id === set.id
                                ? {
                                    ...item,
                                    rpe:
                                      event.target.value === ""
                                        ? undefined
                                        : Number(event.target.value),
                                  }
                                : item,
                            ),
                          }))
                        }
                        placeholder="可选"
                        step="0.5"
                        type="number"
                        value={set.rpe ?? ""}
                      />
                      <button
                        aria-label={`删除第 ${setIndex + 1} 组`}
                        className="row-delete"
                        disabled={exerciseEntry.sets.length === 1}
                        onClick={() =>
                          updateExercise(exerciseIndex, (current) => ({
                            ...current,
                            sets: current.sets.filter((item) => item.id !== set.id),
                          }))
                        }
                        type="button"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="text-button"
                  onClick={() =>
                    updateExercise(exerciseIndex, (current) => {
                      const last = current.sets[current.sets.length - 1];
                      return {
                        ...current,
                        sets: [
                          ...current.sets,
                          {
                            id: makeId("set"),
                            reps: last?.reps ?? 5,
                            weightKg: last?.weightKg ?? 0,
                            rpe: undefined,
                          },
                        ],
                      };
                    })
                  }
                  type="button"
                >
                  <PlusIcon size={15} /> 添加一组
                </button>
              </article>
            );
          })}
        </div>
      )}

      <div className="template-save-row">
        <label className="field field-grow">
          <span>保存为模板</span>
          <input
            aria-label="模板名称"
            onChange={(event) => setTemplateName(event.target.value)}
            placeholder="例如：周二上肢 A"
            value={templateName}
          />
        </label>
        <button
          className="button button-secondary"
          disabled={!hasContent || templateName.trim() === ""}
          onClick={() => {
            onSaveTemplate(templateName.trim());
            setTemplateName("");
          }}
          type="button"
        >
          存为模板
        </button>
      </div>

      <div className="editor-actions">
        <button className="button button-ghost" onClick={onDiscard} type="button">清空编辑</button>
        <button className="button button-accent" disabled={!hasContent} onClick={onSave} type="button">
          保存本次训练
        </button>
      </div>
    </section>
  );
}

function WeightInput({
  valueKg,
  unit,
  onChange,
  ariaLabel,
}: {
  valueKg: number;
  unit: Unit;
  onChange: (kg: number) => void;
  ariaLabel: string;
}) {
  const [text, setText] = useState(() => displayInputValue(valueKg, unit));
  const [lastValue, setLastValue] = useState(valueKg);
  const [lastUnit, setLastUnit] = useState(unit);

  if (valueKg !== lastValue || unit !== lastUnit) {
    setLastValue(valueKg);
    setLastUnit(unit);
    setText(displayInputValue(valueKg, unit));
  }

  return (
    <input
      aria-label={ariaLabel}
      min="0"
      onChange={(event) => {
        setText(event.target.value);
        const parsed = Number(event.target.value);
        onChange(
          event.target.value === "" || !Number.isFinite(parsed)
            ? 0
            : displayToKg(parsed, unit),
        );
      }}
      step={unit === "kg" ? "0.25" : "0.5"}
      type="number"
      value={text}
    />
  );
}

export function equipmentLabel(equipment: Exercise["equipment"]): string {
  return {
    barbell: "杠铃",
    dumbbell: "哑铃",
    machine: "固定器械",
    bodyweight: "自重",
  }[equipment];
}
