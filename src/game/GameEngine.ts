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
import {ProceduralAudio} from './audio';
import {RoutePath, ROUTE_SPECS} from './routes';
import {createProceduralTextures, type ProceduralTextureSet} from './textures';
import type {
  CameraMode,
  ControlMode,
  ControlState,
  DriveMode,
  GamePhase,
  GearValue,
  HudSnapshot,
  MinimapData,
  MinimapTrafficDot,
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
const _nextPos = new THREE.Vector3();
const _nextTan = new THREE.Vector3();
const _nextRight = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _tempVec = new THREE.Vector3();
const _worldForward = new THREE.Vector3();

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

  // فيزياء الحركة والتروس
  private s = 12;
  private lateral = 1.6;
  private relYaw = 0;
  private speedMs = 0;
  private steerAngle = 0;
  private steerVisual = 0;
  private wheelSpin = 0;
  private slopeSin = 0;
  private gearValue: GearValue = 1;
  private rpmRatio = 0.14;
  private rpmValue = 850;
  private driftSlip = 0;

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
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMinimapUpdate = onMinimapUpdate;
    this.isSoftwareGl = detectSoftwareGl();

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
    this.scene.background = new THREE.Color(0xdcc3a6);
    this.scene.fog = new THREE.FogExp2(0xdcc3a6, 0.0026);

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

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.audio = new ProceduralAudio();

    this.scene.add(this.dustGroup, this.trafficGroup);
    this.initDustPool();

    this.route = new RoutePath(ROUTE_SPECS[this.routeId]);
    this.rebuildWorld();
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

  public selectVehicle(id: VehicleId): void {
    if (this.vehicleId === id) return;
    this.vehicleId = id;
    this.rebuildVehicle();
    this.pushHudSnapshot(true);
  }

  public selectRoute(id: RouteId): void {
    if (this.routeId === id) return;
    this.routeId = id;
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
      this.renderer.setPixelRatio(
        q === 'low' ? 1 : q === 'medium' ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2.0),
      );
      this.sunLight.castShadow = q !== 'low';
      this.sunLight.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
      this.renderer.shadowMap.enabled = q !== 'low';
    }
    this.scene.fog = new THREE.FogExp2(0xdcc3a6, q === 'low' ? 0.0036 : q === 'medium' ? 0.0026 : 0.002);
    this.rebuildWorld();
    this.rebuildVehicle();
    this.pushHudSnapshot(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudSnapshot(true);
  }

  public recenterVehicle(): void {
    if (this.phase !== 'playing') return;
    this.lateral = 1.4;
    this.relYaw = 0;
    this.speedMs *= 0.45;
    this.showAlert('تمت إعادة السيارة إلى منتصف المسار', 'info', 1.6);
  }

  public setTouchControl(partial: Partial<ControlState>): void {
    Object.assign(this.controls, partial);
    if (partial.horn !== undefined) {
      this.audio.unlock();
      this.audio.setHorn(Boolean(partial.horn) && this.phase === 'playing');
    }
  }

  private resetRunState(): void {
    this.s = 12;
    this.lateral = 1.5;
    this.relYaw = 0;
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
    } else if (code === 'KeyR') {
      this.recenterVehicle();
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
    }

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush >= 65) {
      this.pushHudSnapshot(false);
      this.lastHudPush = now;
    }
    this.scheduleNextFrame();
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

    // 2) خصائص الطريق والسطح والمطبات
    const t = THREE.MathUtils.clamp(this.s / this.route.totalLength, 0, 1);
    const surface = this.route.getSurfaceAt(t);
    this.slopeSin = this.route.sampleAt(t, _pos, _tan, _right);
    const hazardInfo = this.route.getHazardOffsetAt(this.s, this.lateral);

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
    const modeTorqueFactor = this.driveMode === '4L' ? 1.85 : this.driveMode === '4H' ? 1.24 : 0.9;
    const gearNum = this.gearValue > 0 ? (this.gearValue as 1 | 2 | 3 | 4 | 5) : 1;
    const currentGearMaxKmh =
      this.gearValue === -1
        ? 30
        : this.gearValue === 0
          ? 0
          : spec.gearMaxKmh[gearNum] * modeSpeedFactor;

    // عزم الترس: التروس المنخفضة أعلى عزماً وأقل سرعة قصوى
    const gearTorqueMult: Record<number, number> = {
      [-1]: 1.1,
      0: 0,
      1: 1.65,
      2: 1.22,
      3: 0.94,
      4: 0.74,
      5: 0.58,
    };

    // حساب الـ RPM الواقعي
    if (this.gearValue === 0 || clutch > 0.5) {
      const freeRev = 0.14 + throttle * 0.82;
      this.rpmRatio = THREE.MathUtils.damp(this.rpmRatio, freeRev, 6.5, dt);
    } else if (currentGearMaxKmh > 0) {
      const wheelRpm = THREE.MathUtils.clamp(speedKmh / currentGearMaxKmh, 0, 1.15);
      this.rpmRatio = THREE.MathUtils.damp(this.rpmRatio, Math.max(0.14, wheelRpm), 8.5, dt);
    }
    this.rpmValue = Math.round(800 + Math.min(1.08, this.rpmRatio) * 5200);

    // 4) التماسك والانزلاق
    const baseGrip =
      surface === 'asphalt' ? 1.0 : surface === 'worn_asphalt' ? 0.9 : surface === 'gravel' ? 0.78 : 0.68;
    const driveGripBonus = this.driveMode === '4L' ? 0.24 : this.driveMode === '4H' ? 0.14 : 0;
    const tireHealthMult = 0.66 + 0.34 * (this.tireHealth / 100);
    const grip = Math.min(1.08, (baseGrip + driveGripBonus) * tireHealthMult);

    // 5) القوى الطولية (التسارع، الجاذبية على الطلعة، الفرامل، بريك اليد)
    const slopeGravity = this.slopeSin * 11.4;
    let netAccel = -slopeGravity;
    const clutchEngaged = clutch < 0.5 && this.gearValue !== 0;

    if (clutchEngaged && throttle > 0) {
      const heatPenalty = this.overheating ? 0.58 : 1.0;
      const gTorque = gearTorqueMult[this.gearValue] ?? 1.0;
      if (this.gearValue === -1) {
        netAccel -= throttle * spec.acceleration * 0.55 * modeTorqueFactor * heatPenalty;
      } else {
        const atRedline = speedKmh >= currentGearMaxKmh * 1.02;
        const revCurve = atRedline ? 0.08 : Math.max(0.28, 1 - Math.max(0, this.rpmRatio - 0.55) * 0.8);
        netAccel += throttle * spec.acceleration * gTorque * modeTorqueFactor * revCurve * heatPenalty;
      }
    }

    if (brake > 0) {
      if (this.gearValue === -1 && this.speedMs <= 0.3) {
        netAccel += brake * spec.brakeForce * 0.6;
      } else if (this.speedMs > 0.3) {
        netAccel -= brake * spec.brakeForce * grip;
      } else if (this.gearValue === 0 || this.transmissionMode === 'auto') {
        // الرجوع التلقائي عند الاستمرار على الفرامل في الوضع الأوتوماتيك
        netAccel -= brake * spec.acceleration * 0.42;
      }
    }

    if (handbrake > 0.1) {
      const sign = Math.sign(this.speedMs);
      netAccel -= sign * 18.5 * handbrake;
    }

    // مقاومة التدحرج والهواء
    const rollingDrag = surface === 'dirt' ? 0.56 : surface === 'gravel' ? 0.42 : 0.25;
    netAccel -= this.speedMs * rollingDrag + 0.011 * this.speedMs * Math.abs(this.speedMs);

    const prevSpeed = this.speedMs;
    const maxForwardMs =
      this.gearValue > 0 ? (currentGearMaxKmh / 3.6) * 1.06 : spec.maxSpeedKmh / 3.6;
    this.speedMs = THREE.MathUtils.clamp(this.speedMs + netAccel * dt, -9.2, maxForwardMs);
    if (throttle === 0 && brake === 0 && Math.abs(this.speedMs) < 0.2 && Math.abs(slopeGravity) < 1.2) {
      this.speedMs = 0;
    }
    const longAccel = (this.speedMs - prevSpeed) / dt;

    // 6) التوجيه والانزلاق (بريك اليد يساعد على الانعطاف السريع في المنعطفات الشعرية)
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.52, 10, dt);

    const lookT = THREE.MathUtils.clamp((this.s + 14) / this.route.totalLength, 0, 1);
    this.route.sampleAt(lookT, _nextPos, _nextTan, _nextRight);
    const curYaw = Math.atan2(_tan.x, _tan.z);
    const nxtYaw = Math.atan2(_nextTan.x, _nextTan.z);
    let dYaw = nxtYaw - curYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const roadCurvature = dYaw / 14;

    const steerAuthority = Math.min(1, Math.abs(this.speedMs) / 3.5);
    const steerDir = this.speedMs >= -0.2 ? 1 : -1;
    const driftBonus = handbrake > 0.1 ? 1.55 : 1.0;
    const turnRate =
      steerInput * (1.28 + (1 - spec.stabilityRating) * 0.24) * driftBonus * grip * steerAuthority * steerDir;

    this.driftSlip =
      speedKmh > 18
        ? Math.min(1, Math.abs(steerInput) * (handbrake > 0.1 ? 1.0 : surface === 'dirt' ? 0.52 : 0.22))
        : 0;

    this.relYaw += (turnRate - roadCurvature * this.speedMs * 0.52) * dt;
    this.relYaw = THREE.MathUtils.clamp(this.relYaw, -0.82, 0.82);
    if (Math.abs(steerInput) < 0.05 && Math.abs(this.speedMs) > 0.8) {
      this.relYaw = THREE.MathUtils.damp(this.relYaw, 0, 1.4, dt);
    }

    const ds = this.speedMs * Math.cos(this.relYaw) * dt;
    const dl = this.speedMs * Math.sin(this.relYaw) * dt;
    this.s = Math.max(0, Math.min(this.route.totalLength, this.s + ds));
    this.lateral += dl;

    // حدود الحواجز الصخرية والإسمنتية
    const halfRoad = this.route.spec.roadWidth / 2 - spec.halfWidth * 0.65;
    if (Math.abs(this.lateral) > halfRoad) {
      this.lateral = Math.sign(this.lateral) * halfRoad;
      const impact = Math.abs(this.speedMs * Math.sin(this.relYaw)) + Math.abs(this.speedMs) * 0.12;
      this.relYaw *= -0.24;
      this.speedMs *= 0.78;
      if (impact > 2.2) {
        this.applyDamage(impact * 2.0, impact * 1.1, 'احتكاك بالحاجز الجانبي!', true);
      }
    }

    // 7) الوقود وحرارة المحرك
    const loadFactor =
      throttle *
      (1 + Math.max(0, this.slopeSin) * 4.5) *
      (this.driveMode === '4L' ? 1.45 : this.driveMode === '4H' ? 1.18 : 1.0);
    const fuelDrain = (0.045 + loadFactor * 0.28 + (this.rpmRatio > 0.88 ? 0.15 : 0)) / spec.fuelEfficiency;
    this.fuel = Math.max(0, this.fuel - fuelDrain * dt);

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

    // 8) نظام التعليق (Spring-Damper + Body Roll + Pitch)
    const bumpTarget = hazardInfo.dy;
    const roughJitter =
      (Math.sin(this.s * 3.7) * 0.5 + Math.cos(this.s * 6.3) * 0.5) *
      hazardInfo.roughness *
      Math.min(1, speedKmh / 35);
    const targetSusp = bumpTarget + roughJitter;
    this.suspVel += ((targetSusp - this.suspOffset) * spec.suspensionStiffness - this.suspVel * spec.suspensionDamping) * dt;
    this.suspOffset += this.suspVel * dt;

    if (hazardInfo.activeHazard && speedKmh > 38) {
      const now = performance.now();
      if (now - this.lastBumpSoundAt > 340) {
        this.lastBumpSoundAt = now;
        const severity = THREE.MathUtils.clamp((speedKmh - 34) / 55, 0.2, 1.0);
        this.suspVel += (hazardInfo.activeHazard.height > 0 ? 1 : -1) * (1.2 + severity * 1.6);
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
    const lateralG = (this.speedMs * (turnRate - roadCurvature * this.speedMs * 0.3)) * 0.08;
    const targetRoll = THREE.MathUtils.clamp(lateralG * spec.bodyRollFactor, -0.17, 0.17);
    this.rollVel += ((targetRoll - this.bodyRoll) * 28 - this.rollVel * 5.8) * dt;
    this.bodyRoll += this.rollVel * dt;

    const targetPitch = THREE.MathUtils.clamp(longAccel * 0.0048, -0.09, 0.09);
    this.pitchVel += ((targetPitch - this.bodyPitch) * 26 - this.pitchVel * 5.6) * dt;
    this.bodyPitch += this.pitchVel * dt;

    for (let i = 0; i < 4; i++) {
      const bounce =
        Math.sin(this.s * 2.1 + i * 1.35) * hazardInfo.roughness * Math.min(1, speedKmh / 28) * 0.5 +
        (hazardInfo.activeHazard ? bumpTarget * 0.65 : 0);
      this.wheelBounce[i] = THREE.MathUtils.damp(this.wheelBounce[i], bounce, 18, dt);
    }
    this.wheelSpin += (this.speedMs / 0.4) * dt;

    // 9) الصوتيات (محرك + انزلاق/فرامل)
    this.audio.updateEngine(this.rpmRatio, throttle, spec.enginePitchBase, true);
    const isDirtLike = surface === 'dirt' || surface === 'gravel';
    const skidAmt =
      speedKmh > 14
        ? Math.max(handbrake * 0.9, brake > 0.7 ? 0.5 : 0, this.driftSlip * 0.75)
        : 0;
    this.audio.updateSkid(skidAmt, isDirtLike);

    // 10) حركة المرور والاصطدامات
    this.updateTraffic(dt);
    this.checkTrafficCollisions(spec);

    // 11) الغبار خلف الإطارات الخلفية
    const dustBase = surface === 'dirt' ? 1.0 : surface === 'gravel' ? 0.75 : surface === 'worn_asphalt' ? 0.25 : 0.08;
    const dustFactor = Math.max(dustBase, this.driftSlip * 0.9);
    if (speedKmh > 10 && dustFactor > 0.14) {
      this.dustSpawnTimer -= dt;
      if (this.dustSpawnTimer <= 0) {
        this.dustSpawnTimer = Math.max(0.038, 0.14 - (speedKmh / 140) * 0.09);
        if (this.vehicleRig) {
          for (const side of [-1, 1]) {
            _tempVec.copy(this.vehicleRig.exhaustLocal);
            _tempVec.x = side * spec.halfWidth * 0.78;
            this.vehicleRig.root.localToWorld(_tempVec);
            this.spawnDust(_tempVec, dustFactor * Math.min(1, speedKmh / 55));
          }
        }
      }
    }

    this.checkHazardsAndCheckpoints();
    this.syncVehicleTransform(brake + handbrake, this.gearValue === -1 ? 1 : 0);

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
      const ds = Math.abs(this.s - tr.s);
      const dl = Math.abs(this.lateral - tr.lateral);
      if (ds < spec.halfLength + tr.halfLen - 0.3 && dl < spec.halfWidth + tr.halfWidth - 0.15) {
        tr.hitCooldown = 1.2;
        const relSpeed = Math.abs(this.speedMs) + (tr.kind === 'oncoming' ? tr.speed * 0.65 : 2);
        this.speedMs = -Math.min(5, Math.abs(this.speedMs) * 0.35 + 2);
        this.lateral += this.lateral >= tr.lateral ? 0.55 : -0.55;
        this.collisionsCount++;
        this.applyDamage(
          10 + relSpeed * 1.1,
          6 + relSpeed * 0.6,
          tr.kind === 'parked' ? 'اصطدام بسيارة متوقفة!' : 'اصطدام بسيارة قادمة!',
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
    const t = this.s / roadLen;

    for (const h of this.route.spec.hazards) {
      if (this.warnedHazards.has(h.id)) continue;
      const distMeters = (h.t - t) * roadLen;
      if (distMeters > 4 && distMeters < 40) {
        this.warnedHazards.add(h.id);
        this.showAlert(h.warning, 'warning', 2.4);
      }
    }

    const cp = this.route.spec.checkpoints[this.nextCpIndex];
    if (cp && t >= cp.t) {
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
    const t = THREE.MathUtils.clamp(this.s / this.route.totalLength, 0, 1);
    const slope = this.route.sampleAt(t, _pos, _tan, _right);

    this.vehicleRig.root.position.copy(_pos).addScaledVector(_right, this.lateral);
    this.vehicleRig.root.position.y += 0.04;

    const roadYaw = Math.atan2(-_tan.x, -_tan.z);
    const pitchSlope = Math.asin(THREE.MathUtils.clamp(slope, -0.5, 0.5));
    this.vehicleRig.root.rotation.order = 'YXZ';
    this.vehicleRig.root.rotation.set(pitchSlope, roadYaw - this.relYaw, 0);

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
      // كاميرا داخلية من مقعد السائق مع رؤية الطبلون والدركسون الدوّار
      _camDesired.copy(this.vehicleRig.interiorCamLocal);
      this.vehicleRig.bodyGroup.localToWorld(_camDesired);
      _camLook.copy(_camDesired).addScaledVector(_worldForward, 26);
      _camLook.y -= 1.25;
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
    const baseFov = this.cameraMode === 'interior' ? 70 : this.cameraMode === 'hood' ? 68 : this.cameraMode === 'aerial' ? 56 : 60;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, baseFov + speedRatio * 9, 5, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);
  }

  private pushHudSnapshot(force: boolean): void {
    if (this.disposed && !force) return;
    const spec = VEHICLE_SPECS[this.vehicleId];
    const progress = THREE.MathUtils.clamp(this.s / this.route.totalLength, 0, 1);
    const totalKm = this.route.spec.displayDistanceKm;
    const distanceKm = progress * totalKm;
    const cp = this.route.spec.checkpoints[Math.min(this.nextCpIndex, this.route.spec.checkpoints.length - 1)];
    const nextCpDistKm = Math.max(0, (cp.t - progress) * totalKm);
    const mapPos = this.vehicleRig
      ? this.route.projectWorldToMinimap(this.vehicleRig.root.position)
      : {x: 50, y: 50};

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
      surface: this.route.getSurfaceAt(progress),
      muted: this.audio.isMuted(),
      slopeDeg: Math.round(Math.asin(THREE.MathUtils.clamp(this.slopeSin, -1, 1)) * (180 / Math.PI)),
      steerVisual: this.steerVisual,
      alertText: this.alertText,
      alertKind: this.alertKind,
      alertSeq: this.alertSeq,
      impactSeq: this.impactSeq,
      playerMapPos: mapPos,
      trafficMapDots,
      collisionsCount: this.collisionsCount,
      bestTimeSec: this.getBestTime(),
      vehicleId: this.vehicleId,
      fuelLabel: spec.fuelLabel,
      breakdownReason: this.breakdownReason,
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
    this.world?.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
