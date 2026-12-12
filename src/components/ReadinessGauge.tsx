import type { T } from './ui';

export function ReadinessGauge({
  percentage,
  grade,
  ready,
  assessed,
  size = 148,
  t,
}: {
  percentage: number;
  grade: number;
  ready: boolean;
  assessed: boolean;
  size?: number;
  t: T;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage || 0)));
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor = !assessed
    ? '#a3b3ab'
    : clamped >= 80
      ? '#2e6956'
      : clamped >= 65
        ? '#3b8269'
        : clamped >= 50
          ? '#d98a2b'
          : '#c9534b';

  return (
    <div className="readiness-gauge">
      <div className="gauge-ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--line)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 0.6s ease' }}
          />
        </svg>
        <div className="gauge-center">
          <strong>{clamped}%</strong>
          <span>
            {!assessed
              ? t('Нема квиз', 'Pa kuiz')
              : ready
                ? t('Подготвен', 'I gatshëm')
                : t('За вежбање', 'Për praktikë')}
          </span>
        </div>
      </div>
      <div className="gauge-meta">
        <span className={'badge ' + (ready ? 'green' : assessed ? 'peach' : '')}>
          {t('Прогнозирана оценка', 'Nota e parashikuar')}: <b>{assessed ? `${grade}/10` : '—'}</b>
        </span>
      </div>
    </div>
  );
}
