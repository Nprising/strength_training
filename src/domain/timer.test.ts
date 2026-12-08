import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRestTimer,
  getRemainingMs,
  pauseRestTimer,
  resumeRestTimer,
  withRemainingAt,
} from "./timer";

describe("timestamp-based rest timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not lose time while the page is in the background", () => {
    const startedAt = Date.now();
    let timer = createRestTimer(90_000, startedAt);
    expect(getRemainingMs(timer, startedAt)).toBe(90_000);

    vi.setSystemTime(startedAt + 3_600_000);
    const afterBackground = Date.now();
    expect(getRemainingMs(timer, afterBackground)).toBe(0);

    timer = withRemainingAt(timer, afterBackground);
    expect(timer.status).toBe("finished");
  });

  it("pauses and resumes from the injected clock without drift", () => {
    const startedAt = Date.now();
    let timer = createRestTimer(90_000, startedAt);

    vi.setSystemTime(startedAt + 20_000);
    timer = pauseRestTimer(timer, Date.now());
    expect(getRemainingMs(timer, Date.now())).toBe(70_000);

    vi.setSystemTime(startedAt + 120_000);
    expect(getRemainingMs(timer, Date.now())).toBe(70_000);
    timer = resumeRestTimer(timer, Date.now());
    expect(getRemainingMs(timer, Date.now())).toBe(70_000);

    vi.setSystemTime(startedAt + 190_000);
    expect(getRemainingMs(timer, Date.now())).toBe(0);
  });
});
