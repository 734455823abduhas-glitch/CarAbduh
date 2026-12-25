import type {MinimapData, MinimapPoint} from '../game/types';

interface MinimapProps {
  data: MinimapData | null;
  playerPos: MinimapPoint;
  progress: number;
  size?: number;
  className?: string;
}

/**
 * خريطة مصغرة SVG للمسار الجبلي المتعرج مع نقاط المحطات وموقع السيارة الحالي
 */
export function Minimap({data, playerPos, progress, size = 104, className = ''}: MinimapProps) {
  if (!data || data.points.length < 2) return null;

  const fullPath = data.points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const splitIndex = Math.max(1, Math.min(data.points.length - 1, Math.round(progress * (data.points.length - 1))));
  const donePath = data.points
    .slice(0, splitIndex + 1)
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`block shrink-0 ${className}`}
      aria-label="خريطة المسار"
    >
      {/* خلفية جغرافية هادئة بدون تشويش */}
      <rect x="0" y="0" width="100" height="100" rx="10" fill="rgba(20, 15, 11, 0.72)" />
      {/* خطوط كنتورية رمزية */}
      <path d="M 8 28 Q 42 18 92 34" stroke="rgba(220,192,150,0.08)" strokeWidth="1" fill="none" />
      <path d="M 6 66 Q 50 54 94 70" stroke="rgba(220,192,150,0.08)" strokeWidth="1" fill="none" />

      {/* المسار الكامل */}
      <path
        d={fullPath}
        fill="none"
        stroke="rgba(218, 195, 160, 0.34)"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* الجزء المقطوع */}
      {progress > 0.01 && (
        <path
          d={donePath}
          fill="none"
          stroke="#e8a93c"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* علامات نقاط التفتيش */}
      {data.checkpoints.map((cp, idx) => {
        const isLast = idx === data.checkpoints.length - 1;
        const reached = progress >= cp.t;
        return (
          <circle
            key={cp.name}
            cx={cp.x}
            cy={cp.y}
            r={isLast ? 3.5 : 2.2}
            fill={isLast ? '#4fb372' : reached ? '#e8a93c' : '#efe3cd'}
            stroke="#1b1510"
            strokeWidth="1"
          />
        );
      })}

      {/* موقع اللاعب */}
      <circle
        cx={playerPos.x}
        cy={playerPos.y}
        r="4.2"
        fill="#f05a3a"
        stroke="#fff6e5"
        strokeWidth="1.6"
      />
    </svg>
  );
}
