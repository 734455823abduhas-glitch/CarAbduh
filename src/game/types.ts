/**
 * أنواع البيانات الأساسية للعبة: محاكاة طرق اليمن — رحلة القبيطة والفرعيات
 */

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'breakdown';

export type DriveMode = '2H' | '4H' | '4L';

export type CameraMode = 'chase' | 'close' | 'hood';

export type QualityLevel = 'low' | 'medium';

export type RoadSurface = 'asphalt' | 'worn_asphalt' | 'gravel' | 'dirt';

export type VehicleId =
  | 'hilux_double'
  | 'hilux_single'
  | 'shas'
  | 'prado'
  | 'dabab';

export type RouteId = 'qabaytah' | 'fariyat';

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  subtitle: string;
  /** السرعة القصوى (كم/س) */
  maxSpeedKmh: number;
  /** قوة التسارع الأساسية */
  acceleration: number;
  /** عزم التسلق والقدرة على الطرق الوعرة (0..1) */
  torqueRating: number;
  /** الثبات والتماسك الجانبي (0..1) */
  stabilityRating: number;
  /** تقييم السرعة المعروض في الواجهة (0..100) */
  statSpeed: number;
  /** تقييم الثبات المعروض في الواجهة (0..100) */
  statStability: number;
  /** تقييم التسلق والعزم المعروض في الواجهة (0..100) */
  statClimb: number;
  /** قساوة النابض في نظام التعليق */
  suspensionStiffness: number;
  /** التخميد في نظام التعليق */
  suspensionDamping: number;
  /** ارتفاع الخلوص الأرضي */
  rideHeight: number;
  /** معامل حساسية الميلان الجانبي */
  bodyRollFactor: number;
  /** قوة الكبح */
  brakeForce: number;
  /** طول/عرض السيارة لحساب التصادم */
  halfLength: number;
  halfWidth: number;
  /** معامل نغمة المحرك الصوتية */
  enginePitchBase: number;
  /** اللون الأساسي للهيكل */
  bodyColor: number;
  /** لون الخط/الزخرفة الجانبية */
  stripeColor: number;
  /** عدد العجلات (3 للدباب، 4 للبقية) */
  wheelCount: 3 | 4;
  /** معامل المتانة ضد الصدمات */
  durability: number;
}

export interface RouteCheckpoint {
  id: string;
  name: string;
  /** المسافة على المنحنى الهندسي (0..1) */
  t: number;
  /** وصف مختصر يظهر عند الوصول */
  hint: string;
}

export interface RoadHazard {
  id: string;
  type: 'bump' | 'pothole' | 'washout' | 'hairpin' | 'steep';
  /** المسافة الهندسية على المنحنى (0..1) */
  t: number;
  /** الإزاحة الجانبية عن منتصف الطريق (بالمتر) */
  lateralOffset: number;
  /** طول العائق */
  length: number;
  /** عرض العائق */
  width: number;
  /** ارتفاع المطب أو عمق الحفرة */
  height: number;
  /** نص الإشعار عند الاقتراب */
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
  /** المسافة الواقعية المعروضة بالكيلومتر */
  displayDistanceKm: number;
  /** إحداثيات البداية */
  startCoords: string;
  /** متوسط طول الطريق داخل المشهد ثلاثي الأبعاد (بالمتر) */
  worldLengthHint: number;
  /** نقاط مسار المنحنى */
  controlPoints: Array<[number, number, number]>;
  /** عرض الطريق الأساسي */
  roadWidth: number;
  /** توزيع نوع السطح */
  surfaceSegments: Array<{from: number; to: number; surface: RoadSurface}>;
  checkpoints: RouteCheckpoint[];
  hazards: RoadHazard[];
  traffic: TrafficSpawn[];
}

export interface ControlState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steerLeft: number; // 0..1
  steerRight: number; // 0..1
  steerWheel: number; // -1..1 اختياري للمقود باللمس
  horn: boolean;
}

export interface MinimapPoint {
  x: number;
  y: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  routeId: RouteId;
  routeName: string;
  startCoords: string;
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: string; // 'N' | 'R' | '1' | '2' | '3' | '4' | '4L'
  driveMode: DriveMode;
  distanceKm: number;
  totalKm: number;
  progress: number; // 0..1
  elapsedSec: number;
  nextCheckpointName: string;
  nextCheckpointDistKm: number;
  bodyHealth: number; // 0..100
  tireHealth: number; // 0..100
  surface: RoadSurface;
  cameraMode: CameraMode;
  quality: QualityLevel;
  muted: boolean;
  slopeDeg: number;
  suspensionBounce: number; // 0..1
  alertText: string;
  alertKind: 'warning' | 'info' | 'checkpoint' | 'danger' | '';
  alertSeq: number;
  impactSeq: number;
  playerMapPos: MinimapPoint;
  collisionsCount: number;
  bestTimeSec: number | null;
  vehicleId: VehicleId;
}

export interface MinimapData {
  points: MinimapPoint[];
  checkpoints: Array<{name: string; x: number; y: number; t: number}>;
}
