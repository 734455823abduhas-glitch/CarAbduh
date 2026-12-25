import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useCallback} from 'react';
import type {ControlState, HudSnapshot, MinimapData, RoadSurface} from '../game/types';
import {Minimap} from './Minimap';

interface DrivingHudProps {
  hud: HudSnapshot;
  minimap: MinimapData | null;
  onTouchControl: (partial: Partial<ControlState>) => void;
  onCycleDriveMode: () => void;
  onCycleCamera: () => void;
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

function surfaceLabel(surface: RoadSurface): string {
  switch (surface) {
    case 'asphalt':
      return 'أسفلت';
    case 'worn_asphalt':
      return 'أسفلت متهالك';
    case 'gravel':
      return 'طريق حصوي';
    case 'dirt':
      return 'طريق ترابي';
  }
}

function cameraLabel(mode: HudSnapshot['cameraMode']): string {
  if (mode === 'chase') return 'خلفية';
  if (mode === 'close') return 'قريبة';
  return 'أمامية';
}

/**
 * لوحة القيادة أثناء الرحلة:
 * - تترك أكثر من 80% من الطريق مرئياً بالكامل (بدون backdrop-filter فوق WebGL)
 * - أزرار لمس كبيرة ومريحة لهواتف Android
 */
export function DrivingHud({
  hud,
  minimap,
  onTouchControl,
  onCycleDriveMode,
  onCycleCamera,
  onTogglePause,
  onToggleMute,
  onRecenter,
}: DrivingHudProps) {
  const bindHold = useCallback(
    (key: 'throttle' | 'brake' | 'steerLeft' | 'steerRight' | 'horn') => ({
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

  const remainKm = Math.max(0, hud.totalKm - hud.distanceKm);
  const healthLow = hud.bodyHealth < 35 || hud.tireHealth < 35;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* وميض خفيف عند الاصطدام القوي */}
      {hud.impactSeq > 0 && (
        <div
          key={hud.impactSeq}
          className="animate-impact-flash pointer-events-none absolute inset-0 bg-[#c93420]"
        />
      )}

      {/* الشريط العلوي المدمج */}
      <div className="flex items-start justify-between gap-2">
        {/* معلومات المسار والوقت والمسافة */}
        <div className="hud-surface rounded-xl px-3 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs">
          <span className="font-bold text-[#f8efe0]">{hud.routeName}</span>
          <span className="font-mono tabular-nums text-[#e8a93c]">
            {hud.distanceKm.toFixed(2)} / {hud.totalKm.toFixed(2)} كم
          </span>
          <span className="font-mono tabular-nums text-[#f0e4ce]">{formatTime(hud.elapsedSec)}</span>
          <span className="text-[#cbb89b] hidden md:inline">
            التالي: {hud.nextCheckpointName} ({hud.nextCheckpointDistKm.toFixed(2)} كم)
          </span>
          <span className="text-[#d6be98] hidden sm:inline">
            {surfaceLabel(hud.surface)}
          </span>
        </div>

        {/* أزرار سريعة + الخريطة المصغرة */}
        <div className="flex items-start gap-2 shrink-0">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRecenter}
              className="hud-surface w-9 h-9 rounded-lg flex items-center justify-center text-[#efe3cd] hover:bg-[#32271d] transition-colors"
              title="إعادة للمسار (R)"
              aria-label="إعادة للمسار"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="hud-surface w-9 h-9 rounded-lg flex items-center justify-center text-[#efe3cd] hover:bg-[#32271d] transition-colors"
              aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              className="hud-surface w-9 h-9 rounded-lg flex items-center justify-center text-[#efe3cd] hover:bg-[#32271d] transition-colors"
              aria-label="إيقاف مؤقت"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="hud-surface rounded-xl p-1 hidden sm:block">
            <Minimap data={minimap} playerPos={hud.playerMapPos} progress={hud.progress} size={82} />
          </div>
        </div>
      </div>

      {/* إشعار قصير أعلى وسط الطريق عند الاقتراب من مطب / منعطف / نقطة تفتيش */}
      {hud.alertText && (
        <div
          key={hud.alertSeq}
          className={`animate-toast pointer-events-none absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap border ${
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

      {/* القسم السفلي: أزرار اللمس + لوحة العدادات */}
      <div className="flex items-end justify-between gap-2 pb-1">
        {/* اليمين (في RTL): دواسة البنزين والفرامل */}
        <div className="pointer-events-auto flex items-end gap-2">
          <button
            type="button"
            {...bindHold('throttle')}
            className="touch-control w-16 h-24 sm:w-[70px] sm:h-28 rounded-xl bg-[#2c4a32]/90 border border-[#6cc47d]/60 active:bg-[#3f6b47] text-[#e9ffec] flex flex-col items-center justify-center gap-1 font-extrabold text-xs cursor-pointer"
          >
            <span className="text-lg leading-none">▲</span>
            <span>بنزين</span>
          </button>

          <button
            type="button"
            {...bindHold('brake')}
            className="touch-control w-16 h-20 sm:w-[68px] sm:h-24 rounded-xl bg-[#5e241d]/90 border border-[#e36b59]/60 active:bg-[#823329] text-[#ffece9] flex flex-col items-center justify-center gap-1 font-extrabold text-xs cursor-pointer"
          >
            <span className="text-lg leading-none">■</span>
            <span>فرامل/R</span>
          </button>
        </div>

        {/* الوسط: عداد السرعة، الترس، RPM، حالة السيارة، وأزرار الدفع/الكاميرا/البوري */}
        <div className="flex flex-col items-center gap-1.5">
          {/* أزرار مساعدة سريعة */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCycleDriveMode}
              className={`touch-control px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold font-mono border transition-colors whitespace-nowrap ${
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
              className="touch-control hud-surface px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#f2e5ce] flex items-center gap-1 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{cameraLabel(hud.cameraMode)}</span>
            </button>
            <button
              type="button"
              {...bindHold('horn')}
              className="touch-control hud-surface px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#f8d07a] active:bg-[#5c4318] whitespace-nowrap cursor-pointer"
            >
              بوري
            </button>
          </div>

          {/* لوحة العدادات */}
          <div className="hud-surface-strong rounded-xl px-3.5 py-2 flex items-center gap-3 sm:gap-4">
            <div className="text-center min-w-[54px]">
              <div className="font-mono text-2xl sm:text-3xl font-bold leading-none text-[#faf0de] tabular-nums">
                {hud.speedKmh}
              </div>
              <div className="text-[10px] text-[#cbb89b] mt-0.5">كم/س</div>
            </div>

            <div className="w-px h-9 bg-white/12" />

            <div className="text-center min-w-[30px]">
              <div className="font-mono text-xl sm:text-2xl font-bold leading-none text-[#e8a93c]">
                {hud.gear}
              </div>
              <div className="text-[10px] text-[#cbb89b] mt-0.5">الترس</div>
            </div>

            <div className="flex flex-col gap-1 min-w-[78px] sm:min-w-[108px]">
              {/* شريط RPM */}
              <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    hud.rpmRatio > 0.85 ? 'bg-[#e3573b]' : 'bg-[#e8a93c]'
                  }`}
                  style={{width: `${Math.round(hud.rpmRatio * 100)}%`}}
                />
              </div>
              {/* حالة الهيكل والإطارات */}
              <div className={`flex items-center justify-between text-[10px] font-mono tabular-nums ${healthLow ? 'text-[#ff9c87]' : 'text-[#d4c2a6]'}`}>
                <span>هيكل {hud.bodyHealth}%</span>
                <span>إطار {hud.tireHealth}%</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#bba78a] font-mono tabular-nums">
                <span>متبقٍ {remainKm.toFixed(1)}كم</span>
                <span>{hud.slopeDeg >= 0 ? `+${hud.slopeDeg}°` : `${hud.slopeDeg}°`}</span>
              </div>
            </div>
          </div>
        </div>

        {/* اليسار (في RTL): أسهم التوجيه */}
        <div className="pointer-events-auto flex items-end gap-2">
          <button
            type="button"
            {...bindHold('steerRight')}
            className="touch-control w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-xl hud-surface active:bg-[#4f3b26] text-[#f5e8d2] flex items-center justify-center cursor-pointer"
            aria-label="انعطاف يمين"
          >
            <ArrowRight className="w-7 h-7" />
          </button>
          <button
            type="button"
            {...bindHold('steerLeft')}
            className="touch-control w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-xl hud-surface active:bg-[#4f3b26] text-[#f5e8d2] flex items-center justify-center cursor-pointer"
            aria-label="انعطاف يسار"
          >
            <ArrowLeft className="w-7 h-7" />
          </button>
        </div>
      </div>
    </div>
  );
}
