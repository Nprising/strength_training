import { useEffect, useMemo, useState } from "react";
import type {
  AppData,
  Equipment,
  Exercise,
  Unit,
  WorkoutSession,
  WorkoutTemplate,
} from "./types";
import { createDefaultAppData, createEmptySession } from "./domain/defaults";
import { makeId } from "./domain/id";
import { saveLocalData, loadLocalData } from "./domain/storage";
import {
  getExerciseHistory,
  getExercisePR,
  getSessionVolume,
  estimateOneRepMax,
} from "./domain/pr";
import {
  buildWeeklyVolume,
  type WeeklyVolumePoint,
} from "./domain/charts";
import {
  formatWeight,
  formatWeightWithUnit,
} from "./domain/units";
import { todayLocalString } from "./domain/validation";
import { SessionEditor, equipmentLabel } from "./components/SessionEditor";
import { RestTimer } from "./components/RestTimer";
import { PlateCalculator } from "./components/PlateCalculator";
import { LineChart } from "./components/LineChart";
import { WeeklyVolumeChart } from "./components/WeeklyVolumeChart";
import { DataPanel } from "./components/DataPanel";
import {
  BarbellIcon,
  ChevronIcon,
  CloseIcon,
  DatabaseIcon,
  JournalIcon,
  LibraryIcon,
  PlateIcon,
  PlusIcon,
  TimerIcon,
  TrendIcon,
} from "./components/Icons";

type Tab = "train" | "exercises" | "plates" | "insights";

const TAB_META: Array<{
  id: Tab;
  label: string;
  icon: (props: { size?: number }) => JSX.Element;
}> = [
  { id: "train", label: "训练日志", icon: JournalIcon },
  { id: "exercises", label: "动作库", icon: LibraryIcon },
  { id: "plates", label: "配重计算", icon: PlateIcon },
  { id: "insights", label: "趋势洞察", icon: TrendIcon },
];

function getInitialData(): { data: AppData; error?: string } {
  try {
    return loadLocalData();
  } catch {
    return {
      data: createDefaultAppData(),
      error: "浏览器拒绝读取本地存储，当前数据仅在本次页面会话中保留。",
    };
  }
}

export default function App() {
  const initial = useMemo(getInitialData, []);
  const today = todayLocalString();
  const [data, setData] = useState<AppData>(initial.data);
  const [tab, setTab] = useState<Tab>("train");
  const [draft, setDraft] = useState<WorkoutSession>(() => createEmptySession(today));
  const [dataOpen, setDataOpen] = useState(false);
  const [toast, setToast] = useState(initial.error ?? "");
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    initial.data.sessions.length > 0 ? "builtin-back-squat" : "builtin-back-squat",
  );

  useEffect(() => {
    try {
      saveLocalData(data);
    } catch {
      setToast("自动保存失败：本地存储可能已满或被浏览器禁用。");
    }
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 4800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const unit = data.settings.unit;
  const weekly = buildWeeklyVolume(data.sessions, today, 1)[0];
  const weeklyVolume = weekly?.volumeKg ?? 0;
  const allTimeVolume = data.sessions.reduce(
    (sum, session) => sum + getSessionVolume(session),
    0,
  );
  const usedExerciseIds = new Set(
    data.sessions.flatMap((session) =>
      session.exercises.map((exercise) => exercise.exerciseId),
    ),
  );
  const prCount = [...usedExerciseIds].filter((exerciseId) => {
    const pr = getExercisePR(data.sessions, exerciseId);
    return pr.topSet !== undefined;
  }).length;
  const recentSessions = data.sessions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const setUnit = (nextUnit: Unit) => {
    setData((current) => ({
      ...current,
      settings: { ...current.settings, unit: nextUnit },
    }));
  };

  const saveWorkout = () => {
    if (draft.exercises.length === 0) {
      setToast("至少添加一个动作后才能保存。");
      return;
    }
    const hasInvalidSet = draft.exercises.some((exercise) =>
      exercise.sets.some(
        (set) =>
          !Number.isInteger(set.reps) ||
          set.reps <= 0 ||
          !Number.isFinite(set.weightKg) ||
          set.weightKg < 0,
      ),
    );
    if (hasInvalidSet) {
      setToast("次数必须是正整数，重量必须是非负数。");
      return;
    }
    if (draft.date > today) {
      setToast("训练日期不能晚于今天。");
      return;
    }
    const saved = {
      ...draft,
      title: draft.title.trim() || "力量训练",
    };
    setData((current) => ({
      ...current,
      sessions: [...current.sessions, saved],
    }));
    setDraft(createEmptySession(today));
    setToast("训练已保存，PR、趋势与本地备份已同步更新。");
  };

  const saveTemplate = (name: string) => {
    const template: WorkoutTemplate = {
      id: makeId("template"),
      name,
      exercises: draft.exercises.map((exercise) => ({
        id: makeId("template-exercise"),
        exerciseId: exercise.exerciseId,
        sets: exercise.sets.map((set) => ({
          reps: set.reps,
          weightKg: set.weightKg,
          ...(set.rpe === undefined ? {} : { rpe: set.rpe }),
        })),
      })),
    };
    setData((current) => ({
      ...current,
      templates: [...current.templates, template],
    }));
    setToast(`模板「${name}」已保存。`);
  };

  const startTemplate = (template: WorkoutTemplate) => {
    const session: WorkoutSession = {
      id: makeId("session"),
      date: today,
      title: template.name,
      exercises: template.exercises.map((exercise) => ({
        id: makeId("workout-exercise"),
        exerciseId: exercise.exerciseId,
        sets: exercise.sets.map((set) => ({
          id: makeId("set"),
          reps: set.reps,
          weightKg: set.weightKg,
          ...(set.rpe === undefined ? {} : { rpe: set.rpe }),
        })),
      })),
    };
    setDraft(session);
    setTab("train");
    setToast(`已从模板「${template.name}」建立训练。`);
    window.setTimeout(() => {
      document.getElementById("session-editor")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
  };

  const addCustomExercise = (name: string, equipment: Equipment) => {
    const normalized = name.trim();
    if (!normalized) {
      setToast("动作名称不能为空。");
      return;
    }
    if (
      data.exercises.some(
        (exercise) => exercise.name.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
      )
    ) {
      setToast("已存在同名动作。");
      return;
    }
    const exercise: Exercise = {
      id: makeId("custom-exercise"),
      name: normalized,
      equipment,
      custom: true,
    };
    setData((current) => ({
      ...current,
      exercises: [...current.exercises, exercise],
    }));
    setToast(`自定义动作「${normalized}」已加入动作库。`);
  };

  const clearData = () => {
    const defaults = createDefaultAppData();
    setData({
      ...defaults,
      settings: data.settings,
    });
    setDraft(createEmptySession(today));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setTab("train")} type="button" aria-label="返回训练日志">
          <span className="brand-mark"><BarbellIcon size={25} /></span>
          <span>
            <strong>IRON LOG</strong>
            <small>STRENGTH / OFFLINE</small>
          </span>
        </button>
        <nav className="main-nav" aria-label="主导航">
          {TAB_META.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={tab === item.id ? "active" : ""}
                key={item.id}
                onClick={() => setTab(item.id)}
                type="button"
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="header-tools">
          <div className="unit-switch" aria-label="重量单位">
            {(["kg", "lb"] as const).map((item) => (
              <button
                className={unit === item ? "active" : ""}
                key={item}
                onClick={() => setUnit(item)}
                type="button"
              >
                {item}
              </button>
            ))}
          </div>
          <button className="data-button" onClick={() => setDataOpen(true)} type="button">
            <DatabaseIcon size={18} />
            <span>数据</span>
          </button>
        </div>
      </header>

      <main>
        {tab === "train" && (
          <TrainingView
            data={data}
            draft={draft}
            today={today}
            weeklyVolume={weeklyVolume}
            allTimeVolume={allTimeVolume}
            prCount={prCount}
            recentSessions={recentSessions}
            onDraftChange={setDraft}
            onSaveWorkout={saveWorkout}
            onSaveTemplate={saveTemplate}
            onStartTemplate={startTemplate}
            onDeleteTemplate={(templateId) =>
              setData((current) => ({
                ...current,
                templates: current.templates.filter(
                  (template) => template.id !== templateId,
                ),
              }))
            }
            onNotice={setToast}
            onOpenInsights={() => setTab("insights")}
            onFinishedRest={() => setToast("休息结束，可以开始下一组了。")}
          />
        )}
        {tab === "exercises" && (
          <ExercisesView
            data={data}
            onAdd={addCustomExercise}
            onStart={(exerciseId) => {
              setDraft({
                ...createEmptySession(today),
                exercises: [
                  {
                    id: makeId("workout-exercise"),
                    exerciseId,
                    sets: [{ id: makeId("set"), reps: 5, weightKg: 0 }],
                  },
                ],
              });
              setTab("train");
              window.setTimeout(
                () =>
                  document.getElementById("session-editor")?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  }),
                50,
              );
            }}
          />
        )}
        {tab === "plates" && (
          <PlatesView
            data={data}
            onBarChange={(barWeightKg) =>
              setData((current) => ({
                ...current,
                settings: { ...current.settings, barWeightKg },
              }))
            }
            onInventoryChange={(plateInventory) =>
              setData((current) => ({ ...current, plateInventory }))
            }
          />
        )}
        {tab === "insights" && (
          <InsightsView
            data={data}
            today={today}
            weeklyVolume={weeklyVolume}
            selectedExerciseId={selectedExerciseId}
            onSelectExercise={setSelectedExerciseId}
          />
        )}
      </main>

      <footer className="site-footer">
        <span>IRON LOG · PRIVATE BY DEFAULT</span>
        <span>数据只保存在当前浏览器 · 重量底座统一为 kg</span>
      </footer>

      {dataOpen && (
        <DataPanel
          data={data}
          onClear={clearData}
          onClose={() => setDataOpen(false)}
          onImport={(imported) => {
            setData(imported);
            setDraft(createEmptySession(today));
          }}
          onNotice={setToast}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button aria-label="关闭提示" onClick={() => setToast("")} type="button">
            <CloseIcon size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function TrainingView({
  data,
  draft,
  today,
  weeklyVolume,
  allTimeVolume,
  prCount,
  recentSessions,
  onDraftChange,
  onSaveWorkout,
  onSaveTemplate,
  onStartTemplate,
  onDeleteTemplate,
  onNotice,
  onOpenInsights,
  onFinishedRest,
}: {
  data: AppData;
  draft: WorkoutSession;
  today: string;
  weeklyVolume: number;
  allTimeVolume: number;
  prCount: number;
  recentSessions: WorkoutSession[];
  onDraftChange: (session: WorkoutSession) => void;
  onSaveWorkout: () => void;
  onSaveTemplate: (name: string) => void;
  onStartTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onNotice: (message: string) => void;
  onOpenInsights: () => void;
  onFinishedRest: () => void;
}) {
  const unit = data.settings.unit;
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><span /> TODAY / {today.replaceAll("-", ".")}</p>
          <h1>每一组，<br /><em>都算数。</em></h1>
          <p className="hero-description">
            记录负荷，计算下一步。你的训练数据不上传，只留在自己的浏览器里。
          </p>
        </div>
        <div className="hero-stats">
          <div className="hero-stat primary">
            <span>本周训练量</span>
            <strong>{formatWeight(weeklyVolume, unit)}<small>{unit}</small></strong>
            <p>次数 × 重量累计</p>
          </div>
          <div className="hero-stat">
            <span>累计训练</span>
            <strong>{data.sessions.length}<small>次</small></strong>
            <p>{formatWeight(allTimeVolume, unit)} {unit} 总量</p>
          </div>
          <div className="hero-stat">
            <span>活跃 PR</span>
            <strong>{prCount}<small>项</small></strong>
            <p>按动作统计</p>
          </div>
        </div>
        <span className="hero-glyph" aria-hidden="true">01</span>
      </section>

      <div className="workspace-grid" id="session-editor">
        <SessionEditor
          exercises={data.exercises}
          onChange={onDraftChange}
          onDiscard={() => {
            onDraftChange(createEmptySession(today));
            onNotice("当前编辑内容已清空。");
          }}
          onSave={onSaveWorkout}
          onSaveTemplate={onSaveTemplate}
          session={draft}
          today={today}
          unit={unit}
        />
        <aside className="workspace-side">
          <RestTimer onFinished={onFinishedRest} />
          <TemplatePanel
            data={data}
            onDelete={onDeleteTemplate}
            onStart={onStartTemplate}
          />
        </aside>
      </div>

      <section className="history-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ARCHIVE / 训练档案</p>
            <h2>训练历史</h2>
          </div>
          <button className="text-button" onClick={onOpenInsights} type="button">
            查看趋势 <TrendIcon size={16} />
          </button>
        </div>
        {recentSessions.length === 0 ? (
          <div className="empty-history panel">
            <span className="empty-index">00</span>
            <div>
              <h3>第一条记录，从今天开始</h3>
              <p>在上方添加动作并保存。首次训练后，这里会出现完整的组数、重量与 PR。</p>
            </div>
          </div>
        ) : (
          <div className="history-list">
            {recentSessions.map((session) => (
              <HistoryCard data={data} key={session.id} session={session} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function TemplatePanel({
  data,
  onStart,
  onDelete,
}: {
  data: AppData;
  onStart: (template: WorkoutTemplate) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <section className="panel template-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PLANS / 训练模板</p>
          <h2>从熟路开始</h2>
        </div>
        <span className="count-badge">{data.templates.length}</span>
      </div>
      {data.templates.length === 0 ? (
        <div className="template-empty">
          <span><PlusIcon size={18} /></span>
          <p>在本次训练下方填写模板名称，即可保存常用编排。</p>
        </div>
      ) : (
        <div className="template-list">
          {data.templates.map((template) => {
            const names = template.exercises
              .map((entry) =>
                data.exercises.find((exercise) => exercise.id === entry.exerciseId)?.name,
              )
              .filter(Boolean)
              .join(" · ");
            return (
              <article className="template-item" key={template.id}>
                <div>
                  <strong>{template.name}</strong>
                  <p>{names || "空模板"}</p>
                </div>
                <div className="template-item-actions">
                  <button onClick={() => onStart(template)} type="button">开练</button>
                  <button
                    aria-label={`删除模板 ${template.name}`}
                    className="row-delete"
                    onClick={() => onDelete(template.id)}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function HistoryCard({ session, data }: { session: WorkoutSession; data: AppData }) {
  const unit = data.settings.unit;
  const volume = getSessionVolume(session);
  const totalSets = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.length,
    0,
  );
  return (
    <details className="history-card">
      <summary>
        <div className="history-date">
          <strong>{session.date.slice(8)}</strong>
          <span>{session.date.slice(5, 7)}月</span>
        </div>
        <div className="history-title">
          <h3>{session.title}</h3>
          <p>
            {session.exercises
              .map(
                (entry) =>
                  data.exercises.find((exercise) => exercise.id === entry.exerciseId)
                    ?.name ?? "未知动作",
              )
              .join(" · ")}
          </p>
        </div>
        <div className="history-summary-metric">
          <span>组数</span><strong>{totalSets}</strong>
        </div>
        <div className="history-summary-metric">
          <span>训练量</span><strong>{formatWeight(volume, unit)} <small>{unit}</small></strong>
        </div>
        <span className="summary-chevron"><ChevronIcon size={18} /></span>
      </summary>
      <div className="history-details">
        {session.exercises.map((entry) => {
          const exercise = data.exercises.find(
            (item) => item.id === entry.exerciseId,
          );
          return (
            <div className="history-exercise-detail" key={entry.id}>
              <div>
                <span className="equipment-chip">{exercise ? equipmentLabel(exercise.equipment) : "动作"}</span>
                <strong>{exercise?.name ?? "未知动作"}</strong>
              </div>
              <div className="detail-sets">
                {entry.sets.map((set, index) => (
                  <span key={set.id}>
                    <b>{index + 1}</b>
                    {set.reps} × {formatWeight(set.weightKg, unit)} {unit}
                    {set.rpe !== undefined && <small> @{set.rpe}</small>}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

function ExercisesView({
  data,
  onAdd,
  onStart,
}: {
  data: AppData;
  onAdd: (name: string, equipment: Equipment) => void;
  onStart: (exerciseId: string) => void;
}) {
  const [name, setName] = useState("");
  const [equipment, setEquipment] = useState<Equipment>("barbell");
  const [filter, setFilter] = useState<"all" | Equipment>("all");
  const filtered = data.exercises.filter(
    (exercise) => filter === "all" || exercise.equipment === filter,
  );

  return (
    <section className="page-section">
      <header className="page-heading">
        <div>
          <p className="eyebrow">LIBRARY / 动作档案</p>
          <h1>所有动作，<em>一处管理。</em></h1>
          <p>内置动作已标明器械类型；也可以加入你的专属动作。</p>
        </div>
        <span className="page-number">02</span>
      </header>

      <div className="library-layout">
        <section className="panel custom-exercise-panel">
          <p className="eyebrow">CUSTOM / 自建动作</p>
          <h2>加入动作库</h2>
          <label className="field">
            <span>动作名称</span>
            <input
              aria-label="新动作名称"
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：地板卧推"
              value={name}
            />
          </label>
          <label className="field">
            <span>器械类型</span>
            <select
              aria-label="新动作器械类型"
              onChange={(event) => setEquipment(event.target.value as Equipment)}
              value={equipment}
            >
              <option value="barbell">杠铃</option>
              <option value="dumbbell">哑铃</option>
              <option value="machine">固定器械</option>
              <option value="bodyweight">自重</option>
            </select>
          </label>
          <button
            className="button button-accent"
            onClick={() => {
              onAdd(name, equipment);
              setName("");
            }}
            type="button"
          >
            <PlusIcon size={17} /> 添加自定义动作
          </button>
        </section>

        <div className="library-main">
          <div className="filter-row">
            {[
              ["all", "全部"],
              ["barbell", "杠铃"],
              ["dumbbell", "哑铃"],
              ["machine", "固定器械"],
              ["bodyweight", "自重"],
            ].map(([value, label]) => (
              <button
                className={filter === value ? "active" : ""}
                key={value}
                onClick={() => setFilter(value as "all" | Equipment)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="exercise-library-grid">
            {filtered.map((exercise, index) => {
              const sessions = data.sessions.filter((session) =>
                session.exercises.some((entry) => entry.exerciseId === exercise.id),
              );
              const pr = getExercisePR(data.sessions, exercise.id);
              return (
                <article className="library-card" key={exercise.id}>
                  <div className="library-card-top">
                    <span className="library-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="equipment-chip">{equipmentLabel(exercise.equipment)}</span>
                  </div>
                  <h3>{exercise.name}</h3>
                  <p>{exercise.custom ? "自建动作" : "内置动作"}</p>
                  <div className="library-card-stats">
                    <span><strong>{sessions.length}</strong> 次记录</span>
                    <span>
                      <strong>
                        {pr.topSet
                          ? formatWeightWithUnit(pr.topSet.weightKg, data.settings.unit)
                          : "—"}
                      </strong>{" "}
                      顶组
                    </span>
                  </div>
                  <button className="library-start" onClick={() => onStart(exercise.id)} type="button">
                    记录这个动作 <span>→</span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function PlatesView({
  data,
  onBarChange,
  onInventoryChange,
}: {
  data: AppData;
  onBarChange: (kg: number) => void;
  onInventoryChange: (inventory: AppData["plateInventory"]) => void;
}) {
  return (
    <section className="page-section">
      <header className="page-heading">
        <div>
          <p className="eyebrow">CALCULATOR / 杠铃配重</p>
          <h1>让每一片，<em>落在正确的位置。</em></h1>
          <p>有限库存、左右对称、确定性选解。不可达时只说事实，不改目标。</p>
        </div>
        <span className="page-number">03</span>
      </header>
      <PlateCalculator
        barWeightKg={data.settings.barWeightKg}
        inventory={data.plateInventory}
        onBarChange={onBarChange}
        onInventoryChange={onInventoryChange}
        unit={data.settings.unit}
      />
    </section>
  );
}

function InsightsView({
  data,
  today,
  weeklyVolume,
  selectedExerciseId,
  onSelectExercise,
}: {
  data: AppData;
  today: string;
  weeklyVolume: number;
  selectedExerciseId: string;
  onSelectExercise: (id: string) => void;
}) {
  const selectedExercise =
    data.exercises.find((exercise) => exercise.id === selectedExerciseId) ??
    data.exercises[0];
  const exerciseId = selectedExercise?.id ?? "";
  const history = useMemo(
    () => getExerciseHistory(data.sessions, exerciseId),
    [data.sessions, exerciseId],
  );
  const pr = getExercisePR(data.sessions, exerciseId);
  const weekly = useMemo(
    () => buildWeeklyVolume(data.sessions, today, 8),
    [data.sessions, today],
  );
  const unit = data.settings.unit;

  return (
    <section className="page-section">
      <header className="page-heading insights-heading">
        <div>
          <p className="eyebrow">PROGRESS / 趋势洞察</p>
          <h1>进步不是感觉，<em>是曲线。</em></h1>
          <p>顶组与 Epley 估算 1RM 共用同一动作时间轴，周训练量按周一切分。</p>
        </div>
        <div className="insight-select">
          <label>
            <span>动作</span>
            <select
              aria-label="趋势动作"
              onChange={(event) => onSelectExercise(event.target.value)}
              value={exerciseId}
            >
              {data.exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div className="insight-metrics">
        <article className="insight-metric lime">
          <span>最重顶组</span>
          <strong>
            {pr.topSet ? formatWeight(pr.topSet.weightKg, unit) : "—"}
            <small>{pr.topSet ? unit : ""}</small>
          </strong>
          <p>{pr.topSet ? `${pr.topSet.reps} 次 · ${pr.topDate}` : "尚无记录"}</p>
        </article>
        <article className="insight-metric">
          <span>估算 1RM</span>
          <strong>
            {pr.estimated1RmKg !== undefined ? formatWeight(pr.estimated1RmKg, unit) : "—"}
            <small>{pr.estimated1RmKg !== undefined ? unit : ""}</small>
          </strong>
          <p>Epley 公式 · 取历史最高估算</p>
        </article>
        <article className="insight-metric">
          <span>本周训练量</span>
          <strong>{formatWeight(weeklyVolume, unit)}<small>{unit}</small></strong>
          <p>截至 {today}</p>
        </article>
        <article className="insight-metric">
          <span>该动作训练</span>
          <strong>{history.length}<small>次</small></strong>
          <p>用于趋势的数据点</p>
        </article>
      </div>

      <section className="panel chart-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">LOAD TREND</p>
            <h2>{selectedExercise?.name ?? "动作"} · 负荷趋势</h2>
          </div>
          <span className="status-chip">{history.length} 个数据点</span>
        </div>
        <LineChart history={history} unit={unit} />
      </section>

      <section className="panel chart-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">WEEKLY VOLUME</p>
            <h2>最近 8 周训练量</h2>
          </div>
          <span className="status-chip">全部动作合计</span>
        </div>
        <WeeklyVolumeChart data={weekly} unit={unit} />
      </section>

      <section className="panel pr-board">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PERSONAL RECORDS</p>
            <h2>动作 PR 记录板</h2>
          </div>
        </div>
        <div className="pr-table" role="table">
          <div className="pr-row pr-header" role="row">
            <span>动作</span><span>最重顶组</span><span>次数</span><span>估算 1RM</span><span>日期</span>
          </div>
          {data.exercises
            .map((exercise) => ({
              exercise,
              pr: getExercisePR(data.sessions, exercise.id),
            }))
            .filter((entry) => entry.pr.topSet)
            .map(({ exercise, pr: entryPR }) => (
              <button
                className="pr-row"
                key={exercise.id}
                onClick={() => onSelectExercise(exercise.id)}
                role="row"
                type="button"
              >
                <span><b>{exercise.name}</b><small>{equipmentLabel(exercise.equipment)}</small></span>
                <span>{formatWeightWithUnit(entryPR.topSet?.weightKg ?? 0, unit)}</span>
                <span>{entryPR.topSet?.reps ?? 0}</span>
                <span>
                  {entryPR.estimated1RmKg !== undefined
                    ? formatWeightWithUnit(entryPR.estimated1RmKg, unit)
                    : "—"}
                </span>
                <span>{entryPR.topDate ?? "—"}</span>
              </button>
            ))}
          {!data.exercises.some((exercise) => getExercisePR(data.sessions, exercise.id).topSet) && (
            <p className="pr-empty">保存第一次训练后，这里会列出每个动作的个人最佳。</p>
          )}
        </div>
      </section>

      <div className="formula-strip">
        <TimerIcon size={20} />
        <span><strong>1RM = 重量 × (1 + 次数 / 30)</strong></span>
        <span>重量并列时取次数更多者；重量与次数都相同则保留最早一次。估算 PR 按公式结果独立比较。</span>
      </div>
    </section>
  );
}
