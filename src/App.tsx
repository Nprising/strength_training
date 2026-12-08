import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppData,
  EquipmentType,
  TemplateSet,
  Unit,
  WorkoutDraft,
  WorkoutSet,
  WorkoutTemplate,
} from "./types";
import { createInitialData, makeId } from "./types";
import { loadStoredData, saveStoredData } from "./lib/dataIO";
import { localDateISO, shortDate } from "./lib/date";
import {
  getCurrentPrs,
  getExerciseHistory,
  getWeeklyVolume,
} from "./lib/prs";
import {
  formatInputWeight,
  formatNumber,
  formatWeight,
} from "./lib/units";
import { RestTimer } from "./components/RestTimer";
import { PlateCalculator } from "./components/PlateCalculator";
import { ExerciseLineChart, VolumeBarChart } from "./components/ActivityCharts";
import {
  WorkoutForm,
  createDraft,
  makeDraftSet,
} from "./components/WorkoutForm";
import {
  DataPanel,
  ExerciseLibrary,
  TemplateLibrary,
} from "./components/Panels";

interface ToastState {
  id: number;
  message: string;
  tone: "success" | "info";
}

export default function App() {
  const [initialLoad] = useState(() => loadStoredData());
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [draft, setDraft] = useState<WorkoutDraft>(() =>
    createDraft(initialLoad.data.exercises[0]?.id ?? "", initialLoad.data.unit),
  );
  const [focusExerciseId, setFocusExerciseId] = useState(
    initialLoad.data.exercises[0]?.id ?? "",
  );
  const [restDuration, setRestDuration] = useState(90);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const initialErrorShownRef = useRef(false);

  const notify = useCallback((message: string, tone: ToastState["tone"] = "success") => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    saveStoredData(data);
  }, [data]);

  useEffect(() => {
    if (!initialErrorShownRef.current && initialLoad.errors.length > 0) {
      initialErrorShownRef.current = true;
      notify(`本地数据校验失败，已载入默认数据：${initialLoad.errors[0]}`, "info");
    }
  }, [initialLoad.errors, notify]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (
      data.exercises.length > 0 &&
      !data.exercises.some((exercise) => exercise.id === focusExerciseId)
    ) {
      const nextId = data.exercises[0].id;
      setFocusExerciseId(nextId);
      setDraft(createDraft(nextId, data.unit));
    }
  }, [data.exercises, data.unit, focusExerciseId]);

  const selectedExercise =
    data.exercises.find((exercise) => exercise.id === focusExerciseId) ??
    data.exercises[0];
  const selectedHistory = useMemo(
    () => getExerciseHistory(selectedExercise?.id ?? "", data.workouts),
    [data.workouts, selectedExercise?.id],
  );
  const currentPrs = useMemo(() => getCurrentPrs(selectedHistory), [selectedHistory]);
  const weeklyVolume = useMemo(() => getWeeklyVolume(data.workouts, 8), [data.workouts]);
  const currentWeekVolume = weeklyVolume[weeklyVolume.length - 1]?.volumeKg ?? 0;
  const totalSetCount = data.workouts.reduce(
    (sum, workout) => sum + workout.sets.length,
    0,
  );
  const recentWorkouts = useMemo(
    () =>
      [...data.workouts]
        .filter((workout) => workout.exerciseId === selectedExercise?.id)
        .sort((a, b) => {
          const dateOrder = b.date.localeCompare(a.date);
          return dateOrder !== 0 ? dateOrder : b.createdAt.localeCompare(a.createdAt);
        })
        .slice(0, 10),
    [data.workouts, selectedExercise?.id],
  );

  const saveWorkout = (sets: WorkoutSet[]) => {
    if (!draft.exerciseId) {
      notify("请先选择训练动作。", "info");
      return;
    }
    const workout = {
      id: makeId("workout"),
      exerciseId: draft.exerciseId,
      date: draft.date,
      sets,
      createdAt: new Date().toISOString(),
    };
    setData((current) => ({
      ...current,
      workouts: [...current.workouts, workout],
    }));
    setFocusExerciseId(draft.exerciseId);
    setDraft(createDraft(draft.exerciseId, data.unit));
    notify("训练已保存。PR 与图表已更新。");
  };

  const saveTemplate = (name: string, sets: TemplateSet[]) => {
    const template: WorkoutTemplate = {
      id: makeId("template"),
      name,
      exerciseId: draft.exerciseId,
      sets,
      createdAt: new Date().toISOString(),
    };
    setData((current) => ({
      ...current,
      templates: [...current.templates, template],
    }));
    notify(`模板「${name}」已保存。`);
  };

  const startFromTemplate = (template: WorkoutTemplate) => {
    setDraft({
      id: makeId("draft"),
      exerciseId: template.exerciseId,
      date: localDateISO(),
      sets: template.sets.map((set) => makeDraftSet(set, data.unit)),
    });
    setFocusExerciseId(template.exerciseId);
    document.getElementById("log")?.scrollIntoView({ behavior: "smooth", block: "start" });
    notify(`已从模板「${template.name}」载入，训练尚未保存。`, "info");
  };

  const addExercise = (name: string, equipment: EquipmentType) => {
    const exercise = {
      id: makeId("exercise"),
      name,
      equipment,
      builtIn: false,
    };
    setData((current) => ({
      ...current,
      exercises: [...current.exercises, exercise],
    }));
    setDraft(createDraft(exercise.id, data.unit));
    setFocusExerciseId(exercise.id);
    notify(`动作「${name}」已加入动作库。`);
  };

  const changeUnit = (unit: Unit) => {
    if (unit === data.unit) return;
    setData((current) => ({ ...current, unit }));
    setDraft((current) => ({
      ...current,
      sets: current.sets.map((set) => {
        if (!set.weight.trim()) return set;
        const numeric = Number(set.weight);
        if (!Number.isFinite(numeric)) return set;
        const kg = data.unit === "lb" ? numeric / 2.2046226218487757 : numeric;
        return { ...set, weight: formatInputWeight(kg, unit) };
      }),
    }));
    notify(`已切换为 ${unit}，所有历史重量仍以千克存储。`, "info");
  };

  const focusExercise = (exerciseId: string) => {
    setFocusExerciseId(exerciseId);
    setDraft((current) => ({ ...current, exerciseId }));
    document.getElementById("progress")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const importData = (imported: AppData) => {
    const latestWorkout = [...imported.workouts].sort((a, b) => {
      const dateOrder = b.date.localeCompare(a.date);
      return dateOrder !== 0 ? dateOrder : b.createdAt.localeCompare(a.createdAt);
    })[0];
    const nextExerciseId =
      latestWorkout?.exerciseId ?? imported.exercises[0]?.id ?? "";
    setData(imported);
    setFocusExerciseId(nextExerciseId);
    setDraft(createDraft(nextExerciseId, imported.unit));
    notify(`导入成功：${imported.workouts.length} 条训练记录已恢复。`);
  };

  const clearData = () => {
    const fresh = createInitialData();
    setData(fresh);
    setDraft(createDraft(fresh.exercises[0].id, fresh.unit));
    setFocusExerciseId(fresh.exercises[0].id);
    notify("数据已清空，默认动作库已恢复。", "info");
  };

  const updateInventory = (plateInventory: AppData["plateInventory"]) => {
    setData((current) => ({ ...current, plateInventory }));
  };

  return (
    <div className="app-shell">
      <div className="ambient-grid" aria-hidden="true" />
      <header className="site-header">
        <a className="brand" href="#top" aria-label="FORGE 首页">
          <span className="brand-mark" aria-hidden="true">
            <i /><b /><i /><b /><i />
          </span>
          <span>
            <strong>FORGE</strong>
            <small>STRENGTH LOG</small>
          </span>
        </a>
        <nav aria-label="页面导航">
          <a href="#log">记录</a>
          <a href="#calculator">配重</a>
          <a href="#progress">趋势</a>
          <a href="#library">动作库</a>
        </nav>
        <div className="unit-switch" aria-label="重量单位">
          {(["kg", "lb"] as Unit[]).map((unit) => (
            <button
              aria-pressed={data.unit === unit}
              className={data.unit === unit ? "active" : ""}
              key={unit}
              onClick={() => changeUnit(unit)}
              type="button"
            >
              {unit}
            </button>
          ))}
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">BUILD / MEASURE / REPEAT</span>
            <h1>
              每一公斤，
              <br />
              <em>都有证据。</em>
            </h1>
            <p>
              记录组与次数，精确安排每一次装片，
              用真实数据看见力量如何累积。
            </p>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="plate-orbit orbit-one" />
            <div className="plate-orbit orbit-two" />
            <div className="hero-barbell">
              <span /><i /><b /><i /><span />
            </div>
            <div className="hero-kicker">PR</div>
            <div className="hero-coordinate">31°14′N · 121°29′E</div>
          </div>
          <div className="hero-stats">
            <article>
              <span>训练记录</span>
              <strong>{data.workouts.length}</strong>
              <small>WORKOUTS</small>
            </article>
            <article>
              <span>累计完成组</span>
              <strong>{totalSetCount}</strong>
              <small>WORKING SETS</small>
            </article>
            <article>
              <span>本周训练量</span>
              <strong>{formatNumber(currentWeekVolume, 0)}</strong>
              <small>KG VOLUME</small>
            </article>
            <article className="pr-stat">
              <span>{selectedExercise?.name ?? "当前 PR"}</span>
              <strong>
                {currentPrs.heaviest
                  ? formatWeight(currentPrs.heaviest.topWeightKg, data.unit, 1)
                  : "—"}
              </strong>
              <small>HEAVIEST SET</small>
            </article>
          </div>
        </section>

        <div className="workspace-grid">
          <WorkoutForm
            draft={draft}
            exercises={data.exercises}
            onDraftChange={setDraft}
            onCreateTemplate={saveTemplate}
            onSave={saveWorkout}
            unit={data.unit}
          />
          <RestTimer
            durationSeconds={restDuration}
            onComplete={() => notify("休息结束，可以开始下一组。", "info")}
            onDurationChange={setRestDuration}
          />
        </div>

        <PlateCalculator
          inventory={data.plateInventory}
          onInventoryChange={updateInventory}
          unit={data.unit}
        />

        <section className="progress-section" id="progress">
          <div className="section-heading progress-heading">
            <div>
              <span className="eyebrow">PROGRESS / EPLey 1RM</span>
              <h2>进展证据</h2>
              <p>顶组重量和估算 1RM 使用同一单位换算后比较。</p>
            </div>
            <label className="focus-select">
              <span>查看动作</span>
              <select
                aria-label="查看趋势的动作"
                onChange={(event) => setFocusExerciseId(event.target.value)}
                value={selectedExercise?.id ?? ""}
              >
                {data.exercises.map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pr-grid">
            <article className="pr-card primary-pr">
              <div>
                <span>历史最重组</span>
                <small>并列时保留最早达成的一次</small>
              </div>
              <strong>
                {currentPrs.heaviest
                  ? formatWeight(currentPrs.heaviest.topWeightKg, data.unit, 3)
                  : "等待第一条记录"}
              </strong>
              <p>
                {currentPrs.heaviest
                  ? `${shortDate(currentPrs.heaviest.date)} · 首次达成`
                  : "完成一组训练即可建立基准"}
              </p>
            </article>
            <article className="pr-card estimate-pr">
              <div>
                <span>估算 1RM</span>
                <small>Epley: w × (1 + reps / 30)</small>
              </div>
              <strong>
                {currentPrs.estimated1Rm
                  ? formatWeight(currentPrs.estimated1Rm.estimated1RmKg, data.unit, 3)
                  : "—"}
              </strong>
              <p>
                {currentPrs.estimated1Rm
                  ? `${shortDate(currentPrs.estimated1Rm.date)} · 估算值`
                  : "不是单次实测最大值"}
              </p>
            </article>
            <article className="pr-card record-count">
              <div>
                <span>动作记录</span>
                <small>当前动作</small>
              </div>
              <strong>{selectedHistory.length}</strong>
              <p>{recentWorkouts.length > 0 ? `最近 ${shortDate(recentWorkouts[0].date)}` : "暂无训练历史"}</p>
            </article>
          </div>

          <div className="charts-grid">
            <article className="chart-panel">
              <div className="chart-heading">
                <div>
                  <span>STRENGTH CURVE</span>
                  <h3>{selectedExercise?.name ?? "动作"} · 重量趋势</h3>
                </div>
              </div>
              <ExerciseLineChart
                exerciseName={selectedExercise?.name ?? "动作"}
                history={selectedHistory}
                unit={data.unit}
              />
            </article>
            <article className="chart-panel">
              <div className="chart-heading">
                <div>
                  <span>WEEKLY LOAD</span>
                  <h3>近 8 周训练量</h3>
                </div>
              </div>
              <VolumeBarChart data={weeklyVolume} unit={data.unit} />
            </article>
          </div>

          <article className="history-panel">
            <div className="history-heading">
              <div>
                <span className="eyebrow">SESSION ARCHIVE</span>
                <h3>{selectedExercise?.name ?? "动作"} · 训练记录</h3>
              </div>
              <span>{recentWorkouts.length} / {data.workouts.filter((workout) => workout.exerciseId === selectedExercise?.id).length} 条</span>
            </div>
            {recentWorkouts.length === 0 ? (
              <div className="history-empty">还没有这个动作的训练记录。</div>
            ) : (
              <div className="history-table">
                <div className="history-table-head" aria-hidden="true">
                  <span>日期</span>
                  <span>组 × 次数 × 重量</span>
                  <span>估算 1RM</span>
                  <span>标记</span>
                </div>
                {recentWorkouts.map((workout) => {
                  const historyPoint = selectedHistory.find(
                    (point) => point.workoutId === workout.id,
                  );
                  const setText = workout.sets
                    .map(
                      (set) =>
                        `${set.reps}×${formatWeight(set.weightKg, data.unit, 1)}${set.rpe ? ` @${set.rpe}` : ""}`,
                    )
                    .join(" · ");
                  const volume = workout.sets.reduce(
                    (sum, set) => sum + set.reps * set.weightKg,
                    0,
                  );
                  return (
                    <div className="history-row" key={workout.id}>
                      <span className="history-date">
                        <strong>{shortDate(workout.date)}</strong>
                        <small>{workout.date.slice(0, 4)}</small>
                      </span>
                      <span className="history-sets">
                        {setText}
                        <small>训练量 {formatWeight(volume, data.unit, 0)}</small>
                      </span>
                      <span>{historyPoint ? formatWeight(historyPoint.estimated1RmKg, data.unit, 3) : "—"}</span>
                      <span>
                        {historyPoint?.isWeightPr && <b className="pr-pill">重量 PR</b>}
                        {historyPoint?.isEstimated1RmPr && <b className="pr-pill soft">1RM PR</b>}
                        {!historyPoint?.isWeightPr && !historyPoint?.isEstimated1RmPr && "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </section>

        <div className="library-grid">
          <ExerciseLibrary
            exercises={data.exercises}
            onAdd={addExercise}
            onFocus={focusExercise}
          />
          <TemplateLibrary
            exercises={data.exercises}
            onStart={startFromTemplate}
            templates={data.templates}
            unit={data.unit}
          />
        </div>

        <DataPanel data={data} onClear={clearData} onImport={importData} />
      </main>

      <footer>
        <span>FORGE · 本地优先的力量日志</span>
        <span>数据不会离开这台设备，除非你主动导出。</span>
      </footer>

      {toast && (
        <div className={`toast ${toast.tone}`} key={toast.id} role="status">
          <span>{toast.tone === "success" ? "✓" : "i"}</span>
          {toast.message}
        </div>
      )}
    </div>
  );
}
