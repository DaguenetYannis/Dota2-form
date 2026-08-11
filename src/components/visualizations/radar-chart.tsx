import { heroMetricIds } from '@/domain/entities/player-hero-evaluation';
import { heroMetricCopy, type RadarSeries } from '@/lib/hero-metrics';

export function RadarChart({ series }: { series: RadarSeries[] }) {
  const size = 320;
  const center = size / 2;
  const maxRadius = 118;
  const axisCount = heroMetricIds.length;
  const palette = ['#f07f68', '#e9c46a', '#6ec6d9'];

  function pointFor(index: number, value: number) {
    const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2;
    const radius = (value / 5) * maxRadius;
    return {
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius,
    };
  }

  function axisPoint(index: number) {
    const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2;
    return {
      x: center + Math.cos(angle) * maxRadius,
      y: center + Math.sin(angle) * maxRadius,
    };
  }

  return (
    <div>
      <svg
        aria-label={`Radar personnel comparant ${series
          .map((item) => item.heroName)
          .join(', ')}`}
        className="h-auto w-full max-w-[420px]"
        role="img"
        viewBox={`0 0 ${size} ${size}`}
      >
        {[1, 2, 3, 4, 5].map((level) => {
          const points = heroMetricIds
            .map((_, index) => pointFor(index, level))
            .map((point) => `${point.x},${point.y}`)
            .join(' ');
          return (
            <polygon
              key={level}
              fill="none"
              points={points}
              stroke="rgba(255,255,255,0.12)"
            />
          );
        })}
        {heroMetricIds.map((metricId, index) => {
          const point = axisPoint(index);
          return (
            <g key={metricId}>
              <line
                stroke="rgba(255,255,255,0.16)"
                x1={center}
                x2={point.x}
                y1={center}
                y2={point.y}
              />
              <text
                fill="rgba(245,239,231,0.86)"
                fontSize="10"
                textAnchor="middle"
                x={center + (point.x - center) * 1.16}
                y={center + (point.y - center) * 1.16}
              >
                {heroMetricCopy[metricId].label}
              </text>
            </g>
          );
        })}
        {series.map((item, seriesIndex) => {
          const color = palette[seriesIndex % palette.length];
          const points = item.points
            .map((point, index) => pointFor(index, point.value))
            .map((point) => `${point.x},${point.y}`)
            .join(' ');
          return (
            <g key={item.heroId}>
              <polygon
                fill={seriesIndex === 0 ? `${color}44` : 'transparent'}
                points={points}
                stroke={color}
                strokeDasharray={seriesIndex === 1 ? '5 4' : undefined}
                strokeWidth="2"
              />
              {item.points.map((point, index) => {
                const position = pointFor(index, point.value);
                return (
                  <circle
                    key={point.metricId}
                    cx={position.x}
                    cy={position.y}
                    fill={color}
                    r={3}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex flex-wrap gap-3 text-sm text-[var(--text-secondary)]">
        {series.map((item, index) => (
          <span key={item.heroId}>
            Série {index + 1}: {item.heroName}
          </span>
        ))}
      </div>
    </div>
  );
}
