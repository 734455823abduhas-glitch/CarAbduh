import {useEffect, useRef, useState} from 'react';
import type {CockpitMotion, MirrorRects} from '../game/types';

interface CockpitOverlayProps {
  visible: boolean;
  mirrorsEnabled: boolean;
  steerVisual: number;
  registerMotionListener: (fn: ((m: CockpitMotion) => void) | null) => void;
  onMirrorRects: (rects: MirrorRects) => void;
}

/**
 * طبقة المقصورة الداخلية الاحترافية (Cockpit Overlay):
 * - تدعم صورة حقيقية مفرّغة الزجاج على public/assets/cockpit.png مع Fallback SVG مفصّل لطبلون شاص 79.
 * - دركسون منفصل يدور بسلاسة مع مقود اللمس أو إمالة الهاتف (Gyroscope).
 * - اهتزاز واقعي خفيف (Head-bob) مرتبط بالمطبات والخروج عن الأسفلت عبر DOM ref مباشر (60 FPS).
 * - 3 إطارات مرايا شفافة (يسرى + وسطية + يمنى) تُعرض خلالها كاميرات Three.js الحقيقية مباشرة.
 */
export function CockpitOverlay({
  visible,
  mirrorsEnabled,
  steerVisual,
  registerMotionListener,
  onMirrorRects,
}: CockpitOverlayProps) {
  const [hasPng, setHasPng] = useState(false);
  const [pngChecked, setPngChecked] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const centerMirrorRef = useRef<HTMLDivElement | null>(null);
  const leftMirrorRef = useRef<HTMLDivElement | null>(null);
  const rightMirrorRef = useRef<HTMLDivElement | null>(null);

  // التحقق من وجود صورة المقصورة الاختيارية public/assets/cockpit.png
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setHasPng(true);
      setPngChecked(true);
    };
    img.onerror = () => {
      setHasPng(false);
      setPngChecked(true);
    };
    img.src = '/assets/cockpit.png';
  }, []);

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
      {/* إطار المرايا الحقيقية — الزجاج شفاف تماماً لتظهر كاميرا Three.js الحية خلفه */}
      {/* المرآة الوسطية (الخلفية) */}
      <div className="absolute top-[3.5%] left-1/2 -translate-x-1/2 flex flex-col items-center">
        <div className="w-1.5 h-3 bg-[#1d1b19] -mb-0.5 rounded-t-sm" />
        <div className="p-[4px] rounded-xl bg-[#181614] border-2 border-[#3c3630] shadow-xl">
          <div
            ref={centerMirrorRef}
            className="w-[168px] h-[54px] sm:w-[218px] sm:h-[66px] rounded-lg border border-white/15 bg-transparent relative overflow-hidden"
          >
            <span className="absolute bottom-0.5 right-1.5 text-[8px] font-bold text-white/55 drop-shadow">
              مرآة خلفية
            </span>
          </div>
        </div>
      </div>

      {/* المرآة الجانبية اليسرى */}
      <div className="absolute left-[1.5%] top-[36%] -translate-y-1/2">
        <div className="p-[4px] rounded-xl bg-[#171513] border-2 border-[#3f3830] shadow-2xl">
          <div
            ref={leftMirrorRef}
            className={`w-[74px] h-[54px] sm:w-[106px] sm:h-[76px] rounded-lg border border-white/20 relative overflow-hidden ${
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
      <div className="absolute right-[1.5%] top-[36%] -translate-y-1/2">
        <div className="p-[4px] rounded-xl bg-[#171513] border-2 border-[#3f3830] shadow-2xl">
          <div
            ref={rightMirrorRef}
            className={`w-[74px] h-[54px] sm:w-[106px] sm:h-[76px] rounded-lg border border-white/20 relative overflow-hidden ${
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
        {hasPng && pngChecked ? (
          <img
            src="/assets/cockpit.png"
            alt=""
            className="w-full h-full object-cover select-none"
            draggable={false}
          />
        ) : (
          /* Fallback برمجي أنيق جداً لطبلون شاص 79 / لاندكروزر يمني مفرّغ الزجاج */
          <svg
            viewBox="0 0 1280 720"
            preserveAspectRatio="none"
            className="w-full h-full block"
          >
            <defs>
              <linearGradient id="dashTop" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#352f29" />
                <stop offset="45%" stopColor="#26211c" />
                <stop offset="100%" stopColor="#14110e" />
              </linearGradient>
              <linearGradient id="dashTrim" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#7a6650" />
                <stop offset="50%" stopColor="#9c856b" />
                <stop offset="100%" stopColor="#6b5946" />
              </linearGradient>
              <linearGradient id="pillarShade" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1b1713" />
                <stop offset="100%" stopColor="#2d2721" />
              </linearGradient>
              <linearGradient id="visorGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(18,15,12,0.96)" />
                <stop offset="100%" stopColor="rgba(18,15,12,0)" />
              </linearGradient>
            </defs>

            {/* ظل السقف العلوي والشماسات الخفيفة */}
            <rect x="0" y="0" width="1280" height="44" fill="url(#visorGrad)" />

            {/* العمود الجانبي الأيسر (A-Pillar) */}
            <path d="M0 0 L74 0 L108 552 L0 595 Z" fill="url(#pillarShade)" opacity="0.96" />
            <path d="M68 0 L76 0 L110 552 L102 552 Z" fill="#473e35" opacity="0.55" />

            {/* العمود الجانبي الأيمن (A-Pillar) */}
            <path d="M1280 0 L1206 0 L1172 552 L1280 595 Z" fill="url(#pillarShade)" opacity="0.96" />
            <path d="M1212 0 L1204 0 L1170 552 L1178 552 Z" fill="#473e35" opacity="0.55" />

            {/* جسم الطبلون السفلي المنحني */}
            <path
              d="M0 578 Q180 532 420 530 Q640 528 860 538 Q1100 548 1280 578 L1280 720 L0 720 Z"
              fill="url(#dashTop)"
            />
            {/* حافة الطبلون العلوية العاكسة للضوء */}
            <path
              d="M0 578 Q180 532 420 530 Q640 528 860 538 Q1100 548 1280 578"
              fill="none"
              stroke="#5b5044"
              strokeWidth="4"
              opacity="0.7"
            />
            {/* خط الديكور الكلاسيكي للشاص (تخشيب/بيج) */}
            <path
              d="M120 622 Q640 598 1160 628"
              fill="none"
              stroke="url(#dashTrim)"
              strokeWidth="6"
              opacity="0.65"
            />

            {/* قبة العدادات خلف الدركسون */}
            <path
              d="M275 568 Q285 496 420 494 Q555 496 565 568 Z"
              fill="#191613"
              stroke="#453d34"
              strokeWidth="3"
            />
            {/* فتحات المكيف الكلاسيكية */}
            <rect x="150" y="574" width="76" height="36" rx="5" fill="#100e0c" stroke="#3c342c" strokeWidth="2" />
            <line x1="158" y1="586" x2="218" y2="586" stroke="#35302b" strokeWidth="2" />
            <line x1="158" y1="598" x2="218" y2="598" stroke="#35302b" strokeWidth="2" />

            <rect x="612" y="574" width="90" height="36" rx="5" fill="#100e0c" stroke="#3c342c" strokeWidth="2" />
            <line x1="620" y1="586" x2="694" y2="586" stroke="#35302b" strokeWidth="2" />
            <line x1="620" y1="598" x2="694" y2="598" stroke="#35302b" strokeWidth="2" />

            <rect x="1040" y="582" width="76" height="36" rx="5" fill="#100e0c" stroke="#3c342c" strokeWidth="2" />
            <line x1="1048" y1="594" x2="1108" y2="594" stroke="#35302b" strokeWidth="2" />
            <line x1="1048" y1="606" x2="1108" y2="606" stroke="#35302b" strokeWidth="2" />

            {/* مسكة الراكب الكلاسيكية في الشاص */}
            <rect x="835" y="576" width="165" height="16" rx="8" fill="#3a332b" stroke="#5b5044" strokeWidth="2" />
          </svg>
        )}

        {/* الدركسون المستقل الذي يدور بسلاسة مع التوجيه (اللمس أو إمالة الهاتف) */}
        <div className="absolute left-[22%] sm:left-[26%] bottom-[-64px] sm:bottom-[-56px] w-[196px] h-[196px] sm:w-[238px] sm:h-[238px]">
          <div
            ref={wheelRef}
            className="w-full h-full will-change-transform"
            style={{transform: `rotate(${(steerVisual * 112).toFixed(1)}deg)`}}
          >
            <svg viewBox="0 0 220 220" className="w-full h-full drop-shadow-2xl">
              <circle cx="110" cy="110" r="96" fill="none" stroke="#1c1916" strokeWidth="20" />
              <circle cx="110" cy="110" r="96" fill="none" stroke="#3c342d" strokeWidth="14" strokeDasharray="88 515" strokeDashoffset="-196" />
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
