import { describe, expect, it } from "vitest";
import { buildLineChartGeometry } from "./charts";

describe("chart geometry", () => {
  it("returns safe empty series for an exercise with no history", () => {
    const geometry = buildLineChartGeometry([], []);

    expect(geometry.topSeries).toEqual([]);
    expect(geometry.estimateSeries).toEqual([]);
    expect(geometry.minValue).toBe(0);
    expect(geometry.maxValue).toBe(0);
  });

  it("centers a single data point and keeps all coordinates finite", () => {
    const geometry = buildLineChartGeometry([100], [116.666]);

    expect(geometry.topSeries).toHaveLength(1);
    expect(geometry.estimateSeries).toHaveLength(1);
    expect(geometry.topSeries[0].x).toBe(378);
    expect(Number.isFinite(geometry.topSeries[0].y)).toBe(true);
    expect(Number.isFinite(geometry.estimateSeries[0].y)).toBe(true);
  });
});
