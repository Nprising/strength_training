import type { ExerciseHistoryPoint, WeeklyVolume } from "../lib/prs";
import type { Unit } from "../types";
import { formatNumber, formatWeight, kgToDisplay } from "../lib/units";
import { shortDate } from "../lib/date";

interface ExerciseLineChartProps {
  history: ExerciseHistoryPoint[];
  unit: Unit;
  exerciseName: string;
}

export function ExerciseLineChart({
  history,
  unit,
  exerciseName,
}: ExerciseLineChartProps) {
  if (history.length === 0) {
    return (
      <div className="chart-empty">
        <span className="empty-glyph" aria-hidden="true">↗</span>
        <strong>还没有趋势</strong>
        <p>记录一次「{exerciseName}」后，这里会出现顶组重量与估算 1RM。</p>
      </div>
    );
  }

  const width = 720;
  const height = 286;
  const padding = { top: 22, right: 24, bottom: 42, left: 62 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const allValues = history.flatMap((point) => [
    kgToDisplay(point.topWeightKg, unit),
    kgToDisplay(point.estimated1RmKg, unit),
  ]);
  let yMin = Math.min(...allValues);
  let yMax = Math.max(...allValues);
  if (yMax - yMin < 1) {
    yMin = Math.max(0, yMin - 5);
    yMax += 5;
  } else {
    const pad = (yMax - yMin) * 0.16;
    yMin = Math.max(0, yMin - pad);
    yMax += pad;
  }

  const xFor = (index: number) =>
    padding.left +
    (history.length === 1 ? plotWidth / 2 : (index / (history.length - 1)) * plotWidth);
  const yFor = (valueKg: number) =>
    padding.top +
    (1 - (kgToDisplay(valueKg, unit) - yMin) / (yMax - yMin)) * plotHeight;
  const weightPoints = history.map((point, index) => ({
    x: xFor(index),
    y: yFor(point.topWeightKg),
    point,
  }));
  const estimatePoints = history.map((point, index) => ({
    x: xFor(index),
    y: yFor(point.estimated1RmKg),
    point,
  }));
  const xLabelIndexes =
    history.length <= 1
      ? [0]
      : history.length === 2
        ? [0, 1]
        : [...new Set([0, Math.floor((history.length - 1) / 3), Math.floor(((history.length - 1) * 2) / 3), history.length - 1])];
  const yTicks = [0, 0.5, 1].map((ratio) => yMax - (yMax - yMin) * ratio);

  return (
    <div className="svg-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${exerciseName} 顶组与估算 1RM 趋势`}>
        {yTicks.map((tick) => {
          const y =
            padding.top +
            (1 - (tick - yMin) / (yMax - yMin || 1)) * plotHeight;
          return (
            <g key={tick}>
              <line
                className="chart-gridline"
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
              />
              <text className="chart-axis-label" x={padding.left - 12} y={y + 4} textAnchor="end">
                {formatNumber(tick, 1)}
              </text>
            </g>
          );
        })}
        <text className="chart-axis-suffix" x="11" y="18">{unit}</text>

        {weightPoints.length > 1 && (
          <polyline
            className="line-weight"
            points={weightPoints.map(({ x, y }) => `${x},${y}`).join(" ")}
          />
        )}
        {estimatePoints.length > 1 && (
          <polyline
            className="line-estimate"
            points={estimatePoints.map(({ x, y }) => `${x},${y}`).join(" ")}
          />
        )}

        {weightPoints.map(({ x, y, point }) => (
          <circle
            className="point-weight"
            cx={x}
            cy={y}
            key={`weight-${point.workoutId}`}
            r={point.isWeightPr ? 5.5 : 4}
          >
            <title>{`${point.date} 顶组 ${formatWeight(point.topWeightKg, unit, 3)}${point.isWeightPr ? " · PR" : ""}`}</title>
          </circle>
        ))}
        {estimatePoints.map(({ x, y, point }) => (
          <circle
            className="point-estimate"
            cx={x}
            cy={y}
            key={`estimate-${point.workoutId}`}
            r={point.isEstimated1RmPr ? 5.5 : 4}
          >
            <title>{`${point.date} 估算 1RM ${formatWeight(point.estimated1RmKg, unit, 3)}${point.isEstimated1RmPr ? " · PR" : ""}`}</title>
          </circle>
        ))}

        {xLabelIndexes.map((index) => (
          <text
            className="chart-axis-label"
            key={history[index].workoutId}
            textAnchor={history.length === 1 ? "middle" : index === 0 ? "start" : index === history.length - 1 ? "end" : "middle"}
            x={xFor(index)}
            y={height - 15}
          >
            {shortDate(history[index].date)}
          </text>
        ))}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-weight" />历史顶组</span>
        <span><i className="legend-estimate" />估算 1RM</span>
        <span className="chart-hint">空心点代表 PR</span>
      </div>
    </div>
  );
}

export function VolumeBarChart({
  data,
  unit,
}: {
  data: WeeklyVolume[];
  unit: Unit;
}) {
  if (data.every((week) => week.volumeKg === 0)) {
    return (
      <div className="chart-empty">
        <span className="empty-glyph bars" aria-hidden="true">▥</span>
        <strong>还没有训练量</strong>
        <p>完成训练记录后，这里会按周汇总重量 × 次数的总训练量。</p>
      </div>
    );
  }

  const width = 720;
  const height = 286;
  const padding = { top: 22, right: 20, bottom: 42, left: 62 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const displayValues = data.map((week) => kgToDisplay(week.volumeKg, unit));
  const yMax = Math.max(...displayValues, 1) * 1.14;
  const slot = plotWidth / data.length;
  const barWidth = Math.min(54, slot * 0.58);
  const currentTotal = data[data.length - 1]?.volumeKg ?? 0;

  return (
    <div className="svg-chart">
      <div className="chart-callout">
        <span>本周训练量</span>
        <strong>{formatWeight(currentTotal, unit, 3)}</strong>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="近八周训练量柱状图">
        {[0, 0.5, 1].map((ratio) => {
          const y = padding.top + plotHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                className="chart-gridline"
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
              />
              <text
                className="chart-axis-label"
                x={padding.left - 12}
                y={y + 4}
                textAnchor="end"
              >
                {formatNumber(yMax * ratio, 0)}
              </text>
            </g>
          );
        })}
        <text className="chart-axis-suffix" x="11" y="18">{unit}</text>
        {data.map((week, index) => {
          const heightValue = (displayValues[index] / yMax) * plotHeight;
          const x = padding.left + slot * index + (slot - barWidth) / 2;
          const y = padding.top + plotHeight - heightValue;
          return (
            <g key={week.weekStart}>
              <rect
                className={index === data.length - 1 ? "volume-bar current" : "volume-bar"}
                height={Math.max(0, heightValue)}
                rx="7"
                width={barWidth}
                x={x}
                y={y}
              >
                <title>{`${week.label} 当周 ${formatWeight(week.volumeKg, unit, 3)}`}</title>
              </rect>
              <text
                className="chart-axis-label"
                textAnchor="middle"
                x={x + barWidth / 2}
                y={height - 15}
              >
                {week.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
