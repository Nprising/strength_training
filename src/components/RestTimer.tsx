import { useEffect, useRef, useState } from "react";
import {
  formatTimer,
  getRestTimerSnapshot,
} from "../lib/restTimer";

interface RestTimerProps {
  durationSeconds: number;
  onDurationChange: (seconds: number) => void;
  onComplete?: () => void;
}

function playCompletionTone(): void {
  try {
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.58);
    oscillator.addEventListener("ended", () => void context.close());
  } catch {
    // The visual completion state remains available if audio is blocked.
  }
}

export function RestTimer({
  durationSeconds,
  onDurationChange,
  onComplete,
}: RestTimerProps) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const announcedStartRef = useRef<number | null>(null);
  const durationMs = durationSeconds * 1000;
  const snapshot = getRestTimerSnapshot({ startedAt, durationMs, now });

  useEffect(() => {
    if (startedAt === null || snapshot.isComplete) return;
    const refresh = () => setNow(Date.now());
    const interval = window.setInterval(refresh, 250);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [startedAt, snapshot.isComplete]);

  useEffect(() => {
    if (
      startedAt !== null &&
      snapshot.isComplete &&
      announcedStartRef.current !== startedAt
    ) {
      announcedStartRef.current = startedAt;
      playCompletionTone();
      onComplete?.();
    }
  }, [onComplete, snapshot.isComplete, startedAt]);

  const start = () => {
    const current = Date.now();
    announcedStartRef.current = null;
    setNow(current);
    setStartedAt(current);
  };

  const reset = () => {
    announcedStartRef.current = null;
    setStartedAt(null);
    setNow(Date.now());
  };

  const circumference = 2 * Math.PI * 70;
  const dashOffset = circumference * (1 - snapshot.progress);
  const presets = [60, 90, 120, 180];

  return (
    <section className={`panel rest-card ${snapshot.isComplete ? "is-complete" : ""}`}>
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">RECOVERY</span>
          <h2>组间休息</h2>
        </div>
        <span className="live-dot">时间戳驱动</span>
      </div>

      <div className="timer-stage">
        <svg className="timer-ring" viewBox="0 0 180 180" aria-hidden="true">
          <circle className="timer-track" cx="90" cy="90" r="70" />
          <circle
            className="timer-progress"
            cx="90"
            cy="90"
            r="70"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="timer-value">
          <strong>{formatTimer(snapshot.remainingSeconds)}</strong>
          <span>{snapshot.isComplete ? "休息结束" : snapshot.hasStarted ? "恢复中" : "准备"}</span>
        </div>
      </div>

      <div className="timer-presets" aria-label="休息时长">
        {presets.map((seconds) => (
          <button
            className={durationSeconds === seconds ? "active" : ""}
            key={seconds}
            onClick={() => onDurationChange(seconds)}
            type="button"
          >
            {seconds < 60 ? `${seconds}s` : `${seconds / 60}m`}
          </button>
        ))}
      </div>

      <div className="timer-actions">
        <button className="button primary" onClick={start} type="button">
          {snapshot.hasStarted ? "重新计时" : "开始休息"}
        </button>
        <button
          className="button ghost"
          disabled={!snapshot.hasStarted}
          onClick={reset}
          type="button"
        >
          重置
        </button>
      </div>
      <p className="timer-note" aria-live="polite">
        {snapshot.isComplete
          ? "时间到。可以开始下一组了。"
          : "切到后台后返回，剩余时间会按真实时间重新计算。"}
      </p>
    </section>
  );
}
