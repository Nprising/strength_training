import { useRef, useState } from "react";
import type {
  AppData,
  EquipmentType,
  Exercise,
  Unit,
  WorkoutTemplate,
} from "../types";
import { EQUIPMENT_LABELS } from "../types";
import { parseAndValidateImport, serializeAppData } from "../lib/dataIO";
import { formatWeight } from "../lib/units";

export function ExerciseLibrary({
  exercises,
  onAdd,
  onFocus,
}: {
  exercises: Exercise[];
  onAdd: (name: string, equipment: EquipmentType) => void;
  onFocus: (exerciseId: string) => void;
}) {
  const [name, setName] = useState("");
  const [equipment, setEquipment] = useState<EquipmentType>("barbell");
  const [error, setError] = useState<string | null>(null);

  const addExercise = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("请输入动作名称。");
      return;
    }
    if (exercises.some((exercise) => exercise.name.toLowerCase() === trimmed.toLowerCase())) {
      setError("已存在同名动作。");
      return;
    }
    setError(null);
    onAdd(trimmed, equipment);
    setName("");
  };

  const equipmentTypes = Object.keys(EQUIPMENT_LABELS) as EquipmentType[];

  return (
    <section className="panel library-card" id="library">
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">MOVEMENTS</span>
          <h2>动作库</h2>
        </div>
        <span className="count-badge">{exercises.length}</span>
      </div>

      <div className="exercise-list">
        {exercises.map((exercise) => (
          <button
            className="exercise-row"
            key={exercise.id}
            onClick={() => onFocus(exercise.id)}
            type="button"
          >
            <span className={`equipment-icon ${exercise.equipment}`}>
              {exercise.equipment === "barbell"
                ? "—"
                : exercise.equipment === "dumbbell"
                  ? "▮"
                  : exercise.equipment === "machine"
                    ? "⚙"
                    : "●"}
            </span>
            <span>
              <strong>{exercise.name}</strong>
              <small>{EQUIPMENT_LABELS[exercise.equipment]}</small>
            </span>
            {!exercise.builtIn && <em>自建</em>}
            <span className="row-arrow">↗</span>
          </button>
        ))}
      </div>

      <div className="mini-form">
        <div className="mini-form-title">
          <strong>添加自定义动作</strong>
          <span>例如：暂停卧推</span>
        </div>
        <input
          aria-label="自定义动作名称"
          onChange={(event) => setName(event.target.value)}
          placeholder="动作名称"
          value={name}
        />
        <select
          aria-label="自定义动作器械类型"
          onChange={(event) => setEquipment(event.target.value as EquipmentType)}
          value={equipment}
        >
          {equipmentTypes.map((type) => (
            <option key={type} value={type}>{EQUIPMENT_LABELS[type]}</option>
          ))}
        </select>
        <button className="button primary small" onClick={addExercise} type="button">
          添加
        </button>
      </div>
      {error && <p className="inline-alert" role="alert">{error}</p>}
    </section>
  );
}

export function TemplateLibrary({
  templates,
  exercises,
  unit,
  onStart,
}: {
  templates: WorkoutTemplate[];
  exercises: Exercise[];
  unit: Unit;
  onStart: (template: WorkoutTemplate) => void;
}) {
  const getExercise = (exerciseId: string) =>
    exercises.find((exercise) => exercise.id === exerciseId);

  return (
    <section className="panel templates-card" id="templates">
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">STARTING LINES</span>
          <h2>训练模板</h2>
        </div>
        <span className="count-badge">{templates.length}</span>
      </div>

      {templates.length === 0 ? (
        <div className="template-empty">
          <span aria-hidden="true">＋</span>
          <p>先在训练记录下方保存一个模板。它会保留组数、次数、重量与 RPE。</p>
        </div>
      ) : (
        <div className="template-list">
          {templates.map((template) => {
            const exercise = getExercise(template.exerciseId);
            const setSummary = template.sets
              .map((set) => `${set.reps}×${formatWeight(set.weightKg, unit, 1)}`)
              .join(" / ");
            return (
              <article className="template-row" key={template.id}>
                <div>
                  <span className="template-kicker">{exercise?.name ?? "未知动作"}</span>
                  <strong>{template.name}</strong>
                  <p>{setSummary}</p>
                </div>
                <button className="button ghost small" onClick={() => onStart(template)} type="button">
                  从模板开练 <span aria-hidden="true">→</span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function DataPanel({
  data,
  onImport,
  onClear,
}: {
  data: AppData;
  onImport: (data: AppData) => void;
  onClear: () => void;
}) {
  const [exportText, setExportText] = useState("");
  const [importText, setImportText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const makeExport = () => {
    const text = serializeAppData(data);
    setExportText(text);
    return text;
  };

  const download = () => {
    const text = makeExport();
    const blob = new Blob([text], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "forge-strength-data.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const importFromText = (text: string) => {
    const result = parseAndValidateImport(text);
    if (!result.ok || !result.data) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onImport(result.data);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    importFromText(text);
  };

  const clearData = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClear();
    setConfirmClear(false);
    setErrors([]);
  };

  return (
    <section className="panel data-card" id="data">
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">PORTABLE / LOCAL FIRST</span>
          <h2>数据与备份</h2>
        </div>
        <span className="local-badge">仅存本机</span>
      </div>

      <p className="data-intro">
        所有更改自动保存到 localStorage。导出的 JSON 使用固定键序，不写导出时刻，可直接版本化保存。
      </p>

      <div className="data-actions">
        <button className="button dark" onClick={download} type="button">
          导出 JSON
        </button>
        <button className="button ghost" onClick={() => void makeExport()} type="button">
          生成可粘贴备份
        </button>
        <button className="button ghost" onClick={() => fileInputRef.current?.click()} type="button">
          选择 JSON 文件
        </button>
        <input
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
          ref={fileInputRef}
          type="file"
        />
      </div>

      {exportText && (
        <label className="json-box">
          <span>可粘贴备份 <small>固定键序 · UTF-8</small></span>
          <textarea
            aria-label="导出的 JSON"
            readOnly
            rows={6}
            value={exportText}
          />
        </label>
      )}

      <div className="import-box">
        <label className="json-box">
          <span>导入校验 <small>错误会定位到具体记录与字段</small></span>
          <textarea
            aria-label="待导入 JSON"
            onChange={(event) => setImportText(event.target.value)}
            placeholder='{"version":1,...}'
            rows={5}
            value={importText}
          />
        </label>
        <button
          className="button primary"
          disabled={!importText.trim()}
          onClick={() => importFromText(importText)}
          type="button"
        >
          校验并导入
        </button>
      </div>

      {errors.length > 0 && (
        <div className="validation-errors" role="alert">
          <strong>导入失败，发现 {errors.length} 个问题：</strong>
          <ul>
            {errors.map((error) => <li key={error}>{error}</li>)}
          </ul>
        </div>
      )}

      <div className="danger-zone">
        <div>
          <strong>清空全部数据</strong>
          <span>删除记录、模板、自定义动作并恢复默认铃片库存。</span>
        </div>
        <button
          className={confirmClear ? "button danger" : "button ghost"}
          onClick={clearData}
          onMouseLeave={() => setConfirmClear(false)}
          type="button"
        >
          {confirmClear ? "再次点击确认清空" : "清空数据"}
        </button>
      </div>
    </section>
  );
}
