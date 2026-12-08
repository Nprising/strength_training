import { describe, expect, it } from "vitest";
import { formatTimer, getRestTimerSnapshot } from "./restTimer";

describe("timestamp-driven rest timer", () => {
  it("未启动时显示完整时长", () => {
    const snapshot = getRestTimerSnapshot({
      startedAt: null,
      durationMs: 90_000,
      now: 10_000,
    });

    expect(snapshot.remainingSeconds).toBe(90);
    expect(snapshot.hasStarted).toBe(false);
  });

  it("注入假时钟验证倒计时，而非依赖 interval 的触发次数", () => {
    const startedAt = 1_700_000_000_000;
    const after30Seconds = getRestTimerSnapshot({
      startedAt,
      durationMs: 90_000,
      now: startedAt + 30_000,
    });
    const afterNinetySeconds = getRestTimerSnapshot({
      startedAt,
      durationMs: 90_000,
      now: startedAt + 90_000,
    });

    expect(after30Seconds.remainingSeconds).toBe(60);
    expect(after30Seconds.progress).toBeCloseTo(1 / 3);
    expect(afterNinetySeconds.remainingSeconds).toBe(0);
    expect(afterNinetySeconds.isComplete).toBe(true);
  });

  it("模拟切后台十分钟后回来，计时直接按时间戳完成", () => {
    const startedAt = 100;
    const snapshot = getRestTimerSnapshot({
      startedAt,
      durationMs: 60_000,
      now: startedAt + 600_000,
    });

    expect(snapshot.remainingMs).toBe(0);
    expect(snapshot.isComplete).toBe(true);
    expect(snapshot.progress).toBe(1);
  });

  it("格式化超过一分钟和归零的时间", () => {
    expect(formatTimer(90)).toBe("01:30");
    expect(formatTimer(0)).toBe("00:00");
  });
});
