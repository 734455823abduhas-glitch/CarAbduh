import type {MinimapData, MinimapPoint, MinimapTrafficDot} from '../game/types';

interface MinimapProps {
  data: MinimapData | null;
  playerPos: MinimapPoint;
  playerHeadingRad?: number;
  nearestRoadPos?: MinimapPoint | null;
  nextCheckpointPos?: MinimapPoint | null;
  isOffRoad?: boolean;
  trafficDots?: MinimapTrafficDot[];
  progress: number;
  size?: number;
  circular?: boolean;
  className?: string;
}

/**
 * خريطة مصغرة رادارية (تدعم الشكل الدائري للوحة القيادة الأفقي):
 * تعرض انحناء الطريق، نقاط المحطات، أيقونات محطات الوقود، خط العودة للطريق،
 * وسهم اتجاه السيارة الدقيق (360°).
 */
export function Minimap({
  data,
  playerPos,
  playerHeadingRad = 0,
  nearestRoadPos = null,
  nextCheckpointPos = null,
  isOffRoad = false,
  trafficDots = [],
  progress,
  size = 104,
  circular = false,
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

  const arrowDeg = (-playerHeadingRad * 180) / Math.PI;
  const clipId = circular ? 'minimap-circle-clip' : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`block shrink-0 ${circular ? 'rounded-full' : ''} ${className}`}
      aria-label="خريطة المسار الرادارية"
    >
      {circular && (
        <defs>
          <clipPath id={clipId}>
            <circle cx="50" cy="50" r="48" />
          </clipPath>
        </defs>
      )}

      {circular ? (
        <circle
          cx="50"
          cy="50"
          r="48.5"
          fill="rgba(16, 13, 10, 0.8)"
          stroke="rgba(232, 184, 96, 0.42)"
          strokeWidth="2"
        />
      ) : (
        <rect x="0" y="0" width="100" height="100" rx="10" fill="rgba(16, 13, 10, 0.78)" />
      )}

      <g clipPath={clipId ? `url(#${clipId})` : undefined}>
        {/* دوائر رادار خفيفة */}
        <circle cx="50" cy="50" r="22" fill="none" stroke="rgba(220,192,150,0.1)" strokeWidth="0.8" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(220,192,150,0.08)" strokeWidth="0.8" />
        <text x="50" y="10" textAnchor="middle" fill="rgba(232,199,145,0.65)" fontSize="6.5" fontWeight="700">
          ش
        </text>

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

        {/* خط إرشادي متقطع يربط السيارة بأقرب نقطة على الطريق عند الخروج للفرعيات */}
        {isOffRoad && nearestRoadPos && (
          <line
            x1={playerPos.x}
            y1={playerPos.y}
            x2={nearestRoadPos.x}
            y2={nearestRoadPos.y}
            stroke="#f0b446"
            strokeWidth="1.6"
            strokeDasharray="2.8 2.2"
            strokeLinecap="round"
          />
        )}

        {/* علامات المطبات والعقبات القادمة */}
        {data.hazards.map((hz, i) =>
          hz.t >= progress - 0.03 ? (
            <circle
              key={`hz-${i}`}
              cx={hz.x}
              cy={hz.y}
              r={hz.type === 'hairpin' ? 2.1 : 1.5}
              fill={hz.type === 'hairpin' ? '#f29f38' : '#ffd866'}
              opacity="0.82"
            />
          ) : null,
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
              r={isLast ? 3.8 : 2.1}
              fill={isLast ? '#4fb372' : reached ? '#e8a93c' : '#efe3cd'}
              stroke="#1b1510"
              strokeWidth="0.9"
            />
          );
        })}

        {/* أيقونات محطات الوقود على الخريطة (خضراء/ذهبية واضحة) */}
        {(data.fuelStations ?? []).map((fs) => (
          <g key={fs.id} transform={`translate(${fs.x.toFixed(1)} ${fs.y.toFixed(1)})`}>
            <circle r="4.3" fill="#185434" stroke="#f2c144" strokeWidth="1.1" />
            <rect x="-1.7" y="-2.2" width="3.1" height="4.4" rx="0.5" fill="#fff3d2" />
            <rect x="-1.1" y="-1.5" width="1.9" height="1.3" fill="#185434" />
            <line x1="1.6" y1="-0.8" x2="2.5" y2="1.2" stroke="#fff3d2" strokeWidth="0.7" strokeLinecap="round" />
          </g>
        ))}

        {/* حلقة تحديد المحطة التالية */}
        {nextCheckpointPos && (
          <circle
            cx={nextCheckpointPos.x}
            cy={nextCheckpointPos.y}
            r="5.6"
            fill="none"
            stroke="#56c484"
            strokeWidth="1.2"
            strokeDasharray="2.2 1.6"
          />
        )}

        {/* السيارات القادمة (رادار حي) */}
        {trafficDots.map((tr, i) => (
          <circle
            key={`tr-${i}`}
            cx={tr.x}
            cy={tr.y}
            r={2.3}
            fill="#58c7ff"
            stroke="#101010"
            strokeWidth="0.7"
          />
        ))}

        {/* سهم موقع واتجاه اللاعب (360°) */}
        <g transform={`translate(${playerPos.x.toFixed(1)} ${playerPos.y.toFixed(1)}) rotate(${arrowDeg.toFixed(1)})`}>
          <polygon
            points="0,-5.8 4.2,4.4 0,2.2 -4.2,4.4"
            fill="#f05a3a"
            stroke="#fff6e5"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}
