export interface RestTimerSnapshot {
  remainingMs: number;
  remainingSeconds: number;
  progress: number;
  isComplete: boolean;
  hasStarted: boolean;
}

export function getRestTimerSnapshot(input: {
  startedAt: number | null;
  durationMs: number;
  now: number;
}): RestTimerSnapshot {
  if (input.startedAt === null) {
    return {
      remainingMs: input.durationMs,
      remainingSeconds: Math.ceil(input.durationMs / 1000),
      progress: 0,
      isComplete: false,
      hasStarted: false,
    };
  }

  const safeDuration = Math.max(0, input.durationMs);
  const elapsed = Math.max(0, input.now - input.startedAt);
  const remainingMs = Math.max(0, safeDuration - elapsed);
  return {
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
    progress:
      safeDuration === 0 ? 1 : Math.min(1, Math.max(0, elapsed / safeDuration)),
    isComplete: remainingMs === 0,
    hasStarted: true,
  };
}

export function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
