import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExerciseLineChart, VolumeBarChart } from "./ActivityCharts";

describe("SVG chart edge states", () => {
  it("空历史渲染空状态", () => {
    const html = renderToStaticMarkup(
      createElement(ExerciseLineChart, {
        history: [],
        unit: "kg",
        exerciseName: "杠铃卧推",
      }),
    );

    expect(html).toContain("还没有趋势");
    expect(html).not.toContain("<svg");
  });

  it("单点历史仍绘制一个可定位的数据点", () => {
    const html = renderToStaticMarkup(
      createElement(ExerciseLineChart, {
        history: [
          {
            workoutId: "w1",
            date: "2026-12-06",
            createdAt: "2026-12-06T10:00:00.000Z",
            topWeightKg: 100,
            estimated1RmKg: 116.667,
            isWeightPr: true,
            isEstimated1RmPr: true,
          },
        ],
        unit: "kg",
        exerciseName: "杠铃卧推",
      }),
    );

    expect(html).toContain("<svg");
    expect(html).toContain("point-weight");
    expect(html).toContain("point-estimate");
    expect(html).not.toContain("<polyline");
  });

  it("空训练量渲染空状态", () => {
    const html = renderToStaticMarkup(
      createElement(VolumeBarChart, {
        unit: "kg",
        data: [
          { weekStart: "2026-11-30", label: "11/30", volumeKg: 0 },
        ],
      }),
    );

    expect(html).toContain("还没有训练量");
  });
});
