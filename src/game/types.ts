/**
 * أنواع البيانات الأساسية للنسخة المطوّرة من: محاكاة طرق اليمن — رحلة القبيطة والفرعيات
 */

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'breakdown';

export type DriveMode = '2H' | '4H' | '4L';

export type CameraMode = 'chase' | 'hood' | 'interior' | 'aerial';

export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export type ControlMode = 'wheel' | 'tilt' | 'buttons';

export type TransmissionMode = 'manual' | 'auto';

export type GearValue = -1 | 0 | 1 | 2 | 3 | 4 | 5; // -1 = R, 0 = N

export type TurnSignal = 'off' | 'left' | 'right' | 'hazard';

export type RoadSurface = 'asphalt' | 'worn_asphalt' | 'gravel' | 'dirt' | 'offroad';

export type VehicleId =
  | 'shas'
  | 'hilux_double'
  | 'hilux_single'
  | 'prado'
  | 'dabab';

export type RouteId = 'qabaytah' | 'fariyat';

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  subtitle: string;
  fuelLabel: 'بنزين' | 'ديزل';
  /** سعة الخزان الافتراضية (وحدة نسبية 100%) */
  fuelEfficiency: number;
  /** السرعة القصوى (كم/س) */
  maxSpeedKmh: number;
  /** قوة التسارع الأساسية */
  acceleration: number;
  /** عزم التسلق والقدرة على الطرق الوعرة (0..1) */
  torqueRating: number;
  /** الثبات والتماسك الجانبي (0..1) */
  stabilityRating: number;
  /** تقييمات الواجهة (0..100) */
  statSpeed: number;
  statStability: number;
  statClimb: number;
  /** نظام التعليق */
  suspensionStiffness: number;
  suspensionDamping: number;
  rideHeight: number;
  bodyRollFactor: number;
  brakeForce: number;
  halfLength: number;
  halfWidth: number;
  enginePitchBase: number;
  /** نسب القير (تؤثر على الـ RPM والسرعة القصوى لكل ترس) */
  gearMaxKmh: Record<1 | 2 | 3 | 4 | 5, number>;
  bodyColor: number;
  stripeColor: number;
  stripeAccent: number;
  wheelCount: 3 | 4;
  durability: number;
}

export interface RouteCheckpoint {
  id: string;
  name: string;
  t: number;
  hint: string;
  /** هل تحتوي المحطة على نقطة تزويد وقود وتبريد */
  hasFuel?: boolean;
}

export interface RoadHazard {
  id: string;
  type: 'bump' | 'pothole' | 'washout' | 'hairpin' | 'steep';
  t: number;
  lateralOffset: number;
  length: number;
  width: number;
  height: number;
  warning: string;
}

export interface TrafficSpawn {
  id: string;
  kind: 'oncoming' | 'parked';
  t: number;
  lateralOffset: number;
  speed: number;
  color: number;
  cargoColor: number;
  modelType: 'pickup' | 'truck' | 'sedan';
}

export interface RouteSpec {
  id: RouteId;
  name: string;
  shortName: string;
  description: string;
  displayDistanceKm: number;
  startCoords: string;
  roadWidth: number;
  controlPoints: Array<[number, number, number]>;
  surfaceSegments: Array<{from: number; to: number; surface: RoadSurface}>;
  checkpoints: RouteCheckpoint[];
  hazards: RoadHazard[];
  traffic: TrafficSpawn[];
}

export interface ControlState {
  throttle: number; // 0..1
  brake: number; // 0..1
  handbrake: number; // 0..1
  clutch: number; // 0..1
  steerLeft: number; // 0..1
  steerRight: number; // 0..1
  steerWheel: number; // -1..1 (من المقود أو الجيروسكوب)
  horn: boolean;
}

export interface MinimapPoint {
  x: number;
  y: number;
}

export interface MinimapTrafficDot {
  x: number;
  y: number;
  kind: 'oncoming' | 'parked';
}

export interface MinimapHazardDot {
  x: number;
  y: number;
  type: RoadHazard['type'];
  t: number;
}

export interface MinimapFuelStation {
  id: string;
  name: string;
  x: number;
  y: number;
  t: number;
}

export interface MinimapData {
  points: MinimapPoint[];
  checkpoints: Array<{name: string; x: number; y: number; t: number; hasFuel?: boolean}>;
  fuelStations: MinimapFuelStation[];
  hazards: MinimapHazardDot[];
}

export interface FuelStationDef {
  id: string;
  name: string;
  t: number;
  side: -1 | 1;
}

export interface MirrorViewportRect {
  /** الإحداثيات النسبية داخل الشاشة (0..1) من اليسار والأسفل في WebGL */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MirrorRects {
  left: MirrorViewportRect | null;
  right: MirrorViewportRect | null;
  center: MirrorViewportRect | null;
}

export interface CockpitMotion {
  bobX: number;
  bobY: number;
  rollDeg: number;
  steerVisual: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  routeId: RouteId;
  routeName: string;
  startCoords: string;
  speedKmh: number;
  rpmRatio: number; // 0..1
  rpmValue: number; // 800..6200
  gearValue: GearValue;
  gearLabel: string; // 'R' | 'N' | '1'..'5'
  transmissionMode: TransmissionMode;
  driveMode: DriveMode;
  controlMode: ControlMode;
  cameraMode: CameraMode;
  quality: QualityLevel;
  headlightsOn: boolean;
  turnSignal: TurnSignal;
  handbrakeOn: boolean;
  clutchPressed: boolean;
  distanceKm: number;
  totalKm: number;
  progress: number;
  elapsedSec: number;
  nextCheckpointName: string;
  nextCheckpointDistKm: number;
  bodyHealth: number;
  tireHealth: number;
  fuel: number; // 0..100
  engineTemp: number; // 70..125°C
  overheating: boolean;
  outOfFuel: boolean;
  surface: RoadSurface;
  muted: boolean;
  slopeDeg: number;
  steerVisual: number; // -1..1 لدوران المقود
  alertText: string;
  alertKind: 'warning' | 'info' | 'checkpoint' | 'danger' | '';
  alertSeq: number;
  impactSeq: number;
  playerMapPos: MinimapPoint;
  playerHeadingRad: number;
  nearestRoadMapPos: MinimapPoint | null;
  nextCheckpointMapPos: MinimapPoint | null;
  isOffRoad: boolean;
  distToRoadMeters: number;
  compassLabel: string;
  trafficMapDots: MinimapTrafficDot[];
  collisionsCount: number;
  bestTimeSec: number | null;
  vehicleId: VehicleId;
  fuelLabel: 'بنزين' | 'ديزل';
  breakdownReason: string;
  isNearFuelStation: boolean;
  nearbyStationName: string;
  isRefueling: boolean;
  canQuickRepair: boolean;
  mirrorsEnabled: boolean;
  cockpitBobX: number;
  cockpitBobY: number;
}
