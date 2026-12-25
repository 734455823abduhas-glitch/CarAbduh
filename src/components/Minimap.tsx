import type {MinimapData, MinimapPoint, MinimapTrafficDot} from '../game/types';

interface MinimapProps {
  data: MinimapData | null;
  playerPos: MinimapPoint;
  trafficDots?: MinimapTrafficDot[];
  progress: number;
  size?: number;
  className?: string;
}

/**
 * خريطة مصغرة رادارية (Radar Minimap):
 * تعرض انحناء الطريق، نقاط المحطات والوقود، المطبات/المنعطفات، والسيارات القادمة/المتوقفة مباشرة.
 */
export function Minimap({
  data,
  playerPos,
  trafficDots = [],
  progress,
  size = 104,
  className = '',
}: MinimapProps) {
  if (!data || data.points.length < 2) return null;

  const fullPath = data.points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const splitIndex = Math.max(
    1,
    Math.min(data.points.length - 1, Math.round(progress * (data.points.length - 1))),
  );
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
      aria-label="خريطة المسار الرادارية"
    >
      <rect x="0" y="0" width="100" height="100" rx="10" fill="rgba(16, 13, 10, 0.78)" />
      {/* دوائر رادار خفيفة */}
      <circle cx="50" cy="50" r="22" fill="none" stroke="rgba(220,192,150,0.08)" strokeWidth="0.8" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(220,192,150,0.08)" strokeWidth="0.8" />

      {/* المسار الكامل */}
      <path
        d={fullPath}
        fill="none"
        stroke="rgba(218, 195, 160, 0.32)"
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

      {/* علامات المطبات والعقبات القادمة (أصفر) */}
      {data.hazards.map((hz, i) =>
        hz.t >= progress - 0.03 ? (
          <circle
            key={`hz-${i}`}
            cx={hz.x}
            cy={hz.y}
            r={hz.type === 'hairpin' ? 2.4 : 1.7}
            fill={hz.type === 'hairpin' ? '#f29f38' : '#ffd866'}
            opacity="0.88"
          />
        ) : null,
      )}

      {/* علامات نقاط التفتيش ومحطات الوقود */}
      {data.checkpoints.map((cp, idx) => {
        const isLast = idx === data.checkpoints.length - 1;
        const reached = progress >= cp.t;
        return (
          <circle
            key={cp.name}
            cx={cp.x}
            cy={cp.y}
            r={isLast ? 3.8 : cp.hasFuel ? 3.1 : 2.2}
            fill={isLast ? '#4fb372' : cp.hasFuel ? '#32c97a' : reached ? '#e8a93c' : '#efe3cd'}
            stroke="#1b1510"
            strokeWidth="0.9"
          />
        );
      })}

      {/* السيارات القادمة والمتوقفة (رادار حي) */}
      {trafficDots.map((tr, i) => (
        <circle
          key={`tr-${i}`}
          cx={tr.x}
          cy={tr.y}
          r={tr.kind === 'oncoming' ? 2.6 : 2.1}
          fill={tr.kind === 'oncoming' ? '#58c7ff' : '#d6b26f'}
          stroke="#101010"
          strokeWidth="0.7"
        />
      ))}

      {/* موقع اللاعب */}
      <circle
        cx={playerPos.x}
        cy={playerPos.y}
        r="4.2"
        fill="#f05a3a"
        stroke="#fff6e5"
        strokeWidth="1.5"
      />
    </svg>
  );
}
