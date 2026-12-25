/**
 * محرك محاكاة القيادة الرئيسي (معزول عن React بالكامل للحفاظ على 60FPS)
 * يدير: WebGLRenderer، الإضاءة و RoomEnvironment، فيزياء الحركة والتعليق،
 * الدفع الرباعي 4x4/4L، حركة المرور، جزيئات الغبار، الكاميرا، والصوتيات.
 */

import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ProceduralAudio} from './audio';
import {RoutePath, ROUTE_SPECS} from './routes';
import {createProceduralTextures, type ProceduralTextureSet} from './textures';
import type {
  CameraMode,
  ControlState,
  DriveMode,
  GamePhase,
  HudSnapshot,
  MinimapData,
  QualityLevel,
  RouteId,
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

// متغيرات رياضية مؤقتة خارج حلقة الرسم لمنع استهلاك الذاكرة (Zero GC)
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
  private vehicleId: VehicleId = 'hilux_double';
  private routeId: RouteId = 'qabaytah';
  private vehicleRig: VehicleRig | null = null;
  private trafficGroup = new THREE.Group();
  private trafficActors: TrafficActor[] = [];

  // نظام الغبار المجمّع
  private dustGroup = new THREE.Group();
  private dustPool: DustParticle[] = [];
  private dustSpawnTimer = 0;

  // حالة المحاكاة والواجهة
  private phase: GamePhase = 'title';
  private driveMode: DriveMode = '2H';
  private cameraMode: CameraMode = 'chase';
  private quality: QualityLevel = 'medium';

  // متغيرات الحركة والفيزياء
  private s = 12; // الموقع الطولي على المسار (بالمتر)
  private lateral = 1.6; // الإزاحة الجانبية (+ يمين المسار)
  private relYaw = 0; // زاوية الانحراف بالنسبة لاتجاه الطريق
  private speedMs = 0; // السرعة الأمامية (م/ث)
  private steerAngle = 0; // زاوية العجلات الأمامية
  private wheelSpin = 0;
  private slopeSin = 0;

  // نظام التعليق (Spring-Damper)
  private suspOffset = 0;
  private suspVel = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private rollVel = 0;
  private pitchVel = 0;
  private wheelBounce: number[] = [0, 0, 0, 0];

  // الحالة والأضرار والإحصائيات
  private bodyHealth = 100;
  private tireHealth = 100;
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
  private titleOrbitAngle = 0.55;
  private gear = 'N';
  private rpmRatio = 0.14;
  private lastBumpSoundAt = 0;
  private lastHudPush = 0;
  private lastTime = 0;
  private frameId = 0;
  private disposed = false;

  // المدخلات الحالية
  private controls: ControlState = {
    throttle: 0,
    brake: 0,
    steerLeft: 0,
    steerRight: 0,
    steerWheel: 0,
    horn: false,
  };
  private keyState = new Set<string>();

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

    // تهيئة المحرك الرسومي مع ضبط الجودة وتقليل تكلفة SwiftShader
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
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // المشهد والكاميرا والضباب الجبلي المتطابق مع الأفق
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdcc3a6);
    this.scene.fog = new THREE.FogExp2(0xdcc3a6, 0.0028);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      1100,
    );

    // بيئة انعكاس RoomEnvironment لسيارات واقعية (زجاج وطلاء وكروم)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // إضاءة شمس الجبال اليمنية الدافئة مع تباين سماء باردة وأرض دافئة
    const hemi = new THREE.HemisphereLight(0xaad0ee, 0x8f6b48, 0.92);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffe4bc, 2.05);
    this.sunLight.position.set(60, 85, 45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // إضاءة خلفية ناعمة لإبراز حدود السيارات
    const rimLight = new THREE.DirectionalLight(0xbcd8f2, 0.45);
    rimLight.position.set(-45, 30, -60);
    this.scene.add(rimLight);

    // قبة السماء
    this.scene.add(buildSkyDome());

    // توليد الخامات الإجرائية والصوتيات
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.audio = new ProceduralAudio();

    // تهيئة الغبار
    this.scene.add(this.dustGroup);
    this.initDustPool();
    this.scene.add(this.trafficGroup);

    // بناء المسار الافتراضي والسيارة
    this.route = new RoutePath(ROUTE_SPECS[this.routeId]);
    this.rebuildWorld();
    this.rebuildVehicle();
    this.onMinimapUpdate(this.route.minimap);
    this.syncVehicleTransform(0);
    this.updateCamera(1, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // مستمعي الحجم ولوحة المفاتيح
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.handleBlur.bind(this);
    this.boundContextLost = (e) => {
      e.preventDefault();
    };
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // إرسال أول لقطة للواجهة
    this.pushHudSnapshot(true);

    // تشغيل حلقة التحديث
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private initDustPool(): void {
    const count = 44;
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
    if (this.quality === 'low' && Math.random() > 0.45) return;
    const slot = this.dustPool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = 0.55 + Math.random() * 0.45;
    slot.sprite.position.copy(worldPos);
    slot.sprite.position.y += 0.18 + Math.random() * 0.18;
    const s = (0.55 + Math.random() * 0.45) * (0.7 + intensity * 0.7);
    slot.sprite.scale.set(s, s, 1);
    (slot.sprite.material as THREE.SpriteMaterial).opacity = Math.min(0.55, 0.25 + intensity * 0.3);
    slot.sprite.visible = true;
    slot.vx = (Math.random() - 0.5) * 1.4;
    slot.vy = 0.6 + Math.random() * 0.9;
    slot.vz = (Math.random() - 0.5) * 1.4;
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
      const scale = p.sprite.scale.x + dt * 2.1;
      p.sprite.scale.set(scale, scale, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.45;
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

    // إعادة بناء حركة المرور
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
    this.vehicleRig = buildVehicleModel(spec, this.textures.contactShadow);
    this.scene.add(this.vehicleRig.root);
    this.syncVehicleTransform(0);
  }

  // ---- واجهة التحكم القادمة من React ----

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
    this.syncVehicleTransform(0);
    this.updateCamera(1, true);
    this.pushHudSnapshot(true);
  }

  public startGame(): void {
    this.audio.unlock();
    this.resetRunState();
    this.phase = 'playing';
    this.showAlert(`انطلاق: ${this.route.spec.name}`, 'info', 2.6);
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
    this.syncVehicleTransform(0);
    this.pushHudSnapshot(true);
  }

  public cycleDriveMode(): void {
    this.driveMode = this.driveMode === '2H' ? '4H' : this.driveMode === '4H' ? '4L' : '2H';
    const label =
      this.driveMode === '2H'
        ? 'الدفع الخلفي (2H) — سرعة أعلى على الأسفلت'
        : this.driveMode === '4H'
          ? 'الدفع الرباعي (4H) — ثبات أفضل في التراب والحصى'
          : 'الدبل الثقيل (4L) — عزم قوي للطلعات الوعرة';
    this.showAlert(label, 'info', 2.2);
    this.pushHudSnapshot(true);
  }

  public setDriveMode(mode: DriveMode): void {
    this.driveMode = mode;
    this.pushHudSnapshot(true);
  }

  public cycleCamera(): void {
    this.cameraMode =
      this.cameraMode === 'chase' ? 'close' : this.cameraMode === 'close' ? 'hood' : 'chase';
    this.pushHudSnapshot(true);
  }

  public setQuality(q: QualityLevel): void {
    if (this.quality === q) return;
    this.quality = q;
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        q === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 1.8),
      );
      this.sunLight.castShadow = q === 'medium';
      this.renderer.shadowMap.enabled = q === 'medium';
    }
    this.rebuildWorld();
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
    this.showAlert('تمت إعادة السيارة إلى المسار', 'info', 1.6);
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
    this.gear = 'N';
    this.rpmRatio = 0.14;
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
    } else if (code === 'KeyH') {
      this.audio.unlock();
      this.audio.setHorn(true);
    } else if (code === 'KeyR') {
      this.recenterVehicle();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keyState.delete(e.code);
    if (e.code === 'KeyH') {
      this.audio.setHorn(false);
    }
  }

  private handleBlur(): void {
    this.keyState.clear();
    this.controls.throttle = 0;
    this.controls.brake = 0;
    this.controls.steerLeft = 0;
    this.controls.steerRight = 0;
    this.controls.steerWheel = 0;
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

  // ---- حلقة المحاكاة الرئيسية ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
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
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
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

    if (this.phase === 'title') {
      this.titleOrbitAngle += dt * 0.24;
      this.updateTraffic(dt);
      this.updateCamera(dt, false);
      this.audio.updateEngine(0, 0, 1, false);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }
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

    // 1) قراءة المدخلات (لمس + لوحة مفاتيح)
    const kbThrottle = this.keyState.has('KeyW') || this.keyState.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keyState.has('KeyS') || this.keyState.has('ArrowDown') ? 1 : 0;
    const kbLeft = this.keyState.has('KeyA') || this.keyState.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keyState.has('KeyD') || this.keyState.has('ArrowRight') ? 1 : 0;

    const throttle = Math.max(this.controls.throttle, kbThrottle);
    const brake = Math.max(this.controls.brake, kbBrake);
    const steerInput = THREE.MathUtils.clamp(
      this.controls.steerWheel + (this.controls.steerRight || kbRight) - (this.controls.steerLeft || kbLeft),
      -1,
      1,
    );

    // 2) أخذ خصائص الطريق والسطح والمطبات
    const t = THREE.MathUtils.clamp(this.s / this.route.totalLength, 0, 1);
    const surface = this.route.getSurfaceAt(t);
    this.slopeSin = this.route.sampleAt(t, _pos, _tan, _right);
    const hazardInfo = this.route.getHazardOffsetAt(this.s, this.lateral);

    // معامل التماسك حسب نوع السطح والدفع
    const baseGrip =
      surface === 'asphalt' ? 1.0 : surface === 'worn_asphalt' ? 0.9 : surface === 'gravel' ? 0.78 : 0.7;
    const driveGripBonus = this.driveMode === '4L' ? 0.22 : this.driveMode === '4H' ? 0.12 : 0;
    const grip = Math.min(1.06, baseGrip + driveGripBonus);

    // تأثير حالة الإطارات على السرعة والتماسك
    const tireFactor = 0.68 + 0.32 * (this.tireHealth / 100);
    const modeMaxMult = this.driveMode === '4L' ? 0.56 : this.driveMode === '4H' ? 0.88 : 1.0;
    const surfaceSpeedMult = surface === 'asphalt' ? 1.0 : surface === 'worn_asphalt' ? 0.94 : surface === 'gravel' ? 0.86 : 0.8;
    const maxSpeedMs = (spec.maxSpeedKmh / 3.6) * modeMaxMult * surfaceSpeedMult * tireFactor;

    // 3) التسارع والكبح ومقاومة المنحدر (تأثير حقيقي للطلعات الجبلية!)
    const modeTorqueMult = this.driveMode === '4L' ? 1.55 : this.driveMode === '4H' ? 1.18 : 0.94;
    const accelPower = spec.acceleration * modeTorqueMult * (0.7 + 0.3 * spec.torqueRating);

    // قوة الجاذبية على المنحدر (موجب = صعود يقاوم السيارة)
    const slopeGravity = this.slopeSin * 11.2;
    let netAccel = -slopeGravity;

    if (throttle > 0) {
      const speedRatio = Math.max(0, this.speedMs / Math.max(1, maxSpeedMs));
      const torqueCurve = Math.max(0.18, 1 - speedRatio * 0.82);
      netAccel += throttle * accelPower * torqueCurve;
    }

    if (brake > 0) {
      if (this.speedMs > 0.6) {
        netAccel -= brake * spec.brakeForce * grip;
      } else {
        // الرجوع للخلف عند التوقف
        netAccel -= brake * accelPower * 0.45;
      }
    }

    // مقاومة التدحرج والهواء
    const rollingDrag = surface === 'dirt' ? 0.56 : surface === 'gravel' ? 0.42 : 0.25;
    const aeroDrag = 0.011 * this.speedMs * Math.abs(this.speedMs);
    netAccel -= this.speedMs * rollingDrag + aeroDrag;

    const prevSpeed = this.speedMs;
    this.speedMs = THREE.MathUtils.clamp(this.speedMs + netAccel * dt, -9.5, maxSpeedMs * 1.18);
    if (throttle === 0 && brake === 0 && Math.abs(this.speedMs) < 0.25 && Math.abs(slopeGravity) < 1.2) {
      this.speedMs = 0;
    }
    const longAccel = (this.speedMs - prevSpeed) / dt;

    // 4) التوجيه والانحناء الطبيعي للطريق
    const steerTarget = steerInput * 0.52;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerTarget, 10, dt);

    // تقدير انحناء الطريق أمام السيارة حتى تشعر بقوة الطرد المركزي في المنعطفات الشعرية
    const lookT = THREE.MathUtils.clamp((this.s + 14) / this.route.totalLength, 0, 1);
    this.route.sampleAt(lookT, _nextPos, _nextTan, _nextRight);
    const curYaw = Math.atan2(_tan.x, _tan.z);
    const nxtYaw = Math.atan2(_nextTan.x, _nextTan.z);
    let dYaw = nxtYaw - curYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const roadCurvature = dYaw / 14;

    const steerAuthority = Math.min(1, Math.abs(this.speedMs) / 3.8);
    const steerDir = this.speedMs >= -0.2 ? 1 : -1;
    const turnRate =
      steerInput * (1.28 + (1 - spec.stabilityRating) * 0.25) * grip * steerAuthority * steerDir;

    this.relYaw += (turnRate - roadCurvature * this.speedMs * 0.52) * dt;
    // تثبيت لطيف لمنع التفاف السيارة 360 حول نفسها داخل الممر الجبلي
    this.relYaw = THREE.MathUtils.clamp(this.relYaw, -0.78, 0.78);
    if (Math.abs(steerInput) < 0.05 && Math.abs(this.speedMs) > 0.8) {
      this.relYaw = THREE.MathUtils.damp(this.relYaw, 0, 1.4, dt);
    }

    // تحديث الإحداثيات الطولية والجانبية
    const ds = this.speedMs * Math.cos(this.relYaw) * dt;
    const dl = this.speedMs * Math.sin(this.relYaw) * dt;
    this.s = Math.max(0, Math.min(this.route.totalLength, this.s + ds));
    this.lateral += dl;

    // 5) حدود الطريق الصخرية الجانبية + احتكاك وأضرار
    const halfRoad = this.route.spec.roadWidth / 2 - spec.halfWidth * 0.65;
    if (Math.abs(this.lateral) > halfRoad) {
      const sign = Math.sign(this.lateral);
      this.lateral = sign * halfRoad;
      const impactSpeed = Math.abs(this.speedMs * Math.sin(this.relYaw)) + Math.abs(this.speedMs) * 0.14;
      this.relYaw *= -0.25;
      this.speedMs *= 0.78;
      if (impactSpeed > 2.2) {
        this.applyDamage(impactSpeed * 2.1, impactSpeed * 1.1, 'احتكاك بالحاجز الصخري!', true);
      }
    }

    // 6) فيزياء نظام التعليق (Spring-Damper + Body Roll + Pitch)
    const speedKmh = Math.abs(this.speedMs) * 3.6;
    const bumpTarget = hazardInfo.dy;
    const roughJitter =
      (Math.sin(this.s * 3.7) * 0.5 + Math.cos(this.s * 6.3) * 0.5) *
      hazardInfo.roughness *
      Math.min(1, speedKmh / 35);

    const k = spec.suspensionStiffness;
    const c = spec.suspensionDamping;
    const targetSusp = bumpTarget + roughJitter;
    const suspForce = (targetSusp - this.suspOffset) * k - this.suspVel * c;
    this.suspVel += suspForce * dt;
    this.suspOffset += this.suspVel * dt;

    // اهتزاز الهيكل وضرر الإطارات عند عبور مطب أو حفرة بسرعة زائدة
    if (hazardInfo.activeHazard && speedKmh > 38) {
      const now = performance.now();
      if (now - this.lastBumpSoundAt > 340) {
        this.lastBumpSoundAt = now;
        const severity = THREE.MathUtils.clamp((speedKmh - 34) / 55, 0.2, 1.0);
        this.suspVel += (hazardInfo.activeHazard.height > 0 ? 1 : -1) * (1.2 + severity * 1.6);
        this.camShake = Math.max(this.camShake, severity * 0.38);
        this.audio.playBump(severity);
        this.tireHealth = Math.max(0, this.tireHealth - severity * (3.8 / spec.durability));
        this.bodyHealth = Math.max(0, this.bodyHealth - severity * (1.4 / spec.durability));
        if (speedKmh > 62) {
          this.showAlert('سرعة زائدة فوق المطب! تضررت الإطارات', 'danger', 1.8);
        }
      }
    }

    // ميلان جانبي (Body Roll) للخارج في المنعطفات بفعل قوة الطرد المركزي
    const lateralG = (this.speedMs * (turnRate - roadCurvature * this.speedMs * 0.3)) * 0.08;
    const targetRoll = THREE.MathUtils.clamp(lateralG * spec.bodyRollFactor, -0.17, 0.17);
    this.rollVel += ((targetRoll - this.bodyRoll) * 28 - this.rollVel * 5.8) * dt;
    this.bodyRoll += this.rollVel * dt;

    // ميلان طولي (Pitch) عند التسارع والفرامل
    const targetPitch = THREE.MathUtils.clamp(longAccel * 0.0048, -0.09, 0.09);
    this.pitchVel += ((targetPitch - this.bodyPitch) * 26 - this.pitchVel * 5.6) * dt;
    this.bodyPitch += this.pitchVel * dt;

    // ارتداد العجلات
    for (let i = 0; i < 4; i++) {
      const wheelPhase = this.s * 2.1 + i * 1.35;
      const bounce =
        Math.sin(wheelPhase) * hazardInfo.roughness * Math.min(1, speedKmh / 28) * 0.5 +
        (hazardInfo.activeHazard ? bumpTarget * 0.65 : 0);
      this.wheelBounce[i] = THREE.MathUtils.damp(this.wheelBounce[i], bounce, 18, dt);
    }

    this.wheelSpin += (this.speedMs / 0.4) * dt;

    // 7) حساب الترس و الـ RPM والصوتيات
    if (this.speedMs < -0.5) {
      this.gear = 'R';
      this.rpmRatio = THREE.MathUtils.clamp(Math.abs(this.speedMs) / 9 + throttle * 0.15, 0.2, 0.95);
    } else if (speedKmh < 1.5 && throttle < 0.05) {
      this.gear = 'N';
      this.rpmRatio = 0.15;
    } else if (this.driveMode === '4L') {
      this.gear = '4L';
      this.rpmRatio = THREE.MathUtils.clamp(speedKmh / 58 + throttle * 0.2, 0.24, 0.98);
    } else if (speedKmh < 26) {
      this.gear = '1';
      this.rpmRatio = THREE.MathUtils.clamp(speedKmh / 28 + 0.18, 0.22, 0.95);
    } else if (speedKmh < 54) {
      this.gear = '2';
      this.rpmRatio = THREE.MathUtils.clamp((speedKmh - 16) / 42 + 0.22, 0.28, 0.95);
    } else if (speedKmh < 86) {
      this.gear = '3';
      this.rpmRatio = THREE.MathUtils.clamp((speedKmh - 42) / 48 + 0.24, 0.3, 0.95);
    } else {
      this.gear = '4';
      this.rpmRatio = THREE.MathUtils.clamp((speedKmh - 70) / 56 + 0.25, 0.32, 0.98);
    }

    this.audio.updateEngine(this.rpmRatio, throttle, spec.enginePitchBase, true);

    // 8) تحديث حركة المرور وكشف الاصطدامات
    this.updateTraffic(dt);
    this.checkTrafficCollisions(spec);

    // 9) إطلاق سحب غبار خفيفة من خلف الإطارات
    const dustFactor = surface === 'dirt' ? 1.0 : surface === 'gravel' ? 0.72 : surface === 'worn_asphalt' ? 0.28 : 0.08;
    if (speedKmh > 12 && dustFactor > 0.15) {
      this.dustSpawnTimer -= dt;
      if (this.dustSpawnTimer <= 0) {
        this.dustSpawnTimer = Math.max(0.045, 0.15 - (speedKmh / 140) * 0.1);
        if (this.vehicleRig) {
          _tempVec.copy(this.vehicleRig.exhaustLocal);
          _tempVec.x = -spec.halfWidth * 0.75;
          this.vehicleRig.root.localToWorld(_tempVec);
          this.spawnDust(_tempVec, dustFactor * Math.min(1, speedKmh / 65));

          _tempVec.copy(this.vehicleRig.exhaustLocal);
          _tempVec.x = spec.halfWidth * 0.75;
          this.vehicleRig.root.localToWorld(_tempVec);
          this.spawnDust(_tempVec, dustFactor * Math.min(1, speedKmh / 65));
        }
      }
    }

    // 10) فحص نقاط التفتيش والتحذيرات الاستباقية
    this.checkHazardsAndCheckpoints();

    // 11) مزامنة نموذج السيارة مع العالم
    this.syncVehicleTransform(brake);

    // 12) تقليل عداد التنبيه واهتزاز الكاميرا
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        this.alertText = '';
        this.alertKind = '';
      }
    }
    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 5.8, dt);

    // 13) التحقق من تعطل السيارة بالكامل
    if (this.bodyHealth <= 0 || this.tireHealth <= 0) {
      this.phase = 'breakdown';
      this.audio.setHorn(false);
      this.showAlert('تعطلت السيارة! أعد المحاولة بقيادة أهدأ', 'danger', 5);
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
      // توجيه السيارة القادمة بعكس اتجاه الطريق
      const faceYaw =
        tr.kind === 'oncoming'
          ? Math.atan2(_tan.x, _tan.z)
          : Math.atan2(-_tan.x, -_tan.z);
      tr.mesh.rotation.set(0, faceYaw, 0);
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
          10 + relSpeed * 1.15,
          6 + relSpeed * 0.65,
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
    this.camShake = Math.max(this.camShake, isCrash ? 0.65 : 0.35);
    this.impactSeq++;
    this.hitstopTimer = isCrash ? 0.045 : 0;
    this.audio.playCrash(isCrash ? 0.85 : 0.45);
    this.showAlert(msg, 'danger', 2.2);
  }

  private checkHazardsAndCheckpoints(): void {
    const roadLen = this.route.totalLength;
    const t = this.s / roadLen;

    // تنبيه مسبق قبل المطبات والمنعطفات الحادة
    for (const h of this.route.spec.hazards) {
      if (this.warnedHazards.has(h.id)) continue;
      const distMeters = (h.t - t) * roadLen;
      if (distMeters > 4 && distMeters < 38) {
        this.warnedHazards.add(h.id);
        this.showAlert(h.warning, 'warning', 2.4);
      }
    }

    // نقاط التفتيش والوصول إلى النهاية
    const cp = this.route.spec.checkpoints[this.nextCpIndex];
    if (cp && t >= cp.t) {
      const isFinal = this.nextCpIndex === this.route.spec.checkpoints.length - 1;
      if (isFinal) {
        this.phase = 'victory';
        this.audio.playCheckpoint(true);
        this.audio.setHorn(false);
        this.saveBestTime(this.elapsedSec);
        this.showAlert(`تهانينا! وصلت إلى ${cp.name}`, 'checkpoint', 6);
        this.pushHudSnapshot(true);
      } else {
        this.audio.playCheckpoint(false);
        this.showAlert(`وصلت إلى: ${cp.name} — ${cp.hint}`, 'checkpoint', 3.0);
        this.nextCpIndex++;
      }
    }
  }

  private getBestTime(): number | null {
    try {
      const raw = window.localStorage.getItem(getBestTimeKey(this.routeId));
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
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
      // تجاهل أخطاء التخزين المحلي
    }
  }

  private syncVehicleTransform(brakeAmount: number): void {
    if (!this.vehicleRig) return;
    const t = THREE.MathUtils.clamp(this.s / this.route.totalLength, 0, 1);
    const slope = this.route.sampleAt(t, _pos, _tan, _right);

    this.vehicleRig.root.position.copy(_pos).addScaledVector(_right, this.lateral);
    this.vehicleRig.root.position.y += 0.04;

    const roadYaw = Math.atan2(-_tan.x, -_tan.z);
    const pitchSlope = Math.asin(THREE.MathUtils.clamp(slope, -0.5, 0.5));
    this.vehicleRig.root.rotation.order = 'YXZ';
    this.vehicleRig.root.rotation.set(pitchSlope, roadYaw - this.relYaw, 0);

    // حركة الهيكل المعلّق (اهتزاز + ميلان جانبي وطولي)
    this.vehicleRig.bodyGroup.position.y = this.suspOffset * 0.65;
    this.vehicleRig.bodyGroup.rotation.z = this.bodyRoll;
    this.vehicleRig.bodyGroup.rotation.x = this.bodyPitch;

    // دوران وتوجيه وارتداد العجلات
    this.vehicleRig.wheels.forEach((w, idx) => {
      if (w.isFront) {
        w.steerPivot.rotation.y = -this.steerAngle;
      }
      w.spinPivot.rotation.x = -this.wheelSpin;
      w.steerPivot.position.y = w.basePos.y + (this.wheelBounce[idx] ?? 0) * 0.65;
    });

    // إضاءة مصابيح الفرامل الخلفية
    this.vehicleRig.brakeLightsMat.emissiveIntensity = brakeAmount > 0.1 ? 2.4 : 0.35;

    // تحريك ضوء الشمس مع السيارة للحفاظ على ظل حاد وقريب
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
      // دوران سينمائي هادئ حول السيارة في شاشة البداية (مع ترك مساحة مريحة للوحة الاختيار)
      const dist = 8.4;
      _camDesired.set(
        carPos.x + Math.sin(this.titleOrbitAngle) * dist,
        carPos.y + 2.85,
        carPos.z + Math.cos(this.titleOrbitAngle) * dist,
      );
      _camLook.set(carPos.x - 1.2, carPos.y + 1.05, carPos.z);
      if (instant) {
        this.camera.position.copy(_camDesired);
      } else {
        this.camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      }
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_camLook);
      return;
    }

    // حساب اتجاه الأمام للسيارة في الفضاء العالمي
    _worldForward.set(0, 0, -1).applyEuler(this.vehicleRig.root.rotation).normalize();

    if (this.cameraMode === 'hood') {
      _camDesired.copy(this.vehicleRig.hoodCamLocal);
      this.vehicleRig.root.localToWorld(_camDesired);
      _camLook.copy(_camDesired).addScaledVector(_worldForward, 24);
      _camLook.y += this.suspOffset * 0.25;
      this.camera.position.copy(_camDesired);
    } else {
      const distBack = this.cameraMode === 'chase' ? 8.8 : 5.8;
      const heightUp = this.cameraMode === 'chase' ? 3.5 : 2.35;
      _camDesired
        .copy(carPos)
        .addScaledVector(_worldForward, -distBack);
      _camDesired.y += heightUp;
      _camLook
        .copy(carPos)
        .addScaledVector(_worldForward, 10.5);
      _camLook.y += 1.2;

      if (instant) {
        this.camera.position.copy(_camDesired);
      } else {
        const lambda = this.cameraMode === 'chase' ? 6.8 : 9.2;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, lambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, lambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, lambda, dt);
      }
    }

    // اهتزاز الكاميرا عند المطبات أو الصدمات
    if (this.camShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.45;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.35;
    }

    // توسيع زاوية الرؤية FOV قليلاً مع السرعة لإحساس الحيوية
    const speedRatio = Math.min(1, Math.abs(this.speedMs) / 34);
    const targetFov = (this.cameraMode === 'hood' ? 68 : 60) + speedRatio * 10;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    this.camera.lookAt(_camLook);
  }

  private pushHudSnapshot(force: boolean): void {
    if (this.disposed && !force) return;
    const progress = THREE.MathUtils.clamp(this.s / this.route.totalLength, 0, 1);
    const totalKm = this.route.spec.displayDistanceKm;
    const distanceKm = progress * totalKm;
    const cp = this.route.spec.checkpoints[Math.min(this.nextCpIndex, this.route.spec.checkpoints.length - 1)];
    const nextCpDistKm = Math.max(0, (cp.t - progress) * totalKm);
    const mapPos = this.vehicleRig
      ? this.route.projectWorldToMinimap(this.vehicleRig.root.position)
      : {x: 50, y: 50};

    this.onHudUpdate({
      phase: this.phase,
      routeId: this.routeId,
      routeName: this.route.spec.name,
      startCoords: this.route.spec.startCoords,
      speedKmh: Math.round(Math.abs(this.speedMs) * 3.6),
      rpmRatio: this.rpmRatio,
      gear: this.gear,
      driveMode: this.driveMode,
      distanceKm,
      totalKm,
      progress,
      elapsedSec: this.elapsedSec,
      nextCheckpointName: cp.name,
      nextCheckpointDistKm: nextCpDistKm,
      bodyHealth: Math.round(this.bodyHealth),
      tireHealth: Math.round(this.tireHealth),
      surface: this.route.getSurfaceAt(progress),
      cameraMode: this.cameraMode,
      quality: this.quality,
      muted: this.audio.isMuted(),
      slopeDeg: Math.round(Math.asin(THREE.MathUtils.clamp(this.slopeSin, -1, 1)) * (180 / Math.PI)),
      suspensionBounce: Math.min(1, Math.abs(this.suspOffset) * 3.2),
      alertText: this.alertText,
      alertKind: this.alertKind,
      alertSeq: this.alertSeq,
      impactSeq: this.impactSeq,
      playerMapPos: mapPos,
      collisionsCount: this.collisionsCount,
      bestTimeSec: this.getBestTime(),
      vehicleId: this.vehicleId,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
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
