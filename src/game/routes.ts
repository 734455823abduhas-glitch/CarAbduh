/**
 * المسارات الجبلية اليمنية:
 * 1) رحلة القبيطة الجبلية (9.20 كم) — مع محطات تزويد وقود وتبريد
 * 2) طريق الفرعيات الجبلي (7.40 كم) — طريق فرعي وعر وممتع
 */

import * as THREE from 'three';
import type {FuelStationDef, MinimapData, RoadHazard, RoadSurface, RouteId, RouteSpec} from './types';

export const FUEL_STATIONS_BY_ROUTE: Record<RouteId, FuelStationDef[]> = {
  qabaytah: [
    {id: 'fs_q1', name: 'محطة وادي حدابة', t: 0.22, side: 1},
    {id: 'fs_q2', name: 'محطة سوق الخميس', t: 0.46, side: 1},
    {id: 'fs_q3', name: 'محطة جبل الكحل', t: 0.79, side: 1},
  ],
  fariyat: [
    {id: 'fs_f1', name: 'دكان بترول الشعب', t: 0.36, side: 1},
    {id: 'fs_f2', name: 'محطة وادي الرمل', t: 0.68, side: 1},
  ],
};

export const ROUTE_SPECS: Record<RouteId, RouteSpec> = {
  qabaytah: {
    id: 'qabaytah',
    name: 'رحلة القبيطة الجبلية',
    shortName: 'القبيطة',
    description: 'مسار جبلي يبدأ بأسفلت متهالك عبر وادي حدابة ثم يصعد بمنعطفات شعرية ومقاطع ترابية حتى القمّة.',
    displayDistanceKm: 9.2,
    startCoords: '13.274190, 44.407072',
    roadWidth: 8.8,
    controlPoints: [
      [0, 0, 0],
      [0, 1.0, -95],
      [36, 4.8, -185],
      [90, 10.6, -260],
      [132, 17.2, -340],
      [112, 23.6, -425],
      [42, 29.2, -460],
      [-28, 35.0, -495],
      [-76, 41.2, -575],
      [-40, 48.0, -660],
      [50, 55.2, -720],
      [128, 62.5, -785],
      [168, 69.2, -875],
      [105, 74.8, -945],
      [12, 80.5, -985],
      [-65, 86.0, -1045],
      [-82, 91.2, -1135],
      [-24, 95.0, -1220],
    ],
    surfaceSegments: [
      {from: 0.0, to: 0.24, surface: 'worn_asphalt'},
      {from: 0.24, to: 0.44, surface: 'gravel'},
      {from: 0.44, to: 0.62, surface: 'asphalt'},
      {from: 0.62, to: 0.82, surface: 'dirt'},
      {from: 0.82, to: 1.0, surface: 'gravel'},
    ],
    checkpoints: [
      {id: 'cp1', name: 'وادي حدابة', t: 0.19, hint: 'بداية الصعود الجبلي — انتبه للمطبات'},
      {id: 'cp2', name: 'سوق الخميس', t: 0.39, hint: 'محطة تزويد وقود وتبريد المحرك', hasFuel: true},
      {id: 'cp3', name: 'منعطف النقيل', t: 0.59, hint: 'ينصح بتشغيل الدفع الرباعي 4H'},
      {id: 'cp4', name: 'جبل الكحل', t: 0.79, hint: 'نقطة وقود وتبريد قبل المقطع الأخير', hasFuel: true},
      {id: 'cp5', name: 'قمة القبيطة', t: 0.99, hint: 'وصلت إلى نهاية الرحلة بنجاح!'},
    ],
    hazards: [
      {id: 'h1', type: 'bump', t: 0.06, lateralOffset: 0, length: 2.2, width: 7.4, height: 0.32, warning: 'مطب قادم — خفف السرعة'},
      {id: 'h2', type: 'pothole', t: 0.13, lateralOffset: 1.8, length: 3.4, width: 2.8, height: -0.22, warning: 'حفرة على يمين الطريق'},
      {id: 'h3', type: 'hairpin', t: 0.27, lateralOffset: 0, length: 14, width: 8.6, height: 0, warning: 'منعطف شعري حاد أمامك'},
      {id: 'h4', type: 'bump', t: 0.33, lateralOffset: 0, length: 2.4, width: 7.8, height: 0.34, warning: 'مطب مرتفع — هدّئ السرعة'},
      {id: 'h5', type: 'washout', t: 0.42, lateralOffset: -1.4, length: 6.5, width: 4.2, height: 0.24, warning: 'طعجات وحجارة على الطريق'},
      {id: 'h6', type: 'steep', t: 0.52, lateralOffset: 0, length: 20, width: 8.6, height: 0, warning: 'طلعة حادة — جرب 4H أو 4L'},
      {id: 'h7', type: 'pothole', t: 0.58, lateralOffset: -1.6, length: 3.6, width: 2.8, height: -0.24, warning: 'حفريات متتالية في المسار'},
      {id: 'h8', type: 'bump', t: 0.66, lateralOffset: 0, length: 2.5, width: 8.0, height: 0.35, warning: 'مطب ترابي واضح أمامك'},
      {id: 'h9', type: 'hairpin', t: 0.72, lateralOffset: 0, length: 16, width: 8.6, height: 0, warning: 'منعطف جبلي ضيق — استعمل البوري'},
      {id: 'h10', type: 'washout', t: 0.81, lateralOffset: 1.2, length: 7.0, width: 4.4, height: 0.26, warning: 'طريق وعر — استخدم الدبل الثقيل 4L'},
      {id: 'h11', type: 'bump', t: 0.89, lateralOffset: 0, length: 2.2, width: 7.6, height: 0.33, warning: 'مطب أخير قبل القمّة'},
      {id: 'h12', type: 'pothole', t: 0.94, lateralOffset: 1.4, length: 3.2, width: 2.6, height: -0.2, warning: 'انتبه لحفرة قرب خط النهاية'},
    ],
    traffic: [
      {id: 'tr1', kind: 'oncoming', t: 0.24, lateralOffset: -2.2, speed: 8.8, color: 0xebe4d6, cargoColor: 0x8b6e4e, modelType: 'pickup'},
      {id: 'tr2', kind: 'oncoming', t: 0.42, lateralOffset: -2.3, speed: 7.2, color: 0x51687d, cargoColor: 0x5c4732, modelType: 'pickup'},
      {id: 'tr3', kind: 'oncoming', t: 0.58, lateralOffset: -2.25, speed: 7.8, color: 0xb94a36, cargoColor: 0x5c4732, modelType: 'truck'},
      {id: 'tr4', kind: 'oncoming', t: 0.76, lateralOffset: -2.25, speed: 8.2, color: 0xd9d2c5, cargoColor: 0x6f5a3e, modelType: 'sedan'},
      {id: 'tr5', kind: 'oncoming', t: 0.94, lateralOffset: -2.2, speed: 7.4, color: 0xe8e2d8, cargoColor: 0x7c6244, modelType: 'pickup'},
    ],
  },
  fariyat: {
    id: 'fariyat',
    name: 'طريق الفرعيات الجبلي',
    shortName: 'الفرعيات',
    description: 'طريق فرعي ضيق ووعر بين الشعاب والحجارة، مفتوح بالكامل للنزول إلى الشعاب والفرعيات الجانبية.',
    displayDistanceKm: 7.4,
    startCoords: '13.289410, 44.418205',
    roadWidth: 8.4,
    controlPoints: [
      [0, 0, 0],
      [18, 2.5, -80],
      [68, 8.8, -145],
      [110, 15.2, -210],
      [66, 22.0, -280],
      [-8, 28.5, -320],
      [-76, 35.8, -365],
      [-92, 43.0, -450],
      [-28, 49.5, -525],
      [54, 57.0, -565],
      [116, 65.0, -630],
      [94, 72.5, -720],
      [18, 79.0, -775],
      [-58, 85.0, -830],
      [-48, 91.5, -920],
      [16, 97.0, -990],
    ],
    surfaceSegments: [
      {from: 0.0, to: 0.14, surface: 'worn_asphalt'},
      {from: 0.14, to: 0.48, surface: 'dirt'},
      {from: 0.48, to: 0.72, surface: 'gravel'},
      {from: 0.72, to: 1.0, surface: 'dirt'},
    ],
    checkpoints: [
      {id: 'fp1', name: 'مدخل الفرعيات', t: 0.2, hint: 'بداية المسار الفرعي الترابي'},
      {id: 'fp2', name: 'شعب الحجارة', t: 0.44, hint: 'محطة تزويد وقود وتبريد', hasFuel: true},
      {id: 'fp3', name: 'وادي الرمل', t: 0.68, hint: 'تماسك أقل — شغّل 4H أو 4L'},
      {id: 'fp4', name: 'القرية العليا', t: 0.99, hint: 'أحسنت! وصلت إلى القرية العليا'},
    ],
    hazards: [
      {id: 'fh1', type: 'bump', t: 0.07, lateralOffset: 0, length: 2.2, width: 7.0, height: 0.34, warning: 'مطب قادم — خفف السرعة'},
      {id: 'fh2', type: 'washout', t: 0.18, lateralOffset: -1.2, length: 6.0, width: 3.8, height: 0.28, warning: 'طعجة ترابية في المسار'},
      {id: 'fh3', type: 'hairpin', t: 0.29, lateralOffset: 0, length: 16, width: 7.8, height: 0, warning: 'منعطف شعري ضيق جداً'},
      {id: 'fh4', type: 'pothole', t: 0.38, lateralOffset: 1.4, length: 3.5, width: 2.8, height: -0.25, warning: 'حفرة عميقة أمامك'},
      {id: 'fh5', type: 'steep', t: 0.49, lateralOffset: 0, length: 18, width: 7.8, height: 0, warning: 'طلعة وعرة — ينصح بـ 4L'},
      {id: 'fh6', type: 'bump', t: 0.58, lateralOffset: 0, length: 2.3, width: 7.2, height: 0.36, warning: 'مطب حجري قادم'},
      {id: 'fh7', type: 'hairpin', t: 0.69, lateralOffset: 0, length: 15, width: 7.8, height: 0, warning: 'منعطف حاد — استعمل البوري'},
      {id: 'fh8', type: 'washout', t: 0.78, lateralOffset: 1.0, length: 7.5, width: 4.0, height: 0.3, warning: 'طعجات وعرة متتابعة'},
      {id: 'fh9', type: 'pothole', t: 0.87, lateralOffset: -1.3, length: 3.4, width: 2.7, height: -0.24, warning: 'حفريات — خفف السرعة'},
      {id: 'fh10', type: 'bump', t: 0.93, lateralOffset: 0, length: 2.4, width: 7.2, height: 0.32, warning: 'مطب قبل مدخل القرية'},
    ],
    traffic: [
      {id: 'ft1', kind: 'oncoming', t: 0.28, lateralOffset: -2.0, speed: 7.2, color: 0xebe3d5, cargoColor: 0x6b533b, modelType: 'pickup'},
      {id: 'ft2', kind: 'oncoming', t: 0.49, lateralOffset: -2.1, speed: 6.8, color: 0x7c8a72, cargoColor: 0x5c4732, modelType: 'pickup'},
      {id: 'ft3', kind: 'oncoming', t: 0.69, lateralOffset: -2.05, speed: 6.8, color: 0xc29e4c, cargoColor: 0x5c4732, modelType: 'truck'},
      {id: 'ft4', kind: 'oncoming', t: 0.89, lateralOffset: -2.0, speed: 7.2, color: 0xd9d2c5, cargoColor: 0x7c6244, modelType: 'pickup'},
    ],
  },
};

export const ROUTE_ORDER: RouteId[] = ['qabaytah', 'fariyat'];

export const TERRAIN_OFFSETS = [0, 4.5, 13, 28, 56, 102, 168, 240] as const;

/**
 * دالة الارتفاع المشتركة بين الرسم (worldBuilder) والفيزياء (GameEngine)
 * تضمن تطابق التضاريس بالكامل مع أكتاف ترابية وشعاب مفتوحة وقابلة للقيادة
 */
export function computeMountainTerrainDy(
  t: number,
  side: -1 | 1,
  distOut: number,
  x: number,
  z: number,
): number {
  if (distOut <= 0.001) return -0.06;

  const mountainBias = Math.sin(t * Math.PI * 5.2 + 0.6) * side;

  // موجات تضاريس طبيعية متصلة
  const ridge =
    Math.sin(x * 0.04 + z * 0.028) * 3.6 +
    Math.cos(x * 0.088 - z * 0.068) * 1.9 +
    Math.abs(Math.sin(x * 0.016 + z * 0.013)) * 8.5;

  // أكتاف وشعاب قريبة سلسة وقابلة للقيادة (بدون جرف عمودي مفاجئ)
  if (distOut <= 13) {
    const u = distOut / 13;
    const gentleRoll = Math.sin(x * 0.09 + z * 0.07) * 0.45 * u;
    const baseShoulder = mountainBias > 0 ? 0.55 * u + u * u * 1.2 : -0.45 * u - u * u * 0.9;
    return -0.06 + baseShoulder + gentleRoll;
  }

  // استمرارية ناعمة بعد 13م نحو السفوح والوديان والجبال المقابلة
  const edgeU = 1.0;
  const edgeRoll = Math.sin(x * 0.09 + z * 0.07) * 0.45 * edgeU;
  const edgeBase = -0.06 + (mountainBias > 0 ? 1.75 : -1.35) + edgeRoll;
  const extra = distOut - 13;
  const blend = Math.min(1, extra / 22);

  if (mountainBias > -0.15) {
    // سفح جبلي صاعد قابل للتسلق بالدبل ثم قمم أعلى في البعيد
    const slope = extra < 43 ? extra * 0.2 : 8.6 + (extra - 43) * 0.34;
    return edgeBase + slope + ridge * blend * (0.28 + Math.min(1.1, extra / 95));
  } else {
    // وادٍ وشعب واسع قابل للنزول ثم تلال وجبال مقابلة بعيدة
    if (extra < 45) {
      return edgeBase - extra * 0.14 + ridge * blend * 0.26;
    }
    const valleyBottom = edgeBase - 45 * 0.14;
    return valleyBottom + (extra - 45) * 0.26 + ridge * blend * 0.85;
  }
}

export interface RoadSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  t: number;
  slope: number;
  surface: RoadSurface;
}

export interface TerrainHit {
  height: number;
  surface: RoadSurface;
  isOffRoad: boolean;
  distFromRoad: number;
  signedLateral: number;
  closestT: number;
  closestIdx: number;
  closestPos: THREE.Vector3;
  roadTangent: THREE.Vector3;
  roadRight: THREE.Vector3;
  dyHazard: number;
  activeHazard: RoadHazard | null;
  roughness: number;
}

export interface FuelStationWorld {
  id: string;
  name: string;
  t: number;
  side: -1 | 1;
  position: THREE.Vector3;
  yaw: number;
}

export class RoutePath {
  public readonly spec: RouteSpec;
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly totalLength: number;
  public readonly sampleCount = 440;
  public readonly samples: RoadSample[] = [];
  public readonly fuelStationsWorld: FuelStationWorld[] = [];
  public readonly minimap: MinimapData;

  private minX = 0;
  private maxX = 1;
  private minZ = 0;
  private maxZ = 1;
  private mapScale = 1;
  private mapOffsetX = 0;
  private mapOffsetY = 0;

  constructor(spec: RouteSpec) {
    this.spec = spec;
    const pts = spec.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();

    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= this.sampleCount; i++) {
      const t = i / this.sampleCount;
      const position = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      this.samples.push({position, tangent, right, t, slope: tangent.y, surface: this.getSurfaceAt(t)});
    }

    // مواقع محطات الوقود الفعلية بجانب الطريق
    const defs = FUEL_STATIONS_BY_ROUTE[spec.id] ?? [];
    const tmpPos = new THREE.Vector3();
    const tmpTan = new THREE.Vector3();
    const tmpRgt = new THREE.Vector3();
    for (const def of defs) {
      this.sampleAt(def.t, tmpPos, tmpTan, tmpRgt);
      const distOut = 4.6;
      const sx = tmpPos.x + tmpRgt.x * def.side * (spec.roadWidth / 2 + distOut);
      const sz = tmpPos.z + tmpRgt.z * def.side * (spec.roadWidth / 2 + distOut);
      const sy = tmpPos.y + computeMountainTerrainDy(def.t, def.side, distOut, sx, sz);
      this.fuelStationsWorld.push({
        id: def.id,
        name: def.name,
        t: def.t,
        side: def.side,
        position: new THREE.Vector3(sx, sy, sz),
        yaw: Math.atan2(-tmpTan.x, -tmpTan.z),
      });
    }

    this.computeProjectionBounds();
    this.minimap = this.buildMinimapData();
  }

  private computeProjectionBounds(): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of this.samples) {
      if (s.position.x < minX) minX = s.position.x;
      if (s.position.x > maxX) maxX = s.position.x;
      if (s.position.z < minZ) minZ = s.position.z;
      if (s.position.z > maxZ) maxZ = s.position.z;
    }
    this.minX = minX;
    this.maxX = maxX;
    this.minZ = minZ;
    this.maxZ = maxZ;
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const pad = 10;
    this.mapScale = (100 - pad * 2) / span;
    this.mapOffsetX = pad + (100 - pad * 2 - (maxX - minX) * this.mapScale) / 2;
    this.mapOffsetY = pad + (100 - pad * 2 - (maxZ - minZ) * this.mapScale) / 2;
  }

  public projectWorldToMinimap(pos: THREE.Vector3): {x: number; y: number} {
    return {
      x: this.mapOffsetX + (pos.x - this.minX) * this.mapScale,
      y: this.mapOffsetY + (pos.z - this.minZ) * this.mapScale,
    };
  }

  public getSurfaceAt(t: number): RoadSurface {
    for (const seg of this.spec.surfaceSegments) {
      if (t >= seg.from && t <= seg.to) return seg.surface;
    }
    return 'gravel';
  }

  public sampleAt(t: number, outPos: THREE.Vector3, outTan: THREE.Vector3, outRight: THREE.Vector3): number {
    const clamped = Math.max(0, Math.min(1, t));
    const f = clamped * this.sampleCount;
    const i0 = Math.floor(f);
    const i1 = Math.min(this.sampleCount, i0 + 1);
    const alpha = f - i0;
    const s0 = this.samples[i0];
    const s1 = this.samples[i1];

    outPos.lerpVectors(s0.position, s1.position, alpha);
    outTan.lerpVectors(s0.tangent, s1.tangent, alpha).normalize();
    outRight.lerpVectors(s0.right, s1.right, alpha).normalize();
    return THREE.MathUtils.lerp(s0.slope, s1.slope, alpha);
  }

  public getHazardOffsetAt(
    sMeters: number,
    lateralOffset: number,
  ): {dy: number; activeHazard: RoadHazard | null; roughness: number} {
    const t = Math.max(0, Math.min(1, sMeters / this.totalLength));
    const surface = this.getSurfaceAt(t);
    let roughness = surface === 'asphalt' ? 0.015 : surface === 'worn_asphalt' ? 0.036 : surface === 'gravel' ? 0.068 : 0.088;
    let dy = 0;
    let activeHazard: RoadHazard | null = null;

    if (surface !== 'asphalt') {
      const wave =
        Math.sin(sMeters * 0.48 + lateralOffset * 0.7) * 0.02 +
        Math.cos(sMeters * 1.15 - lateralOffset * 1.3) * 0.012;
      dy += wave * (surface === 'dirt' ? 1.55 : 1.0);
    }

    for (const h of this.spec.hazards) {
      if (h.type === 'hairpin' || h.type === 'steep') continue;
      const hs = h.t * this.totalLength;
      const ds = Math.abs(sMeters - hs);
      if (ds > h.length * 0.6) continue;
      const dl = Math.abs(lateralOffset - h.lateralOffset);
      if (dl > h.width * 0.55) continue;

      const u = ds / (h.length * 0.6);
      const v = dl / (h.width * 0.55);
      const falloff = Math.cos(u * Math.PI * 0.5) * Math.max(0, 1 - v * v * 0.7);
      if (h.type === 'washout') {
        const corrugation = Math.sin((sMeters - hs) * 2.9) * 0.55 + 0.45;
        dy += h.height * falloff * corrugation;
        roughness += 0.14;
      } else {
        dy += h.height * falloff;
        roughness += 0.085;
      }
      activeHazard = h;
    }

    return {dy, activeHazard, roughness};
  }

  /**
   * فحص ارتفاع التضاريس ونوع السطح عند أي نقطة عالمية (x, z)
   * بدون جدران غير مرئية — يربط الطريق المرصود بالسفوح والوديان المحيطة بسلاسة
   */
  public sampleWorldTerrainAt(x: number, z: number, hintIdx = -1, out?: TerrainHit): TerrainHit {
    const n = this.sampleCount;
    let bestIdx = 0;
    let bestDistSq = Infinity;
    let bestU = 0;

    const searchRange = (start: number, end: number) => {
      const s0 = Math.max(0, start);
      const e0 = Math.min(n - 1, end);
      for (let i = s0; i <= e0; i++) {
        const a = this.samples[i].position;
        const b = this.samples[i + 1].position;
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const abLenSq = abx * abx + abz * abz;
        let u = 0;
        if (abLenSq > 1e-6) {
          u = ((x - a.x) * abx + (z - a.z) * abz) / abLenSq;
          if (u < 0) u = 0;
          else if (u > 1) u = 1;
        }
        const px = a.x + abx * u;
        const pz = a.z + abz * u;
        const dx = x - px;
        const dz = z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
          bestU = u;
        }
      }
    };

    if (hintIdx >= 0 && hintIdx < n) {
      searchRange(hintIdx - 28, hintIdx + 28);
      if (bestDistSq > 900) {
        searchRange(0, n - 1);
      }
    } else {
      searchRange(0, n - 1);
    }

    const s0 = this.samples[bestIdx];
    const s1 = this.samples[bestIdx + 1];
    const res: TerrainHit = out ?? {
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

    res.closestIdx = bestIdx;
    res.closestT = THREE.MathUtils.lerp(s0.t, s1.t, bestU);
    res.closestPos.lerpVectors(s0.position, s1.position, bestU);
    res.roadTangent.lerpVectors(s0.tangent, s1.tangent, bestU).normalize();
    res.roadRight.lerpVectors(s0.right, s1.right, bestU).normalize();

    const dx = x - res.closestPos.x;
    const dz = z - res.closestPos.z;
    const signedLateral = dx * res.roadRight.x + dz * res.roadRight.z;
    const distFromRoad = Math.sqrt(dx * dx + dz * dz);
    res.signedLateral = signedLateral;
    res.distFromRoad = distFromRoad;

    const halfW = this.spec.roadWidth / 2;
    const isOffRoad = distFromRoad > halfW + 0.65;
    res.isOffRoad = isOffRoad;

    if (!isOffRoad) {
      const roadSurf = this.getSurfaceAt(res.closestT);
      const sMeters = res.closestT * this.totalLength;
      const hz = this.getHazardOffsetAt(sMeters, signedLateral);
      res.surface = roadSurf;
      res.height = res.closestPos.y + 0.03 + hz.dy;
      res.dyHazard = hz.dy;
      res.activeHazard = hz.activeHazard;
      res.roughness = hz.roughness;
    } else {
      const side: -1 | 1 = signedLateral >= 0 ? 1 : -1;
      const distOut = Math.min(TERRAIN_OFFSETS[TERRAIN_OFFSETS.length - 1], Math.max(0, distFromRoad - halfW));
      const dyTerrain = computeMountainTerrainDy(res.closestT, side, distOut, x, z);
      const bumpRipple =
        Math.sin(x * 0.65 + z * 0.55) * 0.045 +
        Math.cos(x * 1.4 - z * 1.15) * 0.025;
      res.surface = 'offroad';
      res.height = res.closestPos.y + dyTerrain;
      res.dyHazard = bumpRipple;
      res.activeHazard = null;
      res.roughness = 0.125;
    }

    return res;
  }

  private buildMinimapData(): MinimapData {
    const points = [];
    for (let i = 0; i <= this.sampleCount; i += 6) {
      points.push(this.projectWorldToMinimap(this.samples[i].position));
    }

    const checkpoints = this.spec.checkpoints.map((cp) => {
      const p = this.curve.getPointAt(cp.t);
      const pr = this.projectWorldToMinimap(p);
      return {name: cp.name, x: pr.x, y: pr.y, t: cp.t, hasFuel: cp.hasFuel};
    });

    const fuelStations = this.fuelStationsWorld.map((fs) => {
      const pr = this.projectWorldToMinimap(fs.position);
      return {id: fs.id, name: fs.name, x: pr.x, y: pr.y, t: fs.t};
    });

    const hazards = this.spec.hazards.map((h) => {
      const p = this.curve.getPointAt(h.t);
      const pr = this.projectWorldToMinimap(p);
      return {x: pr.x, y: pr.y, type: h.type, t: h.t};
    });

    return {points, checkpoints, fuelStations, hazards};
  }
}
