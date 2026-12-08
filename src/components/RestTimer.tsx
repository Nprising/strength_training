import { useEffect, useRef, useState } from "react";
import {
  addRestTime,
  createRestTimer,
  formatTimer,
  getRemainingMs,
  pauseRestTimer,
  resumeRestTimer,
  withRemainingAt,
  type RestTimerState,
} from "../domain/timer";
import { TimerIcon } from "./Icons";

interface RestTimerProps {
  onFinished: () => void;
}

const PRESETS = [60, 90, 120, 180];

function playEndTone() {
  try {
    const AudioContextClass =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    [0, 0.18].forEach((delay) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 740;
      gain.gain.setValueAtTime(0.0001, context.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + 0.12);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(context.currentTime + delay);
      oscillator.stop(context.currentTime + delay + 0.13);
    });
    window.setTimeout(() => void context.close(), 500);
  } catch {
    // Sound is an enhancement; the visual completion state remains available.
  }
}

export function RestTimer({ onFinished }: RestTimerProps) {
  const [selectedSeconds, setSelectedSeconds] = useState(90);
  const [timer, setTimer] = useState<RestTimerState>(() => ({
    durationMs: 90_000,
    endsAtMs: null,
    pausedRemainingMs: null,
    status: "idle",
  }));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const completedRef = useRef(false);

  useEffect(() => {
    if (timer.status !== "running" && timer.status !== "paused") return;
    const update = () => {
      const now = Date.now();
      setNowMs(now);
      setTimer((current) => {
        const next = withRemainingAt(current, now);
        if (next.status === "finished" && !completedRef.current) {
          completedRef.current = true;
          window.setTimeout(onFinished, 0);
          playEndTone();
          if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
        }
        return next;
      });
    };
    update();
    const interval = window.setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [onFinished, timer.status]);

  const remaining = getRemainingMs(timer, nowMs);
  const activeDuration =
    timer.status === "idle" ? selectedSeconds * 1000 : timer.durationMs;
  const progress =
    timer.status === "finished"
      ? 0
      : Math.max(0, Math.min(1, remaining / Math.max(activeDuration, 1)));
  const circumference = 2 * Math.PI * 68;

  const start = () => {
    completedRef.current = false;
    const started = createRestTimer(selectedSeconds * 1000, Date.now());
    setNowMs(Date.now());
    setTimer(started);
  };

  const reset = () => {
    completedRef.current = false;
    setTimer({
      durationMs: selectedSeconds * 1000,
      endsAtMs: null,
      pausedRemainingMs: null,
      status: "idle",
    });
  };

  return (
    <section className="panel rest-panel" aria-labelledby="rest-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">REST / 组间恢复</p>
          <h2 id="rest-title">休息计时</h2>
        </div>
        <span className="icon-badge"><TimerIcon size={18} /></span>
      </div>

      <div className="timer-stage">
        <svg className="timer-ring" viewBox="0 0 160 160" role="img" aria-label={`剩余 ${formatTimer(remaining)}`}>
          <circle className="timer-track" cx="80" cy="80" r="68" />
          <circle
            className="timer-progress"
            cx="80"
            cy="80"
            r="68"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
          />
        </svg>
        <div className="timer-copy">
          <strong>{formatTimer(remaining)}</strong>
          <span>
            {timer.status === "idle"
              ? "准备开始"
              : timer.status === "paused"
                ? "已暂停"
                : timer.status === "finished"
                  ? "休息结束"
                  : "恢复中"}
          </span>
        </div>
      </div>

      <div className="preset-row" aria-label="休息时长">
        {PRESETS.map((seconds) => (
          <button
            className={`preset ${selectedSeconds === seconds ? "selected" : ""}`}
            key={seconds}
            onClick={() => {
              setSelectedSeconds(seconds);
              if (timer.status === "idle" || timer.status === "finished") {
                setTimer({
                  durationMs: seconds * 1000,
                  endsAtMs: null,
                  pausedRemainingMs: null,
                  status: "idle",
                });
              }
            }}
            type="button"
          >
            {seconds < 60 ? `${seconds}s` : `${seconds / 60}m`}
          </button>
        ))}
      </div>

      <div className="timer-actions">
        {timer.status === "idle" || timer.status === "finished" ? (
          <button className="button button-accent button-wide" onClick={start} type="button">
            开始休息
          </button>
        ) : (
          <>
            <button
              className="button button-secondary"
              onClick={() =>
                setTimer((current) =>
                  current.status === "paused"
                    ? resumeRestTimer(current, Date.now())
                    : pauseRestTimer(current, Date.now()),
                )
              }
              type="button"
            >
              {timer.status === "paused" ? "继续" : "暂停"}
            </button>
            <button
              className="button button-secondary"
              onClick={() =>
                setTimer((current) => addRestTime(current, 30_000, Date.now()))
              }
              type="button"
            >
              +30s
            </button>
          </>
        )}
        <button className="button button-ghost" onClick={reset} type="button" aria-label="重置计时器">
          重置
        </button>
      </div>
      <p className="timer-note">基于结束时间戳计时，切到后台再回来不会漂移。</p>
    </section>
  );
}
