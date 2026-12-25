/**
 * نماذج ثلاثية الأبعاد مفصّلة للسيارات اليمنية باستخدام ExtrudeGeometry و LatheGeometry
 * وخامات PBR لامعة (MeshPhysicalMaterial)، مع أنوار أمامية SpotLight، وأضواء فرامل ورجوع وإشارات،
 * وغمارة داخلية حقيقية تضم دركسون ثلاثي الأبعاد يتحرك مع التوجيه وطبلون مضاء.
 */

import * as THREE from 'three';
import type {VehicleId, VehicleSpec} from './types';

export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  shas: {
    id: 'shas',
    name: 'شاص (لاندكروزر 79)',
    subtitle: 'عزم دبل جبار، شاصي حديدي، ومقدمة كلاسيكية للطرق الوعرة',
    fuelLabel: 'بنزين',
    fuelEfficiency: 0.78,
    maxSpeedKmh: 120,
    acceleration: 15.8,
    torqueRating: 0.99,
    stabilityRating: 0.92,
    statSpeed: 76,
    statStability: 90,
    statClimb: 98,
    suspensionStiffness: 42,
    suspensionDamping: 7.4,
    rideHeight: 0.64,
    bodyRollFactor: 0.66,
    brakeForce: 29,
    halfLength: 2.52,
    halfWidth: 1.03,
    enginePitchBase: 0.82,
    gearMaxKmh: {1: 24, 2: 46, 3: 72, 4: 98, 5: 120},
    bodyColor: 0xb7bdc2, // فضي ميتاليك كلاسيكي مطابق للصورة المرجعية
    stripeColor: 0x9e231c, // ستيكر أحمر داكن
    stripeAccent: 0xd9a134, // خط ذهبي/أسود تراثي
    wheelCount: 4,
    durability: 1.4,
  },
  hilux_double: {
    id: 'hilux_double',
    name: 'هايلوكس غمارتين',
    subtitle: 'انسيابية ممتازة، سرعة عالية وثبات متوازن في الأسفلت والتراب',
    fuelLabel: 'بنزين',
    fuelEfficiency: 0.94,
    maxSpeedKmh: 136,
    acceleration: 16.5,
    torqueRating: 0.8,
    stabilityRating: 0.86,
    statSpeed: 90,
    statStability: 84,
    statClimb: 76,
    suspensionStiffness: 35,
    suspensionDamping: 6.3,
    rideHeight: 0.54,
    bodyRollFactor: 0.82,
    brakeForce: 27,
    halfLength: 2.42,
    halfWidth: 0.98,
    enginePitchBase: 1.0,
    gearMaxKmh: {1: 26, 2: 52, 3: 82, 4: 112, 5: 136},
    bodyColor: 0xf4f1ea, // أبيض لؤلؤي
    stripeColor: 0xc23828,
    stripeAccent: 0xe69f38,
    wheelCount: 4,
    durability: 1.05,
  },
  hilux_single: {
    id: 'hilux_single',
    name: 'هايلوكس غمارة',
    subtitle: 'خفيفة ورشيقة للتسلق السريع والمنعطفات الشعرية الضيقة',
    fuelLabel: 'بنزين',
    fuelEfficiency: 1.04,
    maxSpeedKmh: 130,
    acceleration: 17.8,
    torqueRating: 0.86,
    stabilityRating: 0.8,
    statSpeed: 84,
    statStability: 76,
    statClimb: 86,
    suspensionStiffness: 36,
    suspensionDamping: 6.0,
    rideHeight: 0.55,
    bodyRollFactor: 0.88,
    brakeForce: 26,
    halfLength: 2.28,
    halfWidth: 0.95,
    enginePitchBase: 1.08,
    gearMaxKmh: {1: 25, 2: 50, 3: 78, 4: 106, 5: 130},
    bodyColor: 0xded0b6,
    stripeColor: 0x7f4420,
    stripeAccent: 0xcfa04c,
    wheelCount: 4,
    durability: 0.98,
  },
  prado: {
    id: 'prado',
    name: 'صالون / برادو',
    subtitle: 'تعليق مريح وثبات فائق في المنحدرات والطرق الطويلة',
    fuelLabel: 'ديزل',
    fuelEfficiency: 0.88,
    maxSpeedKmh: 138,
    acceleration: 16.2,
    torqueRating: 0.9,
    stabilityRating: 0.95,
    statSpeed: 92,
    statStability: 95,
    statClimb: 86,
    suspensionStiffness: 31,
    suspensionDamping: 6.8,
    rideHeight: 0.58,
    bodyRollFactor: 0.7,
    brakeForce: 30,
    halfLength: 2.45,
    halfWidth: 1.02,
    enginePitchBase: 0.88,
    gearMaxKmh: {1: 26, 2: 52, 3: 82, 4: 112, 5: 138},
    bodyColor: 0x394d47,
    stripeColor: 0xc2a87a,
    stripeAccent: 0x806a45,
    wheelCount: 4,
    durability: 1.25,
  },
  dabab: {
    id: 'dabab',
    name: 'دباب',
    subtitle: 'حجم خفيف جداً للمناورة في المسارات الجبلية الضيقة',
    fuelLabel: 'بنزين',
    fuelEfficiency: 1.4,
    maxSpeedKmh: 88,
    acceleration: 14.2,
    torqueRating: 0.7,
    stabilityRating: 0.64,
    statSpeed: 58,
    statStability: 60,
    statClimb: 68,
    suspensionStiffness: 29,
    suspensionDamping: 5.2,
    rideHeight: 0.42,
    bodyRollFactor: 1.18,
    brakeForce: 22,
    halfLength: 1.82,
    halfWidth: 0.82,
    enginePitchBase: 1.46,
    gearMaxKmh: {1: 18, 2: 34, 3: 54, 4: 72, 5: 88},
    bodyColor: 0x267473,
    stripeColor: 0xe6a83a,
    stripeAccent: 0xf2e4c4,
    wheelCount: 3,
    durability: 0.74,
  },
};

export const VEHICLE_ORDER: VehicleId[] = [
  'shas',
  'hilux_double',
  'hilux_single',
  'prado',
  'dabab',
];

export interface WheelRig {
  steerPivot: THREE.Group;
  spinPivot: THREE.Group;
  basePos: THREE.Vector3;
  isFront: boolean;
  isLeft: boolean;
  radius: number;
}

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  cockpitGroup: THREE.Group;
  interiorSteeringWheel: THREE.Group;
  wheels: WheelRig[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  reverseLightsMat: THREE.MeshStandardMaterial;
  headlightGlassMat: THREE.MeshStandardMaterial;
  leftSignalMat: THREE.MeshStandardMaterial;
  rightSignalMat: THREE.MeshStandardMaterial;
  headlights: THREE.SpotLight[];
  hoodCamLocal: THREE.Vector3;
  interiorCamLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  contactShadow: THREE.Mesh;
}

/**
 * إنشاء إطار وجنط واقعي باستخدام LatheGeometry (بعمق وسماكة وجوانب بارزة)
 */
function createRealisticWheel(radius: number, width: number, deepDish = false): THREE.Group {
  const g = new THREE.Group();
  const hw = width / 2;

  // مقطع عرضي للإطار المطاطي (Profile) يُدار حول محور Y ثم ندوّره ليصبح محور X
  const tirePts = [
    new THREE.Vector2(radius * 0.56, -hw * 0.86),
    new THREE.Vector2(radius * 0.88, -hw),
    new THREE.Vector2(radius * 0.99, -hw * 0.84),
    new THREE.Vector2(radius, -hw * 0.35),
    new THREE.Vector2(radius * 0.985, 0),
    new THREE.Vector2(radius, hw * 0.35),
    new THREE.Vector2(radius * 0.99, hw * 0.84),
    new THREE.Vector2(radius * 0.88, hw),
    new THREE.Vector2(radius * 0.56, hw * 0.86),
    new THREE.Vector2(radius * 0.56, -hw * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    roughness: 0.92,
    metalness: 0.04,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  g.add(tire);

  // الجنط المعدني المقعّر
  const dishDepth = deepDish ? hw * 0.42 : hw * 0.25;
  const rimPts = [
    new THREE.Vector2(radius * 0.14, -hw * 0.25),
    new THREE.Vector2(radius * 0.44, -dishDepth),
    new THREE.Vector2(radius * 0.58, hw * 0.82),
    new THREE.Vector2(radius * 0.62, hw * 0.88),
    new THREE.Vector2(radius * 0.55, hw * 0.88),
    new THREE.Vector2(radius * 0.4, hw * 0.38),
    new THREE.Vector2(radius * 0.14, hw * 0.48),
  ];
  const rimGeo = new THREE.LatheGeometry(rimPts, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd0cec8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(rim);

  // 6 أضلاع للجنط لتوضيح الدوران الواقعي
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x45433f,
    roughness: 0.35,
    metalness: 0.78,
  });
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, radius * 0.52, 0.075), spokeMat);
    const angle = (i / 6) * Math.PI * 2;
    spoke.position.set(hw * 0.46, Math.cos(angle) * radius * 0.28, Math.sin(angle) * radius * 0.28);
    spoke.rotation.x = angle;
    g.add(spoke);
  }

  // قفل الدبل (Hub Lock) في المركز
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.14, radius * 0.16, width + 0.04, 10).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({color: 0x262523, roughness: 0.45, metalness: 0.72}),
  );
  g.add(hub);

  return g;
}

/**
 * إنشاء هيكل جانبي مشطوف عبر ExtrudeGeometry لإلغاء المظهر المكعّب المسطّح
 */
function extrudeSideProfile(
  points: Array<[number, number]>,
  width: number,
  bevelSize = 0.06,
  material: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  // نرسم في الإحداثي (z = X شكل, y = Y شكل) ثم ندوّره ليصبح الطول على محور Z
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevelSize * 2,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  // تدوير الشكل بحيث يبقى -X في الأمام (-Z) و +X في الخلف (+Z)
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * توليد لوحة عدادات مضاءة داخل الغمارة (CanvasTexture)
 */
function makeDashboardClusterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151311';
  ctx.fillRect(0, 0, 256, 96);

  const drawDial = (cx: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(cx, 50, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#6c665d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, 50, r - 6, Math.PI * 0.75, Math.PI * 1.9);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    // عقرب
    ctx.beginPath();
    ctx.moveTo(cx, 50);
    ctx.lineTo(cx + 12, 34);
    ctx.strokeStyle = '#ff6b42';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };

  drawDial(68, 30, '#e8a93c');
  drawDial(188, 30, '#56c484');
  ctx.fillStyle = '#d4b472';
  ctx.fillRect(108, 32, 40, 32);
  ctx.fillStyle = '#181410';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('4x4', 128, 53);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * بناء مقصورة داخلية مع دركسون ثلاثي الأبعاد دوّار وطبلون مضاء
 */
function buildCockpitInterior(
  width: number,
  dashY: number,
  dashZ: number,
  bodyColor: number,
): {cockpitGroup: THREE.Group; steeringWheel: THREE.Group} {
  const cockpitGroup = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x221f1c,
    roughness: 0.78,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.42,
    metalness: 0.25,
  });

  // جسم الطبلون الرئيسي
  const dash = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, 0.34, 0.46), dashMat);
  dash.position.set(0, dashY, dashZ);
  cockpitGroup.add(dash);

  // قبة العدادات
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.3), dashMat);
  cowl.position.set(-0.36, dashY + 0.18, dashZ + 0.06);
  cockpitGroup.add(cowl);

  // شاشة العدادات المضاءة
  const clusterTex = makeDashboardClusterTexture();
  const cluster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.16),
    new THREE.MeshBasicMaterial({map: clusterTex}),
  );
  cluster.position.set(-0.36, dashY + 0.14, dashZ + 0.22);
  cockpitGroup.add(cluster);

  // عمودا الزجاج الأمامي (A-Pillars) لإحساس الجلوس داخل الغمارة
  const pillarGeo = new THREE.BoxGeometry(0.08, 0.72, 0.08);
  const pL = new THREE.Mesh(pillarGeo, trimMat);
  pL.position.set(-width / 2 + 0.14, dashY + 0.36, dashZ - 0.04);
  pL.rotation.x = 0.28;
  const pR = pL.clone();
  pR.position.x = width / 2 - 0.14;
  cockpitGroup.add(pL, pR);

  // مرآة الوسط العلوية
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.04), dashMat);
  mirror.position.set(0, dashY + 0.62, dashZ + 0.02);
  cockpitGroup.add(mirror);

  // الدركسون ثلاثي الأبعاد الدوّار
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.36, dashY + 0.08, dashZ + 0.34);
  steeringWheel.rotation.x = -0.35;

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.024, 10, 24),
    new THREE.MeshStandardMaterial({color: 0x161514, roughness: 0.7, metalness: 0.15}),
  );
  steeringWheel.add(rim);

  // مركز الدركسون والأضلاع
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.074, 0.06, 12).rotateX(Math.PI / 2),
    dashMat,
  );
  steeringWheel.add(hub);

  const spokeMat = new THREE.MeshStandardMaterial({color: 0x3b3833, roughness: 0.45, metalness: 0.4});
  const sLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.025), spokeMat);
  sLeft.position.set(-0.09, 0, 0);
  const sRight = sLeft.clone();
  sRight.position.x = 0.09;
  const sDown = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.025), spokeMat);
  sDown.position.set(0, -0.09, 0);
  // علامة منتصف علوية صفراء على الدركسون لتوضيح زاوية التوجيه
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.056, 0.054),
    new THREE.MeshStandardMaterial({color: 0xe8a93c, roughness: 0.4}),
  );
  marker.position.set(0, 0.19, 0);
  steeringWheel.add(sLeft, sRight, sDown, marker);

  cockpitGroup.add(steeringWheel);

  return {cockpitGroup, steeringWheel};
}

/**
 * بناء سيارة مفصّلة بـ Three.js مع أنوار SpotLight وإشارات وأضواء فرامل ورجوع
 */
export function buildVehicleModel(
  spec: VehicleSpec,
  contactShadowTexture: THREE.Texture,
  enableSpotLights = true,
): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // خامات PBR غنية بتباين خشونة ومعدنية واضح
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    roughness: 0.28,
    metalness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: spec.stripeColor,
    roughness: 0.42,
    metalness: 0.18,
  });
  const stripeAccentMat = new THREE.MeshStandardMaterial({
    color: spec.stripeAccent,
    roughness: 0.4,
    metalness: 0.2,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x201f1e,
    roughness: 0.52,
    metalness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe0ddd6,
    roughness: 0.16,
    metalness: 0.94,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x16242f,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    opacity: 0.72,
    transparent: true,
  });
  const bedFloorMat = new THREE.MeshStandardMaterial({
    color: 0x2a2623,
    roughness: 0.9,
    metalness: 0.12,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c502b,
    roughness: 0.86,
    metalness: 0.02,
  });

  // خامات الأنوار التفاعلية
  const headlightGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffe4a0,
    emissiveIntensity: 1.6,
    roughness: 0.12,
    metalness: 0.1,
  });
  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0x8f1a16,
    emissive: 0x800808,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.12,
  });
  const reverseLightsMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.18,
  });
  const leftSignalMat = new THREE.MeshStandardMaterial({
    color: 0xc27a18,
    emissive: 0xffaa1d,
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });
  const rightSignalMat = new THREE.MeshStandardMaterial({
    color: 0xc27a18,
    emissive: 0xffaa1d,
    emissiveIntensity: 0.0,
    roughness: 0.25,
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

  const wRadius = spec.id === 'shas' ? 0.45 : spec.id === 'dabab' ? 0.3 : 0.4;
  const wWidth = spec.id === 'shas' ? 0.32 : spec.id === 'dabab' ? 0.2 : 0.27;
  const bodyBaseY = wRadius + 0.16;

  const wheels: WheelRig[] = [];
  const createWheelRig = (x: number, z: number, isFront: boolean, isLeft: boolean) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, wRadius, z);
    const spinPivot = new THREE.Group();
    const mesh = createRealisticWheel(wRadius, wWidth, spec.id === 'shas');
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

  let hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.15, -0.55);
  let interiorCamLocal = new THREE.Vector3(-0.36, bodyBaseY + 1.08, -0.18);
  let exhaustLocal = new THREE.Vector3(0.55, 0.3, spec.halfLength);
  let headlightFrontZ = -spec.halfLength;
  let headlightY = bodyBaseY + 0.48;
  let headlightSpreadX = spec.halfWidth * 0.65;
  let cockpitBuilt: {cockpitGroup: THREE.Group; steeringWheel: THREE.Group};

  if (spec.id === 'shas') {
    // شاص تويوتا لاندكروزر 79: مقدمة مشطوفة، شبك بشرائح، مصابيح دائرية، دعامية، سنوركل وحوض مفصّل
    const width = 1.92;
    const len = 4.96;
    headlightFrontZ = -len / 2 - 0.04;
    headlightY = bodyBaseY + 0.56;
    headlightSpreadX = 0.68;

    // هيكل جانبي مشطوف عبر ExtrudeGeometry (مقدمة، رفرف، كبينة)
    const shasHull = extrudeSideProfile(
      [
        [-2.42, 0.0],
        [2.44, 0.0],
        [2.44, 0.68],
        [0.04, 0.68],
        [0.04, 1.56],
        [-0.95, 1.56],
        [-1.18, 0.94],
        [-2.32, 0.84],
        [-2.45, 0.58],
      ],
      width - 0.06,
      0.06,
      paintMat,
    );
    shasHull.position.set(0, bodyBaseY + 0.78, 0);
    bodyGroup.add(shasHull);

    // شاصي فولاذي ظاهر أسفل الهيكل
    addBox(width * 0.82, 0.24, len * 0.9, 0, bodyBaseY - 0.02, 0, darkMetalMat);
    // سقف فضي متجانس مع هيكل الشاص المرجعي
    addBox(width - 0.08, 0.1, 1.18, 0, bodyBaseY + 1.52, -0.52, paintMat);

    // خطوط وستيكرات جانبية تراثية (أحمر + ذهبي + أسود/أبيض) مطابقة للشاص الفضي بالصورة
    addBox(width + 0.018, 0.14, len * 0.88, 0, bodyBaseY + 0.5, 0.1, new THREE.MeshStandardMaterial({color: 0x201d1a, roughness: 0.45}), false);
    addBox(width + 0.024, 0.08, len * 0.85, 0, bodyBaseY + 0.5, 0.1, stripeMat, false);
    addBox(width + 0.028, 0.036, len * 0.82, 0, bodyBaseY + 0.42, 0.1, stripeAccentMat, false);
    addBox(width + 0.028, 0.024, len * 0.78, 0, bodyBaseY + 0.56, 0.1, new THREE.MeshStandardMaterial({color: 0xf4f2ed, roughness: 0.4}), false);

    // رفارف جانبية سوداء مقوسة بارزة
    addBox(width + 0.16, 0.18, 1.08, 0, bodyBaseY + 0.3, -1.52, darkMetalMat, false);
    addBox(width + 0.16, 0.18, 1.08, 0, bodyBaseY + 0.3, 1.48, darkMetalMat, false);

    // شبك أمامي بشرائح كروم مميزة
    addBox(width * 0.52, 0.36, 0.08, 0, bodyBaseY + 0.54, -len / 2 - 0.01, darkMetalMat, false);
    for (let r = -1; r <= 1; r++) {
      addBox(width * 0.5, 0.045, 0.09, 0, bodyBaseY + 0.54 + r * 0.1, -len / 2 - 0.02, chromeMat, false);
    }

    // مصابيح أمامية دائرية داخل إطارات كروم
    const ringGeo = new THREE.TorusGeometry(0.145, 0.022, 8, 18);
    const lensGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.08, 18).rotateX(Math.PI / 2);
    for (const sgn of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeo, chromeMat);
      ring.position.set(sgn * headlightSpreadX, headlightY, headlightFrontZ - 0.01);
      const lens = new THREE.Mesh(lensGeo, headlightGlassMat);
      lens.position.set(sgn * headlightSpreadX, headlightY, headlightFrontZ);
      bodyGroup.add(ring, lens);
    }

    // إشارات أمامية وخلفية برتقالية
    addBox(0.16, 0.12, 0.06, -headlightSpreadX - 0.14, headlightY - 0.18, headlightFrontZ + 0.02, leftSignalMat, false);
    addBox(0.16, 0.12, 0.06, headlightSpreadX + 0.14, headlightY - 0.18, headlightFrontZ + 0.02, rightSignalMat, false);
    addBox(0.14, 0.12, 0.08, -width * 0.42, bodyBaseY + 0.3, len / 2 + 0.02, leftSignalMat, false);
    addBox(0.14, 0.12, 0.08, width * 0.42, bodyBaseY + 0.3, len / 2 + 0.02, rightSignalMat, false);

    // صدام حديدي قوي + دعامية أمامية (Bull Bar)
    addBox(width + 0.18, 0.26, 0.3, 0, bodyBaseY + 0.24, -len / 2 - 0.12, darkMetalMat);
    addBox(width * 0.72, 0.42, 0.08, 0, bodyBaseY + 0.56, -len / 2 - 0.24, darkMetalMat);
    addBox(0.08, 0.56, 0.08, -width * 0.34, bodyBaseY + 0.46, -len / 2 - 0.24, darkMetalMat);
    addBox(0.08, 0.56, 0.08, width * 0.34, bodyBaseY + 0.46, -len / 2 - 0.24, darkMetalMat);
    addBox(width + 0.08, 0.22, 0.2, 0, bodyBaseY + 0.22, len / 2 + 0.06, darkMetalMat);

    // سنوركل جانبي
    addBox(0.12, 0.92, 0.12, width / 2 + 0.02, bodyBaseY + 1.18, -0.96, darkMetalMat, false);
    addBox(0.15, 0.12, 0.2, width / 2 + 0.02, bodyBaseY + 1.62, -0.96, darkMetalMat, false);

    // مرايا جانبية بارزة
    for (const sgn of [-1, 1]) {
      addBox(0.24, 0.05, 0.05, sgn * (width / 2 + 0.1), bodyBaseY + 0.96, -0.92, darkMetalMat, false);
      addBox(0.14, 0.22, 0.08, sgn * (width / 2 + 0.22), bodyBaseY + 0.96, -0.92, darkMetalMat, false);
    }

    // الزجاج الأمامي والجانبي
    const ws = addBox(width - 0.24, 0.56, 0.06, 0, bodyBaseY + 1.12, -1.08, glassMat, false);
    ws.rotation.x = 0.28;
    addBox(width - 0.04, 0.48, 0.88, 0, bodyBaseY + 1.12, -0.44, glassMat, false);

    // حوض خلفي بتفاصيل خشبية + جالون بنزين + إطار احتياطي
    addBox(width - 0.22, 0.14, 2.28, 0, bodyBaseY + 0.72, 1.24, bedFloorMat, false);
    addBox(0.1, 0.42, 2.32, -width / 2 + 0.09, bodyBaseY + 0.94, 1.24, woodMat);
    addBox(0.1, 0.42, 2.32, width / 2 - 0.09, bodyBaseY + 0.94, 1.24, woodMat);
    addBox(width - 0.12, 0.44, 0.1, 0, bodyBaseY + 0.94, 0.12, woodMat);
    addBox(0.76, 0.36, 0.68, -0.34, bodyBaseY + 0.95, 0.68, new THREE.MeshStandardMaterial({color: 0x5c6855, roughness: 0.76}));
    addBox(0.42, 0.32, 0.38, 0.44, bodyBaseY + 0.92, 0.62, new THREE.MeshStandardMaterial({color: 0x993326, roughness: 0.5}));

    // شبك حماية خلف الغمارة + إطار احتياطي عمودي ظاهر كما في الصورة المرجعية
    for (const px of [-width * 0.38, -width * 0.19, 0, width * 0.19, width * 0.38]) {
      addBox(0.05, 0.62, 0.05, px, bodyBaseY + 1.24, 0.08, paintMat);
    }
    addBox(width - 0.16, 0.06, 0.06, 0, bodyBaseY + 1.53, 0.08, paintMat);
    const spare = createRealisticWheel(wRadius * 0.94, wWidth * 0.92, true);
    spare.rotation.z = 0;
    spare.position.set(0, bodyBaseY + 1.16, 0.34);
    bodyGroup.add(spare);

    // مصابيح الفرامل والرجوع الخلفية
    addBox(0.18, 0.24, 0.08, -width * 0.42, bodyBaseY + 0.52, len / 2 + 0.02, brakeLightsMat, false);
    addBox(0.18, 0.24, 0.08, width * 0.42, bodyBaseY + 0.52, len / 2 + 0.02, brakeLightsMat, false);
    addBox(0.14, 0.12, 0.08, -width * 0.3, bodyBaseY + 0.42, len / 2 + 0.02, reverseLightsMat, false);
    addBox(0.14, 0.12, 0.08, width * 0.3, bodyBaseY + 0.42, len / 2 + 0.02, reverseLightsMat, false);

    // العجلات الأربع
    const trackX = width / 2 + 0.02;
    createWheelRig(-trackX, -1.56, true, true);
    createWheelRig(trackX, -1.56, true, false);
    createWheelRig(-trackX, 1.54, false, true);
    createWheelRig(trackX, 1.54, false, false);

    cockpitBuilt = buildCockpitInterior(width, bodyBaseY + 0.9, -0.92, spec.bodyColor);
    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.24, -1.16);
    interiorCamLocal = new THREE.Vector3(-0.36, bodyBaseY + 1.18, -0.45);
    exhaustLocal = new THREE.Vector3(0.68, 0.36, len / 2);
  } else if (spec.id === 'hilux_double' || spec.id === 'hilux_single') {
    const isDouble = spec.id === 'hilux_double';
    const width = 1.82;
    const len = isDouble ? 4.8 : 4.48;
    headlightFrontZ = -len / 2 - 0.03;
    headlightY = bodyBaseY + 0.48;
    headlightSpreadX = 0.65;

    // هيكل انسيابي منحوت بـ ExtrudeGeometry
    const profilePts: Array<[number, number]> = isDouble
      ? [
          [-2.35, 0.0],
          [2.36, 0.0],
          [2.36, 0.62],
          [0.72, 0.62],
          [0.64, 1.38],
          [-0.95, 1.38],
          [-1.38, 0.84],
          [-2.24, 0.72],
          [-2.4, 0.46],
        ]
      : [
          [-2.2, 0.0],
          [2.22, 0.0],
          [2.22, 0.62],
          [-0.02, 0.62],
          [-0.1, 1.36],
          [-0.95, 1.36],
          [-1.32, 0.84],
          [-2.1, 0.72],
          [-2.24, 0.46],
        ];

    const hull = extrudeSideProfile(profilePts, width - 0.06, 0.08, paintMat);
    hull.position.set(0, bodyBaseY + (isDouble ? 0.69 : 0.68), 0);
    bodyGroup.add(hull);

    // شاصي سفلي
    addBox(width * 0.84, 0.22, len * 0.9, 0, bodyBaseY - 0.02, 0, darkMetalMat);

    // ستيكرات الهايلوكس الشهيرة
    addBox(width + 0.02, 0.12, len * 0.86, 0, bodyBaseY + 0.36, 0.08, stripeMat, false);
    addBox(width + 0.025, 0.055, len * 0.82, 0, bodyBaseY + 0.26, 0.08, stripeAccentMat, false);

    // شبك أمامي كروم + مصابيح عريضة
    addBox(width * 0.56, 0.26, 0.08, 0, bodyBaseY + 0.48, headlightFrontZ + 0.02, chromeMat, false);
    addBox(width * 0.5, 0.16, 0.09, 0, bodyBaseY + 0.48, headlightFrontZ + 0.01, darkMetalMat, false);
    addBox(0.36, 0.18, 0.08, -headlightSpreadX, headlightY, headlightFrontZ, headlightGlassMat, false);
    addBox(0.36, 0.18, 0.08, headlightSpreadX, headlightY, headlightFrontZ, headlightGlassMat, false);

    // إشارات أمامية وخلفية
    addBox(0.14, 0.14, 0.07, -width * 0.44, headlightY - 0.04, headlightFrontZ + 0.02, leftSignalMat, false);
    addBox(0.14, 0.14, 0.07, width * 0.44, headlightY - 0.04, headlightFrontZ + 0.02, rightSignalMat, false);
    addBox(0.14, 0.12, 0.08, -width * 0.42, bodyBaseY + 0.28, len / 2 + 0.02, leftSignalMat, false);
    addBox(0.14, 0.12, 0.08, width * 0.42, bodyBaseY + 0.28, len / 2 + 0.02, rightSignalMat, false);

    // صدامات كروم ومرايا
    addBox(width + 0.08, 0.22, 0.24, 0, bodyBaseY + 0.2, -len / 2 - 0.06, chromeMat);
    addBox(width + 0.08, 0.2, 0.2, 0, bodyBaseY + 0.18, len / 2 + 0.06, chromeMat);
    for (const sgn of [-1, 1]) {
      addBox(0.22, 0.14, 0.12, sgn * (width / 2 + 0.12), bodyBaseY + 0.86, -1.04, chromeMat, false);
    }

    // الزجاج الأمامي المائل والجانبي
    const ws = addBox(width - 0.26, 0.56, 0.06, 0, bodyBaseY + 1.02, -1.16, glassMat, false);
    ws.rotation.x = 0.48;
    addBox(width - 0.04, 0.42, isDouble ? 1.52 : 0.78, 0, bodyBaseY + 1.02, isDouble ? -0.18 : -0.52, glassMat, false);

    // قضبان حماية الحوض (Roll Bar) وأرضية الصندوق
    const bedZ = isDouble ? 1.56 : 1.14;
    const bedLen = isDouble ? 1.56 : 2.02;
    addBox(width - 0.22, 0.1, bedLen, 0, bodyBaseY + 0.64, bedZ, bedFloorMat, false);
    const barZ = isDouble ? 0.86 : 0.14;
    addBox(0.08, 0.62, 0.08, -width / 2 + 0.18, bodyBaseY + 0.96, barZ, chromeMat);
    addBox(0.08, 0.62, 0.08, width / 2 - 0.18, bodyBaseY + 0.96, barZ, chromeMat);
    addBox(width - 0.3, 0.08, 0.08, 0, bodyBaseY + 1.26, barZ, chromeMat);

    // مصابيح فرامل ورجوع خلفية
    addBox(0.18, 0.3, 0.08, -width * 0.42, bodyBaseY + 0.46, len / 2 + 0.02, brakeLightsMat, false);
    addBox(0.18, 0.3, 0.08, width * 0.42, bodyBaseY + 0.46, len / 2 + 0.02, brakeLightsMat, false);
    addBox(0.14, 0.12, 0.08, -width * 0.3, bodyBaseY + 0.34, len / 2 + 0.02, reverseLightsMat, false);
    addBox(0.14, 0.12, 0.08, width * 0.3, bodyBaseY + 0.34, len / 2 + 0.02, reverseLightsMat, false);

    const trackX = width / 2;
    createWheelRig(-trackX, -1.48, true, true);
    createWheelRig(trackX, -1.48, true, false);
    createWheelRig(-trackX, 1.44, false, true);
    createWheelRig(trackX, 1.44, false, false);

    cockpitBuilt = buildCockpitInterior(width, bodyBaseY + 0.82, -0.96, spec.bodyColor);
    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.12, -1.16);
    interiorCamLocal = new THREE.Vector3(-0.36, bodyBaseY + 1.08, -0.5);
    exhaustLocal = new THREE.Vector3(0.6, 0.32, len / 2);
  } else if (spec.id === 'prado') {
    const width = 1.94;
    const len = 4.86;
    headlightFrontZ = -len / 2 - 0.03;
    headlightY = bodyBaseY + 0.52;
    headlightSpreadX = 0.68;

    const hull = extrudeSideProfile(
      [
        [-2.38, 0.0],
        [2.38, 0.0],
        [2.38, 1.42],
        [-0.88, 1.42],
        [-1.34, 0.88],
        [-2.28, 0.78],
        [-2.42, 0.48],
      ],
      width - 0.06,
      0.09,
      paintMat,
    );
    hull.position.set(0, bodyBaseY + 0.71, 0);
    bodyGroup.add(hull);

    addBox(width * 0.86, 0.22, len * 0.9, 0, bodyBaseY - 0.02, 0, darkMetalMat);
    addBox(width + 0.02, 0.16, len * 0.86, 0, bodyBaseY + 0.36, 0.08, stripeMat, false);

    // شبك كروم ومصابيح وإشارات
    addBox(width * 0.54, 0.32, 0.08, 0, bodyBaseY + 0.5, headlightFrontZ + 0.02, chromeMat, false);
    addBox(0.38, 0.2, 0.08, -headlightSpreadX, headlightY, headlightFrontZ, headlightGlassMat, false);
    addBox(0.38, 0.2, 0.08, headlightSpreadX, headlightY, headlightFrontZ, headlightGlassMat, false);
    addBox(0.14, 0.14, 0.07, -width * 0.44, headlightY - 0.04, headlightFrontZ + 0.02, leftSignalMat, false);
    addBox(0.14, 0.14, 0.07, width * 0.44, headlightY - 0.04, headlightFrontZ + 0.02, rightSignalMat, false);
    addBox(0.14, 0.12, 0.08, -width * 0.43, bodyBaseY + 0.32, len / 2 + 0.02, leftSignalMat, false);
    addBox(0.14, 0.12, 0.08, width * 0.43, bodyBaseY + 0.32, len / 2 + 0.02, rightSignalMat, false);

    // زجاج بانورامي + سلة سقف
    const ws = addBox(width - 0.26, 0.58, 0.06, 0, bodyBaseY + 1.06, -1.08, glassMat, false);
    ws.rotation.x = 0.44;
    addBox(width - 0.04, 0.48, 2.95, 0, bodyBaseY + 1.06, 0.56, glassMat, false);
    addBox(width - 0.48, 0.07, 2.2, 0, bodyBaseY + 1.48, 0.65, darkMetalMat);

    // إطار احتياطي خلفي + مصابيح
    const spare = createRealisticWheel(wRadius * 0.9, 0.22, false);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0.22, bodyBaseY + 0.82, len / 2 + 0.14);
    bodyGroup.add(spare);

    addBox(0.22, 0.34, 0.08, -width * 0.43, bodyBaseY + 0.5, len / 2 + 0.02, brakeLightsMat, false);
    addBox(0.22, 0.34, 0.08, width * 0.43, bodyBaseY + 0.5, len / 2 + 0.02, brakeLightsMat, false);
    addBox(0.14, 0.12, 0.08, -width * 0.32, bodyBaseY + 0.36, len / 2 + 0.02, reverseLightsMat, false);
    addBox(0.14, 0.12, 0.08, width * 0.32, bodyBaseY + 0.36, len / 2 + 0.02, reverseLightsMat, false);

    const trackX = width / 2;
    createWheelRig(-trackX, -1.52, true, true);
    createWheelRig(trackX, -1.52, true, false);
    createWheelRig(-trackX, 1.48, false, true);
    createWheelRig(trackX, 1.48, false, false);

    cockpitBuilt = buildCockpitInterior(width, bodyBaseY + 0.86, -0.94, spec.bodyColor);
    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.18, -1.14);
    interiorCamLocal = new THREE.Vector3(-0.36, bodyBaseY + 1.12, -0.48);
    exhaustLocal = new THREE.Vector3(0.62, 0.3, len / 2);
  } else {
    // الدباب اليمني (3 عجلات بانسيابية أمامية ومظلة خلفية)
    const width = 1.48;
    const len = 3.54;
    headlightFrontZ = -1.56;
    headlightY = bodyBaseY + 0.38;
    headlightSpreadX = 0.0;

    const hull = extrudeSideProfile(
      [
        [-1.46, 0.0],
        [1.72, 0.0],
        [1.72, 0.48],
        [-0.22, 0.48],
        [-0.36, 1.24],
        [-1.18, 1.24],
        [-1.48, 0.64],
      ],
      width - 0.08,
      0.06,
      paintMat,
    );
    hull.position.set(0, bodyBaseY + 0.62, 0.08);
    bodyGroup.add(hull);

    addBox(width + 0.02, 0.14, 1.22, 0, bodyBaseY + 0.46, -0.78, stripeMat, false);
    addBox(width - 0.24, 0.5, 0.06, 0, bodyBaseY + 0.92, -1.28, glassMat, false);
    // مظلة خلفية
    addBox(width - 0.08, 0.08, 1.9, 0, bodyBaseY + 1.22, 0.72, new THREE.MeshStandardMaterial({color: 0xe8dcc4, roughness: 0.85}));
    addBox(0.06, 0.76, 0.06, -width / 2 + 0.08, bodyBaseY + 0.86, 1.6, darkMetalMat);
    addBox(0.06, 0.76, 0.06, width / 2 - 0.08, bodyBaseY + 0.86, 1.6, darkMetalMat);

    // مصباح أمامي وحيد وإشارات
    addBox(0.32, 0.18, 0.08, 0, headlightY, headlightFrontZ + 0.12, headlightGlassMat, false);
    addBox(0.14, 0.12, 0.06, -0.52, headlightY, headlightFrontZ + 0.18, leftSignalMat, false);
    addBox(0.14, 0.12, 0.06, 0.52, headlightY, headlightFrontZ + 0.18, rightSignalMat, false);

    addBox(0.18, 0.2, 0.08, -width * 0.38, bodyBaseY + 0.36, 1.78, brakeLightsMat, false);
    addBox(0.18, 0.2, 0.08, width * 0.38, bodyBaseY + 0.36, 1.78, brakeLightsMat, false);
    addBox(0.12, 0.12, 0.08, -width * 0.24, bodyBaseY + 0.34, 1.78, reverseLightsMat, false);
    addBox(0.12, 0.12, 0.08, width * 0.24, bodyBaseY + 0.34, 1.78, reverseLightsMat, false);

    createWheelRig(0, -1.24, true, false);
    createWheelRig(-width / 2 + 0.04, 1.12, false, true);
    createWheelRig(width / 2 - 0.04, 1.12, false, false);

    cockpitBuilt = buildCockpitInterior(width, bodyBaseY + 0.76, -1.04, spec.bodyColor);
    hoodCamLocal = new THREE.Vector3(0, bodyBaseY + 1.04, -1.16);
    interiorCamLocal = new THREE.Vector3(-0.18, bodyBaseY + 1.04, -0.62);
    exhaustLocal = new THREE.Vector3(0.38, 0.24, 1.72);
  }

  bodyGroup.add(cockpitBuilt.cockpitGroup);

  // أنوار أمامية فعلية (SpotLight) تضئ الطريق أمام السيارة
  const headlights: THREE.SpotLight[] = [];
  if (enableSpotLights) {
    const positions = headlightSpreadX > 0 ? [-headlightSpreadX, headlightSpreadX] : [0];
    for (const hx of positions) {
      const spot = new THREE.SpotLight(0xfff0cc, 3.2, 68, Math.PI / 5.2, 0.48, 1.35);
      spot.position.set(hx, headlightY, headlightFrontZ);
      const target = new THREE.Object3D();
      target.position.set(hx * 0.6, headlightY - 0.85, headlightFrontZ - 24);
      bodyGroup.add(spot, target);
      spot.target = target;
      headlights.push(spot);
    }
  }

  // ظل التلامس الأرضي
  const shadowGeo = new THREE.PlaneGeometry(spec.halfWidth * 2.8, spec.halfLength * 2.45);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  return {
    root,
    bodyGroup,
    cockpitGroup: cockpitBuilt.cockpitGroup,
    interiorSteeringWheel: cockpitBuilt.steeringWheel,
    wheels,
    brakeLightsMat,
    reverseLightsMat,
    headlightGlassMat,
    leftSignalMat,
    rightSignalMat,
    headlights,
    hoodCamLocal,
    interiorCamLocal,
    exhaustLocal,
    contactShadow,
  };
}

/**
 * بناء سيارة حركة مرور مفصّلة نسبياً مع إطارات LatheGeometry
 */
export function buildTrafficVehicle(
  modelType: 'pickup' | 'truck' | 'sedan',
  bodyColor: number,
  cargoColor: number,
  contactShadowTexture: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({color: bodyColor, roughness: 0.38, metalness: 0.25});
  const dark = new THREE.MeshStandardMaterial({color: 0x262320, roughness: 0.7, metalness: 0.4});
  const glass = new THREE.MeshStandardMaterial({color: 0x1e2a34, roughness: 0.16, metalness: 0.42});
  const cargoMat = new THREE.MeshStandardMaterial({color: cargoColor, roughness: 0.9, metalness: 0.05});
  const lightMat = new THREE.MeshStandardMaterial({color: 0xffeec2, emissive: 0xffdc92, emissiveIntensity: 0.75});
  const tailMat = new THREE.MeshStandardMaterial({color: 0xb4241e, emissive: 0x800c08, emissiveIntensity: 0.45});

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  if (modelType === 'truck') {
    addBox(2.2, 0.7, 5.8, 0, 0.95, 0, dark);
    addBox(2.2, 1.55, 1.7, 0, 1.68, -2.0, paint);
    addBox(1.9, 0.65, 0.08, 0, 1.9, -2.86, glass);
    addBox(2.24, 1.15, 3.85, 0, 1.62, 0.95, cargoMat);
    addBox(2.0, 0.55, 3.4, 0, 2.38, 0.95, new THREE.MeshStandardMaterial({color: cargoColor === 0x5c4732 ? 0xa38760 : 0x7e6d57, roughness: 0.92}));
    addBox(0.32, 0.2, 0.08, -0.78, 1.15, -2.92, lightMat);
    addBox(0.32, 0.2, 0.08, 0.78, 1.15, -2.92, lightMat);
    addBox(0.26, 0.22, 0.08, -0.82, 1.1, 2.92, tailMat);
    addBox(0.26, 0.22, 0.08, 0.82, 1.1, 2.92, tailMat);
    for (const [wx, wz] of [[-1.08, -1.9], [1.08, -1.9], [-1.08, 1.6], [1.08, 1.6]] as Array<[number, number]>) {
      const w = createRealisticWheel(0.48, 0.34, false);
      w.position.set(wx, 0.48, wz);
      g.add(w);
    }
  } else if (modelType === 'pickup') {
    addBox(1.82, 0.58, 4.6, 0, 0.82, 0, paint);
    addBox(1.66, 0.68, 1.45, 0, 1.42, -0.62, paint);
    addBox(1.48, 0.48, 0.08, 0, 1.44, -1.35, glass);
    addBox(1.58, 0.52, 1.65, 0, 1.32, 1.2, cargoMat);
    addBox(0.28, 0.16, 0.08, -0.68, 0.86, -2.32, lightMat);
    addBox(0.28, 0.16, 0.08, 0.68, 0.86, -2.32, lightMat);
    addBox(0.22, 0.22, 0.08, -0.7, 0.84, 2.32, tailMat);
    addBox(0.22, 0.22, 0.08, 0.7, 0.84, 2.32, tailMat);
    for (const [wx, wz] of [[-0.86, -1.42], [0.86, -1.42], [-0.86, 1.38], [0.86, 1.38]] as Array<[number, number]>) {
      const w = createRealisticWheel(0.38, 0.26, false);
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
    for (const [wx, wz] of [[-0.84, -1.3], [0.84, -1.3], [-0.84, 1.28], [0.84, 1.28]] as Array<[number, number]>) {
      const w = createRealisticWheel(0.34, 0.24, false);
      w.position.set(wx, 0.34, wz);
      g.add(w);
    }
  }

  const shadowGeo = new THREE.PlaneGeometry(modelType === 'truck' ? 2.8 : 2.3, modelType === 'truck' ? 6.4 : 5.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({map: contactShadowTexture, transparent: true, opacity: 0.42, depthWrite: false}),
  );
  shadow.position.y = 0.04;
  g.add(shadow);

  return g;
}
