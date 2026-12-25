/**
 * محرك محاكاة القيادة الرئيسي المطوّر (معزول عن React للحفاظ على 30-60 FPS)
 * يضم:
 * - قير عادي كامل (R/N/1/2/3/4/5) مع كلتش + خيار أوتوماتيك
 * - دفع رباعي ودبل ثقيل (2H/4H/4L)
 * - 4 كاميرات (خلفية / كبوت / داخلية مع دركسون يتحرك / علوية)
 * - أنوار SpotLight + فرامل + رجوع للخلف + غمازات
 * - استهلاك وقود وحرارة محرك مع محطات تزويد وتبريد
 * - بريك يد، ميلان هيكل، ارتداد تعليق، غبار الإطارات، ورادار حركة المرور
 */

import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {LoadedGameAssets} from './assets';
import {ProceduralAudio} from './audio';
import {RoutePath, ROUTE_SPECS, type TerrainHit} from './routes';
import {createProceduralTextures, type ProceduralTextureSet} from './textures';
import type {
  CameraMode,
  CockpitMotion,
  ControlMode,
  ControlState,
  DriveMode,
  GamePhase,
  GearValue,
  HudSnapshot,
  MinimapData,
  MinimapTrafficDot,
  MirrorRects,
  MirrorViewportRect,
  QualityLevel,
  RouteId,
  TransmissionMode,
  TurnSignal,
  VehicleId,
} from './types';
import {buildTrafficVehicle, buildVehicleModel, VEHICLE_SPECS, type VehicleRig} from './vehicles';
import {buildMountainWorld, buildSkyDome, type BuiltWorld} from './worldBuilder';

interface TrafficActor {
  mesh: THREE.Group;
  kind: 'oncoming' | 'parked';
  s: number;
  baseT: number;
  lateral: number;
  speed: number;
  halfLen: number;
  halfWidth: number;
  hitCooldown: number;
}

interface DustParticle {
  sprite: THREE.Sprite;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
}

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _tempVec = new THREE.Vector3();
const _worldForward = new THREE.Vector3();
const _nearestRoadPos = new THREE.Vector3();
const _nextCpPos = new THREE.Vector3();

function createEmptyTerrainHit(): TerrainHit {
  return {
    height: 0,
    surface: 'asphalt',
    isOffRoad: false,
    distFromRoad: 0,
    signedLateral: 0,
    closestT: 0,
    closestIdx: 0,
    closestPos: new THREE.Vector3(),
    roadTangent: new THREE.Vector3(),
    roadRight: new THREE.Vector3(),
    dyHazard: 0,
    activeHazard: null,
    roughness: 0.02,
  };
}

const _hitCenter = createEmptyTerrainHit();
const _hitFwd = createEmptyTerrainHit();
const _hitRgt = createEmptyTerrainHit();

const COMPASS_LABELS = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'] as const;

function yawToCompassLabel(worldYaw: number): string {
  const fwdX = -Math.sin(worldYaw);
  const fwdZ = -Math.cos(worldYaw);
  const deg = ((Math.atan2(fwdX, -fwdZ) * 180) / Math.PI + 360) % 360;
  const idx = Math.round(deg / 45) % 8;
  return COMPASS_LABELS[idx];
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function getBestTimeKey(routeId: RouteId): string {
  return `yemen_drive_best_${routeId}`;
}

function gearToLabel(g: GearValue): string {
  if (g === -1) return 'R';
  if (g === 0) return 'N';
  return String(g);
}

export class YemenDriveEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMinimapUpdate: (data: MinimapData) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private audio: ProceduralAudio;

  private world: BuiltWorld | null = null;
  private route: RoutePath;
  private vehicleId: VehicleId = 'shas';
  private routeId: RouteId = 'qabaytah';
  private vehicleRig: VehicleRig | null = null;
  private trafficGroup = new THREE.Group();
  private trafficActors: TrafficActor[] = [];

  private dustGroup = new THREE.Group();
  private dustPool: DustParticle[] = [];
  private dustSpawnTimer = 0;

  // إعدادات اللاعب وحالة اللعبة
  private phase: GamePhase = 'title';
  private driveMode: DriveMode = '2H';
  private cameraMode: CameraMode = 'chase';
  private controlMode: ControlMode = 'wheel';
  private transmissionMode: TransmissionMode = 'manual';
  private quality: QualityLevel = 'medium';
  private headlightsOn = true;
  private turnSignal: TurnSignal = 'off';
  private signalBlinkTimer = 0;
  private signalBlinkOn = false;

  // فيزياء الحركة الحرة 360° في إحداثيات العالم (World Space)
  private worldX = 1.5;
  private worldY = 0;
  private worldZ = -12;
  private worldYaw = 0;
  private terrainPitch = 0;
  private terrainRoll = 0;
  private nearestSampleIdx = 0;
  private closestT = 0.01;
  private distToRoadMeters = 0;
  private isOffRoad = false;
  private wasOffRoad = false;
  private currentSurface: HudSnapshot['surface'] = 'worn_asphalt';
  private speedMs = 0;
  private steerAngle = 0;
  private steerVisual = 0;
  private wheelSpin = 0;
  private slopeSin = 0;
  private gearValue: GearValue = 1;
  private rpmRatio = 0.14;
  private rpmValue = 850;
  private driftSlip = 0;
  private travelDistAccum = 0;

  // نظام التعليق
  private suspOffset = 0;
  private suspVel = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private rollVel = 0;
  private pitchVel = 0;
  private wheelBounce: number[] = [0, 0, 0, 0];

  // الحالة، الوقود، الحرارة، والأضرار
  private bodyHealth = 100;
  private tireHealth = 100;
  private fuel = 100;
  private engineTemp = 82;
  private overheating = false;
  private outOfFuel = false;
  private lowFuelWarned = false;
  private overheatWarned = false;
  private breakdownReason = '';

  // محطات الوقود والتعبئة التفاعلية
  private isNearFuelStation = false;
  private nearbyStationName = '';
  private isRefueling = false;
  private stationWarned = new Set<string>();

  // المرايا الحية (خلفية + جانبية يمين ويسار) واهتزاز المقصورة
  private rearMirrorTarget!: THREE.WebGLRenderTarget;
  private leftMirrorTarget!: THREE.WebGLRenderTarget;
  private rightMirrorTarget!: THREE.WebGLRenderTarget;
  private rearMirrorCam!: THREE.PerspectiveCamera;
  private leftMirrorCam!: THREE.PerspectiveCamera;
  private rightMirrorCam!: THREE.PerspectiveCamera;
  private mirrorOverlayScene!: THREE.Scene;
  private mirrorOverlayCam!: THREE.OrthographicCamera;
  private rearMirrorQuad!: THREE.Mesh;
  private leftMirrorQuad!: THREE.Mesh;
  private rightMirrorQuad!: THREE.Mesh;
  private mirrorRenderAccumulator = 0;
  private mirrorRects: MirrorRects = {left: null, right: null, center: null};
  private cockpitMotionCb: ((motion: CockpitMotion) => void) | null = null;
  private cockpitBobX = 0;
  private cockpitBobY = 0;

  private elapsedSec = 0;
  private collisionsCount = 0;
  private nextCpIndex = 0;
  private warnedHazards = new Set<string>();
  private alertText = '';
  private alertKind: HudSnapshot['alertKind'] = '';
  private alertTimer = 0;
  private alertSeq = 0;
  private impactSeq = 0;
  private hitstopTimer = 0;
  private camShake = 0;
  private titleOrbitAngle = 0.58;
  private lastBumpSoundAt = 0;
  private lastHudPush = 0;
  private lastTime = 0;
  private frameId = 0;
  private disposed = false;

  // المدخلات الحالية
  private controls: ControlState = {
    throttle: 0,
    brake: 0,
    handbrake: 0,
    clutch: 0,
    steerLeft: 0,
    steerRight: 0,
    steerWheel: 0,
    horn: false,
  };
  private keyState = new Set<string>();

  // معايرة الجيروسكوب (Tilt)
  private tiltZeroDeg = 0;
  private tiltCurrentDeg = 0;
  private tiltActive = false;
  private boundOrientation: (e: DeviceOrientationEvent) => void;

  private resizeObserver: ResizeObserver | null = null;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundContextLost: (e: Event) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMinimapUpdate: (data: MinimapData) => void,
    customAssets?: LoadedGameAssets,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMinimapUpdate = onMinimapUpdate;
    this.isSoftwareGl = detectSoftwareGl();
    this.restoreGarageSelection();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.8),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8cbbd);
    this.scene.fog = new THREE.FogExp2(0xd8cbbd, 0.0023);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.12,
      1150,
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xaad0ee, 0x8f6b48, 0.94);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffe4bc, 2.08);
    this.sunLight.position.set(60, 85, 45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 230;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight, this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xbcd8f2, 0.48);
    rimLight.position.set(-45, 30, -60);
    this.scene.add(rimLight);

    this.scene.add(buildSkyDome());

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy(), customAssets);
    this.audio = new ProceduralAudio();

    this.scene.add(this.dustGroup, this.trafficGroup);
    this.initDustPool();
    this.initMirrors();

    this.route = new RoutePath(ROUTE_SPECS[this.routeId]);
    this.rebuildWorld();
    this.placeVehicleOnRoadT(0.01, 1.5);
    this.rebuildVehicle();
    this.syncVehicleTransform(0, 0);
    this.updateCamera(1, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.handleBlur.bind(this);
    this.boundOrientation = this.handleDeviceOrientation.bind(this);
    this.boundContextLost = (e) => e.preventDefault();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.pushHudSnapshot(true);
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private createFlippedQuad(tex: THREE.Texture): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    return mesh;
  }

  private initMirrors(): void {
    const makeRt = (w: number, h: number) =>
      new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        stencilBuffer: false,
      });

    this.rearMirrorTarget = makeRt(256, 112);
    this.leftMirrorTarget = makeRt(160, 120);
    this.rightMirrorTarget = makeRt(160, 120);

    this.rearMirrorCam = new THREE.PerspectiveCamera(50, 256 / 112, 0.2, 620);
    this.leftMirrorCam = new THREE.PerspectiveCamera(48, 160 / 120, 0.2, 520);
    this.rightMirrorCam = new THREE.PerspectiveCamera(48, 160 / 120, 0.2, 520);

    this.mirrorOverlayScene = new THREE.Scene();
    this.mirrorOverlayCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);

    this.rearMirrorQuad = this.createFlippedQuad(this.rearMirrorTarget.texture);
    this.leftMirrorQuad = this.createFlippedQuad(this.leftMirrorTarget.texture);
    this.rightMirrorQuad = this.createFlippedQuad(this.rightMirrorTarget.texture);
    this.mirrorOverlayScene.add(this.rearMirrorQuad, this.leftMirrorQuad, this.rightMirrorQuad);
  }

  private applyQuadRect(quad: THREE.Mesh, rect: MirrorViewportRect | null): void {
    if (!rect || rect.w <= 0.005 || rect.h <= 0.005) {
      quad.visible = false;
      return;
    }
    quad.visible = true;
    quad.position.set(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, 0);
    quad.scale.set(rect.w, rect.h, 1);
  }

  public setMirrorRects(rects: MirrorRects): void {
    this.mirrorRects = rects;
    this.applyQuadRect(this.leftMirrorQuad, rects.left);
    this.applyQuadRect(this.rightMirrorQuad, rects.right);
    this.applyQuadRect(this.rearMirrorQuad, rects.center);
  }

  public setCockpitMotionHandler(cb: ((motion: CockpitMotion) => void) | null): void {
    this.cockpitMotionCb = cb;
  }

  private initDustPool(): void {
    const count = 64;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.dustParticle,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.dustGroup.add(sprite);
      this.dustPool.push({sprite, active: false, age: 0, life: 1, vx: 0, vy: 0, vz: 0});
    }
  }

  private spawnDust(worldPos: THREE.Vector3, intensity: number): void {
    if (this.quality === 'low' && Math.random() > 0.35) return;
    if (this.quality === 'medium' && Math.random() > 0.72) return;
    const slot = this.dustPool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = 0.55 + Math.random() * 0.5;
    slot.sprite.position.copy(worldPos);
    slot.sprite.position.y += 0.16 + Math.random() * 0.2;
    const s = (0.55 + Math.random() * 0.5) * (0.7 + intensity * 0.8);
    slot.sprite.scale.set(s, s, 1);
    (slot.sprite.material as THREE.SpriteMaterial).opacity = Math.min(0.6, 0.25 + intensity * 0.32);
    slot.sprite.visible = true;
    slot.vx = (Math.random() - 0.5) * 1.6;
    slot.vy = 0.65 + Math.random() * 1.0;
    slot.vz = (Math.random() - 0.5) * 1.6;
  }

  private updateDust(dt: number): void {
    for (const p of this.dustPool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const k = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const scale = p.sprite.scale.x + dt * 2.2;
      p.sprite.scale.set(scale, scale, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.48;
    }
  }

  private rebuildWorld(): void {
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
    }
    this.route = new RoutePath(ROUTE_SPECS[this.routeId]);
    this.world = buildMountainWorld(this.route, this.textures, this.quality);
    this.scene.add(this.world.group);

    while (this.trafficGroup.children.length > 0) {
      this.trafficGroup.remove(this.trafficGroup.children[0]);
    }
    this.trafficActors = [];

    for (const spawn of this.route.spec.traffic) {
      const mesh = buildTrafficVehicle(
        spawn.modelType,
        spawn.color,
        spawn.cargoColor,
        this.textures.contactShadow,
      );
      this.trafficGroup.add(mesh);
      this.trafficActors.push({
        mesh,
        kind: spawn.kind,
        s: spawn.t * this.route.totalLength,
        baseT: spawn.t,
        lateral: spawn.lateralOffset,
        speed: spawn.speed,
        halfLen: spawn.modelType === 'truck' ? 2.9 : 2.25,
        halfWidth: spawn.modelType === 'truck' ? 1.15 : 0.96,
        hitCooldown: 0,
      });
    }
    this.updateTraffic(0);
    this.onMinimapUpdate(this.route.minimap);
  }

  private rebuildVehicle(): void {
    if (this.vehicleRig) {
      this.scene.remove(this.vehicleRig.root);
    }
    const spec = VEHICLE_SPECS[this.vehicleId];
    this.vehicleRig = buildVehicleModel(spec, this.textures.contactShadow, !this.isSoftwareGl && this.quality !== 'low');
    this.scene.add(this.vehicleRig.root);
    this.applyHeadlightsState();
    this.syncVehicleTransform(0, 0);
  }

  private applyHeadlightsState(): void {
    if (!this.vehicleRig) return;
    this.vehicleRig.headlightGlassMat.emissiveIntensity = this.headlightsOn ? 1.85 : 0.1;
    for (const spot of this.vehicleRig.headlights) {
      spot.intensity = this.headlightsOn ? 3.5 : 0;
    }
  }

  // ---- أوامر التحكم من الواجهة ----

  private restoreGarageSelection(): void {
    try {
      const raw = window.localStorage.getItem('yemen_drive_garage_v1');
      if (!raw) return;
      const saved = JSON.parse(raw) as {vehicleId?: unknown; routeId?: unknown};
      if (typeof saved.vehicleId === 'string' && Object.prototype.hasOwnProperty.call(VEHICLE_SPECS, saved.vehicleId)) {
        this.vehicleId = saved.vehicleId as VehicleId;
      }
      if (typeof saved.routeId === 'string' && Object.prototype.hasOwnProperty.call(ROUTE_SPECS, saved.routeId)) {
        this.routeId = saved.routeId as RouteId;
      }
    } catch {
      // تجاهل بيانات قديمة أو تخزين غير متاح، مع تشغيل الإعدادات الافتراضية.
    }
  }

  private saveGarageSelection(): void {
    try {
      window.localStorage.setItem(
        'yemen_drive_garage_v1',
        JSON.stringify({vehicleId: this.vehicleId, routeId: this.routeId}),
      );
    } catch {
      // اللعبة تعمل طبيعياً حتى عند تعطيل التخزين المحلي.
    }
  }

  public selectVehicle(id: VehicleId): void {
    if (this.vehicleId === id) return;
    this.vehicleId = id;
    this.saveGarageSelection();
    this.rebuildVehicle();
    this.pushHudSnapshot(true);
  }

  public selectRoute(id: RouteId): void {
    if (this.routeId === id) return;
    this.routeId = id;
    this.saveGarageSelection();
    this.rebuildWorld();
    this.resetRunState();
    this.syncVehicleTransform(0, 0);
    this.updateCamera(1, true);
    this.pushHudSnapshot(true);
  }

  public startGame(): void {
    this.audio.unlock();
    // محاولة قفل الشاشة بالوضع الأفقي على هواتف Android
    try {
      const ori = screen.orientation as ScreenOrientation & {lock?: (t: string) => Promise<void>};
      ori?.lock?.('landscape').catch(() => {});
    } catch {
      // تجاهل إن لم يدعم المتصفح
    }
    this.resetRunState();
    this.phase = 'playing';
    this.showAlert(`انطلاق: ${this.route.spec.name}`, 'info', 2.4);
    this.pushHudSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.setHorn(false);
      this.audio.updateEngine(0, 0, 1, false);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.audio.unlock();
    }
    this.pushHudSnapshot(true);
  }

  public returnToGarage(): void {
    this.phase = 'title';
    this.audio.setHorn(false);
    this.audio.updateEngine(0, 0, 1, false);
    this.resetRunState();
    this.syncVehicleTransform(0, 0);
    this.pushHudSnapshot(true);
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    if (mode === 'tilt') {
      this.enableGyroscope();
    } else {
      this.disableGyroscope();
      this.controls.steerWheel = 0;
    }
    this.pushHudSnapshot(true);
  }

  public async enableGyroscope(): Promise<boolean> {
    try {
      const DOE = DeviceOrientationEvent as unknown as {requestPermission?: () => Promise<string>};
      if (typeof DOE?.requestPermission === 'function') {
        const res = await DOE.requestPermission();
        if (res !== 'granted') {
          this.showAlert('تم رفض صلاحية مستشعر الميلان', 'warning', 2.4);
          return false;
        }
      }
      if (!this.tiltActive) {
        window.addEventListener('deviceorientation', this.boundOrientation);
        this.tiltActive = true;
      }
      this.calibrateTilt();
      this.showAlert('تم تفعيل التحكم بإمالة الهاتف', 'info', 2.0);
      return true;
    } catch {
      this.showAlert('المستشعر غير مدعوم في هذا المتصفح', 'warning', 2.2);
      return false;
    }
  }

  private disableGyroscope(): void {
    if (this.tiltActive) {
      window.removeEventListener('deviceorientation', this.boundOrientation);
      this.tiltActive = false;
    }
  }

  public calibrateTilt(): void {
    this.tiltZeroDeg = this.tiltCurrentDeg;
    this.showAlert('تمت معايرة زاوية الميلان', 'info', 1.6);
  }

  private handleDeviceOrientation(e: DeviceOrientationEvent): void {
    // في الوضع الأفقي (landscape) نستخدم beta كميلان يمين/يسار
    const angle = (screen.orientation?.angle ?? 0);
    let raw = 0;
    if (angle === 90) raw = e.beta ?? 0;
    else if (angle === 270 || angle === -90) raw = -(e.beta ?? 0);
    else raw = e.gamma ?? 0;

    this.tiltCurrentDeg = raw;
    if (this.controlMode === 'tilt' && this.phase === 'playing') {
      const delta = raw - this.tiltZeroDeg;
      const deadzone = 2.5;
      const effective = Math.abs(delta) < deadzone ? 0 : delta - Math.sign(delta) * deadzone;
      this.controls.steerWheel = THREE.MathUtils.clamp(effective / 24, -1, 1);
    }
  }

  public setTransmissionMode(mode: TransmissionMode): void {
    this.transmissionMode = mode;
    if (mode === 'auto' && this.gearValue === 0 && this.speedMs > 1) this.gearValue = 1;
    this.showAlert(mode === 'manual' ? 'قير عادي (Manual)' : 'قير أوتوماتيك (Auto)', 'info', 1.8);
    this.pushHudSnapshot(true);
  }

  public shiftGear(target: GearValue): void {
    if (this.gearValue === target) return;
    this.gearValue = target;
    this.audio.unlock();
    this.audio.playGearShift();
    this.pushHudSnapshot(true);
  }

  public shiftUp(): void {
    if (this.gearValue < 5) {
      this.shiftGear((this.gearValue + 1) as GearValue);
    }
  }

  public shiftDown(): void {
    if (this.gearValue > -1) {
      this.shiftGear((this.gearValue - 1) as GearValue);
    }
  }

  public cycleDriveMode(): void {
    this.driveMode = this.driveMode === '2H' ? '4H' : this.driveMode === '4H' ? '4L' : '2H';
    const label =
      this.driveMode === '2H'
        ? 'الدفع الخلفي (2H) — سرعة أعلى واقتصاد وقود'
        : this.driveMode === '4H'
          ? 'الدفع الرباعي (4H) — ثبات في التراب والحصى'
          : 'الدبل الثقيل (4L) — عزم أقصى للطلعات الوعرة';
    this.showAlert(label, 'info', 2.2);
    this.pushHudSnapshot(true);
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'hood', 'interior', 'aerial'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    this.pushHudSnapshot(true);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.pushHudSnapshot(true);
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.applyHeadlightsState();
    this.showAlert(this.headlightsOn ? 'تم تشغيل الأنوار الأمامية' : 'تم إطفاء الأنوار الأمامية', 'info', 1.4);
    this.pushHudSnapshot(true);
  }

  public setTurnSignal(sig: TurnSignal): void {
    this.turnSignal = this.turnSignal === sig ? 'off' : sig;
    this.signalBlinkTimer = 0;
    this.signalBlinkOn = this.turnSignal !== 'off';
    this.pushHudSnapshot(true);
  }

  public setQuality(q: QualityLevel): void {
    if (this.quality === q) return;
    this.quality = q;
    if (!this.isSoftwareGl) {
      const dpr = window.devicePixelRatio || 1;
      const pixelRatio =
        q === 'low' ? 1 :
        q === 'medium' ? Math.min(dpr, 1.35) :
        q === 'high' ? Math.min(dpr, 1.75) : Math.min(dpr, 2.0);
      this.renderer.setPixelRatio(pixelRatio);
      this.sunLight.castShadow = q !== 'low';
      const shadowSize = q === 'low' ? 512 : q === 'medium' ? 1024 : 2048;
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.renderer.shadowMap.enabled = q !== 'low';
    }
    const fogDensity = q === 'low' ? 0.0033 : q === 'medium' ? 0.0023 : q === 'high' ? 0.0018 : 0.0015;
    this.scene.fog = new THREE.FogExp2(0xd8cbbd, fogDensity);
    this.rebuildWorld();
    this.rebuildVehicle();
    this.pushHudSnapshot(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudSnapshot(true);
  }

  public setRefueling(active: boolean): void {
    if (active && this.phase === 'playing' && this.isNearFuelStation && this.fuel < 99.5) {
      this.audio.unlock();
      this.isRefueling = true;
    } else {
      this.isRefueling = false;
      this.audio.updateRefuel(false, this.fuel / 100);
    }
    this.pushHudSnapshot(true);
  }

  public quickRepair(): void {
    if (this.phase !== 'playing' || !this.isNearFuelStation) return;
    if (this.bodyHealth >= 99.5 && this.tireHealth >= 99.5 && this.engineTemp <= 88) return;
    this.audio.unlock();
    this.bodyHealth = 100;
    this.tireHealth = 100;
    this.engineTemp = Math.min(this.engineTemp, 82);
    this.overheating = false;
    this.overheatWarned = false;
    this.audio.playRepair();
    this.showAlert('تم إصلاح الهيكل والإطارات وتبريد المحرك!', 'checkpoint', 2.4);
    this.pushHudSnapshot(true);
  }

  private placeVehicleOnRoadT(t: number, lateralOffset = 1.5): void {
    const clampedT = THREE.MathUtils.clamp(t, 0.005, 0.99);
    this.route.sampleAt(clampedT, _pos, _tan, _right);
    this.worldX = _pos.x + _right.x * lateralOffset;
    this.worldZ = _pos.z + _right.z * lateralOffset;
    this.worldYaw = Math.atan2(-_tan.x, -_tan.z);
    this.closestT = clampedT;
    this.nearestSampleIdx = Math.floor(clampedT * this.route.sampleCount);
    const hit = this.route.sampleWorldTerrainAt(this.worldX, this.worldZ, this.nearestSampleIdx, _hitCenter);
    this.worldY = hit.height;
    this.terrainPitch = Math.asin(THREE.MathUtils.clamp(_tan.y, -0.5, 0.5));
    this.terrainRoll = 0;
    this.distToRoadMeters = hit.distFromRoad;
    this.isOffRoad = hit.isOffRoad;
    this.wasOffRoad = false;
    this.currentSurface = hit.surface;
    _nearestRoadPos.copy(hit.closestPos);
  }

  public recenterVehicle(): void {
    if (this.phase !== 'playing') return;
    // زر يدوي اختياري فقط — يُعيد السيارة إلى أقرب نقطة على الطريق المرصود
    this.placeVehicleOnRoadT(this.closestT, 1.4);
    this.speedMs = 0;
    this.suspVel = 0;
    this.suspOffset = 0;
    this.rollVel = 0;
    this.bodyRoll = 0;
    this.pitchVel = 0;
    this.bodyPitch = 0;
    this.syncVehicleTransform(0, 0);
    this.showAlert('تمت إعادة السيارة إلى أقرب نقطة على الطريق', 'info', 1.8);
  }

  public setTouchControl(partial: Partial<ControlState>): void {
    Object.assign(this.controls, partial);
    if (partial.horn !== undefined) {
      this.audio.unlock();
      this.audio.setHorn(Boolean(partial.horn) && this.phase === 'playing');
    }
  }

  private resetRunState(): void {
    this.placeVehicleOnRoadT(0.01, 1.5);
    this.speedMs = 0;
    this.steerAngle = 0;
    this.steerVisual = 0;
    this.wheelSpin = 0;
    this.suspOffset = 0;
    this.suspVel = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.rollVel = 0;
    this.pitchVel = 0;
    this.travelDistAccum = 0;
    this.wheelBounce = [0, 0, 0, 0];
    this.bodyHealth = 100;
    this.tireHealth = 100;
    this.fuel = 100;
    this.engineTemp = 82;
    this.overheating = false;
    this.outOfFuel = false;
    this.lowFuelWarned = false;
    this.overheatWarned = false;
    this.breakdownReason = '';
    this.isNearFuelStation = false;
    this.nearbyStationName = '';
    this.isRefueling = false;
    this.stationWarned.clear();
    this.audio.updateRefuel(false, 1);
    this.elapsedSec = 0;
    this.collisionsCount = 0;
    this.nextCpIndex = 0;
    this.warnedHazards.clear();
    this.alertText = '';
    this.alertKind = '';
    this.alertTimer = 0;
    this.camShake = 0;
    this.hitstopTimer = 0;
    this.driveMode = '2H';
    this.gearValue = 1;
    this.rpmRatio = 0.14;
    this.rpmValue = 850;
    this.turnSignal = 'off';
    for (const t of this.trafficActors) {
      t.s = t.baseT * this.route.totalLength;
      t.hitCooldown = 0;
    }
  }

  private showAlert(text: string, kind: HudSnapshot['alertKind'], duration = 2.4): void {
    this.alertText = text;
    this.alertKind = kind;
    this.alertTimer = duration;
    this.alertSeq++;
  }

  // ---- لوحة المفاتيح ----

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keyState.add(code);

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }
    if (e.repeat) return;

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
    } else if (code === 'KeyC') {
      this.cycleCamera();
    } else if (code === 'KeyF') {
      this.cycleDriveMode();
    } else if (code === 'KeyL') {
      this.toggleHeadlights();
    } else if (code === 'KeyQ') {
      this.setTurnSignal('left');
    } else if (code === 'KeyE') {
      this.setTurnSignal('right');
    } else if (code === 'KeyX') {
      this.shiftUp();
    } else if (code === 'KeyZ') {
      this.shiftDown();
    } else if (code === 'KeyH') {
      this.audio.unlock();
      this.audio.setHorn(true);
    } else if (code === 'KeyR' && this.phase === 'playing') {
      // R is the reverse gear; road recovery remains an explicit touch button.
      this.shiftGear(-1);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keyState.delete(e.code);
    if (e.code === 'KeyH') this.audio.setHorn(false);
  }

  private handleBlur(): void {
    this.keyState.clear();
    this.controls.throttle = 0;
    this.controls.brake = 0;
    this.controls.handbrake = 0;
    this.controls.clutch = 0;
    this.controls.steerLeft = 0;
    this.controls.steerRight = 0;
    if (this.controlMode !== 'tilt') this.controls.steerWheel = 0;
    this.controls.horn = false;
    this.audio.setHorn(false);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ---- حلقة الرسم والمحاكاة ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.afterDraw(() => this.tick());
    else this.frameId = requestAnimationFrame(() => this.tick());
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // تحديث وميض الإشارات
    if (this.turnSignal !== 'off') {
      this.signalBlinkTimer += dt;
      if (this.signalBlinkTimer >= 0.42) {
        this.signalBlinkTimer = 0;
        this.signalBlinkOn = !this.signalBlinkOn;
        if (this.phase === 'playing') this.audio.playSignalTick(this.signalBlinkOn);
      }
    } else {
      this.signalBlinkOn = false;
    }

    if (this.phase === 'title') {
      this.titleOrbitAngle += dt * 0.24;
      this.updateTraffic(dt);
      this.syncVehicleTransform(0, 0);
      this.updateCamera(dt, false);
      this.audio.updateEngine(0, 0, 1, false);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) this.hitstopTimer -= dt;
      else this.stepSimulation(dt);
      this.updateDust(dt);
      this.updateCamera(dt, false);
    } else {
      this.updateDust(dt * 0.35);
      this.audio.updateEngine(0, 0, 1, false);
      this.audio.updateRefuel(false, this.fuel / 100);
    }

    const useInterior = this.phase === 'playing' && this.cameraMode === 'interior';
    if (useInterior) {
      this.mirrorRenderAccumulator += dt;
      const mirrorFps = this.quality === 'ultra' ? 30 : this.quality === 'high' ? 20 : this.quality === 'medium' ? 12 : 8;
      if (this.mirrorRenderAccumulator >= 1 / mirrorFps) {
        this.mirrorRenderAccumulator = 0;
        this.renderMirrors();
      }
    } else {
      this.mirrorRenderAccumulator = 0;
    }

    if (this.vehicleRig) {
      // إخفاء مجسم السيارة الداخلية عند استخدام طبقة المقصورة الاحترافية لمنع التداخل
      this.vehicleRig.root.visible = !useInterior;
    }

    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);

    if (useInterior) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.mirrorOverlayScene, this.mirrorOverlayCam);
      this.renderer.autoClear = true;

      if (this.cockpitMotionCb) {
        this.cockpitMotionCb({
          bobX: this.cockpitBobX,
          bobY: this.cockpitBobY,
          rollDeg: THREE.MathUtils.radToDeg(this.bodyRoll) * 0.45,
          steerVisual: this.steerVisual,
        });
      }
    }

    if (now - this.lastHudPush >= 65) {
      this.pushHudSnapshot(false);
      this.lastHudPush = now;
    }
    this.scheduleNextFrame();
  }

  private renderMirrors(): void {
    const fwdX = -Math.sin(this.worldYaw);
    const fwdZ = -Math.cos(this.worldYaw);
    const rgtX = Math.cos(this.worldYaw);
    const rgtZ = -Math.sin(this.worldYaw);
    const prevVis = this.vehicleRig ? this.vehicleRig.root.visible : true;
    if (this.vehicleRig) this.vehicleRig.root.visible = false;

    const showSide = this.quality !== 'low';

    // المرآة الوسطية (خلفية)
    if (this.mirrorRects.center) {
      this.rearMirrorCam.position.set(this.worldX, this.worldY + 2.08, this.worldZ);
      this.rearMirrorCam.lookAt(
        this.worldX - fwdX * 38,
        this.worldY + 1.55 - this.terrainPitch * 8,
        this.worldZ - fwdZ * 38,
      );
      this.rearMirrorQuad.visible = true;
      this.renderer.setRenderTarget(this.rearMirrorTarget);
      this.renderer.render(this.scene, this.rearMirrorCam);
    } else {
      this.rearMirrorQuad.visible = false;
    }

    // المرآة الجانبية اليسرى
    if (showSide && this.mirrorRects.left) {
      this.leftMirrorCam.position.set(
        this.worldX - rgtX * 1.18,
        this.worldY + 1.5,
        this.worldZ - rgtZ * 1.18,
      );
      this.leftMirrorCam.lookAt(
        this.worldX - fwdX * 32 - rgtX * 6.2,
        this.worldY + 1.1 - this.terrainPitch * 6,
        this.worldZ - fwdZ * 32 - rgtZ * 6.2,
      );
      this.leftMirrorQuad.visible = true;
      this.renderer.setRenderTarget(this.leftMirrorTarget);
      this.renderer.render(this.scene, this.leftMirrorCam);
    } else {
      this.leftMirrorQuad.visible = false;
    }

    // المرآة الجانبية اليمنى
    if (showSide && this.mirrorRects.right) {
      this.rightMirrorCam.position.set(
        this.worldX + rgtX * 1.18,
        this.worldY + 1.5,
        this.worldZ + rgtZ * 1.18,
      );
      this.rightMirrorCam.lookAt(
        this.worldX - fwdX * 32 + rgtX * 6.2,
        this.worldY + 1.1 - this.terrainPitch * 6,
        this.worldZ - fwdZ * 32 + rgtZ * 6.2,
      );
      this.rightMirrorQuad.visible = true;
      this.renderer.setRenderTarget(this.rightMirrorTarget);
      this.renderer.render(this.scene, this.rightMirrorCam);
    } else {
      this.rightMirrorQuad.visible = false;
    }

    this.renderer.setRenderTarget(null);
    if (this.vehicleRig) this.vehicleRig.root.visible = prevVis;
  }

  private stepSimulation(dt: number): void {
    const spec = VEHICLE_SPECS[this.vehicleId];
    this.elapsedSec += dt;

    // 1) المدخلات
    const kbThrottle = this.keyState.has('KeyW') || this.keyState.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keyState.has('KeyS') || this.keyState.has('ArrowDown') ? 1 : 0;
    const kbHandbrake = this.keyState.has('Space') ? 1 : 0;
    const kbLeft = this.keyState.has('KeyA') || this.keyState.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keyState.has('KeyD') || this.keyState.has('ArrowRight') ? 1 : 0;

    const rawThrottle = Math.max(this.controls.throttle, kbThrottle);
    const brake = Math.max(this.controls.brake, kbBrake);
    const handbrake = Math.max(this.controls.handbrake, kbHandbrake);
    const clutch = this.controls.clutch;
    const throttle = this.outOfFuel ? 0 : rawThrottle;

    const steerInput = THREE.MathUtils.clamp(
      this.controls.steerWheel + (this.controls.steerRight || kbRight) - (this.controls.steerLeft || kbLeft),
      -1,
      1,
    );
    this.steerVisual = THREE.MathUtils.damp(this.steerVisual, steerInput, 11, dt);

    // 2) أخذ عينات التضاريس الحرة في العالم عند موقع السيارة + للأمام ولليمين لحساب الميل الحقيقي
    const fwdX = -Math.sin(this.worldYaw);
    const fwdZ = -Math.cos(this.worldYaw);
    const rgtX = Math.cos(this.worldYaw);
    const rgtZ = -Math.sin(this.worldYaw);

    const hit = this.route.sampleWorldTerrainAt(this.worldX, this.worldZ, this.nearestSampleIdx, _hitCenter);
    const hitFwd = this.route.sampleWorldTerrainAt(
      this.worldX + fwdX * 1.9,
      this.worldZ + fwdZ * 1.9,
      hit.closestIdx,
      _hitFwd,
    );
    const hitRgt = this.route.sampleWorldTerrainAt(
      this.worldX + rgtX * 1.35,
      this.worldZ + rgtZ * 1.35,
      hit.closestIdx,
      _hitRgt,
    );

    this.nearestSampleIdx = hit.closestIdx;
    this.closestT = hit.closestT;
    this.distToRoadMeters = hit.distFromRoad;
    this.isOffRoad = hit.isOffRoad;
    this.currentSurface = hit.surface;
    _nearestRoadPos.copy(hit.closestPos);

    // إشعار غير معطّل عند الخروج من الأسفلت إلى التراب والفرعيات
    if (this.isOffRoad && !this.wasOffRoad) {
      this.showAlert('خارج الأسفلت — يُنصح بتشغيل الدبل 4H أو 4L', 'warning', 2.4);
    }
    this.wasOffRoad = this.isOffRoad;

    const surface = hit.surface;
    const rawSlopeSin = THREE.MathUtils.clamp((hitFwd.height - hit.height) / 1.9, -0.58, 0.58);
    this.slopeSin = THREE.MathUtils.damp(this.slopeSin, rawSlopeSin, 10, dt);

    const targetTerrainPitch = Math.atan2(hitFwd.height - hit.height, 1.9);
    const targetTerrainRoll = Math.atan2(hitRgt.height - hit.height, 1.35);
    this.terrainPitch = THREE.MathUtils.damp(this.terrainPitch, THREE.MathUtils.clamp(targetTerrainPitch, -0.45, 0.45), 11, dt);
    this.terrainRoll = THREE.MathUtils.damp(this.terrainRoll, THREE.MathUtils.clamp(targetTerrainRoll, -0.35, 0.35), 11, dt);

    // 3) نظام القير العادي / الأوتوماتيك ونسب السرعات والـ RPM
    const speedKmh = Math.abs(this.speedMs) * 3.6;
    if (this.transmissionMode === 'auto' && this.gearValue !== -1) {
      let desired: GearValue = 1;
      if (speedKmh > spec.gearMaxKmh[4] * 0.88) desired = 5;
      else if (speedKmh > spec.gearMaxKmh[3] * 0.86) desired = 4;
      else if (speedKmh > spec.gearMaxKmh[2] * 0.86) desired = 3;
      else if (speedKmh > spec.gearMaxKmh[1] * 0.85) desired = 2;
      if (desired !== this.gearValue) {
        this.gearValue = desired;
        this.audio.playGearShift();
      }
    }

    const modeSpeedFactor = this.driveMode === '4L' ? 0.52 : this.driveMode === '4H' ? 0.9 : 1.0;
    const modeTorqueFactor = this.driveMode === '4L' ? 1.95 : this.driveMode === '4H' ? 1.28 : 0.9;
    const gearNum = this.gearValue > 0 ? (this.gearValue as 1 | 2 | 3 | 4 | 5) : 1;
    const currentGearMaxKmh =
      this.gearValue === -1
        ? 34
        : this.gearValue === 0
          ? 0
          : spec.gearMaxKmh[gearNum] * modeSpeedFactor;

    const gearTorqueMult: Record<number, number> = {
      [-1]: 1.15,
      0: 0,
      1: 1.72,
      2: 1.24,
      3: 0.94,
      4: 0.74,
      5: 0.58,
    };

    if (this.gearValue === 0 || clutch > 0.5) {
      const freeRev = 0.14 + throttle * 0.82;
      this.rpmRatio = THREE.MathUtils.damp(this.rpmRatio, freeRev, 6.5, dt);
    } else if (currentGearMaxKmh > 0) {
      const wheelRpm = THREE.MathUtils.clamp(speedKmh / currentGearMaxKmh, 0, 1.15);
      this.rpmRatio = THREE.MathUtils.damp(this.rpmRatio, Math.max(0.14, wheelRpm), 8.5, dt);
    }
    this.rpmValue = Math.round(800 + Math.min(1.08, this.rpmRatio) * 5200);

    // 4) التماسك والانزلاق (أقل خارج الأسفلت ويعوضه الدبل 4H/4L)
    const baseGrip =
      surface === 'asphalt'
        ? 1.0
        : surface === 'worn_asphalt'
          ? 0.9
          : surface === 'gravel'
            ? 0.78
            : surface === 'dirt'
              ? 0.68
              : 0.56;
    const driveGripBonus = this.driveMode === '4L' ? 0.3 : this.driveMode === '4H' ? 0.18 : 0;
    const tireHealthMult = 0.66 + 0.34 * (this.tireHealth / 100);
    const grip = Math.min(1.08, (baseGrip + driveGripBonus) * tireHealthMult);

    // 5) القوى الطولية (التسارع، الجاذبية على الطلعة/النزلة، الفرامل، بريك اليد)
    const slopeGravity = this.slopeSin * 11.2;
    let netAccel = -slopeGravity;
    const clutchEngaged = clutch < 0.5 && this.gearValue !== 0;

    if (clutchEngaged && throttle > 0) {
      const heatPenalty = this.overheating ? 0.58 : 1.0;
      const gTorque = gearTorqueMult[this.gearValue] ?? 1.0;
      if (this.gearValue === -1) {
        netAccel -= throttle * spec.acceleration * 0.58 * modeTorqueFactor * heatPenalty;
      } else {
        const atRedline = speedKmh >= currentGearMaxKmh * 1.02;
        const revCurve = atRedline ? 0.08 : Math.max(0.28, 1 - Math.max(0, this.rpmRatio - 0.55) * 0.8);
        netAccel += throttle * spec.acceleration * gTorque * modeTorqueFactor * revCurve * heatPenalty;
      }
    }

    if (brake > 0) {
      if (this.gearValue === -1 && this.speedMs <= 0.3) {
        netAccel += brake * spec.brakeForce * 0.62;
      } else if (this.speedMs > 0.3) {
        netAccel -= brake * spec.brakeForce * grip;
      } else {
        // الرجوع للخلف بحرية عند الاستمرار على الفرامل
        netAccel -= brake * spec.acceleration * 0.48 * modeTorqueFactor;
      }
    }

    if (handbrake > 0.1) {
      const sign = Math.sign(this.speedMs);
      netAccel -= sign * 18.5 * handbrake;
    }

    // مقاومة التدحرج والهواء
    const rollingDrag =
      surface === 'offroad' ? 0.72 : surface === 'dirt' ? 0.56 : surface === 'gravel' ? 0.42 : 0.25;
    netAccel -= this.speedMs * rollingDrag + 0.011 * this.speedMs * Math.abs(this.speedMs);

    const prevSpeed = this.speedMs;
    const maxForwardMs =
      this.gearValue > 0 ? (currentGearMaxKmh / 3.6) * 1.06 : spec.maxSpeedKmh / 3.6;
    this.speedMs = THREE.MathUtils.clamp(this.speedMs + netAccel * dt, -10.5, maxForwardMs);
    if (throttle === 0 && brake === 0 && Math.abs(this.speedMs) < 0.2 && Math.abs(slopeGravity) < 1.2) {
      this.speedMs = 0;
    }
    const longAccel = (this.speedMs - prevSpeed) / dt;

    // 6) توجيه حر 360° بالكامل (للأمام، للخلف، التفاف كامل في أي مكان)
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.54, 10, dt);

    const steerAuthority = Math.min(1, Math.abs(this.speedMs) / 2.8);
    const steerDir = this.speedMs >= -0.05 ? 1 : -1;
    const driftBonus = handbrake > 0.1 ? 1.6 : 1.0;
    const turnRate =
      steerInput * (1.36 + (1 - spec.stabilityRating) * 0.26) * driftBonus * (0.72 + grip * 0.35) * steerAuthority * steerDir;

    this.driftSlip =
      speedKmh > 14
        ? Math.min(
            1,
            Math.abs(steerInput) *
              (handbrake > 0.1 ? 1.0 : surface === 'offroad' ? 0.72 : surface === 'dirt' ? 0.52 : 0.22),
          )
        : 0;

    // دوران حر بلا أي قيود زاوية
    this.worldYaw -= turnRate * dt;
    while (this.worldYaw > Math.PI) this.worldYaw -= Math.PI * 2;
    while (this.worldYaw < -Math.PI) this.worldYaw += Math.PI * 2;

    const moveFwdX = -Math.sin(this.worldYaw);
    const moveFwdZ = -Math.cos(this.worldYaw);
    const moveDist = this.speedMs * dt;
    this.worldX += moveFwdX * moveDist;
    this.worldZ += moveFwdZ * moveDist;
    this.travelDistAccum += Math.abs(moveDist);

    // تحديث الارتفاع الفعلي من التضاريس
    const postHit = this.route.sampleWorldTerrainAt(this.worldX, this.worldZ, this.nearestSampleIdx, _hitCenter);
    this.worldY = postHit.height;
    this.nearestSampleIdx = postHit.closestIdx;
    this.closestT = postHit.closestT;
    this.distToRoadMeters = postHit.distFromRoad;
    this.isOffRoad = postHit.isOffRoad;
    this.currentSurface = postHit.surface;
    _nearestRoadPos.copy(postHit.closestPos);

    // 7) الوقود وحرارة المحرك (مرتبط بالسرعة، الطلعات الجبلية، سطح التراب، والدبل 4H/4L)
    const speedFactor = Math.min(1.6, speedKmh / 65);
    const loadFactor =
      throttle *
      (0.75 + speedFactor * 0.55) *
      (1 + Math.max(0, this.slopeSin) * 4.8) *
      (this.isOffRoad ? 1.22 : 1.0) *
      (this.driveMode === '4L' ? 1.52 : this.driveMode === '4H' ? 1.22 : 1.0);
    const fuelDrain = (0.04 + loadFactor * 0.29 + (this.rpmRatio > 0.88 ? 0.16 : 0)) / spec.fuelEfficiency;

    // التحقق من القرب من محطة وقود (Trigger Zone)
    let foundStation: (typeof this.route.fuelStationsWorld)[number] | null = null;
    for (const fs of this.route.fuelStationsWorld) {
      const dx = this.worldX - fs.position.x;
      const dz = this.worldZ - fs.position.z;
      if (dx * dx + dz * dz < 16 * 16) {
        foundStation = fs;
        break;
      }
    }
    this.isNearFuelStation = Boolean(foundStation);
    this.nearbyStationName = foundStation ? foundStation.name : '';
    if (foundStation && !this.stationWarned.has(foundStation.id)) {
      this.stationWarned.add(foundStation.id);
      this.showAlert(`${foundStation.name} — توقف لتعبئة الوقود أو الإصلاح`, 'info', 2.8);
    }

    // التعبئة التفاعلية التدريجية عند التوقف داخل المحطة
    if (this.isRefueling && this.isNearFuelStation && speedKmh < 14 && this.fuel < 100) {
      this.fuel = Math.min(100, this.fuel + 24 * dt);
      this.engineTemp = THREE.MathUtils.damp(this.engineTemp, 80, 1.4, dt);
      this.outOfFuel = false;
      this.lowFuelWarned = false;
      this.audio.updateRefuel(true, this.fuel / 100);
      if (this.fuel >= 99.9) {
        this.fuel = 100;
        this.isRefueling = false;
        this.audio.updateRefuel(false, 1);
        this.audio.playCheckpoint(false);
        this.showAlert('تم ملء خزان الوقود بالكامل!', 'checkpoint', 2.4);
      }
    } else {
      if (this.isRefueling && (!this.isNearFuelStation || speedKmh >= 14)) {
        this.isRefueling = false;
      }
      this.audio.updateRefuel(false, this.fuel / 100);
      this.fuel = Math.max(0, this.fuel - fuelDrain * dt);
    }

    if (this.fuel <= 18 && !this.lowFuelWarned && this.fuel > 0) {
      this.lowFuelWarned = true;
      this.showAlert('تحذير: انخفاض الوقود — توجه لأقرب محطة!', 'warning', 3.0);
    }
    if (this.fuel <= 0 && !this.outOfFuel) {
      this.outOfFuel = true;
      this.breakdownReason = 'نفد الوقود على الطريق الجبلي';
      this.showAlert('نفد الوقود تماماً!', 'danger', 3.0);
    }

    const targetTemp =
      79 +
      loadFactor * 26 +
      Math.max(0, this.rpmRatio - 0.72) * 32 +
      (this.driveMode === '4L' ? 8 : 0) -
      Math.min(1, speedKmh / 90) * 6;
    this.engineTemp = THREE.MathUtils.damp(this.engineTemp, targetTemp, 0.22, dt);
    this.overheating = this.engineTemp >= 106;
    if (this.engineTemp >= 105 && !this.overheatWarned) {
      this.overheatWarned = true;
      this.showAlert('ارتفاع حرارة المحرك! خفف السرعة أو انتقل لترس أعلى', 'danger', 3.0);
    }
    if (this.engineTemp < 98) this.overheatWarned = false;

    // اهتزاز واقعي خفيف جداً للمقصورة عند المطبات أو خارج الأسفلت (Head-bob)
    const bobAmp = Math.min(1, speedKmh / 55) * (this.isOffRoad ? 1.35 : surface === 'dirt' ? 1.0 : 0.45);
    const targetBobY = THREE.MathUtils.clamp((this.suspOffset * 28 + Math.sin(this.travelDistAccum * 5.2) * bobAmp * 2.2), -10, 10);
    const targetBobX = THREE.MathUtils.clamp(Math.cos(this.travelDistAccum * 3.1) * bobAmp * 1.4 - this.bodyRoll * 18, -8, 8);
    this.cockpitBobX = THREE.MathUtils.damp(this.cockpitBobX, targetBobX, 12, dt);
    this.cockpitBobY = THREE.MathUtils.damp(this.cockpitBobY, targetBobY, 14, dt);

    // 8) نظام التعليق (Spring-Damper + Body Roll + Pitch)
    const bumpTarget = postHit.dyHazard;
    const roughJitter =
      (Math.sin(this.travelDistAccum * 3.7) * 0.5 + Math.cos(this.travelDistAccum * 6.3) * 0.5) *
      postHit.roughness *
      Math.min(1, speedKmh / 35);
    const targetSusp = bumpTarget + roughJitter;
    this.suspVel += ((targetSusp - this.suspOffset) * spec.suspensionStiffness - this.suspVel * spec.suspensionDamping) * dt;
    this.suspOffset += this.suspVel * dt;

    if (postHit.activeHazard && speedKmh > 38) {
      const now = performance.now();
      if (now - this.lastBumpSoundAt > 340) {
        this.lastBumpSoundAt = now;
        const severity = THREE.MathUtils.clamp((speedKmh - 34) / 55, 0.2, 1.0);
        this.suspVel += (postHit.activeHazard.height > 0 ? 1 : -1) * (1.2 + severity * 1.6);
        this.camShake = Math.max(this.camShake, severity * 0.4);
        this.audio.playBump(severity);
        this.tireHealth = Math.max(0, this.tireHealth - severity * (3.6 / spec.durability));
        this.bodyHealth = Math.max(0, this.bodyHealth - severity * (1.3 / spec.durability));
        if (speedKmh > 64) {
          this.showAlert('سرعة زائدة فوق المطب! تضررت الإطارات', 'danger', 1.8);
        }
      }
    }

    // ميلان جانبي واقعي للخارج أثناء المنعطفات
    const lateralG = this.speedMs * turnRate * 0.085;
    const targetRoll = THREE.MathUtils.clamp(lateralG * spec.bodyRollFactor, -0.17, 0.17);
    this.rollVel += ((targetRoll - this.bodyRoll) * 28 - this.rollVel * 5.8) * dt;
    this.bodyRoll += this.rollVel * dt;

    const targetPitch = THREE.MathUtils.clamp(longAccel * 0.0048, -0.09, 0.09);
    this.pitchVel += ((targetPitch - this.bodyPitch) * 26 - this.pitchVel * 5.6) * dt;
    this.bodyPitch += this.pitchVel * dt;

    for (let i = 0; i < 4; i++) {
      const bounce =
        Math.sin(this.travelDistAccum * 2.1 + i * 1.35) * postHit.roughness * Math.min(1, speedKmh / 28) * 0.5 +
        (postHit.activeHazard ? bumpTarget * 0.65 : 0);
      this.wheelBounce[i] = THREE.MathUtils.damp(this.wheelBounce[i], bounce, 18, dt);
    }
    this.wheelSpin += (this.speedMs / 0.4) * dt;

    // 9) الصوتيات (محرك + انزلاق/فرامل)
    this.audio.updateEngine(this.rpmRatio, throttle, spec.enginePitchBase, true);
    const isDirtLike = surface === 'dirt' || surface === 'gravel' || surface === 'offroad';
    const skidAmt =
      speedKmh > 14
        ? Math.max(handbrake * 0.9, brake > 0.7 ? 0.5 : 0, this.driftSlip * 0.75)
        : 0;
    this.audio.updateSkid(skidAmt, isDirtLike);

    // 10) حركة المرور والاصطدامات الواقعية غير الحابسة
    this.updateTraffic(dt);
    this.checkTrafficCollisions(spec);

    // 11) الغبار خلف الإطارات الخلفية (أكثر كثافة خارج الأسفلت)
    const dustBase =
      surface === 'offroad'
        ? 1.25
        : surface === 'dirt'
          ? 1.0
          : surface === 'gravel'
            ? 0.75
            : surface === 'worn_asphalt'
              ? 0.25
              : 0.08;
    const dustFactor = Math.max(dustBase, this.driftSlip * 0.95);
    if (speedKmh > 8 && dustFactor > 0.14) {
      this.dustSpawnTimer -= dt;
      if (this.dustSpawnTimer <= 0) {
        this.dustSpawnTimer = Math.max(0.032, 0.13 - (speedKmh / 140) * 0.09);
        if (this.vehicleRig) {
          for (const side of [-1, 1]) {
            _tempVec.copy(this.vehicleRig.exhaustLocal);
            _tempVec.x = side * spec.halfWidth * 0.78;
            this.vehicleRig.root.localToWorld(_tempVec);
            this.spawnDust(_tempVec, dustFactor * Math.min(1, speedKmh / 48));
          }
        }
      }
    }

    this.checkHazardsAndCheckpoints();
    this.syncVehicleTransform(brake + handbrake, this.gearValue === -1 || this.speedMs < -0.25 ? 1 : 0);

    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        this.alertText = '';
        this.alertKind = '';
      }
    }
    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 5.8, dt);

    // التحقق من التعطل الكامل
    if (this.bodyHealth <= 0 || this.tireHealth <= 0 || (this.outOfFuel && Math.abs(this.speedMs) < 0.3)) {
      this.phase = 'breakdown';
      if (!this.breakdownReason) {
        this.breakdownReason =
          this.tireHealth <= 0 ? 'تلف الإطارات بسبب السرعة فوق المطبات' : 'تلف الهيكل نتيجة الصدمات المتكررة';
      }
      this.audio.setHorn(false);
      this.audio.updateSkid(0, false);
      this.pushHudSnapshot(true);
    }
  }

  private updateTraffic(dt: number): void {
    const roadLen = this.route.totalLength;
    for (const tr of this.trafficActors) {
      if (tr.hitCooldown > 0) tr.hitCooldown -= dt;
      if (tr.kind === 'oncoming' && this.phase === 'playing') {
        tr.s -= tr.speed * dt;
        if (tr.s < 20) tr.s = roadLen - 35;
      }
      const tt = THREE.MathUtils.clamp(tr.s / roadLen, 0, 1);
      this.route.sampleAt(tt, _pos, _tan, _right);
      tr.mesh.position.copy(_pos).addScaledVector(_right, tr.lateral);
      tr.mesh.rotation.set(0, tr.kind === 'oncoming' ? Math.atan2(_tan.x, _tan.z) : Math.atan2(-_tan.x, -_tan.z), 0);
    }
  }

  private checkTrafficCollisions(spec: typeof VEHICLE_SPECS[VehicleId]): void {
    for (const tr of this.trafficActors) {
      if (tr.hitCooldown > 0) continue;
      const dx = this.worldX - tr.mesh.position.x;
      const dz = this.worldZ - tr.mesh.position.z;
      const distSq = dx * dx + dz * dz;
      const minRadius = spec.halfWidth + tr.halfWidth + 0.55;
      if (distSq < minRadius * minRadius) {
        tr.hitCooldown = 1.1;
        const dist = Math.sqrt(distSq) || 0.01;
        const pushX = dx / dist;
        const pushZ = dz / dist;
        // إبعاد سلس لا يجمّد السيارة ولا يحصرها
        const sep = minRadius - dist + 0.45;
        this.worldX += pushX * sep;
        this.worldZ += pushZ * sep;
        const relSpeed = Math.abs(this.speedMs) + (tr.kind === 'oncoming' ? tr.speed * 0.55 : 1.5);
        this.speedMs *= 0.45;
        this.collisionsCount++;
        this.applyDamage(
          8 + relSpeed * 0.9,
          5 + relSpeed * 0.45,
          'احتكاك بسيارة قادمة!',
          true,
        );
      }
    }
  }

  private applyDamage(bodyDmg: number, tireDmg: number, msg: string, isCrash: boolean): void {
    const spec = VEHICLE_SPECS[this.vehicleId];
    this.bodyHealth = Math.max(0, this.bodyHealth - bodyDmg / spec.durability);
    this.tireHealth = Math.max(0, this.tireHealth - tireDmg / spec.durability);
    this.camShake = Math.max(this.camShake, isCrash ? 0.68 : 0.35);
    this.impactSeq++;
    this.hitstopTimer = isCrash ? 0.045 : 0;
    this.audio.playCrash(isCrash ? 0.85 : 0.45);
    this.showAlert(msg, 'danger', 2.2);
  }

  private checkHazardsAndCheckpoints(): void {
    const roadLen = this.route.totalLength;
    const t = this.closestT;
    const halfW = this.route.spec.roadWidth / 2;

    if (!this.isOffRoad) {
      for (const h of this.route.spec.hazards) {
        if (this.warnedHazards.has(h.id)) continue;
        const distMeters = (h.t - t) * roadLen;
        if (distMeters > 4 && distMeters < 40) {
          this.warnedHazards.add(h.id);
          this.showAlert(h.warning, 'warning', 2.4);
        }
      }
    }

    const cp = this.route.spec.checkpoints[this.nextCpIndex];
    if (cp && Math.abs(t - cp.t) < 0.025 && this.distToRoadMeters < halfW + 12) {
      const isFinal = this.nextCpIndex === this.route.spec.checkpoints.length - 1;
      if (isFinal) {
        this.phase = 'victory';
        this.audio.playCheckpoint(true);
        this.audio.setHorn(false);
        this.audio.updateSkid(0, false);
        this.saveBestTime(this.elapsedSec);
        this.showAlert(`وصلت إلى ${cp.name} بنجاح!`, 'checkpoint', 6);
        this.pushHudSnapshot(true);
      } else {
        this.audio.playCheckpoint(false);
        if (cp.hasFuel) {
          this.fuel = 100;
          this.engineTemp = Math.min(this.engineTemp, 82);
          this.outOfFuel = false;
          this.lowFuelWarned = false;
          this.showAlert(`${cp.name} — تم تزويد الوقود وتبريد المحرك!`, 'checkpoint', 3.4);
        } else {
          this.showAlert(`وصلت إلى: ${cp.name} — ${cp.hint}`, 'checkpoint', 3.0);
        }
        this.nextCpIndex++;
      }
    }
  }

  private getBestTime(): number | null {
    try {
      const raw = window.localStorage.getItem(getBestTimeKey(this.routeId));
      const n = Number(raw);
      return raw && Number.isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  }

  private saveBestTime(sec: number): void {
    try {
      const prev = this.getBestTime();
      if (prev === null || sec < prev) {
        window.localStorage.setItem(getBestTimeKey(this.routeId), String(sec.toFixed(2)));
      }
    } catch {
      // تجاهل
    }
  }

  private syncVehicleTransform(brakeAmount: number, reverseAmount: number): void {
    if (!this.vehicleRig) return;
    this.vehicleRig.root.position.set(this.worldX, this.worldY + 0.04, this.worldZ);
    this.vehicleRig.root.rotation.order = 'YXZ';
    this.vehicleRig.root.rotation.set(this.terrainPitch, this.worldYaw, this.terrainRoll);

    // حركة الهيكل المعلّق
    this.vehicleRig.bodyGroup.position.y = this.suspOffset * 0.65;
    this.vehicleRig.bodyGroup.rotation.z = this.bodyRoll;
    this.vehicleRig.bodyGroup.rotation.x = this.bodyPitch;

    // دوران الدركسون ثلاثي الأبعاد داخل الغمارة
    this.vehicleRig.interiorSteeringWheel.rotation.z = -this.steerVisual * 1.65;

    // دوران وتوجيه وارتداد العجلات
    this.vehicleRig.wheels.forEach((w, idx) => {
      if (w.isFront) w.steerPivot.rotation.y = -this.steerAngle;
      w.spinPivot.rotation.x = -this.wheelSpin;
      w.steerPivot.position.y = w.basePos.y + (this.wheelBounce[idx] ?? 0) * 0.65;
    });

    // أضواء الفرامل، الرجوع، والإشارات
    this.vehicleRig.brakeLightsMat.emissiveIntensity = brakeAmount > 0.1 ? 2.8 : 0.35;
    this.vehicleRig.reverseLightsMat.emissiveIntensity = reverseAmount > 0.1 ? 2.6 : 0.0;

    const leftOn = this.signalBlinkOn && (this.turnSignal === 'left' || this.turnSignal === 'hazard');
    const rightOn = this.signalBlinkOn && (this.turnSignal === 'right' || this.turnSignal === 'hazard');
    this.vehicleRig.leftSignalMat.emissiveIntensity = leftOn ? 2.6 : 0.0;
    this.vehicleRig.rightSignalMat.emissiveIntensity = rightOn ? 2.6 : 0.0;

    // تحديث موقع الشمس للظل الحاد
    this.sunLight.position.set(
      this.vehicleRig.root.position.x + 55,
      this.vehicleRig.root.position.y + 72,
      this.vehicleRig.root.position.z + 40,
    );
    this.sunLight.target.position.copy(this.vehicleRig.root.position);
  }

  private updateCamera(dt: number, instant: boolean): void {
    if (!this.vehicleRig) return;
    const carPos = this.vehicleRig.root.position;

    if (this.phase === 'title') {
      const dist = 8.4;
      _camDesired.set(
        carPos.x + Math.sin(this.titleOrbitAngle) * dist,
        carPos.y + 2.75,
        carPos.z + Math.cos(this.titleOrbitAngle) * dist,
      );
      _camLook.set(carPos.x - 0.8, carPos.y + 1.05, carPos.z);
      if (instant) this.camera.position.copy(_camDesired);
      else this.camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_camLook);
      return;
    }

    _worldForward.set(0, 0, -1).applyEuler(this.vehicleRig.root.rotation).normalize();

    if (this.cameraMode === 'interior') {
      // كاميرا السائق داخل المقصورة (رؤية صافية للطريق والجبال مع اهتزاز خفيف)
      const fwdX = -Math.sin(this.worldYaw);
      const fwdZ = -Math.cos(this.worldYaw);
      _camDesired.set(
        this.worldX + fwdX * 0.68,
        this.worldY + 1.66 + this.suspOffset * 0.32,
        this.worldZ + fwdZ * 0.68,
      );
      _camLook.copy(_camDesired).addScaledVector(_worldForward, 32);
      _camLook.y -= 0.85;
      this.camera.position.copy(_camDesired);
    } else if (this.cameraMode === 'hood') {
      _camDesired.copy(this.vehicleRig.hoodCamLocal);
      this.vehicleRig.bodyGroup.localToWorld(_camDesired);
      _camLook.copy(_camDesired).addScaledVector(_worldForward, 24);
      this.camera.position.copy(_camDesired);
    } else if (this.cameraMode === 'aerial') {
      _camDesired.copy(carPos).addScaledVector(_worldForward, -13.5);
      _camDesired.y += 11.5;
      _camLook.copy(carPos).addScaledVector(_worldForward, 11.5);
      _camLook.y += 0.6;
      if (instant) this.camera.position.copy(_camDesired);
      else {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 5.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 5.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 5.5, dt);
      }
    } else {
      // كاميرا خلف السيارة مرنة
      _camDesired.copy(carPos).addScaledVector(_worldForward, -8.8);
      _camDesired.y += 3.45;
      _camLook.copy(carPos).addScaledVector(_worldForward, 11.0);
      _camLook.y += 1.2;
      if (instant) this.camera.position.copy(_camDesired);
      else {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 6.8, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 6.8, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 6.8, dt);
      }
    }

    if (this.camShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.4;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.32;
    }

    const speedRatio = Math.min(1, Math.abs(this.speedMs) / 36);
    const baseFov = this.cameraMode === 'interior' ? 66 : this.cameraMode === 'hood' ? 68 : this.cameraMode === 'aerial' ? 56 : 60;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, baseFov + speedRatio * 9, 5, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);
  }

  private pushHudSnapshot(force: boolean): void {
    if (this.disposed && !force) return;
    const spec = VEHICLE_SPECS[this.vehicleId];
    const progress = THREE.MathUtils.clamp(this.closestT, 0, 1);
    const totalKm = this.route.spec.displayDistanceKm;
    const distanceKm = progress * totalKm;
    const cp = this.route.spec.checkpoints[Math.min(this.nextCpIndex, this.route.spec.checkpoints.length - 1)];
    const nextCpDistKm = Math.max(0, (cp.t - progress) * totalKm);
    const mapPos = this.vehicleRig
      ? this.route.projectWorldToMinimap(this.vehicleRig.root.position)
      : {x: 50, y: 50};
    const nearestRoadMapPos = this.route.projectWorldToMinimap(_nearestRoadPos);
    this.route.sampleAt(cp.t, _nextCpPos, _tan, _right);
    const nextCheckpointMapPos = this.route.projectWorldToMinimap(_nextCpPos);

    const trafficMapDots: MinimapTrafficDot[] = this.trafficActors.map((tr) => {
      const p = this.route.projectWorldToMinimap(tr.mesh.position);
      return {x: p.x, y: p.y, kind: tr.kind};
    });

    this.onHudUpdate({
      phase: this.phase,
      routeId: this.routeId,
      routeName: this.route.spec.name,
      startCoords: this.route.spec.startCoords,
      speedKmh: Math.round(Math.abs(this.speedMs) * 3.6),
      rpmRatio: Math.min(1, this.rpmRatio),
      rpmValue: this.rpmValue,
      gearValue: this.gearValue,
      gearLabel: gearToLabel(this.gearValue),
      transmissionMode: this.transmissionMode,
      driveMode: this.driveMode,
      controlMode: this.controlMode,
      cameraMode: this.cameraMode,
      quality: this.quality,
      headlightsOn: this.headlightsOn,
      turnSignal: this.turnSignal,
      handbrakeOn: this.controls.handbrake > 0.1 || this.keyState.has('Space'),
      clutchPressed: this.controls.clutch > 0.1,
      distanceKm,
      totalKm,
      progress,
      elapsedSec: this.elapsedSec,
      nextCheckpointName: cp.name,
      nextCheckpointDistKm: nextCpDistKm,
      bodyHealth: Math.round(this.bodyHealth),
      tireHealth: Math.round(this.tireHealth),
      fuel: Math.round(this.fuel),
      engineTemp: Math.round(this.engineTemp),
      overheating: this.overheating,
      outOfFuel: this.outOfFuel,
      surface: this.currentSurface,
      muted: this.audio.isMuted(),
      slopeDeg: Math.round(Math.asin(THREE.MathUtils.clamp(this.slopeSin, -1, 1)) * (180 / Math.PI)),
      steerVisual: this.steerVisual,
      alertText: this.alertText,
      alertKind: this.alertKind,
      alertSeq: this.alertSeq,
      impactSeq: this.impactSeq,
      playerMapPos: mapPos,
      playerHeadingRad: this.worldYaw,
      nearestRoadMapPos,
      nextCheckpointMapPos,
      isOffRoad: this.isOffRoad,
      distToRoadMeters: Math.round(this.distToRoadMeters),
      compassLabel: yawToCompassLabel(this.worldYaw),
      trafficMapDots,
      collisionsCount: this.collisionsCount,
      bestTimeSec: this.getBestTime(),
      vehicleId: this.vehicleId,
      fuelLabel: spec.fuelLabel,
      breakdownReason: this.breakdownReason,
      isNearFuelStation: this.isNearFuelStation,
      nearbyStationName: this.nearbyStationName,
      isRefueling: this.isRefueling,
      canQuickRepair: this.isNearFuelStation && (this.bodyHealth < 99 || this.tireHealth < 99),
      mirrorsEnabled: this.quality !== 'low',
      cockpitBobX: this.cockpitBobX,
      cockpitBobY: this.cockpitBobY,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.disableGyroscope();
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.rearMirrorTarget?.dispose();
    this.leftMirrorTarget?.dispose();
    this.rightMirrorTarget?.dispose();
    this.rearMirrorQuad?.geometry.dispose();
    (this.rearMirrorQuad?.material as THREE.Material)?.dispose();
    this.leftMirrorQuad?.geometry.dispose();
    (this.leftMirrorQuad?.material as THREE.Material)?.dispose();
    this.rightMirrorQuad?.geometry.dispose();
    (this.rightMirrorQuad?.material as THREE.Material)?.dispose();
    this.world?.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
