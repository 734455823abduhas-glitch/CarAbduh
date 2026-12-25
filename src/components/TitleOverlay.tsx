import {Volume2, VolumeX} from 'lucide-react';
import {ROUTE_ORDER, ROUTE_SPECS} from '../game/routes';
import type {HudSnapshot, MinimapData, QualityLevel, RouteId, VehicleId} from '../game/types';
import {VEHICLE_ORDER, VEHICLE_SPECS} from '../game/vehicles';
import {Minimap} from './Minimap';

interface TitleOverlayProps {
  hud: HudSnapshot;
  minimap: MinimapData | null;
  onSelectVehicle: (id: VehicleId) => void;
  onSelectRoute: (id: RouteId) => void;
  onSetQuality: (q: QualityLevel) => void;
  onToggleMute: () => void;
  onStart: () => void;
}

function StatBar({label, value, colorClass}: {label: string; value: number; colorClass: string}) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-10 text-[#d8c7af] shrink-0">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/12 overflow-hidden">
        <div
          className={`h-full rounded-full ${colorClass}`}
          style={{width: `${value}%`}}
        />
      </div>
      <span className="w-6 text-left font-mono tabular-nums text-[#f4ead9]">{value}</span>
    </div>
  );
}

/**
 * الواجهة الافتتاحية: شريط علوي معلوماتي + خريطة المسار + قائمة اختيار السيارة
 * مع إبقاء وسط الشاشة مفتوحاً لعرض السيارة ثلاثية الأبعاد في الجبال اليمنية.
 */
export function TitleOverlay({
  hud,
  minimap,
  onSelectVehicle,
  onSelectRoute,
  onSetQuality,
  onToggleMute,
  onStart,
}: TitleOverlayProps) {
  const activeRoute = ROUTE_SPECS[hud.routeId];
  const activeVehicle = VEHICLE_SPECS[hud.vehicleId];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* الشريط العلوي: اسم المسار، المسافة، الوقت، النقطة التالية، والخريطة المصغرة */}
      <header className="pointer-events-auto flex items-start justify-between gap-3">
        <div className="hud-surface-strong rounded-xl px-3.5 py-2.5 flex-1 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <svg
                width="30"
                height="30"
                viewBox="0 0 32 32"
                className="shrink-0"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="28" height="28" rx="7" fill="#c8862e" fillOpacity="0.2" stroke="#e2a644" strokeWidth="1.5" />
                <path d="M5 24 L13 10 L18 17 L22 12 L27 24 Z" fill="#e2a644" />
                <path d="M10 24 Q16 19 20 14" stroke="#1b1510" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </svg>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[#faf2e3] leading-tight truncate">
                  محاكاة طرق اليمن — رحلة القبيطة والفرعيات
                </h1>
                <div className="text-[11px] sm:text-xs text-[#cbb89b] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span>{activeRoute.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">0.00 / {activeRoute.displayDistanceKm.toFixed(2)} كم</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">00:00</span>
                  <span aria-hidden="true">·</span>
                  <span>التالي: {activeRoute.checkpoints[0].name}</span>
                </div>
              </div>
            </div>

            {/* أدوات الصوت والجودة */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center rounded-lg bg-black/35 p-0.5 border border-white/10">
                <button
                  type="button"
                  onClick={() => onSetQuality('low')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    hud.quality === 'low'
                      ? 'bg-[#d99b38] text-[#1a130d]'
                      : 'text-[#d8c7af] hover:text-white'
                  }`}
                >
                  جودة منخفضة
                </button>
                <button
                  type="button"
                  onClick={() => onSetQuality('medium')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    hud.quality === 'medium'
                      ? 'bg-[#d99b38] text-[#1a130d]'
                      : 'text-[#d8c7af] hover:text-white'
                  }`}
                >
                  متوسطة
                </button>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className="w-8 h-8 rounded-lg bg-black/35 border border-white/10 flex items-center justify-center text-[#efe3cd] hover:bg-black/55 transition-colors"
                aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* تبديل المسار */}
          <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {ROUTE_ORDER.map((rid) => {
                const r = ROUTE_SPECS[rid];
                const active = rid === hud.routeId;
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => onSelectRoute(rid)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#e3a740] text-[#1b140d]'
                        : 'bg-white/8 text-[#e2d4be] hover:bg-white/14'
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-[#cbb89b] font-mono tabular-nums" dir="ltr">
              {activeRoute.startCoords}
            </span>
          </div>
        </div>

        {/* خريطة مصغرة في الشريط العلوي */}
        <div className="hud-surface-strong rounded-xl p-1.5 hidden sm:flex flex-col items-center gap-1 shrink-0">
          <Minimap data={minimap} playerPos={hud.playerMapPos} progress={0} size={86} />
          <span className="text-[10px] text-[#cbb89b] font-mono tabular-nums" dir="ltr">
            {activeRoute.displayDistanceKm.toFixed(1)} km
          </span>
        </div>
      </header>

      {/* الشريط السفلي لاختيار السيارة وزر البدء — يترك وسط المشهد مكشوفاً 100% */}
      <section className="pointer-events-auto flex flex-col gap-2.5 max-w-5xl mx-auto w-full">
        <div className="hud-surface-strong rounded-xl p-2.5 sm:p-3">
          {/* أزرار اختيار السيارة أفقياً */}
          <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
            {VEHICLE_ORDER.map((vid) => {
              const v = VEHICLE_SPECS[vid];
              const selected = vid === hud.vehicleId;
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => onSelectVehicle(vid)}
                  className={`text-right rounded-lg p-2.5 min-w-[148px] sm:min-w-[162px] flex-1 transition-colors border ${
                    selected
                      ? 'bg-[#e3a740]/18 border-[#e3a740] text-[#fff8ec]'
                      : 'bg-white/5 border-white/10 text-[#dfd1bc] hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs sm:text-sm font-bold truncate">{v.name}</span>
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                      style={{backgroundColor: `#${v.bodyColor.toString(16).padStart(6, '0')}`}}
                    />
                  </div>
                  <div className="space-y-1">
                    <StatBar label="السرعة" value={v.statSpeed} colorClass="bg-[#e8a93c]" />
                    <StatBar label="الثبات" value={v.statStability} colorClass="bg-[#56b586]" />
                    <StatBar label="التسلق" value={v.statClimb} colorClass="bg-[#e07243]" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* وصف السيارة المختارة + زر ابدأ الرحلة */}
          <div className="mt-2 pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#f8efe0]">
                {activeVehicle.name}
                <span className="mx-2 text-[#a89275] font-normal">·</span>
                <span className="text-xs font-normal text-[#d4c2a6]">{activeVehicle.subtitle}</span>
              </div>
              <div className="text-[11px] text-[#b8a286] hidden sm:block">
                لوحة المفاتيح: الأسهم أو WASD للقيادة · F للدفع الرباعي · C للكاميرا · H للبوري · Esc إيقاف مؤقت
              </div>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="touch-control px-7 py-2.5 rounded-xl bg-[#e3a740] hover:bg-[#f0b954] active:scale-[0.98] text-[#1a130c] font-extrabold text-sm sm:text-base transition-transform whitespace-nowrap shrink-0 cursor-pointer"
            >
              ابدأ الرحلة
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
