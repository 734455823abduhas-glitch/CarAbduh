/**
 * تعريف المسارات الجبلية اليمنية:
 * 1) رحلة القبيطة الجبلية (9.20 كم) — إحداثيات انطلاق 13.274190, 44.407072
 * 2) طريق الفرعيات الجبلي (7.40 كم) — طريق فرعي أكثر وعورة وتراباً
 *
 * ملاحظة: نستخدم منحنى CatmullRomCurve3 لتوليد مسار جبلي متعرج بمنعطفات شعرية
 * وصعود متدرج، مع تحويل المسافة المقطوعة لنفس المقياس الواقعي المعروض للاعب.
 */

import * as THREE from 'three';
import type {MinimapData, RoadHazard, RoadSurface, RouteId, RouteSpec} from './types';

export const ROUTE_SPECS: Record<RouteId, RouteSpec> = {
  qabaytah: {
    id: 'qabaytah',
    name: 'رحلة القبيطة الجبلية',
    shortName: 'القبيطة',
    description: 'مسار جبلي يبدأ بأسفلت متهالك عبر وادي حدابة ثم يصعد بمنعطفات شعرية ومقاطع ترابية حتى القمّة.',
    displayDistanceKm: 9.2,
    startCoords: '13.274190, 44.407072',
    worldLengthHint: 1450,
    roadWidth: 8.6,
    controlPoints: [
      [0, 0, 0],
      [0, 0.8, -95],
      [34, 4.5, -185],
      [88, 10.2, -260],
      [130, 16.5, -340],
      [112, 22.8, -425],
      [42, 28.5, -460],
      [-28, 34.0, -495],
      [-74, 40.2, -575],
      [-40, 47.0, -660],
      [48, 54.0, -720],
      [126, 61.5, -785],
      [165, 68.0, -875],
      [105, 73.5, -945],
      [12, 79.0, -985],
      [-65, 84.5, -1045],
      [-82, 89.5, -1135],
      [-24, 93.0, -1220],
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
      {id: 'cp2', name: 'سوق الخميس', t: 0.39, hint: 'حركة مرور محلية ومنعطف حاد'},
      {id: 'cp3', name: 'منعطف النقيل', t: 0.59, hint: 'ينصح بتشغيل الدفع الرباعي 4H'},
      {id: 'cp4', name: 'جبل الكحل', t: 0.79, hint: 'مقطع ترابي وعر وحفريات واضحة'},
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
      {id: 'h9', type: 'hairpin', t: 0.72, lateralOffset: 0, length: 16, width: 8.6, height: 0, warning: 'منعطف جبلي ضيق — خفف السرعة'},
      {id: 'h10', type: 'washout', t: 0.81, lateralOffset: 1.2, length: 7.0, width: 4.4, height: 0.26, warning: 'طريق وعر — استخدم الدبل الثقيل'},
      {id: 'h11', type: 'bump', t: 0.89, lateralOffset: 0, length: 2.2, width: 7.6, height: 0.33, warning: 'مطب أخير قبل القمّة'},
      {id: 'h12', type: 'pothole', t: 0.94, lateralOffset: 1.4, length: 3.2, width: 2.6, height: -0.2, warning: 'انتبه لحفرة قرب خط النهاية'},
    ],
    traffic: [
      {id: 'tr1', kind: 'oncoming', t: 0.24, lateralOffset: -2.2, speed: 9.5, color: 0xebe4d6, cargoColor: 0x8b6e4e, modelType: 'pickup'},
      {id: 'tr2', kind: 'parked', t: 0.38, lateralOffset: 2.65, speed: 0, color: 0x51687d, cargoColor: 0x5c4732, modelType: 'pickup'},
      {id: 'tr3', kind: 'oncoming', t: 0.56, lateralOffset: -2.15, speed: 8.0, color: 0xb94a36, cargoColor: 0x5c4732, modelType: 'truck'},
      {id: 'tr4', kind: 'oncoming', t: 0.76, lateralOffset: -2.2, speed: 8.5, color: 0xd9d2c5, cargoColor: 0x6f5a3e, modelType: 'sedan'},
      {id: 'tr5', kind: 'parked', t: 0.84, lateralOffset: -2.55, speed: 0, color: 0xc29e4c, cargoColor: 0x5c4732, modelType: 'truck'},
      {id: 'tr6', kind: 'oncoming', t: 0.96, lateralOffset: -2.1, speed: 7.5, color: 0xe8e2d8, cargoColor: 0x7c6244, modelType: 'pickup'},
    ],
  },
  fariyat: {
    id: 'fariyat',
    name: 'طريق الفرعيات الجبلي',
    shortName: 'الفرعيات',
    description: 'طريق فرعي ضيق ووعر بين الشعاب والحجارة، يحتاج عزم 4L وقيادة متزنة فوق الطعجات والمطبات.',
    displayDistanceKm: 7.4,
    startCoords: '13.289410, 44.418205',
    worldLengthHint: 1220,
    roadWidth: 7.8,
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
      {id: 'fp2', name: 'شعب الحجارة', t: 0.44, hint: 'طريق ضيق وطعجات حجرية'},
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
      {id: 'ft1', kind: 'oncoming', t: 0.28, lateralOffset: -2.0, speed: 7.5, color: 0xebe3d5, cargoColor: 0x6b533b, modelType: 'pickup'},
      {id: 'ft2', kind: 'parked', t: 0.46, lateralOffset: 2.35, speed: 0, color: 0x7c8a72, cargoColor: 0x5c4732, modelType: 'pickup'},
      {id: 'ft3', kind: 'oncoming', t: 0.67, lateralOffset: -1.95, speed: 7.0, color: 0xc29e4c, cargoColor: 0x5c4732, modelType: 'truck'},
      {id: 'ft4', kind: 'oncoming', t: 0.88, lateralOffset: -2.0, speed: 7.5, color: 0xd9d2c5, cargoColor: 0x7c6244, modelType: 'pickup'},
    ],
  },
};

export const ROUTE_ORDER: RouteId[] = ['qabaytah', 'fariyat'];

export interface RoadSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  t: number;
  slope: number; // sin(angle) صعود موجب / نزول سالب
  surface: RoadSurface;
}

/**
 * كلاس مساعد لإدارة المنحنى الهندسي للطريق واستعلامات الارتفاع والمطبات بكفاءة عالية
 */
export class RoutePath {
  public readonly spec: RouteSpec;
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly totalLength: number;
  public readonly sampleCount = 420;
  public readonly samples: RoadSample[] = [];
  public readonly minimap: MinimapData;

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
      const slope = tangent.y;
      const surface = this.getSurfaceAt(t);
      this.samples.push({position, tangent, right, t, slope, surface});
    }

    this.minimap = this.buildMinimapData();
  }

  public getSurfaceAt(t: number): RoadSurface {
    for (const seg of this.spec.surfaceSegments) {
      if (t >= seg.from && t <= seg.to) return seg.surface;
    }
    return 'gravel';
  }

  /**
   * أخذ عينة مستوفاة من الطريق عند قيمة t (0..1) بدون تخصيص ذاكرة جديد عند تمرير target
   */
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

  /**
   * حساب ارتفاع المطب / الحفرة / خشونة الطريق عند إحداثي (s, lateral)
   */
  public getHazardOffsetAt(
    sMeters: number,
    lateralOffset: number,
  ): {dy: number; activeHazard: RoadHazard | null; roughness: number} {
    const t = Math.max(0, Math.min(1, sMeters / this.totalLength));
    const surface = this.getSurfaceAt(t);
    let roughness = surface === 'asphalt' ? 0.015 : surface === 'worn_asphalt' ? 0.035 : surface === 'gravel' ? 0.065 : 0.085;
    let dy = 0;
    let activeHazard: RoadHazard | null = null;

    // تموّجات طبيعية صغيرة للأسفلت المتهالك والتراب
    if (surface !== 'asphalt') {
      const wave =
        Math.sin(sMeters * 0.48 + lateralOffset * 0.7) * 0.02 +
        Math.cos(sMeters * 1.15 - lateralOffset * 1.3) * 0.012;
      dy += wave * (surface === 'dirt' ? 1.5 : 1.0);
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
        roughness += 0.08;
      }
      activeHazard = h;
    }

    return {dy, activeHazard, roughness};
  }

  /**
   * توليد بيانات الخريطة المصغرة (SVG) مطبّعة بين 0..100
   */
  private buildMinimapData(): MinimapData {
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
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const pad = 10;
    const scale = (100 - pad * 2) / span;
    const offsetX = pad + ((100 - pad * 2) - (maxX - minX) * scale) / 2;
    const offsetY = pad + ((100 - pad * 2) - (maxZ - minZ) * scale) / 2;

    const project = (x: number, z: number) => ({
      x: offsetX + (x - minX) * scale,
      y: offsetY + (z - minZ) * scale,
    });

    const points = [];
    for (let i = 0; i <= this.sampleCount; i += 6) {
      const p = this.samples[i].position;
      points.push(project(p.x, p.z));
    }

    const checkpoints = this.spec.checkpoints.map((cp) => {
      const p = this.curve.getPointAt(cp.t);
      const pr = project(p.x, p.z);
      return {name: cp.name, x: pr.x, y: pr.y, t: cp.t};
    });

    return {points, checkpoints};
  }

  public projectWorldToMinimap(pos: THREE.Vector3): {x: number; y: number} {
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
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const pad = 10;
    const scale = (100 - pad * 2) / span;
    const offsetX = pad + ((100 - pad * 2) - (maxX - minX) * scale) / 2;
    const offsetY = pad + ((100 - pad * 2) - (maxZ - minZ) * scale) / 2;
    return {
      x: offsetX + (pos.x - minX) * scale,
      y: offsetY + (pos.z - minZ) * scale,
    };
  }
}
