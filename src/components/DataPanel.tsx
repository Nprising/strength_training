import { useRef, useState } from "react";
import type { AppData, ValidationIssue } from "../types";
import { importAppData, serializeAppData } from "../domain/storage";
import { CloseIcon, DatabaseIcon, DownloadIcon, TrashIcon, UploadIcon } from "./Icons";

interface DataPanelProps {
  data: AppData;
  onClose: () => void;
  onImport: (data: AppData) => void;
  onClear: () => void;
  onNotice: (message: string) => void;
}

export function DataPanel({
  data,
  onClose,
  onImport,
  onClear,
  onNotice,
}: DataPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [fileName, setFileName] = useState("");

  const exportData = () => {
    const blob = new Blob([serializeAppData(data)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "iron-log-export.json";
    anchor.click();
    URL.revokeObjectURL(url);
    onNotice("数据已导出为确定性的 JSON 文件。");
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    const result = importAppData(text);
    if (!result.ok || !result.data) {
      setIssues(result.issues);
      onNotice(`导入失败：发现 ${result.issues.length} 个问题。`);
      return;
    }
    setIssues([]);
    onImport(result.data);
    onNotice("导入成功，全部数据与设置已恢复。");
    onClose();
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section aria-labelledby="data-title" aria-modal="true" className="modal data-modal" role="dialog">
        <header className="modal-header">
          <div>
            <p className="eyebrow">VAULT / 本地数据</p>
            <h2 id="data-title">导入、导出与清空</h2>
          </div>
          <button aria-label="关闭数据面板" className="icon-button" onClick={onClose} type="button">
            <CloseIcon size={20} />
          </button>
        </header>

        <div className="data-status-card">
          <DatabaseIcon size={26} />
          <div>
            <strong>{data.sessions.length} 次训练已自动保存在此浏览器</strong>
            <p>内部重量统一为 kg；导出键序稳定，不包含导出时刻。</p>
          </div>
        </div>

        <div className="data-actions-grid">
          <button className="data-action" onClick={exportData} type="button">
            <span><DownloadIcon size={22} /></span>
            <strong>导出 JSON</strong>
            <small>创建可恢复的离线备份</small>
          </button>
          <button className="data-action" onClick={() => inputRef.current?.click()} type="button">
            <span><UploadIcon size={22} /></span>
            <strong>导入 JSON</strong>
            <small>先校验 schema，再替换数据</small>
          </button>
        </div>
        <input
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
          ref={inputRef}
          type="file"
        />

        {fileName && (
          <p className="file-name">已读取：{fileName}</p>
        )}
        {issues.length > 0 && (
          <div className="validation-errors" role="alert">
            <strong>导入文件存在 {issues.length} 个问题</strong>
            <ul>
              {issues.map((issue, index) => (
                <li key={`${issue.path}-${index}`}>
                  <code>{issue.path}</code>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="danger-zone">
          <div>
            <strong>清空全部数据</strong>
            <p>删除所有训练、模板和自建动作，恢复到内置动作库。</p>
          </div>
          <button
            className="button button-danger"
            onClick={() => {
              if (window.confirm("确定清空全部本地数据吗？请确认已提前导出备份。")) {
                onClear();
                setIssues([]);
                onNotice("全部数据已清空。");
              }
            }}
            type="button"
          >
            <TrashIcon size={16} /> 清空
          </button>
        </div>
      </section>
    </div>
  );
}
