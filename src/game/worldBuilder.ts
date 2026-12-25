/**
 * بناء العالم الجبلي اليمني المطوّر:
 * - طريق متعرج بخامات BumpMap + RoughnessMap تبرز خشونة الأسفلت والتشققات والحصى
 * - حواجز إسمنتية وحجرية على حواف الهاوية وأعمدة إرشادية يمنية مخططة
 * - محطات تزويد وقود وتبريد للمحرك على منتصف المسار
 * - جبال بتضاريس متدرجة عالية التباين (Vertex Displacement) وقرى حجرية يمنية
 */

import * as THREE from 'three';
import {computeMountainTerrainDy, RoutePath, TERRAIN_OFFSETS} from './routes';
import type {ProceduralTextureSet} from './textures';
import type {QualityLevel, RoadSurface} from './types';

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(980, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: {value: new THREE.Color(0x3a70a8)},
      midColor: {value: new THREE.Color(0xb6c7d4)},
      horizonColor: {value: new THREE.Color(0xe6cab0)},
      sunDir: {value: new THREE.Vector3(0.45, 0.34, -0.82).normalize()},
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, h));
        col = mix(col, topColor, smoothstep(0.2, 0.85, h));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += vec3(1.0, 0.86, 0.62) * pow(sunAmt, 14.0) * 0.38;
        col += vec3(1.0, 0.96, 0.88) * pow(sunAmt, 200.0) * 0.92;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildRoadSegmentMesh(
  route: RoutePath,
  fromIdx: number,
  toIdx: number,
  surface: RoadSurface,
  textures: ProceduralTextureSet,
  quality: QualityLevel,
): THREE.Mesh {
  const halfW = route.spec.roadWidth / 2;
  const count = toIdx - fromIdx + 1;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];
  const stepDist = route.totalLength / route.sampleCount;

  for (let i = 0; i < count; i++) {
    const sample = route.samples[fromIdx + i];
    const vi = i * 2 * 3;
    positions[vi] = sample.position.x - sample.right.x * halfW;
    positions[vi + 1] = sample.position.y + 0.03;
    positions[vi + 2] = sample.position.z - sample.right.z * halfW;
    positions[vi + 3] = sample.position.x + sample.right.x * halfW;
    positions[vi + 4] = sample.position.y + 0.03;
    positions[vi + 5] = sample.position.z + sample.right.z * halfW;

    const vCoord = ((fromIdx + i) * stepDist) / 11.0;
    const ui = i * 4;
    uvs[ui] = 0;
    uvs[ui + 1] = vCoord;
    uvs[ui + 2] = 1;
    uvs[ui + 3] = vCoord;

    if (i < count - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1);
      indices.push(a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const maps =
    surface === 'asphalt'
      ? textures.asphalt
      : surface === 'worn_asphalt'
        ? textures.wornAsphalt
        : surface === 'gravel'
          ? textures.gravel
          : textures.dirt;

  const mat = new THREE.MeshStandardMaterial({
    map: maps.map,
    bumpMap: quality === 'low' ? null : maps.bumpMap,
    bumpScale: surface === 'asphalt' ? 0.06 : surface === 'worn_asphalt' ? 0.14 : 0.22,
    roughnessMap: quality === 'low' ? null : maps.roughnessMap,
    roughness: surface === 'asphalt' ? 0.85 : 0.96,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * تضاريس جبلية متدرجة (Vertex Displacement) بألوان الصخور اليمنية والوديان العميقة
 */
function buildTerrainRibbon(
  route: RoutePath,
  textures: ProceduralTextureSet,
  side: -1 | 1,
  quality: QualityLevel,
): THREE.Mesh {
  const halfW = route.spec.roadWidth / 2;
  const offsets = TERRAIN_OFFSETS;
  const cols = offsets.length;
  const rows = route.sampleCount + 1;

  const positions = new Float32Array(rows * cols * 3);
  const colors = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const colorLow = new THREE.Color(0x8e7c66);
  const colorMid = new THREE.Color(0x7c746b);
  const colorHigh = new THREE.Color(0x686561);
  const colorPeak = new THREE.Color(0x575552);
  const colorValley = new THREE.Color(0x61574c);
  const tempCol = new THREE.Color();

  for (let i = 0; i < rows; i++) {
    const sample = route.samples[i];
    const t = sample.t;

    for (let j = 0; j < cols; j++) {
      const distOut = offsets[j];
      const x = sample.position.x + sample.right.x * side * (halfW + distOut);
      const z = sample.position.z + sample.right.z * side * (halfW + distOut);
      const dy = computeMountainTerrainDy(t, side, distOut, x, z);

      const idx = (i * cols + j) * 3;
      positions[idx] = x;
      positions[idx + 1] = sample.position.y + dy;
      positions[idx + 2] = z;

      if (dy > 38) tempCol.copy(colorPeak);
      else if (dy > 16) tempCol.copy(colorHigh);
      else if (dy > 2) tempCol.copy(colorMid);
      else if (dy < -8) tempCol.copy(colorValley);
      else tempCol.copy(colorLow);

      // تدرج طبقي أفقي واضح للصخور البازلتية والترابية اليمنية
      const strata =
        Math.sin((sample.position.y + dy) * 0.42) * 0.085 +
        Math.cos((sample.position.y + dy) * 1.15 + x * 0.02) * 0.032;
      colors[idx] = THREE.MathUtils.clamp(tempCol.r + strata, 0.14, 1);
      colors[idx + 1] = THREE.MathUtils.clamp(tempCol.g + strata * 0.92, 0.14, 1);
      colors[idx + 2] = THREE.MathUtils.clamp(tempCol.b + strata * 0.85, 0.14, 1);

      const uvIdx = (i * cols + j) * 2;
      uvs[uvIdx] = (j / (cols - 1)) * 5;
      uvs[uvIdx + 1] = (i / rows) * 20;
    }
  }

  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (side === 1) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.terrain.map,
    bumpMap: quality === 'low' ? null : textures.terrain.bumpMap,
    bumpScale: 0.55,
    vertexColors: true,
    roughness: 0.97,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildYemeniHouse(w: number, h: number, d: number, wallTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({map: wallTex, roughness: 0.92, metalness: 0.02});
  const trimMat = new THREE.MeshStandardMaterial({color: 0xf2e8d6, roughness: 0.82});
  const roofMat = new THREE.MeshStandardMaterial({color: 0x6b5642, roughness: 0.95});

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  main.position.y = h / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.48, d + 0.28), trimMat);
  parapet.position.y = h + 0.16;
  g.add(parapet);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.2, d - 0.1), roofMat);
  roof.position.y = h + 0.1;
  g.add(roof);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.65, 1.5, d + 0.65),
    new THREE.MeshStandardMaterial({color: 0x6d5743, roughness: 0.96}),
  );
  base.position.y = 0.2;
  g.add(base);

  return g;
}

function buildWarningSign(tex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 2.5, 8),
    new THREE.MeshStandardMaterial({color: 0x605e59, roughness: 0.6, metalness: 0.65}),
  );
  pole.position.y = 1.25;
  pole.castShadow = true;
  g.add(pole);

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshStandardMaterial({map: tex, roughness: 0.45, side: THREE.DoubleSide}),
  );
  board.position.set(0, 2.45, 0.05);
  g.add(board);
  return g;
}

/** بناء محطة وقود يمنية واقعية (مظلة، مضخات، لوحة مضيئة، منطقة توقف واضحة) */
function buildFuelStation(signTex: THREE.Texture, bannerTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({color: 0x18472e, roughness: 0.42, metalness: 0.35});
  const whiteMat = new THREE.MeshStandardMaterial({color: 0xf2ebdc, roughness: 0.58});
  const goldMat = new THREE.MeshStandardMaterial({color: 0xe8ab34, roughness: 0.38, metalness: 0.32});
  const pumpMat = new THREE.MeshStandardMaterial({color: 0xc93526, roughness: 0.36, metalness: 0.35});
  const glowMat = new THREE.MeshBasicMaterial({color: 0xfff0c4});

  // منصة إسمنتية واسعة + شريط منطقة التوقف باللون الأصفر
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.42, 12.2),
    new THREE.MeshStandardMaterial({color: 0x625e58, roughness: 0.92}),
  );
  pad.position.set(0, 0.08, 0);
  pad.receiveShadow = true;
  g.add(pad);

  const bayOutline = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.05, 11.4),
    new THREE.MeshBasicMaterial({color: 0xf0be46}),
  );
  bayOutline.position.set(-3.1, 0.31, 0);
  g.add(bayOutline);

  // أعمدة المظلة
  for (const [px, pz] of [[-2.6, -4.4], [2.6, -4.4], [-2.6, 4.4], [2.6, 4.4]] as Array<[number, number]>) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.32), whiteMat);
    col.position.set(px, 2.4, pz);
    col.castShadow = true;
    g.add(col);
  }

  // سقف المظلة وإضاءتها
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.72, 12.6), metalMat);
  roof.position.y = 4.78;
  roof.castShadow = true;
  g.add(roof);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.2, 12.75), goldMat);
  trim.position.y = 4.48;
  g.add(trim);

  // شريطا إضاءة أسفل المظلة
  for (const lx of [-1.4, 1.4]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 8.6), glowMat);
    strip.position.set(lx, 4.38, 0);
    g.add(strip);
  }

  // لوحات "محطة وقود / بترول" مضيئة على الواجهة والجانب
  const bannerMat = new THREE.MeshBasicMaterial({map: bannerTex});
  const frontBanner = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.45, 0.16), bannerMat);
  frontBanner.position.set(0, 5.75, 6.2);
  const backBanner = frontBanner.clone();
  backBanner.position.z = -6.2;
  backBanner.rotation.y = Math.PI;
  const roadBanner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 8.2), bannerMat);
  roadBanner.position.set(-3.7, 5.05, 0);
  g.add(frontBanner, backBanner, roadBanner);

  // مضختا وقود بخرطوم وشاشة مضيئة
  for (const pz of [-2.0, 2.0]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.65, 0.66), pumpMat);
    pump.position.set(0.4, 1.1, pz);
    pump.castShadow = true;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.7), glowMat);
    screen.position.set(0.4, 1.42, pz);
    const hose = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6),
      new THREE.MeshStandardMaterial({color: 0x1c1c1c, roughness: 0.8}),
    );
    hose.position.set(-0.08, 1.0, pz);
    g.add(pump, screen, hose);
  }

  // براميل زيت وإطارات احتياطية كديكور إصلاح سريع
  const barrelMat = new THREE.MeshStandardMaterial({color: 0x26548a, roughness: 0.5, metalness: 0.4});
  for (const bz of [-4.6, -3.95]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.96, 10), barrelMat);
    barrel.position.set(2.4, 0.75, bz);
    barrel.castShadow = true;
    g.add(barrel);
  }
  const tireMat = new THREE.MeshStandardMaterial({color: 0x242424, roughness: 0.92});
  for (let i = 0; i < 3; i++) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.14, 8, 14), tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(2.4, 0.42 + i * 0.25, 4.1);
    g.add(tire);
  }

  // لوحة علوية إرشادية (رمز مضخة)
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.75, 0.14),
    new THREE.MeshBasicMaterial({map: signTex}),
  );
  sign.position.set(-3.2, 6.25, 5.2);
  g.add(sign);

  return g;
}

function buildCheckpointGate(label: string, isFinish: boolean, hasFuel?: boolean): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: isFinish ? 0xc28a2e : hasFuel ? 0x1e5c3a : 0x5c4732,
    roughness: 0.68,
    metalness: 0.28,
  });

  const leftPole = new THREE.Mesh(new THREE.BoxGeometry(0.44, 5.4, 0.44), poleMat);
  leftPole.position.set(-5.0, 2.7, 0);
  const rightPole = leftPole.clone();
  rightPole.position.x = 5.0;
  leftPole.castShadow = rightPole.castShadow = true;
  g.add(leftPole, rightPole);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 116;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isFinish ? '#254a34' : hasFuel ? '#18422b' : '#2a1f16';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = isFinish ? '#f2c144' : hasFuel ? '#5fd48e' : '#d6a456';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = '#f8f0e2';
  ctx.font = 'bold 42px Cairo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hasFuel ? `${label} • وقود` : label, c.width / 2, c.height / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 1.5, 0.26),
    new THREE.MeshStandardMaterial({map: tex, roughness: 0.5}),
  );
  banner.position.set(0, 5.2, 0);
  banner.castShadow = true;
  g.add(banner);
  return g;
}

export interface BuiltWorld {
  group: THREE.Group;
  dispose: () => void;
}

export function buildMountainWorld(
  route: RoutePath,
  textures: ProceduralTextureSet,
  quality: QualityLevel,
): BuiltWorld {
  const group = new THREE.Group();
  const rng = seededRandom(route.spec.id === 'qabaytah' ? 4041 : 8827);

  // 1) شريط الطريق بمقاطع الأسفلت والحصى والتراب مع BumpMap/RoughnessMap
  let segStart = 0;
  let currentSurface = route.samples[0].surface;
  for (let i = 1; i <= route.sampleCount; i++) {
    const s = route.samples[i].surface;
    if (s !== currentSurface || i === route.sampleCount) {
      group.add(buildRoadSegmentMesh(route, segStart, i, currentSurface, textures, quality));
      segStart = i;
      currentSurface = s;
    }
  }

  // 2) الجبال والوديان الممتدة على اليمين واليسار
  group.add(buildTerrainRibbon(route, textures, -1, quality));
  group.add(buildTerrainRibbon(route, textures, 1, quality));

  // 3) أرضية سفلية بعيدة
  const baseFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    new THREE.MeshStandardMaterial({color: 0x6b5640, roughness: 1.0}),
  );
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.set(20, -38, -580);
  group.add(baseFloor);

  // 4) المطبات والحفريات والطعجات + لوحات التحذير
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const bumpMat = new THREE.MeshStandardMaterial({color: 0x7b654a, roughness: 0.96});
  const bumpStripeMat = new THREE.MeshStandardMaterial({color: 0xe6b038, roughness: 0.72});
  const potholeMat = new THREE.MeshStandardMaterial({
    color: 0x261e16,
    roughness: 0.98,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  for (const h of route.spec.hazards) {
    route.sampleAt(h.t, pos, tan, right);
    const angleY = Math.atan2(-tan.x, -tan.z);

    if (h.type === 'bump') {
      const bump = new THREE.Mesh(new THREE.CylinderGeometry(h.height * 1.4, h.height * 2.2, h.width, 10), bumpMat);
      bump.rotation.z = Math.PI / 2;
      bump.scale.set(0.6, 1, 2.2);
      const wrap = new THREE.Group();
      wrap.position.copy(pos).addScaledVector(right, h.lateralOffset);
      wrap.position.y += 0.02;
      wrap.rotation.y = angleY;
      wrap.add(bump);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.85, 0.06, 0.48), bumpStripeMat);
      stripe.position.y = h.height * 0.74;
      wrap.add(stripe);
      group.add(wrap);
    } else if (h.type === 'pothole') {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(h.width * 0.5, 12), potholeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.scale.set(1, h.length / h.width, 1);
      hole.position.copy(pos).addScaledVector(right, h.lateralOffset);
      hole.position.y += 0.06;
      hole.rotation.z = angleY;
      group.add(hole);
    } else if (h.type === 'washout') {
      const wash = new THREE.Group();
      wash.position.copy(pos).addScaledVector(right, h.lateralOffset);
      wash.rotation.y = angleY;
      for (let r = -2; r <= 2; r++) {
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.92, 0.2, 0.75), bumpMat);
        ridge.position.set(0, 0.02, r * 1.25);
        ridge.rotation.y = (r % 2) * 0.12;
        wash.add(ridge);
      }
      group.add(wash);
    }

    const signT = Math.max(0.01, h.t - 0.022);
    route.sampleAt(signT, pos, tan, right);
    const signTex =
      h.type === 'hairpin' ? textures.signCurve : h.type === 'steep' ? textures.signSlope : textures.signBump;
    const sign = buildWarningSign(signTex);
    sign.position.copy(pos).addScaledVector(right, route.spec.roadWidth / 2 + 1.2);
    sign.rotation.y = Math.atan2(-tan.x, -tan.z);
    group.add(sign);
  }

  // 5) أعمدة إرشادية يمنية متباعدة فقط (بدون حواجز صلبة تمنع النزول للتراب والفرعيات)
  const bollardGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.92, 8);
  const bollardMat = new THREE.MeshStandardMaterial({color: 0xe84830, roughness: 0.6});
  const bollardCapGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.24, 8);
  const bollardCapMat = new THREE.MeshStandardMaterial({color: 0xf4eee2, roughness: 0.55});
  const maxBollards = Math.floor(route.sampleCount / 8) + 2;
  const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, maxBollards);
  const bollardCaps = new THREE.InstancedMesh(bollardCapGeo, bollardCapMat, maxBollards);

  const dummy = new THREE.Object3D();
  let bolIdx = 0;

  for (let i = 6; i < route.sampleCount - 4; i += 8) {
    const s = route.samples[i];
    const side: -1 | 1 = Math.sin(s.t * Math.PI * 5.2 + 0.6) > 0 ? 1 : -1;
    if (bolIdx < maxBollards) {
      const distOut = 0.72;
      const bx = s.position.x + s.right.x * side * (route.spec.roadWidth / 2 + distOut);
      const bz = s.position.z + s.right.z * side * (route.spec.roadWidth / 2 + distOut);
      const by = s.position.y + computeMountainTerrainDy(s.t, side, distOut, bx, bz);

      dummy.position.set(bx, by + 0.44, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bollards.setMatrixAt(bolIdx, dummy.matrix);

      dummy.position.set(bx, by + 0.78, bz);
      dummy.updateMatrix();
      bollardCaps.setMatrixAt(bolIdx, dummy.matrix);
      bolIdx++;
    }
  }
  bollards.count = bolIdx;
  bollards.instanceMatrix.needsUpdate = true;
  bollards.computeBoundingSphere();
  bollardCaps.count = bolIdx;
  bollardCaps.instanceMatrix.needsUpdate = true;
  bollardCaps.computeBoundingSphere();
  group.add(bollards, bollardCaps);

  // 6) أكوام الحجارة والصخور موزعة طبيعياً بعيداً عن الأكتاف القابلة للقيادة
  const rockCount = quality === 'ultra' ? 440 : quality === 'high' ? 360 : quality === 'medium' ? 240 : 120;
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.96, flatShading: true});
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const rColor = new THREE.Color();
  const palette = [0x8b6c4c, 0x725940, 0xa1805a, 0x5c4c3e, 0x997957];

  for (let i = 0; i < rockCount; i++) {
    const t = rng();
    const side: -1 | 1 = rng() < 0.5 ? -1 : 1;
    route.sampleAt(t, pos, tan, right);
    const isSmallStone = rng() < 0.28;
    const distOut = isSmallStone
      ? 2.8 + rng() * 6.0
      : 16 + rng() * 44;
    const sx = isSmallStone ? 0.32 + rng() * 0.42 : 1.7 + rng() * 4.2;
    const sy = sx * (0.48 + rng() * 0.62);
    const sz = sx * (0.7 + rng() * 0.58);

    const rx = pos.x + right.x * side * (route.spec.roadWidth / 2 + distOut);
    const rz = pos.z + right.z * side * (route.spec.roadWidth / 2 + distOut);
    const ry = pos.y + computeMountainTerrainDy(t, side, distOut, rx, rz);

    dummy.position.set(rx, ry + sy * 0.28, rz);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rColor.setHex(palette[Math.floor(rng() * palette.length)]);
    rocks.setColorAt(i, rColor);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 7) أشجار جبلية جافة (سمر / طلح) متناثرة على السفوح والوديان
  const treeCount = quality === 'ultra' ? 112 : quality === 'high' ? 88 : quality === 'medium' ? 60 : 30;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.3, 6);
  const trunkMat = new THREE.MeshStandardMaterial({color: 0x56412f, roughness: 0.96});
  const crownGeo = new THREE.DodecahedronGeometry(1.6, 0);
  crownGeo.scale(1.38, 0.46, 1.38);
  const crownMat = new THREE.MeshStandardMaterial({color: 0x627044, roughness: 0.95, flatShading: true});
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const treeColor = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const t = 0.03 + rng() * 0.94;
    const side: -1 | 1 = rng() < 0.5 ? -1 : 1;
    route.sampleAt(t, pos, tan, right);
    const distOut = 9.5 + rng() * 24;
    const scale = 0.8 + rng() * 0.7;

    const tx = pos.x + right.x * side * (route.spec.roadWidth / 2 + distOut);
    const tz = pos.z + right.z * side * (route.spec.roadWidth / 2 + distOut);
    const ty = pos.y + computeMountainTerrainDy(t, side, distOut, tx, tz);

    dummy.position.set(tx, ty + 1.0 * scale, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.y = ty + 2.3 * scale;
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    treeColor.setHSL(0.2 + rng() * 0.05, 0.26, 0.34 + rng() * 0.1);
    crowns.setColorAt(i, treeColor);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // 8) قرى ومبانٍ حجرية يمنية على جوانب الطريق المفتوحة
  const houseTargets = [0.04, 0.17, 0.2, 0.37, 0.41, 0.57, 0.77, 0.81, 0.955, 0.985];
  houseTargets.forEach((ht, idx) => {
    route.sampleAt(ht, pos, tan, right);
    const side: -1 | 1 = idx % 2 === 0 ? 1 : -1;
    const distOut = 14 + (idx % 3) * 4.8;
    const hx = pos.x + right.x * side * (route.spec.roadWidth / 2 + distOut);
    const hz = pos.z + right.z * side * (route.spec.roadWidth / 2 + distOut);
    const hy = pos.y + computeMountainTerrainDy(ht, side, distOut, hx, hz);

    const house = buildYemeniHouse(
      6.2 + (idx % 3) * 1.6,
      5.8 + ((idx + 1) % 3) * 2.6,
      5.8 + (idx % 2) * 1.8,
      idx % 2 === 0 ? textures.houseWall : textures.houseWallDark,
    );
    house.position.set(hx, hy - 0.55, hz);
    house.rotation.y = Math.atan2(-tan.x, -tan.z) + (idx % 2 === 0 ? 0.1 : -0.15);
    group.add(house);
  });

  // 9) بوابات نقاط التفتيش ومحطات الوقود الواقعية اليمنية
  route.spec.checkpoints.forEach((cp, idx) => {
    const isLast = idx === route.spec.checkpoints.length - 1;
    route.sampleAt(cp.t, pos, tan, right);
    const yaw = Math.atan2(-tan.x, -tan.z);

    const gate = buildCheckpointGate(cp.name, isLast, cp.hasFuel);
    gate.position.copy(pos);
    gate.rotation.y = yaw;
    group.add(gate);
  });

  for (const fs of route.fuelStationsWorld) {
    const station = buildFuelStation(textures.signFuel, textures.fuelBanner);
    station.position.copy(fs.position);
    station.rotation.y = fs.yaw;
    group.add(station);
  }

  // 10) حواجز/أحجار إرشادية متباعدة على حواف المنعطفات الشعرية (مرئية فقط دون حجز الطريق)
  const cairnGeo = new THREE.DodecahedronGeometry(0.52, 0);
  const cairnMat = new THREE.MeshStandardMaterial({color: 0xa68e70, roughness: 0.94, flatShading: true});
  const cairnPositions: Array<[number, number, number]> = [];
  for (const h of route.spec.hazards) {
    if (h.type !== 'hairpin') continue;
    for (let k = -3; k <= 3; k++) {
      const ct = THREE.MathUtils.clamp(h.t + k * 0.008, 0.01, 0.99);
      route.sampleAt(ct, pos, tan, right);
      const side: -1 | 1 = Math.sin(ct * Math.PI * 5.2 + 0.6) > 0 ? 1 : -1;
      const distOut = 0.85;
      const cx = pos.x + right.x * side * (route.spec.roadWidth / 2 + distOut);
      const cz = pos.z + right.z * side * (route.spec.roadWidth / 2 + distOut);
      const cy = pos.y + computeMountainTerrainDy(ct, side, distOut, cx, cz);
      cairnPositions.push([cx, cy + 0.25, cz]);
    }
  }
  if (cairnPositions.length > 0) {
    const cairns = new THREE.InstancedMesh(cairnGeo, cairnMat, cairnPositions.length);
    cairnPositions.forEach(([cx, cy, cz], idx) => {
      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, idx * 0.8, 0);
      dummy.scale.set(1.15, 0.82, 0.95);
      dummy.updateMatrix();
      cairns.setMatrixAt(idx, dummy.matrix);
    });
    cairns.instanceMatrix.needsUpdate = true;
    cairns.computeBoundingSphere();
    group.add(cairns);
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      }
    });
  };

  return {group, dispose};
}
