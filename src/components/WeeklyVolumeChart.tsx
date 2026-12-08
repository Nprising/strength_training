import type { WeeklyVolumePoint } from "../domain/charts";
import { formatWeight } from "../domain/units";
import type { Unit } from "../types";

interface WeeklyVolumeChartProps {
  data: WeeklyVolumePoint[];
  unit: Unit;
}

export function WeeklyVolumeChart({ data, unit }: WeeklyVolumeChartProps) {
  const width = 720;
  const height = 260;
  const left = 54;
  const right = 18;
  const top = 24;
  const bottom = 42;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxVolume = Math.max(1, ...data.map((point) => point.volumeKg));
  const barGap = 12;
  const barWidth = Math.max(16, (plotWidth - barGap * (data.length + 1)) / data.length);

  return (
    <div className="chart-wrap">
      <svg className="bar-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="最近八周训练量柱状图">
        {[0, 0.5, 1].map((ratio) => {
          const y = top + plotHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line className="chart-grid" x1={left} x2={width - right} y1={y} y2={y} />
              <text className="chart-axis-label" x={left - 8} y={y + 4} textAnchor="end">
                {formatWeight(maxVolume * ratio, unit)}
              </text>
            </g>
          );
        })}
        {data.map((point, index) => {
          const barHeight =
            point.volumeKg === 0 ? 0 : (point.volumeKg / maxVolume) * plotHeight;
          const x = left + barGap + index * (barWidth + barGap);
          const y = top + plotHeight - barHeight;
          return (
            <g key={point.weekStart}>
              <rect
                className="volume-bar"
                height={Math.max(barHeight, point.volumeKg === 0 ? 2 : 0)}
                rx="5"
                width={barWidth}
                x={x}
                y={point.volumeKg === 0 ? top + plotHeight - 2 : y}
              >
                <title>{`${point.weekStart} 当周 · ${formatWeight(point.volumeKg, unit)} ${unit}`}</title>
              </rect>
              <text className="chart-axis-label" textAnchor="middle" x={x + barWidth / 2} y={height - 14}>
                {point.weekStart.slice(5).replace("-", "/")}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="chart-caption">周训练量 = Σ（次数 × 当组重量），以周一为每周起点。</p>
    </div>
  );
}
