/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * محاكاة طرق اليمن — رحلة القبيطة والفرعيات
 * المكون الرئيسي يربط حاوية WebGL المعزولة بالواجهات العربية (RTL).
 */

import {useCallback, useEffect, useRef, useState} from 'react';
import {DrivingHud} from './components/DrivingHud';
import {TitleOverlay} from './components/TitleOverlay';
import {YemenDriveEngine} from './game/GameEngine';
import {ROUTE_SPECS} from './game/routes';
import type {
  ControlState,
  HudSnapshot,
  MinimapData,
  QualityLevel,
  RouteId,
  VehicleId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  routeId: 'qabaytah',
  routeName: ROUTE_SPECS.qabaytah.name,
  startCoords: ROUTE_SPECS.qabaytah.startCoords,
  speedKmh: 0,
  rpmRatio: 0.14,
  gear: 'N',
  driveMode: '2H',
  distanceKm: 0,
  totalKm: ROUTE_SPECS.qabaytah.displayDistanceKm,
  progress: 0,
  elapsedSec: 0,
  nextCheckpointName: ROUTE_SPECS.qabaytah.checkpoints[0].name,
  nextCheckpointDistKm: ROUTE_SPECS.qabaytah.checkpoints[0].t * ROUTE_SPECS.qabaytah.displayDistanceKm,
  bodyHealth: 100,
  tireHealth: 100,
  surface: 'worn_asphalt',
  cameraMode: 'chase',
  quality: 'medium',
  muted: false,
  slopeDeg: 0,
  suspensionBounce: 0,
  alertText: '',
  alertKind: '',
  alertSeq: 0,
  impactSeq: 0,
  playerMapPos: {x: 50, y: 80},
  collisionsCount: 0,
  bestTimeSec: null,
  vehicleId: 'hilux_double',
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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new YemenDriveEngine(
      container,
      (snapshot) => setHud(snapshot),
      (mapData) => setMinimap(mapData),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectVehicle = useCallback((id: VehicleId) => {
    engineRef.current?.selectVehicle(id);
  }, []);

  const handleSelectRoute = useCallback((id: RouteId) => {
    engineRef.current?.selectRoute(id);
  }, []);

  const handleSetQuality = useCallback((q: QualityLevel) => {
    engineRef.current?.setQuality(q);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleTouchControl = useCallback((partial: Partial<ControlState>) => {
    engineRef.current?.setTouchControl(partial);
  }, []);

  const handleCycleDriveMode = useCallback(() => {
    engineRef.current?.cycleDriveMode();
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCamera();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleRecenter = useCallback(() => {
    engineRef.current?.recenterVehicle();
  }, []);

  const handleReturnToGarage = useCallback(() => {
    engineRef.current?.returnToGarage();
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#1b1510]">
      {/* حاوية WebGL معزولة تماماً عن تحديثات React */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* شاشة البداية واختيار السيارة */}
      {hud.phase === 'title' && (
        <TitleOverlay
          hud={hud}
          minimap={minimap}
          onSelectVehicle={handleSelectVehicle}
          onSelectRoute={handleSelectRoute}
          onSetQuality={handleSetQuality}
          onToggleMute={handleToggleMute}
          onStart={handleStart}
        />
      )}

      {/* واجهة القيادة أثناء اللعب */}
      {hud.phase === 'playing' && (
        <DrivingHud
          hud={hud}
          minimap={minimap}
          onTouchControl={handleTouchControl}
          onCycleDriveMode={handleCycleDriveMode}
          onCycleCamera={handleCycleCamera}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRecenter={handleRecenter}
        />
      )}

      {/* نافذة الإيقاف المؤقت */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
            <h2 className="text-xl font-extrabold text-[#faf0de]">إيقاف مؤقت</h2>
            <p className="text-xs text-[#cbb89b] font-mono tabular-nums">
              {hud.routeName} · {hud.distanceKm.toFixed(2)} / {hud.totalKm.toFixed(2)} كم
            </p>
            <div className="flex items-center justify-center gap-1.5 rounded-lg bg-black/30 p-1">
              <button
                type="button"
                onClick={() => handleSetQuality('low')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-md ${
                  hud.quality === 'low' ? 'bg-[#e3a740] text-[#1a130c]' : 'text-[#d8c7af]'
                }`}
              >
                جودة منخفضة
              </button>
              <button
                type="button"
                onClick={() => handleSetQuality('medium')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-md ${
                  hud.quality === 'medium' ? 'bg-[#e3a740] text-[#1a130c]' : 'text-[#d8c7af]'
                }`}
              >
                جودة متوسطة
              </button>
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
                اختيار سيارة أو مسار آخر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة إتمام الرحلة */}
      {hud.phase === 'victory' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-md w-full text-center space-y-4">
            <h2 className="text-2xl font-extrabold text-[#f2c144]">وصلت بسلامة!</h2>
            <p className="text-sm text-[#e6d7bf]">
              أتممت {hud.routeName} بنجاح عبر المنعطفات الجبلية والطرق الوعرة.
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-white/10 text-center">
              <div>
                <div className="font-mono text-lg font-bold text-[#faf0de] tabular-nums">
                  {formatTime(hud.elapsedSec)}
                </div>
                <div className="text-[11px] text-[#cbb89b]">الوقت</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#56c484] tabular-nums">
                  {hud.bodyHealth}%
                </div>
                <div className="text-[11px] text-[#cbb89b]">سلامة الهيكل</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#e8a93c] tabular-nums">
                  {hud.collisionsCount}
                </div>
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
            <h2 className="text-2xl font-extrabold text-[#f06e54]">تعطلت السيارة!</h2>
            <p className="text-sm text-[#e6d7bf]">
              تسببت الصدمات أو السرعة الزائدة فوق المطبات بتلف الهيكل أو الإطارات عند المسافة{' '}
              <span className="font-mono tabular-nums">{hud.distanceKm.toFixed(2)} كم</span>.
            </p>
            <div className="grid grid-cols-2 gap-2 py-3 border-y border-white/10">
              <div>
                <div className="font-mono text-lg font-bold text-[#ff9c87] tabular-nums">
                  {hud.bodyHealth}%
                </div>
                <div className="text-[11px] text-[#cbb89b]">الهيكل</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-[#ff9c87] tabular-nums">
                  {hud.tireHealth}%
                </div>
                <div className="text-[11px] text-[#cbb89b]">الإطارات</div>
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
