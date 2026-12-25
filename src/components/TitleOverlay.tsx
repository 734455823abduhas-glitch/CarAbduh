import {Volume2, VolumeX} from 'lucide-react';
import {ROUTE_ORDER, ROUTE_SPECS} from '../game/routes';
import type {
  ControlMode,
  HudSnapshot,
  MinimapData,
  QualityLevel,
  RouteId,
  TransmissionMode,
  VehicleId,
} from '../game/types';
import {VEHICLE_ORDER, VEHICLE_SPECS} from '../game/vehicles';
import {Minimap} from './Minimap';

interface TitleOverlayProps {
  hud: HudSnapshot;
  minimap: MinimapData | null;
  onSelectVehicle: (id: VehicleId) => void;
  onSelectRoute: (id: RouteId) => void;
  onSetQuality: (q: QualityLevel) => void;
  onSetControlMode: (m: ControlMode) => void;
  onSetTransmissionMode: (m: TransmissionMode) => void;
  onToggleMute: () => void;
  onStart: () => void;
}

function StatBar({label, value, colorClass}: {label: string; value: number; colorClass: string}) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-10 text-[#d8c7af] shrink-0">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/12 overflow-hidden">
        <div className={`h-full rounded-full ${colorClass}`} style={{width: `${value}%`}} />
      </div>
      <span className="w-6 text-left font-mono tabular-nums text-[#f4ead9]">{value}</span>
    </div>
  );
}

export function TitleOverlay({
  hud,
  minimap,
  onSelectVehicle,
  onSelectRoute,
  onSetQuality,
  onSetControlMode,
  onSetTransmissionMode,
  onToggleMute,
  onStart,
}: TitleOverlayProps) {
  const activeRoute = ROUTE_SPECS[hud.routeId];
  const activeVehicle = VEHICLE_SPECS[hud.vehicleId];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* الشريط العلوي */}
      <header className="pointer-events-auto flex items-start justify-between gap-2.5">
        <div className="hud-surface-strong rounded-xl px-3.5 py-2 flex-1 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <svg width="28" height="28" viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
                <rect x="2" y="2" width="28" height="28" rx="7" fill="#c8862e" fillOpacity="0.2" stroke="#e2a644" strokeWidth="1.5" />
                <path d="M5 24 L13 10 L18 17 L22 12 L27 24 Z" fill="#e2a644" />
                <path d="M10 24 Q16 19 20 14" stroke="#1b1510" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </svg>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[#faf2e3] leading-tight truncate">
                  محاكاة طرق اليمن — رحلة القبيطة والفرعيات
                </h1>
                <div className="text-[11px] text-[#cbb89b] flex flex-wrap items-center gap-x-2 tabular-nums">
                  <span>{activeRoute.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">0.00 / {activeRoute.displayDistanceKm.toFixed(2)} كم</span>
                  <span aria-hidden="true">·</span>
                  <span>التالي: {activeRoute.checkpoints[0].name}</span>
                </div>
              </div>
            </div>

            {/* أدوات الجودة والصوت */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center rounded-lg bg-black/35 p-0.5 border border-white/10">
                {(['low', 'medium', 'high', 'ultra'] as QualityLevel[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onSetQuality(q)}
                    className={`px-2 py-1 text-[10px] sm:text-[11px] font-bold rounded-md whitespace-nowrap ${
                      hud.quality === q ? 'bg-[#e3a740] text-[#1a130d]' : 'text-[#d8c7af] hover:text-white'
                    }`}
                  >
                    {q === 'low' ? 'منخفضة' : q === 'medium' ? 'متوسطة' : q === 'high' ? 'عالية' : 'فائقة'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className="w-8 h-8 rounded-lg bg-black/35 border border-white/10 flex items-center justify-center text-[#efe3cd] hover:bg-black/55"
                aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* تبديل المسار + طريقة التحكم + القير */}
          <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {ROUTE_ORDER.map((rid) => {
                const r = ROUTE_SPECS[rid];
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => onSelectRoute(rid)}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg whitespace-nowrap ${
                      rid === hud.routeId
                        ? 'bg-[#e3a740] text-[#1b140d]'
                        : 'bg-white/8 text-[#e2d4be] hover:bg-white/14'
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* اختيار طريقة التوجيه */}
              <div className="flex items-center rounded-lg bg-black/30 p-0.5 border border-white/10 text-[10px] sm:text-[11px]">
                {([
                  ['wheel', 'مقود'],
                  ['tilt', 'إمالة'],
                  ['buttons', 'أسهم'],
                ] as Array<[ControlMode, string]>).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetControlMode(mode)}
                    className={`px-2 py-0.5 rounded font-bold whitespace-nowrap ${
                      hud.controlMode === mode ? 'bg-[#56b586] text-[#0e1e15]' : 'text-[#d8c7af]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* عادي / أوتوماتيك */}
              <div className="flex items-center rounded-lg bg-black/30 p-0.5 border border-white/10 text-[10px] sm:text-[11px]">
                <button
                  type="button"
                  onClick={() => onSetTransmissionMode('manual')}
                  className={`px-2 py-0.5 rounded font-bold whitespace-nowrap ${
                    hud.transmissionMode === 'manual' ? 'bg-[#e3a740] text-[#1a130c]' : 'text-[#d8c7af]'
                  }`}
                >
                  قير عادي
                </button>
                <button
                  type="button"
                  onClick={() => onSetTransmissionMode('auto')}
                  className={`px-2 py-0.5 rounded font-bold whitespace-nowrap ${
                    hud.transmissionMode === 'auto' ? 'bg-[#e3a740] text-[#1a130c]' : 'text-[#d8c7af]'
                  }`}
                >
                  أوتوماتيك
                </button>
              </div>

              <span className="text-[10px] text-[#cbb89b] font-mono tabular-nums hidden lg:inline" dir="ltr">
                {activeRoute.startCoords}
              </span>
            </div>
          </div>
        </div>

        {/* خريطة رادار مصغرة */}
        <div className="hud-surface-strong rounded-xl p-1.5 hidden sm:flex flex-col items-center gap-0.5 shrink-0">
          <Minimap data={minimap} playerPos={hud.playerMapPos} trafficDots={hud.trafficMapDots} progress={0} size={82} />
          <span className="text-[10px] text-[#cbb89b] font-mono tabular-nums" dir="ltr">
            {activeRoute.displayDistanceKm.toFixed(1)} km
          </span>
        </div>
      </header>

      {/* الشريط السفلي لاختيار السيارة وزر البدء */}
      <section className="pointer-events-auto max-w-6xl mx-auto w-full">
        <div className="hud-surface-strong rounded-xl p-2 sm:p-2.5">
          <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
            {VEHICLE_ORDER.map((vid) => {
              const v = VEHICLE_SPECS[vid];
              const selected = vid === hud.vehicleId;
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => onSelectVehicle(vid)}
                  className={`text-right rounded-lg p-2 min-w-[144px] flex-1 border transition-colors ${
                    selected
                      ? 'bg-[#e3a740]/20 border-[#e3a740] text-[#fff8ec]'
                      : 'bg-white/5 border-white/10 text-[#dfd1bc] hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="text-[11px] sm:text-xs font-bold truncate">{v.name}</span>
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                      style={{backgroundColor: `#${v.bodyColor.toString(16).padStart(6, '0')}`}}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <StatBar label="السرعة" value={v.statSpeed} colorClass="bg-[#e8a93c]" />
                    <StatBar label="الثبات" value={v.statStability} colorClass="bg-[#56b586]" />
                    <StatBar label="التسلق" value={v.statClimb} colorClass="bg-[#e07243]" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-[11px] sm:text-xs text-[#e8dbc6]">
              <span className="font-bold text-[#faf0de]">{activeVehicle.name}</span>
              <span className="mx-1.5 text-[#a89275]">·</span>
              <span className="text-[#cbb89b]">{activeVehicle.subtitle}</span>
              <span className="hidden xl:inline text-[#a89275] mr-3">
                (Z/X تعشيق القير · Space بريك يد · L أنوار · Q/E إشارة · F دبل · C كاميرا · H بوري)
              </span>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="touch-control px-7 py-2 rounded-xl bg-[#e3a740] hover:bg-[#f0b954] active:scale-[0.98] text-[#1a130c] font-extrabold text-sm transition-transform whitespace-nowrap shrink-0 cursor-pointer"
            >
              ابدأ الرحلة
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
