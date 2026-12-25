/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * محاكاة طرق اليمن — رحلة القبيطة والفرعيات
 * المكون الرئيسي يربط حاوية WebGL المعزولة بالواجهات العربية (RTL)
 * وتنبيه الوضع الأفقي (Landscape Mode) للهواتف الذكية.
 */

import {RotateCw} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {CockpitOverlay} from './components/CockpitOverlay';
import {DrivingHud} from './components/DrivingHud';
import {TitleOverlay} from './components/TitleOverlay';
import {loadGameAssets, type AssetProgress} from './game/assets';
import {YemenDriveEngine} from './game/GameEngine';
import {ROUTE_SPECS} from './game/routes';
import type {
  CockpitMotion,
  ControlMode,
  ControlState,
  GearValue,
  HudSnapshot,
  MinimapData,
  MirrorRects,
  QualityLevel,
  RouteId,
  TransmissionMode,
  TurnSignal,
  VehicleId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  routeId: 'qabaytah',
  routeName: ROUTE_SPECS.qabaytah.name,
  startCoords: ROUTE_SPECS.qabaytah.startCoords,
  speedKmh: 0,
  rpmRatio: 0.14,
  rpmValue: 850,
  gearValue: 1,
  gearLabel: '1',
  transmissionMode: 'manual',
  driveMode: '2H',
  controlMode: 'wheel',
  cameraMode: 'chase',
  quality: 'medium',
  headlightsOn: true,
  turnSignal: 'off',
  handbrakeOn: false,
  clutchPressed: false,
  distanceKm: 0,
  totalKm: ROUTE_SPECS.qabaytah.displayDistanceKm,
  progress: 0,
  elapsedSec: 0,
  nextCheckpointName: ROUTE_SPECS.qabaytah.checkpoints[0].name,
  nextCheckpointDistKm: ROUTE_SPECS.qabaytah.checkpoints[0].t * ROUTE_SPECS.qabaytah.displayDistanceKm,
  bodyHealth: 100,
  tireHealth: 100,
  fuel: 100,
  engineTemp: 82,
  overheating: false,
  outOfFuel: false,
  surface: 'worn_asphalt',
  muted: false,
  slopeDeg: 0,
  steerVisual: 0,
  alertText: '',
  alertKind: '',
  alertSeq: 0,
  impactSeq: 0,
  playerMapPos: {x: 50, y: 80},
  playerHeadingRad: 0,
  nearestRoadMapPos: null,
  nextCheckpointMapPos: null,
  isOffRoad: false,
  distToRoadMeters: 0,
  compassLabel: 'شمال',
  trafficMapDots: [],
  collisionsCount: 0,
  bestTimeSec: null,
  vehicleId: 'shas',
  fuelLabel: 'بنزين',
  breakdownReason: '',
  isNearFuelStation: false,
  nearbyStationName: '',
  isRefueling: false,
  canQuickRepair: false,
  mirrorsEnabled: true,
  cockpitBobX: 0,
  cockpitBobY: 0,
};

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<YemenDriveEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [minimap, setMinimap] = useState<MinimapData | null>(null);
  const [dismissRotate, setDismissRotate] = useState(false);
  const [loadProgress, setLoadProgress] = useState<AssetProgress>({
    percent: 0,
    label: 'جارٍ تهيئة المحرك والأصول...',
    ready: false,
  });
  const [cockpitPngUrl, setCockpitPngUrl] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let engine: YemenDriveEngine | null = null;

    loadGameAssets((p) => {
      if (!cancelled) {
        setLoadProgress({
          percent: Math.min(92, p.percent),
          label: p.percent >= 100 ? 'جارٍ تشغيل محرك القيادة...' : p.label,
          ready: false,
        });
      }
    }).then((assets) => {
      if (cancelled) return;
      setCockpitPngUrl(assets.cockpitPngUrl);
      engine = new YemenDriveEngine(
        container,
        (snapshot) => setHud(snapshot),
        (mapData) => setMinimap(mapData),
        assets,
      );
      engineRef.current = engine;
      setLoadProgress({percent: 100, label: 'جاهز للانطلاق', ready: true});
    });

    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectVehicle = useCallback((id: VehicleId) => engineRef.current?.selectVehicle(id), []);
  const handleSelectRoute = useCallback((id: RouteId) => engineRef.current?.selectRoute(id), []);
  const handleSetQuality = useCallback((q: QualityLevel) => engineRef.current?.setQuality(q), []);
  const handleSetControlMode = useCallback((m: ControlMode) => engineRef.current?.setControlMode(m), []);
  const handleSetTransmissionMode = useCallback((m: TransmissionMode) => engineRef.current?.setTransmissionMode(m), []);
  const handleCalibrateTilt = useCallback(() => engineRef.current?.calibrateTilt(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleStart = useCallback(() => engineRef.current?.startGame(), []);
  const handleTouchControl = useCallback((partial: Partial<ControlState>) => engineRef.current?.setTouchControl(partial), []);
  const handleCycleDriveMode = useCallback(() => engineRef.current?.cycleDriveMode(), []);
  const handleCycleCamera = useCallback(() => engineRef.current?.cycleCamera(), []);
  const handleShiftGear = useCallback((g: GearValue) => engineRef.current?.shiftGear(g), []);
  const handleShiftUp = useCallback(() => engineRef.current?.shiftUp(), []);
  const handleShiftDown = useCallback(() => engineRef.current?.shiftDown(), []);
  const handleToggleHeadlights = useCallback(() => engineRef.current?.toggleHeadlights(), []);
  const handleSetTurnSignal = useCallback((sig: TurnSignal) => engineRef.current?.setTurnSignal(sig), []);
  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleRecenter = useCallback(() => engineRef.current?.recenterVehicle(), []);
  const handleReturnToGarage = useCallback(() => engineRef.current?.returnToGarage(), []);
  const handleSetRefueling = useCallback((active: boolean) => engineRef.current?.setRefueling(active), []);
  const handleQuickRepair = useCallback(() => engineRef.current?.quickRepair(), []);
  const handleMirrorRects = useCallback((rects: MirrorRects) => engineRef.current?.setMirrorRects(rects), []);
  const handleRegisterMotion = useCallback(
    (fn: ((m: CockpitMotion) => void) | null) => engineRef.current?.setCockpitMotionHandler(fn),
    [],
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#1b1510]">
      {/* حاوية WebGL معزولة */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* طبقة المقصورة الداخلية الاحترافية (PNG شفاف إن وُجد أو SVG شاص) + المرايا الحية */}
      <CockpitOverlay
        visible={hud.phase === 'playing' && hud.cameraMode === 'interior'}
        mirrorsEnabled={hud.mirrorsEnabled}
        steerVisual={hud.steerVisual}
        cockpitPngUrl={cockpitPngUrl}
        isWheelControl={hud.controlMode === 'wheel'}
        onSteerChange={(s) => handleTouchControl({steerWheel: s})}
        registerMotionListener={handleRegisterMotion}
        onMirrorRects={handleMirrorRects}
      />

      {/* شاشة تحميل الأصول مع نسبة التقدم */}
      {!loadProgress.ready && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#18130e] p-6">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-sm w-full text-center space-y-4 border border-[#e3a740]/35">
            <h1 className="text-xl font-extrabold text-[#faf0de]">محاكاة طرق اليمن</h1>
            <p className="text-xs text-[#d6be98]">رحلة القبيطة والفرعيات</p>
            <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#e3a740] transition-all duration-200 rounded-full"
                style={{width: `${loadProgress.percent}%`}}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#cbb89b]">
              <span>{loadProgress.label}</span>
              <span className="font-mono font-bold text-[#ffd27d] tabular-nums">{loadProgress.percent}%</span>
            </div>
          </div>
        </div>
      )}

      {/* شاشة البداية واختيار السيارة */}
      {hud.phase === 'title' && (
        <TitleOverlay
          hud={hud}
          minimap={minimap}
          onSelectVehicle={handleSelectVehicle}
          onSelectRoute={handleSelectRoute}
          onSetQuality={handleSetQuality}
          onSetControlMode={handleSetControlMode}
          onSetTransmissionMode={handleSetTransmissionMode}
          onToggleMute={handleToggleMute}
          onStart={handleStart}
        />
      )}

      {/* واجهة القيادة */}
      {hud.phase === 'playing' && (
        <DrivingHud
          hud={hud}
          minimap={minimap}
          onTouchControl={handleTouchControl}
          onCycleDriveMode={handleCycleDriveMode}
          onCycleCamera={handleCycleCamera}
          onShiftGear={handleShiftGear}
          onShiftUp={handleShiftUp}
          onShiftDown={handleShiftDown}
          onToggleHeadlights={handleToggleHeadlights}
          onSetTurnSignal={handleSetTurnSignal}
          onSetControlMode={handleSetControlMode}
          onSetTransmissionMode={handleSetTransmissionMode}
          onSetQuality={handleSetQuality}
          onCalibrateTilt={handleCalibrateTilt}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRecenter={handleRecenter}
          onSetRefueling={handleSetRefueling}
          onQuickRepair={handleQuickRepair}
        />
      )}

      {/* نافذة طلب الوضع الأفقي للهواتف العمودية */}
      {!dismissRotate && (
        <div className="portrait-warning hidden fixed inset-0 z-50 bg-[#18120d]/95 items-center justify-center p-6 text-center">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-xs w-full space-y-4">
            <RotateCw className="w-12 h-12 mx-auto text-[#e3a740]" />
            <h2 className="text-lg font-extrabold text-[#faf0de]">يرجى تدوير الهاتف</h2>
            <p className="text-xs text-[#d4c2a6] leading-relaxed">
              لأفضل تجربة قيادة ورؤية أوضح للطريق وأزرار التحكم، يُرجى استخدام الوضع الأفقي (Landscape).
            </p>
            <button
              type="button"
              onClick={() => setDismissRotate(true)}
              className="w-full py-2 rounded-xl bg-white/10 text-[#efe3cd] text-xs font-bold"
            >
              المتابعة على أي حال
            </button>
          </div>
        </div>
      )}

      {/* نافذة الإيقاف المؤقت */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
            <h2 className="text-xl font-extrabold text-[#faf0de]">إيقاف مؤقت</h2>
            <p className="text-xs text-[#cbb89b] font-mono tabular-nums">
              {hud.routeName} · {hud.distanceKm.toFixed(2)} / {hud.totalKm.toFixed(2)} كم
            </p>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-black/30 p-1">
              {(['low', 'medium', 'high', 'ultra'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSetQuality(q)}
                  className={`py-1.5 text-xs font-bold rounded-md ${
                    hud.quality === q ? 'bg-[#e3a740] text-[#1a130c]' : 'text-[#d8c7af]'
                  }`}
                >
                  {q === 'low' ? 'منخفضة' : q === 'medium' ? 'متوسطة' : q === 'high' ? 'عالية' : 'فائقة'}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="w-full py-2.5 rounded-xl bg-[#e3a740] hover:bg-[#f0b954] text-[#1a130c] font-extrabold text-sm cursor-pointer"
              >
                متابعة الرحلة
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/16 text-[#f5e8d2] font-bold text-sm cursor-pointer"
              >
                إعادة الرحلة
              </button>
              <button
                type="button"
                onClick={handleReturnToGarage}
                className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/12 text-[#d4c2a6] font-semibold text-sm cursor-pointer"
              >
                تغيير السيارة أو المسار
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة الفوز وإتمام الرحلة */}
      {hud.phase === 'victory' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-md w-full text-center space-y-4">
            <h2 className="text-2xl font-extrabold text-[#f2c144]">وصلت بسلامة!</h2>
            <p className="text-sm text-[#e6d7bf]">
              أتممت {hud.routeName} بنجاح عبر المنعطفات الجبلية والطرق الوعرة.
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-white/10 text-center">
              <div>
                <div className="font-mono text-lg font-bold text-[#faf0de] tabular-nums">{formatTime(hud.elapsedSec)}</div>
                <div className="text-[11px] text-[#cbb89b]">الوقت</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#56c484] tabular-nums">{hud.bodyHealth}%</div>
                <div className="text-[11px] text-[#cbb89b]">سلامة الهيكل</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#e8a93c] tabular-nums">{hud.collisionsCount}</div>
                <div className="text-[11px] text-[#cbb89b]">الاصطدامات</div>
              </div>
            </div>
            {hud.bestTimeSec !== null && (
              <div className="text-xs text-[#d6be98] font-mono tabular-nums">
                أفضل وقت مسجل لهذا المسار: {formatTime(hud.bestTimeSec)}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleStart}
                className="flex-1 py-2.5 rounded-xl bg-[#e3a740] hover:bg-[#f0b954] text-[#1a130c] font-extrabold text-sm cursor-pointer"
              >
                إعادة الرحلة
              </button>
              <button
                type="button"
                onClick={handleReturnToGarage}
                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-[#f5e8d2] font-bold text-sm cursor-pointer"
              >
                العودة للمسارات والسيارات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة تعطل السيارة */}
      {hud.phase === 'breakdown' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-md w-full text-center space-y-4">
            <h2 className="text-2xl font-extrabold text-[#f06e54]">توقفت السيارة!</h2>
            <p className="text-sm text-[#e6d7bf]">
              {hud.breakdownReason || 'تعطلت السيارة بسبب الصدمات أو السرعة فوق المطبات.'} عند المسافة{' '}
              <span className="font-mono tabular-nums">{hud.distanceKm.toFixed(2)} كم</span>.
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-white/10">
              <div>
                <div className="font-mono text-lg font-bold text-[#ff9c87] tabular-nums">{hud.bodyHealth}%</div>
                <div className="text-[11px] text-[#cbb89b]">الهيكل</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#ff9c87] tabular-nums">{hud.tireHealth}%</div>
                <div className="text-[11px] text-[#cbb89b]">الإطارات</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#ff9c87] tabular-nums">{hud.fuel}%</div>
                <div className="text-[11px] text-[#cbb89b]">{hud.fuelLabel}</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleStart}
                className="flex-1 py-2.5 rounded-xl bg-[#e3a740] hover:bg-[#f0b954] text-[#1a130c] font-extrabold text-sm cursor-pointer"
              >
                المحاولة من جديد
              </button>
              <button
                type="button"
                onClick={handleReturnToGarage}
                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-[#f5e8d2] font-bold text-sm cursor-pointer"
              >
                تغيير السيارة
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
