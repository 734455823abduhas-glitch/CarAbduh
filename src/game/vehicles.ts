/**
 * مواصفات السيارات اليمنية وبناء النماذج ثلاثية الأبعاد المركّبة (متعددة الأجزاء)
 * كل سيارة مبنية كـ THREE.Group مع هيكل تعليق منفصل وعجلات قابلة للدوران والتوجيه.
 */

import * as THREE from 'three';
import type {VehicleId, VehicleSpec} from './types';

export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  hilux_double: {
    id: 'hilux_double',
    name: 'هايلوكس غمارتين',
    subtitle: 'سرعة عالية وثبات متوازن على الأسفلت والتراب',
    maxSpeedKmh: 122,
    acceleration: 15.5,
    torqueRating: 0.78,
    stabilityRating: 0.84,
    statSpeed: 88,
    statStability: 80,
    statClimb: 74,
    suspensionStiffness: 34,
    suspensionDamping: 6.2,
    rideHeight: 0.52,
    bodyRollFactor: 0.85,
    brakeForce: 26,
    halfLength: 2.38,
    halfWidth: 0.96,
    enginePitchBase: 1.0,
    bodyColor: 0xf2eee6,
    stripeColor: 0xb83828,
    wheelCount: 4,
    durability: 1.0,
  },
  hilux_single: {
    id: 'hilux_single',
    name: 'هايلوكس غمارة',
    subtitle: 'خفة ورشاقة ممتازة للتسلق والمنعطفات الضيقة',
    maxSpeedKmh: 118,
    acceleration: 17.2,
    torqueRating: 0.84,
    stabilityRating: 0.78,
    statSpeed: 82,
    statStability: 72,
    statClimb: 85,
    suspensionStiffness: 36,
    suspensionDamping: 6.0,
    rideHeight: 0.54,
    bodyRollFactor: 0.92,
    brakeForce: 25,
    halfLength: 2.24,
    halfWidth: 0.93,
    enginePitchBase: 1.08,
    bodyColor: 0xdcc7a1,
    stripeColor: 0x8f5629,
    wheelCount: 4,
    durability: 0.95,
  },
  shas: {
    id: 'shas',
    name: 'شاص',
    subtitle: 'عزم مرتفع وثبات قوي في العقبات والطرق الوعرة',
    maxSpeedKmh: 106,
    acceleration: 14.5,
    torqueRating: 0.98,
    stabilityRating: 0.91,
    statSpeed: 72,
    statStability: 90,
    statClimb: 98,
    suspensionStiffness: 42,
    suspensionDamping: 7.4,
    rideHeight: 0.62,
    bodyRollFactor: 0.68,
    brakeForce: 28,
    halfLength: 2.48,
    halfWidth: 1.02,
    enginePitchBase: 0.84,
    bodyColor: 0xc2aa82,
    stripeColor: 0x3b3328,
    wheelCount: 4,
    durability: 1.35,
  },
  prado: {
    id: 'prado',
    name: 'صالون / برادو',
    subtitle: 'راحة وتعليق مرن مع ثبات عالٍ في المنحدرات',
    maxSpeedKmh: 126,
    acceleration: 16.0,
    torqueRating: 0.88,
    stabilityRating: 0.94,
    statSpeed: 90,
    statStability: 94,
    statClimb: 84,
    suspensionStiffness: 31,
    suspensionDamping: 6.6,
    rideHeight: 0.58,
    bodyRollFactor: 0.72,
    brakeForce: 29,
    halfLength: 2.42,
    halfWidth: 1.02,
    enginePitchBase: 0.9,
    bodyColor: 0x3d4f49,
    stripeColor: 0xbfa57a,
    wheelCount: 4,
    durability: 1.2,
  },
  dabab: {
    id: 'dabab',
    name: 'دباب',
    subtitle: 'مرونة عالية في المسارات الضيقة وحجم خفيف',
    maxSpeedKmh: 84,
    acceleration: 13.8,
    torqueRating: 0.68,
    stabilityRating: 0.62,
    statSpeed: 58,
    statStability: 58,
    statClimb: 66,
    suspensionStiffness: 29,
    suspensionDamping: 5.1,
    rideHeight: 0.42,
    bodyRollFactor: 1.22,
    brakeForce: 22,
    halfLength: 1.8,
    halfWidth: 0.82,
    enginePitchBase: 1.48,
    bodyColor: 0x2a7a78,
    stripeColor: 0xe6a83a,
    wheelCount: 3,
    durability: 0.72,
  },
};

export const VEHICLE_ORDER: VehicleId[] = [
  'hilux_double',
  'hilux_single',
  'shas',
  'prado',
  'dabab',
];

export interface WheelRig {
  /** مجموعة التوجيه (للعجلات الأمامية) */
  steerPivot: THREE.Group;
  /** مجموعة الدوران (تدور حول المحور X) */
  spinPivot: THREE.Group;
  /** موقع التثبيت الافتراضي */
  basePos: THREE.Vector3;
  isFront: boolean;
  isLeft: boolean;
  radius: number;
}

export interface VehicleRig {
  root: THREE.Group;
  /** الهيكل المعلّق الذي يهتز ويميل أثناء القيادة */
  bodyGroup: THREE.Group;
  /** العجلات مع حركة ارتداد منفصلة */
  wheels: WheelRig[];
  /** مصابيح الفرامل الخلفية لإضاءتها عند الكبح */
  brakeLightsMat: THREE.MeshStandardMaterial;
  /** موضع كاميرا غطاء المحرك / داخلية */
  hoodCamLocal: THREE.Vector3;
  /** موضع خروج الغبار خلف الإطارات */
  exhaustLocal: THREE.Vector3;
  /** ظل التلامس الأرضي */
  contactShadow: THREE.Mesh;
}

function createWheelMesh(radius: number, width: number): THREE.Group {
  const g = new THREE.Group();

  // الإطار المطاطي
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e1e1e,
    roughness: 0.9,
    metalness: 0.05,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  g.add(tire);

  // الجنط المعدني
  const rimGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.03, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xc9c6bf,
    roughness: 0.32,
    metalness: 0.85,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(rim);

  // أضلاع الجنط لتوضيح الدوران
  const spokeGeo = new THREE.BoxGeometry(width + 0.05, radius * 0.95, 0.07);
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x55524c,
    roughness: 0.45,
    metalness: 0.7,
  });
  const spoke1 = new THREE.Mesh(spokeGeo, spokeMat);
  const spoke2 = new THREE.Mesh(spokeGeo, spokeMat);
  spoke2.rotation.x = Math.PI / 2;
  g.add(spoke1, spoke2);

  // محور مركزي
  const hubGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.08, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, spokeMat);
  g.add(hub);

  return g;
}

/**
 * بناء سيارة مركبة ثلاثية الأبعاد بحسب النوع المختار
 * اتجاه السيارة: الأمام نحو -Z، الأعلى +Y، اليمين +X
 */
export function buildVehicleModel(
  spec: VehicleSpec,
  contactShadowTexture: THREE.Texture,
): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // مواد مشتركة ومتنوعة الخشونة والمعدنية
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    roughness: 0.36,
    metalness: 0.22,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: spec.stripeColor,
    roughness: 0.45,
    metalness: 0.15,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262523,
    roughness: 0.55,
    metalness: 0.65,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9d6ce,
    roughness: 0.2,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d2b36,
    roughness: 0.12,
    metalness: 0.35,
    clearcoat: 1.0,
    opacity: 0.88,
    transparent: true,
  });
  const bedFloorMat = new THREE.MeshStandardMaterial({
    color: 0x2d2926,
    roughness: 0.88,
    metalness: 0.1,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.1,
  });
  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0x991f1a,
    emissive: 0x800808,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c5330,
    roughness: 0.85,
    metalness: 0.02,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    bodyGroup.add(mesh);
    return mesh;
  };

  const wRadius = spec.id === 'shas' ? 0.44 : spec.id === 'dabab' ? 0.29 : 0.39;
  const wWidth = spec.id === 'shas' ? 0.3 : spec.id === 'dabab' ? 0.2 : 0.26;
  const bodyBaseY = wRadius + 0.14;

  const wheels: WheelRig[] = [];
  const createWheelRig = (x: number, z: number, isFront: boolean, isLeft: boolean) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, wRadius, z);
    const spinPivot = new THREE.Group();
    const mesh = createWheelMesh(wRadius, wWidth);
    spinPivot.add(mesh);
    steerPivot.add(spinPivot);
    root.add(steerPivot);
    wheels.push({
      steerPivot,
      spinPivot,
      basePos: new THREE.Vector3(x, wRadius, z),
      isFront,
      isLeft,
      radius: wRadius,
    });
  };

  let hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.05, -0.55);
  let exhaustLocal = new THREE.Vector3(0.45, 0.25, spec.halfLength);

  if (spec.id === 'hilux_double' || spec.id === 'hilux_single') {
    const isDouble = spec.id === 'hilux_double';
    const len = isDouble ? 4.75 : 4.45;
    const width = 1.78;
    const cabLen = isDouble ? 1.92 : 1.18;
    const cabZ = isDouble ? -0.32 : -0.62;
    const bedLen = isDouble ? 1.56 : 1.98;
    const bedZ = cabZ + cabLen / 2 + bedLen / 2 + 0.04;

    // الشاصي السفلي
    addBox(width * 0.86, 0.24, len * 0.92, 0, bodyBaseY - 0.02, 0, darkMetalMat);
    // البودي السفلي (المقدمة + الجوانب)
    addBox(width, 0.56, len, 0, bodyBaseY + 0.34, 0, paintMat);
    // خط جانبي مميز بأسلوب سيارات الهايلوكس
    addBox(width + 0.02, 0.14, len * 0.86, 0, bodyBaseY + 0.32, 0.12, stripeMat, false);
    // غطاء المحرك الأمامي المائل قليلاً
    const hood = addBox(width - 0.08, 0.16, 1.15, 0, bodyBaseY + 0.66, -len / 2 + 0.62, paintMat);
    hood.rotation.x = 0.07;

    // الكابينة
    addBox(width - 0.12, 0.68, cabLen, 0, bodyBaseY + 0.94, cabZ, paintMat);
    // الزجاج الأمامي
    const ws = addBox(width - 0.24, 0.56, 0.08, 0, bodyBaseY + 0.95, cabZ - cabLen / 2 + 0.02, glassMat, false);
    ws.rotation.x = 0.28;
    // زجاج جانبي
    addBox(width - 0.08, 0.42, cabLen * 0.78, 0, bodyBaseY + 0.96, cabZ + 0.05, glassMat, false);
    // سقف
    addBox(width - 0.2, 0.08, cabLen - 0.14, 0, bodyBaseY + 1.3, cabZ + 0.05, paintMat);

    // حوض الصندوق الخلفي
    addBox(width - 0.22, 0.1, bedLen - 0.1, 0, bodyBaseY + 0.6, bedZ, bedFloorMat, false);
    // قضبان حماية الحوض (Roll Bar)
    addBox(0.08, 0.62, 0.08, -width / 2 + 0.16, bodyBaseY + 0.92, bedZ - bedLen / 2 + 0.12, chromeMat);
    addBox(0.08, 0.62, 0.08, width / 2 - 0.16, bodyBaseY + 0.92, bedZ - bedLen / 2 + 0.12, chromeMat);
    addBox(width - 0.28, 0.08, 0.08, 0, bodyBaseY + 1.24, bedZ - bedLen / 2 + 0.12, chromeMat);

    // الصدام الأمامي والخلفي
    addBox(width + 0.06, 0.24, 0.24, 0, bodyBaseY + 0.18, -len / 2 - 0.06, chromeMat);
    addBox(width + 0.06, 0.2, 0.2, 0, bodyBaseY + 0.16, len / 2 + 0.06, chromeMat);
    // الشبك الأمامي
    addBox(width * 0.56, 0.28, 0.08, 0, bodyBaseY + 0.42, -len / 2 - 0.01, darkMetalMat, false);
    // المصابيح الأمامية
    addBox(0.32, 0.18, 0.08, -width * 0.37, bodyBaseY + 0.44, -len / 2 - 0.01, headlightMat, false);
    addBox(0.32, 0.18, 0.08, width * 0.37, bodyBaseY + 0.44, -len / 2 - 0.01, headlightMat, false);
    // مصابيح الفرامل الخلفية
    addBox(0.18, 0.28, 0.08, -width * 0.42, bodyBaseY + 0.42, len / 2 + 0.01, brakeLightsMat, false);
    addBox(0.18, 0.28, 0.08, width * 0.42, bodyBaseY + 0.42, len / 2 + 0.01, brakeLightsMat, false);
    // المرايا الجانبية
    addBox(0.18, 0.14, 0.12, -width / 2 - 0.08, bodyBaseY + 0.84, cabZ - cabLen / 2 + 0.32, darkMetalMat, false);
    addBox(0.18, 0.14, 0.12, width / 2 + 0.08, bodyBaseY + 0.84, cabZ - cabLen / 2 + 0.32, darkMetalMat, false);

    // العجلات الأربع
    const trackX = width / 2 - 0.04;
    createWheelRig(-trackX, -1.48, true, true);
    createWheelRig(trackX, -1.48, true, false);
    createWheelRig(-trackX, 1.44, false, true);
    createWheelRig(trackX, 1.44, false, false);

    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.15, cabZ - cabLen / 2 + 0.28);
    exhaustLocal = new THREE.Vector3(0.58, 0.32, len / 2);
  } else if (spec.id === 'shas') {
    // شاص لاندكروزر 70 — تصميم صندوقي مهيب مع حوض خشبي وسنوركل
    const len = 4.92;
    const width = 1.9;
    const cabZ = -0.68;
    const cabLen = 1.24;
    const bedZ = 1.18;
    const bedLen = 2.25;

    // شاصي فولاذي عريض
    addBox(width * 0.84, 0.28, len * 0.94, 0, bodyBaseY - 0.04, 0, darkMetalMat);
    // هيكل رئيسي عالٍ
    addBox(width, 0.62, len, 0, bodyBaseY + 0.38, 0, paintMat);
    // غطاء محرك مستقيم وكلاسيكي
    addBox(width - 0.22, 0.22, 1.28, 0, bodyBaseY + 0.78, -len / 2 + 0.68, paintMat);
    // رفارف جانبية سوداء بارزة
    addBox(width + 0.12, 0.14, 1.0, 0, bodyBaseY + 0.28, -1.5, darkMetalMat, false);
    addBox(width + 0.12, 0.14, 1.0, 0, bodyBaseY + 0.28, 1.48, darkMetalMat, false);

    // الكابينة الصندوقية
    addBox(width - 0.14, 0.8, cabLen, 0, bodyBaseY + 1.06, cabZ, paintMat);
    addBox(width - 0.28, 0.56, 0.08, 0, bodyBaseY + 1.08, cabZ - cabLen / 2 - 0.01, glassMat, false);
    addBox(width - 0.1, 0.48, cabLen * 0.74, 0, bodyBaseY + 1.08, cabZ + 0.04, glassMat, false);
    // سقف أبيض/كريمي كلاسيكي للشاص
    addBox(width - 0.1, 0.1, cabLen + 0.04, 0, bodyBaseY + 1.5, cabZ, new THREE.MeshStandardMaterial({color: 0xf2ece0, roughness: 0.45, metalness: 0.12}));

    // سنوركل هواء جانبي
    addBox(0.11, 0.86, 0.11, width / 2 - 0.01, bodyBaseY + 1.15, cabZ - cabLen / 2 + 0.15, darkMetalMat, false);
    addBox(0.14, 0.1, 0.18, width / 2 - 0.01, bodyBaseY + 1.58, cabZ - cabLen / 2 + 0.15, darkMetalMat, false);

    // أرضية وحواجز الحوض الخشبي
    addBox(width - 0.2, 0.12, bedLen - 0.08, 0, bodyBaseY + 0.68, bedZ, bedFloorMat, false);
    addBox(0.1, 0.42, bedLen, -width / 2 + 0.08, bodyBaseY + 0.9, bedZ, woodMat);
    addBox(0.1, 0.42, bedLen, width / 2 - 0.08, bodyBaseY + 0.9, bedZ, woodMat);
    addBox(width - 0.12, 0.42, 0.1, 0, bodyBaseY + 0.9, bedZ - bedLen / 2 + 0.06, woodMat);
    // حمولة خفيفة (جالون/صندوق معدات)
    addBox(0.75, 0.36, 0.65, -0.32, bodyBaseY + 0.92, bedZ - 0.4, new THREE.MeshStandardMaterial({color: 0x5c6855, roughness: 0.78, metalness: 0.1}));
    addBox(0.42, 0.3, 0.4, 0.42, bodyBaseY + 0.88, bedZ - 0.45, new THREE.MeshStandardMaterial({color: 0x993326, roughness: 0.55, metalness: 0.25}));

    // صدام حديدي قوي مع دعامة أمامية (Bull bar)
    addBox(width + 0.14, 0.26, 0.28, 0, bodyBaseY + 0.22, -len / 2 - 0.1, darkMetalMat);
    addBox(width * 0.72, 0.36, 0.08, 0, bodyBaseY + 0.56, -len / 2 - 0.18, darkMetalMat);
    addBox(width + 0.06, 0.22, 0.2, 0, bodyBaseY + 0.2, len / 2 + 0.06, darkMetalMat);

    // شبك ومصابيح دائرية كلاسيكية
    addBox(width * 0.56, 0.34, 0.08, 0, bodyBaseY + 0.48, -len / 2 - 0.01, darkMetalMat, false);
    const hlGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12);
    hlGeo.rotateX(Math.PI / 2);
    const hlL = new THREE.Mesh(hlGeo, headlightMat);
    hlL.position.set(-width * 0.36, bodyBaseY + 0.48, -len / 2 - 0.01);
    const hlR = hlL.clone();
    hlR.position.x = width * 0.36;
    bodyGroup.add(hlL, hlR);

    addBox(0.2, 0.26, 0.08, -width * 0.42, bodyBaseY + 0.46, len / 2 + 0.01, brakeLightsMat, false);
    addBox(0.2, 0.26, 0.08, width * 0.42, bodyBaseY + 0.46, len / 2 + 0.01, brakeLightsMat, false);

    // إطار احتياطي معلق على جانب الحوض الخلفي
    const spare = createWheelMesh(wRadius * 0.9, wWidth * 0.9);
    spare.position.set(0, bodyBaseY + 1.05, bedZ - bedLen / 2 + 0.18);
    spare.rotation.y = Math.PI / 2;
    bodyGroup.add(spare);

    const trackX = width / 2 - 0.02;
    createWheelRig(-trackX, -1.56, true, true);
    createWheelRig(trackX, -1.56, true, false);
    createWheelRig(-trackX, 1.54, false, true);
    createWheelRig(trackX, 1.54, false, false);

    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.32, cabZ - cabLen / 2 + 0.25);
    exhaustLocal = new THREE.Vector3(0.65, 0.38, len / 2);
  } else if (spec.id === 'prado') {
    // صالون / برادو عائلي فخم للطرق الجبلية
    const len = 4.82;
    const width = 1.92;

    addBox(width * 0.88, 0.24, len * 0.92, 0, bodyBaseY - 0.02, 0, darkMetalMat);
    // البودي السفلي
    addBox(width, 0.62, len, 0, bodyBaseY + 0.36, 0, paintMat);
    // حزام ذهبي/رملي
    addBox(width + 0.02, 0.16, len * 0.86, 0, bodyBaseY + 0.32, 0.08, stripeMat, false);
    // الكابينة الطويلة المغلقة
    addBox(width - 0.14, 0.78, 3.25, 0, bodyBaseY + 1.02, 0.62, paintMat);
    // الزجاج الأمامي والجانبي والخلفي
    const ws = addBox(width - 0.28, 0.56, 0.08, 0, bodyBaseY + 1.02, -0.98, glassMat, false);
    ws.rotation.x = 0.24;
    addBox(width - 0.1, 0.48, 2.86, 0, bodyBaseY + 1.04, 0.62, glassMat, false);
    addBox(width - 0.3, 0.48, 0.08, 0, bodyBaseY + 1.04, 2.24, glassMat, false);
    // السقف + شبك علوي للأمتعة
    addBox(width - 0.2, 0.08, 3.1, 0, bodyBaseY + 1.44, 0.62, paintMat);
    addBox(width - 0.46, 0.06, 2.1, 0, bodyBaseY + 1.54, 0.72, darkMetalMat);
    addBox(0.06, 0.12, 2.1, -width / 2 + 0.24, bodyBaseY + 1.5, 0.72, darkMetalMat);
    addBox(0.06, 0.12, 2.1, width / 2 - 0.24, bodyBaseY + 1.5, 0.72, darkMetalMat);

    // صدامات كروم ومصابيح
    addBox(width + 0.06, 0.24, 0.26, 0, bodyBaseY + 0.2, -len / 2 - 0.05, chromeMat);
    addBox(width + 0.06, 0.22, 0.22, 0, bodyBaseY + 0.18, len / 2 + 0.05, darkMetalMat);
    addBox(width * 0.54, 0.32, 0.08, 0, bodyBaseY + 0.46, -len / 2 - 0.01, chromeMat, false);
    addBox(0.36, 0.2, 0.08, -width * 0.36, bodyBaseY + 0.48, -len / 2 - 0.01, headlightMat, false);
    addBox(0.36, 0.2, 0.08, width * 0.36, bodyBaseY + 0.48, -len / 2 - 0.01, headlightMat, false);
    addBox(0.22, 0.34, 0.08, -width * 0.43, bodyBaseY + 0.48, len / 2 + 0.01, brakeLightsMat, false);
    addBox(0.22, 0.34, 0.08, width * 0.43, bodyBaseY + 0.48, len / 2 + 0.01, brakeLightsMat, false);

    // إطار احتياطي على الباب الخلفي
    const spare = createWheelMesh(wRadius * 0.92, 0.22);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0.22, bodyBaseY + 0.78, len / 2 + 0.12);
    bodyGroup.add(spare);

    const trackX = width / 2 - 0.03;
    createWheelRig(-trackX, -1.5, true, true);
    createWheelRig(trackX, -1.5, true, false);
    createWheelRig(-trackX, 1.48, false, true);
    createWheelRig(trackX, 1.48, false, false);

    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.24, -0.78);
    exhaustLocal = new THREE.Vector3(0.62, 0.3, len / 2);
  } else {
    // الدباب اليمني (3 عجلات، حجم صغير، سقف ومقعد أمامي وصندوق خلفي خفيف)
    const len = 3.52;
    const width = 1.48;

    addBox(width * 0.78, 0.2, len * 0.88, 0, bodyBaseY - 0.04, 0, darkMetalMat);
    // الكابينة الأمامية المدورة المميزة
    addBox(width - 0.16, 0.62, 1.2, 0, bodyBaseY + 0.36, -0.82, paintMat);
    addBox(width - 0.2, 0.62, 1.05, 0, bodyBaseY + 0.92, -0.75, paintMat);
    // شريط أصفر مميز للدباب
    addBox(width - 0.14, 0.14, 1.22, 0, bodyBaseY + 0.44, -0.82, stripeMat, false);
    // الزجاج الأمامي
    addBox(width - 0.32, 0.48, 0.08, 0, bodyBaseY + 0.95, -1.28, glassMat, false);
    // سقف
    addBox(width - 0.12, 0.09, 1.22, 0, bodyBaseY + 1.26, -0.72, stripeMat);

    // الصندوق الخلفي الصغير مع غطاء قماشي/مظلة خفيفة
    addBox(width, 0.46, 1.92, 0, bodyBaseY + 0.3, 0.74, paintMat);
    addBox(width - 0.14, 0.1, 1.78, 0, bodyBaseY + 0.48, 0.74, bedFloorMat, false);
    // أعمدة ومظلة خلفية
    addBox(0.06, 0.76, 0.06, -width / 2 + 0.08, bodyBaseY + 0.86, 1.62, darkMetalMat);
    addBox(0.06, 0.76, 0.06, width / 2 - 0.08, bodyBaseY + 0.86, 1.62, darkMetalMat);
    addBox(width - 0.08, 0.08, 1.88, 0, bodyBaseY + 1.24, 0.74, new THREE.MeshStandardMaterial({color: 0xe8dcc4, roughness: 0.85, metalness: 0.02}));

    // مصباح أمامي وحيد وسط الدباب
    addBox(0.32, 0.18, 0.08, 0, bodyBaseY + 0.36, -1.44, headlightMat, false);
    // مصابيح خلفية
    addBox(0.18, 0.18, 0.08, -width * 0.38, bodyBaseY + 0.34, 1.72, brakeLightsMat, false);
    addBox(0.18, 0.18, 0.08, width * 0.38, bodyBaseY + 0.34, 1.72, brakeLightsMat, false);

    // 3 عجلات: واحدة في الأمام بالمنتصف، واثنتان في الخلف
    createWheelRig(0, -1.24, true, false);
    createWheelRig(-width / 2 + 0.06, 1.12, false, true);
    createWheelRig(width / 2 - 0.06, 1.12, false, false);

    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.05, -0.92);
    exhaustLocal = new THREE.Vector3(0.38, 0.24, 1.72);
  }

  // ظل التلامس الأرضي الناعم أسفل السيارة
  const shadowGeo = new THREE.PlaneGeometry(spec.halfWidth * 2.75, spec.halfLength * 2.45);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  return {
    root,
    bodyGroup,
    wheels,
    brakeLightsMat,
    hoodCamLocal,
    exhaustLocal,
    contactShadow,
  };
}

/**
 * بناء سيارة حركة مرور مبسطة لكنها مركبة (محمّلة في الاتجاه المعاكس أو متوقفة)
 */
export function buildTrafficVehicle(
  modelType: 'pickup' | 'truck' | 'sedan',
  bodyColor: number,
  cargoColor: number,
  contactShadowTexture: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.45,
    metalness: 0.2,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x262320,
    roughness: 0.7,
    metalness: 0.4,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x1e2a34,
    roughness: 0.2,
    metalness: 0.4,
  });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: cargoColor,
    roughness: 0.9,
    metalness: 0.05,
  });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xffeec2,
    emissive: 0xffdc92,
    emissiveIntensity: 0.5,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xb4241e,
    emissive: 0x700c08,
    emissiveIntensity: 0.4,
  });

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  if (modelType === 'truck') {
    // شاحنة نقل جبلية محمّلة
    addBox(2.2, 0.7, 5.8, 0, 0.95, 0, dark);
    addBox(2.2, 1.55, 1.7, 0, 1.68, -2.0, paint);
    addBox(1.9, 0.65, 0.08, 0, 1.9, -2.86, glass);
    addBox(2.24, 1.15, 3.85, 0, 1.62, 0.95, cargoMat);
    addBox(2.0, 0.55, 3.4, 0, 2.38, 0.95, new THREE.MeshStandardMaterial({color: cargoColor === 0x5c4732 ? 0xa38760 : 0x7e6d57, roughness: 0.92, metalness: 0.02}));
    addBox(0.32, 0.2, 0.08, -0.78, 1.15, -2.92, lightMat);
    addBox(0.32, 0.2, 0.08, 0.78, 1.15, -2.92, lightMat);
    addBox(0.26, 0.22, 0.08, -0.82, 1.1, 2.92, tailMat);
    addBox(0.26, 0.22, 0.08, 0.82, 1.1, 2.92, tailMat);
    const wheelsPos: Array<[number, number]> = [
      [-1.08, -1.9],
      [1.08, -1.9],
      [-1.08, 1.6],
      [1.08, 1.6],
    ];
    for (const [wx, wz] of wheelsPos) {
      const w = createWheelMesh(0.48, 0.34);
      w.position.set(wx, 0.48, wz);
      g.add(w);
    }
  } else if (modelType === 'pickup') {
    addBox(1.82, 0.58, 4.6, 0, 0.82, 0, paint);
    addBox(1.66, 0.68, 1.45, 0, 1.42, -0.62, paint);
    addBox(1.48, 0.48, 0.08, 0, 1.44, -1.35, glass);
    // حمولة أكياس/خشب على الصندوق
    addBox(1.58, 0.52, 1.65, 0, 1.32, 1.2, cargoMat);
    addBox(0.28, 0.16, 0.08, -0.68, 0.86, -2.32, lightMat);
    addBox(0.28, 0.16, 0.08, 0.68, 0.86, -2.32, lightMat);
    addBox(0.22, 0.22, 0.08, -0.7, 0.84, 2.32, tailMat);
    addBox(0.22, 0.22, 0.08, 0.7, 0.84, 2.32, tailMat);
    const wheelsPos: Array<[number, number]> = [
      [-0.86, -1.42],
      [0.86, -1.42],
      [-0.86, 1.38],
      [0.86, 1.38],
    ];
    for (const [wx, wz] of wheelsPos) {
      const w = createWheelMesh(0.38, 0.26);
      w.position.set(wx, 0.38, wz);
      g.add(w);
    }
  } else {
    addBox(1.76, 0.52, 4.2, 0, 0.72, 0, paint);
    addBox(1.58, 0.58, 2.1, 0, 1.25, 0.18, paint);
    addBox(1.42, 0.42, 0.08, 0, 1.26, -0.88, glass);
    addBox(0.28, 0.16, 0.08, -0.64, 0.76, -2.12, lightMat);
    addBox(0.28, 0.16, 0.08, 0.64, 0.76, -2.12, lightMat);
    addBox(0.22, 0.18, 0.08, -0.66, 0.76, 2.12, tailMat);
    addBox(0.22, 0.18, 0.08, 0.66, 0.76, 2.12, tailMat);
    const wheelsPos: Array<[number, number]> = [
      [-0.84, -1.3],
      [0.84, -1.3],
      [-0.84, 1.28],
      [0.84, 1.28],
    ];
    for (const [wx, wz] of wheelsPos) {
      const w = createWheelMesh(0.34, 0.24);
      w.position.set(wx, 0.34, wz);
      g.add(w);
    }
  }

  const shadowGeo = new THREE.PlaneGeometry(modelType === 'truck' ? 2.8 : 2.3, modelType === 'truck' ? 6.4 : 5.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: contactShadowTexture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  shadow.position.y = 0.04;
  g.add(shadow);

  return g;
}
