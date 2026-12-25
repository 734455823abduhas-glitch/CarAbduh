import {useCallback, useEffect, useRef} from 'react';
import type {CockpitMotion, MirrorRects} from '../game/types';

interface CockpitOverlayProps {
  visible: boolean;
  mirrorsEnabled: boolean;
  steerVisual: number;
  cockpitPngUrl?: string | null;
  isWheelControl?: boolean;
  onSteerChange?: (val: number) => void;
  registerMotionListener: (fn: ((m: CockpitMotion) => void) | null) => void;
  onMirrorRects: (rects: MirrorRects) => void;
}

/**
 * طبقة المقصورة الداخلية الاحترافية (Cockpit Overlay):
 * - تدعم صورة حقيقية مفرّغة الزجاج على public/assets/cockpit.png (مُمرّرة من assets.ts)
 *   مع Fallback SVG مفصّل بزاوية أمامية مستقيمة (دركسون، طبلون، كونسول وسطي، ومرآة وسطية).
 * - الدركسون طبقة واحدة مستقلة تدور بسلاسة مع التوجيه دون تكرار، وتصبح قابلة للسحب مباشرةً في وضع المقود.
 * - اهتزاز واقعي خفيف (Head-bob) مرتبط بالمطبات والخروج عن الأسفلت عبر DOM ref مباشر (60 FPS).
 * - 3 إطارات مرايا شفافة (يسرى + وسطية + يمنى) تُعرض خلالها كاميرات Three.js الحقيقية مباشرة دون حجب الطريق.
 */
export function CockpitOverlay({
  visible,
  mirrorsEnabled,
  steerVisual,
  cockpitPngUrl,
  isWheelControl = false,
  onSteerChange,
  registerMotionListener,
  onMirrorRects,
}: CockpitOverlayProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const centerMirrorRef = useRef<HTMLDivElement | null>(null);
  const leftMirrorRef = useRef<HTMLDivElement | null>(null);
  const rightMirrorRef = useRef<HTMLDivElement | null>(null);

  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const startValRef = useRef(0);

  const handleWheelPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isWheelControl || !onSteerChange) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      draggingRef.current = true;
      startXRef.current = e.clientX;
      startValRef.current = steerVisual;
    },
    [isWheelControl, onSteerChange, steerVisual],
  );

  const handleWheelPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current || !onSteerChange) return;
      e.preventDefault();
      const dx = e.clientX - startXRef.current;
      const next = Math.max(-1, Math.min(1, startValRef.current + dx / 92));
      onSteerChange(next);
    },
    [onSteerChange],
  );

  const handleWheelPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      e.preventDefault();
      draggingRef.current = false;
      onSteerChange?.(0);
    },
    [onSteerChange],
  );

  // ربط حركة الاهتزاز والدركسون مباشرة بالـ DOM بدون إعادة رسم React
  useEffect(() => {
    if (!visible) {
      registerMotionListener(null);
      return;
    }
    registerMotionListener((m) => {
      if (shakeRef.current) {
        shakeRef.current.style.transform = `translate3d(${m.bobX.toFixed(1)}px, ${m.bobY.toFixed(1)}px, 0) rotate(${(m.rollDeg * 0.35).toFixed(2)}deg)`;
      }
      if (wheelRef.current) {
        wheelRef.current.style.transform = `rotate(${(m.steerVisual * 112).toFixed(1)}deg)`;
      }
    });
    return () => registerMotionListener(null);
  }, [visible, registerMotionListener]);

  // قياس إحداثيات نوافذ المرايا الثلاث لتطابق كاميرات Three.js بدقة
  useEffect(() => {
    if (!visible) {
      onMirrorRects({left: null, right: null, center: null});
      return;
    }

    const measure = () => {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const toRect = (el: HTMLDivElement | null) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) return null;
        return {
          x: r.left / vw,
          y: 1 - r.bottom / vh,
          w: r.width / vw,
          h: r.height / vh,
        };
      };
      onMirrorRects({
        center: toRect(centerMirrorRef.current),
        left: mirrorsEnabled ? toRect(leftMirrorRef.current) : null,
        right: mirrorsEnabled ? toRect(rightMirrorRef.current) : null,
      });
    };

    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    const ro = new ResizeObserver(measure);
    if (rootRef.current) ro.observe(rootRef.current);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      ro.disconnect();
      onMirrorRects({left: null, right: null, center: null});
    };
  }, [visible, mirrorsEnabled, onMirrorRects]);

  if (!visible) return null;

  return (
    <div ref={rootRef} dir="ltr" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
      {/* إطار المرايا الحقيقية — الزجاج شفاف تماماً لتظهر كاميرا Three.js الحية خلفه دون حجب الطريق */}
      {/* المرآة الوسطية (الخلفية) */}
      <div className="absolute top-[2.5%] left-1/2 -translate-x-1/2 flex flex-col items-center">
        <div className="w-1.5 h-2.5 bg-[#1d1b19] -mb-0.5 rounded-t-sm" />
        <div className="p-[3px] rounded-lg bg-[#181614] border border-[#4a4138] shadow-xl">
          <div
            ref={centerMirrorRef}
            className="w-[152px] h-[44px] sm:w-[196px] sm:h-[54px] rounded-md border border-white/15 bg-transparent relative overflow-hidden"
          >
            <span className="absolute bottom-0.5 right-1.5 text-[7.5px] font-bold text-white/60 drop-shadow">
              مرآة خلفية
            </span>
          </div>
        </div>
      </div>

      {/* المرآة الجانبية اليسرى */}
      <div className="absolute left-[1%] top-[34%] -translate-y-1/2">
        <div className="p-[3px] rounded-lg bg-[#171513] border border-[#4a4138] shadow-2xl">
          <div
            ref={leftMirrorRef}
            className={`w-[68px] h-[48px] sm:w-[96px] sm:h-[66px] rounded-md border border-white/20 relative overflow-hidden ${
              mirrorsEnabled ? 'bg-transparent' : 'bg-[#252c34]/85'
            }`}
          >
            {!mirrorsEnabled && (
              <div className="w-full h-full flex items-center justify-center text-[8px] text-white/55">
                يسار
              </div>
            )}
          </div>
        </div>
      </div>

      {/* المرآة الجانبية اليمنى */}
      <div className="absolute right-[1%] top-[34%] -translate-y-1/2">
        <div className="p-[3px] rounded-lg bg-[#171513] border border-[#4a4138] shadow-2xl">
          <div
            ref={rightMirrorRef}
            className={`w-[68px] h-[48px] sm:w-[96px] sm:h-[66px] rounded-md border border-white/20 relative overflow-hidden ${
              mirrorsEnabled ? 'bg-transparent' : 'bg-[#252c34]/85'
            }`}
          >
            {!mirrorsEnabled && (
              <div className="w-full h-full flex items-center justify-center text-[8px] text-white/55">
                يمين
              </div>
            )}
          </div>
        </div>
      </div>

      {/* طبقة المقصورة والطبلون القابلة للاهتزاز الخفيف */}
      <div
        ref={shakeRef}
        className="absolute inset-[-12px] will-change-transform"
        style={{transform: 'translate3d(0,0,0)'}}
      >
        {cockpitPngUrl ? (
          <img
            src={cockpitPngUrl}
            alt=""
            className="w-full h-full object-cover select-none"
            draggable={false}
          />
        ) : (
          /* Fallback برمجي مستقيم وأنيق لطبلون شاص 79 (طبلون + كونسول وسطي + عدادات + مسكة راكب) */
          <svg
            viewBox="0 0 1280 720"
            preserveAspectRatio="none"
            className="w-full h-full block"
          >
            <defs>
              <linearGradient id="dashTop" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#322c27" />
                <stop offset="40%" stopColor="#231f1b" />
                <stop offset="100%" stopColor="#12100d" />
              </linearGradient>
              <linearGradient id="dashTrim" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#726252" />
                <stop offset="50%" stopColor="#9b8770" />
                <stop offset="100%" stopColor="#655647" />
              </linearGradient>
              <linearGradient id="consoleGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2a2520" />
                <stop offset="100%" stopColor="#14110f" />
              </linearGradient>
              <linearGradient id="pillarShade" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#191613" />
                <stop offset="100%" stopColor="#2a2520" />
              </linearGradient>
              <linearGradient id="visorGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(16,14,12,0.92)" />
                <stop offset="100%" stopColor="rgba(16,14,12,0)" />
              </linearGradient>
            </defs>

            {/* ظل السقف العلوي */}
            <rect x="0" y="0" width="1280" height="36" fill="url(#visorGrad)" />

            {/* العمود الجانبي الأيسر (A-Pillar) نحيف لترك زاوية الرؤية واسعة */}
            <path d="M0 0 L58 0 L92 558 L0 600 Z" fill="url(#pillarShade)" opacity="0.95" />
            <path d="M52 0 L59 0 L93 558 L86 558 Z" fill="#4f463d" opacity="0.55" />

            {/* العمود الجانبي الأيمن (A-Pillar) */}
            <path d="M1280 0 L1222 0 L1188 558 L1280 600 Z" fill="url(#pillarShade)" opacity="0.95" />
            <path d="M1228 0 L1221 0 L1187 558 L1194 558 Z" fill="#4f463d" opacity="0.55" />

            {/* جسم الطبلون السفلي المستقيم مع ميلان خفيف واقعي */}
            <path
              d="M0 582 Q240 546 640 544 Q1040 546 1280 582 L1280 720 L0 720 Z"
              fill="url(#dashTop)"
            />
            <path
              d="M0 582 Q240 546 640 544 Q1040 546 1280 582"
              fill="none"
              stroke="#5c534a"
              strokeWidth="3.5"
              opacity="0.72"
            />
            {/* شريط الديكور الأفقي */}
            <path
              d="M110 622 Q640 606 1170 622"
              fill="none"
              stroke="url(#dashTrim)"
              strokeWidth="5"
              opacity="0.62"
            />

            {/* قبة العدادات خلف الدركسون */}
            <path
              d="M235 574 Q248 504 378 502 Q508 504 520 574 Z"
              fill="#171411"
              stroke="#4a4239"
              strokeWidth="2.5"
            />
            {/* مؤشرات ضوئية خفيفة داخل قبة العدادات */}
            <circle cx="322" cy="544" r="24" fill="#100f0d" stroke="#3c352f" strokeWidth="2" />
            <circle cx="380" cy="541" r="28" fill="#100f0d" stroke="#453d35" strokeWidth="2" />
            <circle cx="438" cy="544" r="20" fill="#100f0d" stroke="#3c352f" strokeWidth="2" />

            {/* الكونسول الوسطي المستقيم (مسجل + مكيف + زر فلشر + عصا دبل/قير) */}
            <rect
              x="560"
              y="548"
              width="160"
              height="172"
              rx="10"
              fill="url(#consoleGrad)"
              stroke="#4c443c"
              strokeWidth="2.5"
            />
            {/* فتحات المكيف الوسطية */}
            <rect x="576" y="560" width="58" height="24" rx="4" fill="#0d0c0a" stroke="#3a332d" strokeWidth="1.5" />
            <line x1="582" y1="568" x2="628" y2="568" stroke="#2f2a25" strokeWidth="1.5" />
            <line x1="582" y1="576" x2="628" y2="576" stroke="#2f2a25" strokeWidth="1.5" />
            <rect x="646" y="560" width="58" height="24" rx="4" fill="#0d0c0a" stroke="#3a332d" strokeWidth="1.5" />
            <line x1="652" y1="568" x2="698" y2="568" stroke="#2f2a25" strokeWidth="1.5" />
            <line x1="652" y1="576" x2="698" y2="576" stroke="#2f2a25" strokeWidth="1.5" />
            {/* زر الفلشر الأحمر الكلاسيكي */}
            <rect x="628" y="592" width="24" height="12" rx="3" fill="#8f2920" stroke="#e05d4a" strokeWidth="1" />
            {/* شاشة المسجل / الراديو */}
            <rect x="578" y="610" width="124" height="36" rx="5" fill="#101518" stroke="#45413c" strokeWidth="1.5" />
            <line x1="588" y1="622" x2="692" y2="622" stroke="#315463" strokeWidth="2" opacity="0.6" />
            {/* مفاتيح المكيف الدائرية */}
            <circle cx="598" cy="666" r="10" fill="#1d1916" stroke="#60564c" strokeWidth="2" />
            <circle cx="640" cy="666" r="10" fill="#1d1916" stroke="#60564c" strokeWidth="2" />
            <circle cx="682" cy="666" r="10" fill="#1d1916" stroke="#60564c" strokeWidth="2" />
            {/* قاعدة القير والدبل */}
            <rect x="602" y="688" width="76" height="26" rx="6" fill="#0e0c0a" stroke="#3a332d" strokeWidth="1.5" />

            {/* فتحات المكيف الجانبية */}
            <rect x="132" y="582" width="72" height="32" rx="5" fill="#0e0c0a" stroke="#3c342c" strokeWidth="2" />
            <line x1="140" y1="593" x2="196" y2="593" stroke="#35302b" strokeWidth="2" />
            <line x1="140" y1="603" x2="196" y2="603" stroke="#35302b" strokeWidth="2" />

            <rect x="1076" y="582" width="72" height="32" rx="5" fill="#0e0c0a" stroke="#3c342c" strokeWidth="2" />
            <line x1="1084" y1="593" x2="1140" y2="593" stroke="#35302b" strokeWidth="2" />
            <line x1="1084" y1="603" x2="1140" y2="603" stroke="#35302b" strokeWidth="2" />

            {/* مسكة الراكب الكلاسيكية في الشاص */}
            <rect x="815" y="582" width="190" height="15" rx="7" fill="#3a332b" stroke="#5b5044" strokeWidth="2" />
          </svg>
        )}

        {/* الدركسون المستقل الوحيد (لا يوجد مقود مكرر) — يدور بسلاسة مع التوجيه وقابل للسحب في وضع المقود */}
        <div
          onPointerDown={handleWheelPointerDown}
          onPointerMove={handleWheelPointerMove}
          onPointerUp={handleWheelPointerUp}
          onPointerCancel={handleWheelPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className={`absolute left-[18%] sm:left-[21.5%] bottom-[-52px] sm:bottom-[-48px] w-[198px] h-[198px] sm:w-[232px] sm:h-[232px] touch-none select-none ${
            isWheelControl ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
          }`}
          aria-label="مقود القيادة"
        >
          <div
            ref={wheelRef}
            className="w-full h-full will-change-transform"
            style={{transform: `rotate(${(steerVisual * 112).toFixed(1)}deg)`}}
          >
            <svg viewBox="0 0 220 220" className="w-full h-full drop-shadow-2xl">
              <circle cx="110" cy="110" r="96" fill="none" stroke="#1b1815" strokeWidth="20" />
              <circle cx="110" cy="110" r="96" fill="none" stroke="#3d352e" strokeWidth="14" strokeDasharray="88 515" strokeDashoffset="-196" />
              {/* علامة المركز العلوية */}
              <rect x="106" y="4" width="8" height="20" rx="3" fill="#e8a93c" />
              {/* أذرع المقود الكلاسيكية */}
              <path d="M110 110 L26 118" stroke="#24201b" strokeWidth="18" strokeLinecap="round" />
              <path d="M110 110 L194 118" stroke="#24201b" strokeWidth="18" strokeLinecap="round" />
              <path d="M110 110 L110 198" stroke="#24201b" strokeWidth="20" strokeLinecap="round" />
              {/* الوسط / البوري */}
              <circle cx="110" cy="110" r="34" fill="#1e1a16" stroke="#52483c" strokeWidth="3.5" />
              <circle cx="110" cy="110" r="16" fill="none" stroke="#c89e52" strokeWidth="2" />
              <text x="110" y="114" textAnchor="middle" fill="#e0b868" fontSize="10" fontWeight="700" fontFamily="Cairo, sans-serif">
                شاص
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
