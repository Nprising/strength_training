export interface RestTimerState {
  durationMs: number;
  endsAtMs: number | null;
  pausedRemainingMs: number | null;
  status: "running" | "paused" | "finished" | "idle";
}

export function createRestTimer(
  durationMs: number,
  nowMs: number,
): RestTimerState {
  return {
    durationMs,
    endsAtMs: nowMs + durationMs,
    pausedRemainingMs: null,
    status: "running",
  };
}

export function getRemainingMs(
  timer: RestTimerState,
  nowMs: number,
): number {
  if (timer.status === "idle") return timer.durationMs;
  if (timer.status === "paused") return timer.pausedRemainingMs ?? 0;
  if (timer.status === "finished") return 0;
  return Math.max(0, (timer.endsAtMs ?? nowMs) - nowMs);
}

export function withRemainingAt(timer: RestTimerState, nowMs: number): RestTimerState {
  if (timer.status === "running" && getRemainingMs(timer, nowMs) <= 0) {
    return {
      ...timer,
      endsAtMs: null,
      pausedRemainingMs: 0,
      status: "finished",
    };
  }
  return timer;
}

export function pauseRestTimer(
  timer: RestTimerState,
  nowMs: number,
): RestTimerState {
  const remaining = getRemainingMs(timer, nowMs);
  return {
    ...timer,
    endsAtMs: null,
    pausedRemainingMs: remaining,
    status: remaining > 0 ? "paused" : "finished",
  };
}

export function resumeRestTimer(
  timer: RestTimerState,
  nowMs: number,
): RestTimerState {
  const remaining = timer.pausedRemainingMs ?? timer.durationMs;
  return {
    ...timer,
    endsAtMs: nowMs + remaining,
    pausedRemainingMs: null,
    status: "running",
  };
}

export function addRestTime(
  timer: RestTimerState,
  additionalMs: number,
  nowMs: number,
): RestTimerState {
  if (timer.status === "paused" || timer.status === "idle") {
    return {
      ...timer,
      durationMs: timer.durationMs + additionalMs,
      pausedRemainingMs: (timer.pausedRemainingMs ?? timer.durationMs) + additionalMs,
    };
  }
  const base = Math.max(timer.endsAtMs ?? nowMs, nowMs);
  return {
    ...timer,
    durationMs: timer.durationMs + additionalMs,
    endsAtMs: base + additionalMs,
    pausedRemainingMs: null,
    status: "running",
  };
}

export function formatTimer(remainingMs: number): string {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60,
  ).padStart(2, "0")}`;
}
