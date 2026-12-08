import type { ExerciseHistoryPoint } from "../domain/pr";
import { buildLineChartGeometry } from "../domain/charts";
import { formatWeight } from "../domain/units";
import type { Unit } from "../types";

interface LineChartProps {
  history: ExerciseHistoryPoint[];
  unit: Unit;
}

function linePath(points: Array<{ x: number; y: number }>): string {
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
}

export function LineChart({ history, unit }: LineChartProps) {
  if (history.length === 0) {
    return (
      <div className="empty-chart">
        <span className="empty-chart-mark">↗</span>
        <strong>还没有趋势数据</strong>
        <p>完成这个动作的训练后，顶组和估算 1RM 会在这里出现。</p>
      </div>
    );
  }

  const geometry = buildLineChartGeometry(
    history.map((point) => point.topWeightKg),
    history.map((point) => point.estimated1RmKg),
  );
  const ticks = [geometry.maxValue, (geometry.maxValue + geometry.minValue) / 2, geometry.minValue];
  const labelIndexes = new Set(
    history.length === 1
      ? [0]
      : [0, Math.floor((history.length - 1) / 2), history.length - 1],
  );

  return (
    <div className="chart-wrap">
      <div className="legend">
        <span><i className="legend-dot lime" />顶组重量</span>
        <span><i className="legend-dot orange" />估算 1RM</span>
      </div>
      <svg className="line-chart" viewBox={`0 0 ${geometry.width} ${geometry.height}`} role="img" aria-label="动作顶组重量和估算 1RM 趋势折线图">
        {ticks.map((tick, index) => {
          const y =
            22 +
            (index / 2) * (geometry.height - 22 - 38);
          return (
            <g key={`tick-${index}`}>
              <line className="chart-grid" x1="54" x2={geometry.width - 18} y1={y} y2={y} />
              <text className="chart-axis-label" x="46" y={y + 4} textAnchor="end">
                {formatWeight(tick, unit)}
              </text>
            </g>
          );
        })}
        {geometry.topSeries.length > 1 && (
          <path className="series-line top-line" d={linePath(geometry.topSeries)} />
        )}
        {geometry.estimateSeries.length > 1 && (
          <path className="series-line estimate-line" d={linePath(geometry.estimateSeries)} />
        )}
        {geometry.estimateSeries.map((point, index) => (
          <circle className="estimate-point" cx={point.x} cy={point.y} key={`estimate-${index}`} r="4">
            <title>{`${history[index].date} · 估算 1RM ${formatWeight(point.value, unit)} ${unit}`}</title>
          </circle>
        ))}
        {geometry.topSeries.map((point, index) => (
          <circle className="top-point" cx={point.x} cy={point.y} key={`top-${index}`} r="4.5">
            <title>{`${history[index].date} · 顶组 ${formatWeight(point.value, unit)} ${unit}`}</title>
          </circle>
        ))}
        {history.map((point, index) =>
          labelIndexes.has(index) ? (
            <text
              className="chart-axis-label"
              key={`date-${index}`}
              textAnchor={history.length === 1 ? "middle" : index === 0 ? "start" : index === history.length - 1 ? "end" : "middle"}
              x={geometry.topSeries[index].x}
              y={geometry.height - 12}
            >
              {point.date.slice(5).replace("-", "/")}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}
