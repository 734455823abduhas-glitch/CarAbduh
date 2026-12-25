import {useRef, useState} from 'react';

interface SteeringWheelProps {
  /** القيمة الفعلية (-1..1) لدوران الدركسون */
  value: number;
  onChange: (steer: number) => void;
}

/**
 * مقود (دركسون) دائري واقعي يعمل باللمس ويعود تلقائياً إلى المنتصف عند الإفلات.
 */
export function SteeringWheel({value, onChange}: SteeringWheelProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startAngleRef = useRef(0);
  const baseValueRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  const getPointerAngle = (e: React.PointerEvent) => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    draggingRef.current = true;
    setDragging(true);
    startAngleRef.current = getPointerAngle(e);
    baseValueRef.current = value;
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.preventDefault();
    const angle = getPointerAngle(e);
    let delta = angle - startAngleRef.current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const next = Math.max(-1, Math.min(1, baseValueRef.current + delta / 1.55));
    onChange(next);
  };

  const handleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.preventDefault();
    draggingRef.current = false;
    setDragging(false);
    onChange(0);
  };

  const deg = value * 105;

  return (
    <div
      ref={wheelRef}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onContextMenu={(e) => e.preventDefault()}
      className="touch-control relative w-[124px] h-[124px] sm:w-[144px] sm:h-[144px] rounded-full cursor-grab active:cursor-grabbing flex items-center justify-center"
      aria-label="مقود التوجيه"
    >
      <div
        className={`w-full h-full ${dragging ? '' : 'transition-transform duration-150 ease-out'}`}
        style={{transform: `rotate(${deg}deg)`}}
      >
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-lg">
          {/* إطار خارجي سميك */}
          <circle
            cx="80"
            cy="80"
            r="64"
            fill="rgba(22, 17, 13, 0.25)"
            stroke="rgba(34, 28, 22, 0.92)"
            strokeWidth="16"
          />
          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke="rgba(218, 192, 150, 0.28)"
            strokeWidth="2"
          />
          {/* علامة المنتصف العلوية */}
          <rect x="74" y="9" width="12" height="16" rx="3" fill="#e8a93c" />
          {/* أضلاع الدركسون */}
          <path d="M22 76 L62 76 L62 88 L22 88 Z" fill="#2c251e" stroke="#6d5d4a" strokeWidth="1.2" />
          <path d="M98 76 L138 76 L138 88 L98 88 Z" fill="#2c251e" stroke="#6d5d4a" strokeWidth="1.2" />
          <path d="M72 96 L88 96 L88 138 L72 138 Z" fill="#2c251e" stroke="#6d5d4a" strokeWidth="1.2" />
          {/* مركز الدركسون */}
          <circle cx="80" cy="80" r="24" fill="#221c16" stroke="#c89646" strokeWidth="2.4" />
          <text
            x="80"
            y="84"
            textAnchor="middle"
            fill="#e8d8bd"
            fontSize="11"
            fontWeight="700"
            fontFamily="IBM Plex Mono, monospace"
          >
            4x4
          </text>
        </svg>
      </div>
    </div>
  );
}
