import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Fuel,
  Lightbulb,
  Pause,
  RotateCcw,
  Settings,
  Thermometer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useCallback, useState} from 'react';
import type {
  ControlMode,
  ControlState,
  GearValue,
  HudSnapshot,
  MinimapData,
  QualityLevel,
  TransmissionMode,
  TurnSignal,
} from '../game/types';
import {Minimap} from './Minimap';
import {SteeringWheel} from './SteeringWheel';

interface DrivingHudProps {
  hud: HudSnapshot;
  minimap: MinimapData | null;
  onTouchControl: (partial: Partial<ControlState>) => void;
  onCycleDriveMode: () => void;
  onCycleCamera: () => void;
  onShiftGear: (g: GearValue) => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onToggleHeadlights: () => void;
  onSetTurnSignal: (sig: TurnSignal) => void;
  onSetControlMode: (mode: ControlMode) => void;
  onSetTransmissionMode: (mode: TransmissionMode) => void;
  onSetQuality: (q: QualityLevel) => void;
  onCalibrateTilt: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRecenter: () => void;
}

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function cameraLabel(mode: HudSnapshot['cameraMode']): string {
  if (mode === 'chase') return 'خلفية';
  if (mode === 'hood') return 'الكبوت';
  if (mode === 'interior') return 'داخلية';
  return 'علوية';
}

function surfaceLabel(surface: HudSnapshot['surface']): string {
  switch (surface) {
    case 'asphalt':
      return 'أسفلت';
    case 'worn_asphalt':
      return 'أسفلت متهالك';
    case 'gravel':
      return 'حصوي';
    case 'dirt':
      return 'ترابي';
    case 'offroad':
      return 'خارج الأسفلت';
  }
}

/**
 * عداد سرعة و RPM تناظري + رقمي SVG
 */
function AnalogGauge({
  speedKmh,
  rpmRatio,
  gearLabel,
  redline,
}: {
  speedKmh: number;
  rpmRatio: number;
  gearLabel: string;
  redline: boolean;
}) {
  const clamped = Math.min(1, Math.max(0, rpmRatio));
  const angle = -125 + clamped * 250; // من -125 إلى +125 درجة

  return (
    <div className="relative w-[92px] h-[74px] sm:w-[106px] sm:h-[82px] shrink-0">
      <svg viewBox="0 0 120 96" className="w-full h-full">
        {/* قوس الخلفية */}
        <path
          d="M 18 76 A 46 46 0 1 1 102 76"
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {/* قوس المنطقة الحمراء */}
        <path
          d="M 88 22 A 46 46 0 0 1 102 76"
          fill="none"
          stroke="rgba(232,74,52,0.58)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {/* مؤشر RPM النشط */}
        <g transform={`translate(60 56) rotate(${angle})`}>
          <line x1="0" y1="6" x2="0" y2="-36" stroke={redline ? '#ff5c42' : '#f2b84b'} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="0" cy="0" r="5" fill="#231c15" stroke="#e8a93c" strokeWidth="2" />
        </g>
        {/* السرعة الرقمية */}
        <text
          x="60"
          y="67"
          textAnchor="middle"
          fill="#faf0de"
          fontSize="20"
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
        >
          {speedKmh}
        </text>
        <text x="60" y="80" textAnchor="middle" fill="#cbb89b" fontSize="8">
          كم/س
        </text>
        {/* الترس الحالي */}
        <rect x="49" y="16" width="22" height="16" rx="4" fill="rgba(232,169,60,0.22)" stroke="#e8a93c" strokeWidth="1" />
        <text
          x="60"
          y="28"
          textAnchor="middle"
          fill="#ffd27d"
          fontSize="11"
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
        >
          {gearLabel}
        </text>
      </svg>
    </div>
  );
}

const GEAR_LIST: Array<{v: GearValue; label: string}> = [
  {v: -1, label: 'R'},
  {v: 0, label: 'N'},
  {v: 1, label: '1'},
  {v: 2, label: '2'},
  {v: 3, label: '3'},
  {v: 4, label: '4'},
  {v: 5, label: '5'},
];

export function DrivingHud({
  hud,
  minimap,
  onTouchControl,
  onCycleDriveMode,
  onCycleCamera,
  onShiftGear,
  onShiftUp,
  onShiftDown,
  onToggleHeadlights,
  onSetTurnSignal,
  onSetControlMode,
  onSetTransmissionMode,
  onSetQuality,
  onCalibrateTilt,
  onTogglePause,
  onToggleMute,
  onRecenter,
}: DrivingHudProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const bindHold = useCallback(
    (key: 'throttle' | 'brake' | 'handbrake' | 'clutch' | 'steerLeft' | 'steerRight' | 'horn') => ({
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        if (key === 'horn') onTouchControl({horn: true});
        else onTouchControl({[key]: 1});
      },
      onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        if (key === 'horn') onTouchControl({horn: false});
        else onTouchControl({[key]: 0});
      },
      onPointerCancel: () => {
        if (key === 'horn') onTouchControl({horn: false});
        else onTouchControl({[key]: 0});
      },
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    }),
    [onTouchControl],
  );

  const lowFuel = hud.fuel <= 20;
  const highTemp = hud.engineTemp >= 100;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-3">
      {/* وميض خفيف عند الاصطدام */}
      {hud.impactSeq > 0 && (
        <div
          key={hud.impactSeq}
          className="animate-impact-flash pointer-events-none absolute inset-0 bg-[#c93420]"
        />
      )}

      {/* الشريط العلوي المدمج */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <div className="hud-surface rounded-xl px-2.5 py-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-xs">
            <span className="font-bold text-[#faf0de]">{hud.routeName}</span>
            <span className="font-mono tabular-nums text-[#e8a93c]">
              {hud.distanceKm.toFixed(2)}/{hud.totalKm.toFixed(2)}كم
            </span>
            <span className="font-mono tabular-nums text-[#f0e4ce]">{formatTime(hud.elapsedSec)}</span>
            <span className="text-[#f0c775] font-bold">{hud.compassLabel}</span>
            <span className="text-[#cbb89b] hidden md:inline">
              التالي: {hud.nextCheckpointName} ({hud.nextCheckpointDistKm.toFixed(2)}كم)
            </span>
            <span className={`hidden sm:inline ${hud.isOffRoad ? 'text-[#ffbe5c] font-bold' : 'text-[#d6be98]'}`}>
              {surfaceLabel(hud.surface)}
              {hud.isOffRoad ? ` (${hud.distToRoadMeters}م عن الطريق)` : ''}
            </span>
          </div>

          {/* شريط مصغّر للوقود والحرارة والصحة */}
          <div className="hud-surface rounded-lg px-2 py-1 flex items-center gap-2.5 text-[10px] font-mono tabular-nums">
            <span className={`flex items-center gap-1 ${lowFuel ? 'text-[#ff856d]' : 'text-[#e8d8bd]'}`}>
              <Fuel className="w-3 h-3" />
              {hud.fuel}%
            </span>
            <span className={`flex items-center gap-1 ${highTemp ? 'text-[#ff785c]' : 'text-[#e8d8bd]'}`}>
              <Thermometer className="w-3 h-3" />
              {hud.engineTemp}°C
            </span>
            <span className={hud.bodyHealth < 35 ? 'text-[#ff856d]' : 'text-[#d8c7af]'}>
              هيكل {hud.bodyHealth}%
            </span>
            <span className={hud.tireHealth < 35 ? 'text-[#ff856d]' : 'text-[#d8c7af]'}>
              إطار {hud.tireHealth}%
            </span>
            <span className="text-[#cbb89b] hidden sm:inline">
              ميل {hud.slopeDeg >= 0 ? `+${hud.slopeDeg}°` : `${hud.slopeDeg}°`}
            </span>
          </div>
        </div>

        {/* أزرار سريعة + الرادار */}
        <div className="flex items-start gap-2 shrink-0">
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleHeadlights}
              className={`touch-control w-8 h-8 rounded-lg flex items-center justify-center border transition-colors ${
                hud.headlightsOn
                  ? 'bg-[#e3a740]/28 border-[#e3a740] text-[#ffe19c]'
                  : 'hud-surface text-[#b8a58c]'
              }`}
              title="الأنوار الأمامية (L)"
              aria-label="الأنوار الأمامية"
            >
              <Lightbulb className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRecenter}
              className="touch-control hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#efe3cd]"
              title="إعادة للمسار (R)"
              aria-label="إعادة للمسار"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="touch-control hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#efe3cd]"
              aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen((o) => !o)}
              className="touch-control hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#efe3cd]"
              aria-label="إعدادات التحكم والجودة"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              className="touch-control hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#efe3cd]"
              aria-label="إيقاف مؤقت"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hud-surface rounded-xl p-1 hidden sm:block">
            <Minimap
              data={minimap}
              playerPos={hud.playerMapPos}
              playerHeadingRad={hud.playerHeadingRad}
              nearestRoadPos={hud.nearestRoadMapPos}
              nextCheckpointPos={hud.nextCheckpointMapPos}
              isOffRoad={hud.isOffRoad}
              trafficDots={hud.trafficMapDots}
              progress={hud.progress}
              size={84}
            />
          </div>
        </div>
      </div>

      {/* قائمة إعدادات سريعة منبثقة */}
      {settingsOpen && (
        <div className="pointer-events-auto absolute top-14 left-3 z-30 hud-surface-strong rounded-xl p-3 w-64 space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-bold text-[#faf0de]">إعدادات سريعة</span>
            <button type="button" onClick={() => setSettingsOpen(false)} className="text-[#cbb89b] hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] text-[#cbb89b]">طريقة التوجيه</span>
            <div className="grid grid-cols-3 gap-1">
              {([
                ['wheel', 'مقود'],
                ['tilt', 'إمالة'],
                ['buttons', 'أسهم'],
              ] as Array<[ControlMode, string]>).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSetControlMode(m)}
                  className={`py-1 rounded font-bold ${
                    hud.controlMode === m ? 'bg-[#56b586] text-[#0e1d15]' : 'bg-white/8 text-[#e2d4be]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {hud.controlMode === 'tilt' && (
              <button
                type="button"
                onClick={onCalibrateTilt}
                className="w-full mt-1 py-1 rounded bg-[#e3a740]/20 border border-[#e3a740]/60 text-[#ffd88a] font-bold"
              >
                معايرة زاوية الهاتف
              </button>
            )}
          </div>

          <div className="space-y-1">
            <span className="text-[10px] text-[#cbb89b]">نظام القير</span>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onSetTransmissionMode('manual')}
                className={`py-1 rounded font-bold ${
                  hud.transmissionMode === 'manual' ? 'bg-[#e3a740] text-[#1a130c]' : 'bg-white/8 text-[#e2d4be]'
                }`}
              >
                عادي (Manual)
              </button>
              <button
                type="button"
                onClick={() => onSetTransmissionMode('auto')}
                className={`py-1 rounded font-bold ${
                  hud.transmissionMode === 'auto' ? 'bg-[#e3a740] text-[#1a130c]' : 'bg-white/8 text-[#e2d4be]'
                }`}
              >
                أوتوماتيك
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] text-[#cbb89b]">جودة الرسوميات</span>
            <div className="grid grid-cols-3 gap-1">
              {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSetQuality(q)}
                  className={`py-1 rounded font-bold ${
                    hud.quality === q ? 'bg-[#e3a740] text-[#1a130c]' : 'bg-white/8 text-[#e2d4be]'
                  }`}
                >
                  {q === 'low' ? 'منخفضة' : q === 'medium' ? 'متوسطة' : 'عالية'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* إشعار قصير أعلى وسط الطريق */}
      {hud.alertText && (
        <div
          key={hud.alertSeq}
          className={`animate-toast pointer-events-none absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap border ${
            hud.alertKind === 'danger'
              ? 'bg-[#631e16]/95 border-[#e8634a] text-[#fff1eb]'
              : hud.alertKind === 'warning'
                ? 'bg-[#4f3412]/95 border-[#ebb144] text-[#fff6df]'
                : hud.alertKind === 'checkpoint'
                  ? 'bg-[#1a3d2a]/95 border-[#56c484] text-[#e8fff0]'
                  : 'bg-[#221b14]/92 border-[#d4b078]/60 text-[#faf0de]'
          }`}
        >
          {hud.alertText}
        </div>
      )}

      {/* الشريط السفلي للقيادة: يمين (بنزين/فرامل/بريك يد)، وسط (عداد وقير)، يسار (دركسون/أسهم/إمالة) */}
      <div className="flex items-end justify-between gap-2">
        {/* يمين الشاشة (في RTL): دواسات البنزين والفرامل وبريك اليد */}
        <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2">
          <button
            type="button"
            {...bindHold('throttle')}
            className="touch-control w-14 h-22 sm:w-16 sm:h-28 rounded-xl bg-[#274a2f]/90 border border-[#6cc47d]/60 active:bg-[#3d7047] text-[#e9ffec] flex flex-col items-center justify-center gap-0.5 font-extrabold text-[11px] cursor-pointer"
          >
            <span className="text-base leading-none">▲</span>
            <span>بنزين</span>
          </button>

          <button
            type="button"
            {...bindHold('brake')}
            className="touch-control w-14 h-18 sm:w-16 sm:h-22 rounded-xl bg-[#5e241d]/90 border border-[#e36b59]/60 active:bg-[#823329] text-[#ffece9] flex flex-col items-center justify-center gap-0.5 font-extrabold text-[11px] cursor-pointer"
          >
            <span className="text-sm leading-none">■</span>
            <span>فرامل</span>
          </button>

          <button
            type="button"
            {...bindHold('handbrake')}
            className={`touch-control w-12 h-14 sm:w-14 sm:h-16 rounded-xl border font-bold text-[10px] flex flex-col items-center justify-center cursor-pointer ${
              hud.handbrakeOn
                ? 'bg-[#b03422] border-[#ff9b85] text-white'
                : 'hud-surface text-[#f2cbb8]'
            }`}
          >
            <span>P</span>
            <span>بريك يد</span>
          </button>
        </div>

        {/* الوسط: عداد RPM والسرعة + عصا/أزرار القير العادي + الدبل والكاميرا والغمازات */}
        <div className="flex flex-col items-center gap-1">
          {/* أزرار سريعة فوق العداد */}
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onCycleDriveMode}
              className={`touch-control px-2 py-1 rounded-lg text-[10px] font-extrabold font-mono border whitespace-nowrap ${
                hud.driveMode === '4L'
                  ? 'bg-[#c95b2b] border-[#ff9b6a] text-white'
                  : hud.driveMode === '4H'
                    ? 'bg-[#d99b38] border-[#ffd07a] text-[#1a130c]'
                    : 'hud-surface text-[#f2e5ce]'
              }`}
            >
              {hud.driveMode}
            </button>
            <button
              type="button"
              onClick={onCycleCamera}
              className="touch-control hud-surface px-2 py-1 rounded-lg text-[10px] font-bold text-[#f2e5ce] flex items-center gap-1 whitespace-nowrap"
            >
              <Camera className="w-3 h-3" />
              <span>{cameraLabel(hud.cameraMode)}</span>
            </button>
            <button
              type="button"
              onClick={() => onSetTurnSignal('right')}
              className={`touch-control px-1.5 py-1 rounded-lg text-[10px] font-bold border ${
                hud.turnSignal === 'right' || hud.turnSignal === 'hazard'
                  ? 'bg-[#e3a740] border-[#ffd27d] text-[#1a130c]'
                  : 'hud-surface text-[#e6d5b8]'
              }`}
              title="غماز يمين (E)"
            >
              ▶
            </button>
            <button
              type="button"
              onClick={() => onSetTurnSignal('hazard')}
              className={`touch-control px-1.5 py-1 rounded-lg text-[10px] font-bold border ${
                hud.turnSignal === 'hazard'
                  ? 'bg-[#c9412b] border-[#ff9e8a] text-white'
                  : 'hud-surface text-[#e6d5b8]'
              }`}
              title="فلشر"
            >
              ⚠
            </button>
            <button
              type="button"
              onClick={() => onSetTurnSignal('left')}
              className={`touch-control px-1.5 py-1 rounded-lg text-[10px] font-bold border ${
                hud.turnSignal === 'left' || hud.turnSignal === 'hazard'
                  ? 'bg-[#e3a740] border-[#ffd27d] text-[#1a130c]'
                  : 'hud-surface text-[#e6d5b8]'
              }`}
              title="غماز يسار (Q)"
            >
              ◀
            </button>
            <button
              type="button"
              {...bindHold('horn')}
              className="touch-control hud-surface px-2 py-1 rounded-lg text-[10px] font-bold text-[#f8d07a] active:bg-[#5c4318] whitespace-nowrap cursor-pointer"
            >
              بوري
            </button>
          </div>

          {/* العداد التناظري + علبة القير العادي */}
          <div className="hud-surface-strong rounded-xl px-2.5 py-1 flex items-center gap-2">
            <AnalogGauge
              speedKmh={hud.speedKmh}
              rpmRatio={hud.rpmRatio}
              gearLabel={hud.gearLabel}
              redline={hud.rpmRatio > 0.88}
            />

            {hud.transmissionMode === 'manual' && (
              <div className="pointer-events-auto flex flex-col gap-1 border-r border-white/10 pr-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onShiftDown}
                    className="touch-control w-7 h-6 rounded bg-white/10 hover:bg-white/20 text-[#faf0de] font-bold text-xs"
                    aria-label="خفض الترس"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    {...bindHold('clutch')}
                    className={`touch-control px-1.5 h-6 rounded text-[9px] font-bold border ${
                      hud.clutchPressed
                        ? 'bg-[#58a6ff] border-[#99c8ff] text-[#0c1c30]'
                        : 'bg-white/8 border-white/15 text-[#d8c7af]'
                    }`}
                  >
                    كلتش
                  </button>
                  <button
                    type="button"
                    onClick={onShiftUp}
                    className="touch-control w-7 h-6 rounded bg-white/10 hover:bg-white/20 text-[#faf0de] font-bold text-xs"
                    aria-label="رفع الترس"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-0.5 font-mono text-[10px]">
                  {GEAR_LIST.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() => onShiftGear(g.v)}
                      className={`touch-control w-5 h-5 rounded font-bold transition-colors ${
                        hud.gearValue === g.v
                          ? 'bg-[#e3a740] text-[#1a130c]'
                          : 'bg-white/8 text-[#d4c2a6] hover:bg-white/16'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* يسار الشاشة (في RTL): مقود تفاعلي أو أسهم لمس أو معايرة إمالة الهاتف */}
        <div className="pointer-events-auto flex items-end gap-2">
          {hud.controlMode === 'wheel' && (
            <SteeringWheel
              value={hud.steerVisual}
              onChange={(s) => onTouchControl({steerWheel: s})}
            />
          )}

          {hud.controlMode === 'buttons' && (
            <>
              <button
                type="button"
                {...bindHold('steerRight')}
                className="touch-control w-15 h-15 sm:w-[68px] sm:h-[68px] rounded-xl hud-surface active:bg-[#4f3b26] text-[#f5e8d2] flex items-center justify-center cursor-pointer"
                aria-label="انعطاف يمين"
              >
                <ArrowRight className="w-7 h-7" />
              </button>
              <button
                type="button"
                {...bindHold('steerLeft')}
                className="touch-control w-15 h-15 sm:w-[68px] sm:h-[68px] rounded-xl hud-surface active:bg-[#4f3b26] text-[#f5e8d2] flex items-center justify-center cursor-pointer"
                aria-label="انعطاف يسار"
              >
                <ArrowLeft className="w-7 h-7" />
              </button>
            </>
          )}

          {hud.controlMode === 'tilt' && (
            <div className="hud-surface rounded-xl px-3 py-2 flex flex-col items-center gap-1.5 text-[10px]">
              <span className="text-[#e8d8bd] font-bold">إمالة الهاتف</span>
              <div className="w-20 h-2 rounded-full bg-white/12 relative overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 w-3 rounded-full bg-[#e3a740]"
                  style={{left: `calc(50% + ${hud.steerVisual * 36}% - 6px)`}}
                />
              </div>
              <button
                type="button"
                onClick={onCalibrateTilt}
                className="touch-control px-2.5 py-1 rounded bg-[#e3a740] text-[#1a130c] font-bold"
              >
                معايرة
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
