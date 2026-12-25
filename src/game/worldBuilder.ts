/**
 * بناء العالم الجبلي ثلاثي الأبعاد لرحلة القبيطة والفرعيات:
 * - شريط الطريق المتعرج بمقاطع الأسفلت المتهالك والتراب والحصى
 * - المنحدرات والجبال الصخرية اليمنية والوديان الممتدة نحو الأفق
 * - أكوام الحجارة والأشجار الصحراوية باستخدام InstancedMesh لسرعة الأداء
 * - مبانٍ وقرى حجرية يمنية تقليدية بسيطة على أطراف الطريق
 * - المطبات والحفريات والطعجات الظاهرة ثلاثية الأبعاد + لوحات التحذير
 */

import * as THREE from 'three';
import {RoutePath} from './routes';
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

/**
 * إنشاء قبة سماء دافئة بألوان عصر الجبال اليمنية
 */
export function buildSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(950, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: {value: new THREE.Color(0x4c82b6)},
      midColor: {value: new THREE.Color(0xb8c8d4)},
      horizonColor: {value: new THREE.Color(0xe6ccb0)},
      sunDir: {value: new THREE.Vector3(0.45, 0.36, -0.82).normalize()},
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
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += vec3(1.0, 0.86, 0.62) * pow(sunAmt, 16.0) * 0.35;
        col += vec3(1.0, 0.96, 0.88) * pow(sunAmt, 220.0) * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * بناء مقطع شريط الطريق لنوع سطح محدد
 */
function buildRoadSegmentMesh(
  route: RoutePath,
  fromIdx: number,
  toIdx: number,
  surface: RoadSurface,
  textures: ProceduralTextureSet,
): THREE.Mesh {
  const halfW = route.spec.roadWidth / 2;
  const count = toIdx - fromIdx + 1;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  const stepDist = route.totalLength / route.sampleCount;

  for (let i = 0; i < count; i++) {
    const sample = route.samples[fromIdx + i];
    const leftX = sample.position.x - sample.right.x * halfW;
    const leftZ = sample.position.z - sample.right.z * halfW;
    const rightX = sample.position.x + sample.right.x * halfW;
    const rightZ = sample.position.z + sample.right.z * halfW;

    const vi = i * 2 * 3;
    positions[vi] = leftX;
    positions[vi + 1] = sample.position.y + 0.03;
    positions[vi + 2] = leftZ;
    positions[vi + 3] = rightX;
    positions[vi + 4] = sample.position.y + 0.03;
    positions[vi + 5] = rightZ;

    const vCoord = ((fromIdx + i) * stepDist) / 11.5;
    const ui = i * 4;
    uvs[ui] = 0;
    uvs[ui + 1] = vCoord;
    uvs[ui + 2] = 1;
    uvs[ui + 3] = vCoord;

    if (i < count - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const map =
    surface === 'asphalt'
      ? textures.asphalt
      : surface === 'worn_asphalt'
        ? textures.wornAsphalt
        : surface === 'gravel'
          ? textures.gravel
          : textures.dirt;

  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness: surface === 'asphalt' ? 0.84 : surface === 'worn_asphalt' ? 0.9 : 0.97,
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
 * بناء الأكتاف الترابية والمنحدرات الصخرية والوديان الممتدة على جانبي الطريق
 */
function buildTerrainRibbon(
  route: RoutePath,
  textures: ProceduralTextureSet,
  side: -1 | 1,
): THREE.Mesh {
  const halfW = route.spec.roadWidth / 2;
  // مقاطع عرضية تبدأ من حافة الطريق وتمتد 220م للخارج (منحدرات / قمم / وديان)
  const offsets = [0, 3.2, 10, 24, 52, 95, 165];
  const cols = offsets.length;
  const rows = route.sampleCount + 1;

  const positions = new Float32Array(rows * cols * 3);
  const colors = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const colorLow = new THREE.Color(0x9a754f);
  const colorMid = new THREE.Color(0xb28a5e);
  const colorHigh = new THREE.Color(0x7c634c);
  const colorValley = new THREE.Color(0x6b5642);
  const tempCol = new THREE.Color();

  for (let i = 0; i < rows; i++) {
    const sample = route.samples[i];
    const t = sample.t;
    // جانب الجبل وجانب الوادي يتبادلان بلطف مع مسار الطريق
    const mountainBias = Math.sin(t * Math.PI * 5.2 + 0.6) * side;

    for (let j = 0; j < cols; j++) {
      const distOut = offsets[j];
      const x = sample.position.x + sample.right.x * side * (halfW + distOut);
      const z = sample.position.z + sample.right.z * side * (halfW + distOut);

      let dy = -0.14;
      if (j === 1) {
        dy = mountainBias > 0 ? 0.55 : -0.7;
      } else if (j >= 2) {
        const noise =
          Math.sin(x * 0.045 + z * 0.032) * 3.8 +
          Math.cos(x * 0.095 - z * 0.078) * 1.9 +
          Math.sin(x * 0.018 + z * 0.016) * 8.5;

        if (mountainBias > -0.15) {
          // جدار جبل صخري متدرج
          dy = distOut * 0.36 + noise * (0.4 + j * 0.14);
        } else {
          // منحدر وادٍ عميق يرتفع بعيداً في الأفق لتجنب الفراغ
          if (j <= 4) {
            dy = -distOut * 0.32 + noise * 0.38;
          } else {
            dy = -14 + (distOut - 52) * 0.24 + Math.abs(noise) * 1.25;
          }
        }
      }

      const y = sample.position.y + dy;
      const idx = (i * cols + j) * 3;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;

      if (dy > 16) tempCol.copy(colorHigh);
      else if (dy > 2) tempCol.copy(colorMid);
      else if (dy < -8) tempCol.copy(colorValley);
      else tempCol.copy(colorLow);

      const jitter = (Math.sin(i * 0.9 + j * 1.7) * 0.06);
      colors[idx] = Math.min(1, Math.max(0.15, tempCol.r + jitter));
      colors[idx + 1] = Math.min(1, Math.max(0.15, tempCol.g + jitter * 0.9));
      colors[idx + 2] = Math.min(1, Math.max(0.15, tempCol.b + jitter * 0.7));

      const uvIdx = (i * cols + j) * 2;
      uvs[uvIdx] = (j / (cols - 1)) * 4;
      uvs[uvIdx + 1] = (i / rows) * 18;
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
    map: textures.terrain,
    vertexColors: true,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * بناء بيت يمني حجري بسيط متعدد الأجزاء (متكامل الحواف مع شرفات جصية)
 */
function buildYemeniHouse(
  w: number,
  h: number,
  d: number,
  wallTex: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf0e7d6,
    roughness: 0.85,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x6b5642,
    roughness: 0.95,
  });

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  main.position.y = h / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  // إفريز/تاج جصي أبيض على السطح
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.45, d + 0.25), trimMat);
  parapet.position.y = h + 0.15;
  g.add(parapet);

  // سطح طيني داخلي
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.2, d - 0.1), roofMat);
  roof.position.y = h + 0.1;
  g.add(roof);

  // شرفة/مدخل حجري سفلي
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.6, 1.4, d + 0.6),
    new THREE.MeshStandardMaterial({color: 0x6e5945, roughness: 0.96}),
  );
  base.position.y = 0.2;
  g.add(base);

  return g;
}

/**
 * بناء لوحة تحذيرية على عمود معدني بجانب الطريق
 */
function buildWarningSign(tex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 2.4, 8),
    new THREE.MeshStandardMaterial({color: 0x605e59, roughness: 0.6, metalness: 0.65}),
  );
  pole.position.y = 1.2;
  pole.castShadow = true;
  g.add(pole);

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.5,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  board.position.set(0, 2.38, 0.05);
  g.add(board);
  return g;
}

/**
 * بناء قوس نقطة التفتيش (محطة في الرحلة)
 */
function buildCheckpointGate(label: string, isFinish: boolean): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: isFinish ? 0xc28a2e : 0x5c4732,
    roughness: 0.72,
    metalness: 0.25,
  });

  const leftPole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.2, 0.42), poleMat);
  leftPole.position.set(-4.9, 2.6, 0);
  const rightPole = leftPole.clone();
  rightPole.position.x = 4.9;
  leftPole.castShadow = rightPole.castShadow = true;
  g.add(leftPole, rightPole);

  // لافتة علوية نصية مصنوعة بـ CanvasTexture
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isFinish ? '#2e4a38' : '#2b2017';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = isFinish ? '#f2c144' : '#d6a456';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = '#f8f0e2';
  ctx.font = 'bold 46px Cairo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, c.width / 2, c.height / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 1.45, 0.24),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.55,
      metalness: 0.1,
    }),
  );
  banner.position.set(0, 5.1, 0);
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

  // 1) بناء مقاطع الطريق وفقاً لنوع السطح
  let segStart = 0;
  let currentSurface = route.samples[0].surface;
  for (let i = 1; i <= route.sampleCount; i++) {
    const s = route.samples[i].surface;
    if (s !== currentSurface || i === route.sampleCount) {
      const roadMesh = buildRoadSegmentMesh(route, segStart, i, currentSurface, textures);
      group.add(roadMesh);
      segStart = i;
      currentSurface = s;
    }
  }

  // 2) بناء التضاريس الجبلية والوديان الممتدة على اليمين واليسار
  group.add(buildTerrainRibbon(route, textures, -1));
  group.add(buildTerrainRibbon(route, textures, 1));

  // 3) أرضية بعيدة أسفل الوادي لضمان عدم ظهور فراغ أبداً
  const baseFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({
      color: 0x6f5a44,
      roughness: 1.0,
      metalness: 0.0,
    }),
  );
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.set(20, -36, -580);
  group.add(baseFloor);

  // 4) بناء المطبات والحفريات والطعجات ثلاثية الأبعاد
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const bumpMat = new THREE.MeshStandardMaterial({
    color: 0x7b654a,
    roughness: 0.96,
    metalness: 0.0,
  });
  const bumpStripeMat = new THREE.MeshStandardMaterial({
    color: 0xdba834,
    roughness: 0.78,
    metalness: 0.05,
  });
  const potholeMat = new THREE.MeshStandardMaterial({
    color: 0x2b221a,
    roughness: 0.98,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  for (const h of route.spec.hazards) {
    route.sampleAt(h.t, pos, tan, right);
    const angleY = Math.atan2(-tan.x, -tan.z);

    if (h.type === 'bump') {
      const bump = new THREE.Mesh(
        new THREE.CylinderGeometry(h.height * 1.4, h.height * 2.2, h.width, 10),
        bumpMat,
      );
      bump.rotation.z = Math.PI / 2;
      bump.scale.set(0.6, 1, 2.2);
      const wrap = new THREE.Group();
      wrap.position.copy(pos).addScaledVector(right, h.lateralOffset);
      wrap.position.y += 0.02;
      wrap.rotation.y = angleY;
      wrap.add(bump);

      // شريط تحذيري أصفر باهت فوق المطب
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.85, 0.06, 0.45), bumpStripeMat);
      stripe.position.y = h.height * 0.72;
      wrap.add(stripe);
      group.add(wrap);
    } else if (h.type === 'pothole') {
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(h.width * 0.48, 12),
        potholeMat,
      );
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
        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(h.width * 0.92, 0.18, 0.72),
          bumpMat,
        );
        ridge.position.set(0, 0.02, r * 1.2);
        ridge.rotation.y = (r % 2) * 0.12;
        wash.add(ridge);
      }
      group.add(wash);
    }

    // وضع لوحة تحذيرية قبل العائق بمسافة واضحة
    const signT = Math.max(0.01, h.t - 0.022);
    route.sampleAt(signT, pos, tan, right);
    const signTex =
      h.type === 'hairpin'
        ? textures.signCurve
        : h.type === 'steep'
          ? textures.signSlope
          : textures.signBump;
    const sign = buildWarningSign(signTex);
    sign.position.copy(pos).addScaledVector(right, route.spec.roadWidth / 2 + 1.15);
    sign.rotation.y = Math.atan2(-tan.x, -tan.z);
    group.add(sign);
  }

  // 5) أكوام الحجارة والصخور الجانبية باستخدام InstancedMesh
  const rockCount = quality === 'medium' ? 320 : 170;
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.02,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const rColor = new THREE.Color();
  const palette = [0x8b6c4c, 0x725940, 0xa1805a, 0x5c4c3e, 0x997957];

  for (let i = 0; i < rockCount; i++) {
    const t = rng();
    const side = rng() < 0.5 ? -1 : 1;
    route.sampleAt(t, pos, tan, right);
    const isShoulderPile = rng() < 0.42;
    const offset = isShoulderPile
      ? route.spec.roadWidth / 2 + 1.1 + rng() * 2.8
      : route.spec.roadWidth / 2 + 6.5 + rng() * 24;

    const sx = isShoulderPile ? 0.45 + rng() * 0.7 : 1.5 + rng() * 4.2;
    const sy = sx * (0.55 + rng() * 0.6);
    const sz = sx * (0.7 + rng() * 0.6);

    dummy.position.copy(pos).addScaledVector(right, side * offset);
    dummy.position.y += isShoulderPile ? sy * 0.25 : sy * 0.4 + (offset - 6) * 0.14;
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

  // 6) حواجز حجرية بيضاء/حمراء قصيرة على الحواف عند المنعطفات
  const markerCount = Math.floor(route.sampleCount / 4);
  const markerGeo = new THREE.BoxGeometry(0.45, 0.72, 0.45);
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xe8dfd0,
    roughness: 0.85,
  });
  const markers = new THREE.InstancedMesh(markerGeo, markerMat, markerCount);
  let mIdx = 0;
  for (let i = 4; i < route.sampleCount - 4 && mIdx < markerCount; i += 4) {
    const s = route.samples[i];
    const side = Math.sin(s.t * Math.PI * 5.2 + 0.6) > 0 ? -1 : 1;
    dummy.position.copy(s.position).addScaledVector(s.right, side * (route.spec.roadWidth / 2 + 0.45));
    dummy.position.y += 0.32;
    dummy.rotation.set(0, Math.atan2(-s.tangent.x, -s.tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    markers.setMatrixAt(mIdx, dummy.matrix);
    mIdx++;
  }
  markers.count = mIdx;
  markers.instanceMatrix.needsUpdate = true;
  markers.computeBoundingSphere();
  group.add(markers);

  // 7) أشجار صحراوية جافة (سمر / طلح) مركّبة كـ InstancedMesh (جذع + مظلة)
  const treeCount = quality === 'medium' ? 68 : 34;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({color: 0x56412f, roughness: 0.96});
  const crownGeo = new THREE.DodecahedronGeometry(1.55, 0);
  crownGeo.scale(1.35, 0.45, 1.35);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x627044,
    roughness: 0.95,
    flatShading: true,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const treeColor = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const t = 0.03 + rng() * 0.94;
    const side = rng() < 0.5 ? -1 : 1;
    route.sampleAt(t, pos, tan, right);
    const dist = route.spec.roadWidth / 2 + 5.2 + rng() * 14;
    const scale = 0.8 + rng() * 0.65;

    dummy.position.copy(pos).addScaledVector(right, side * dist);
    dummy.position.y += 1.0 * scale + 0.1;
    dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.y += 1.25 * scale;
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

  // 8) قرى ومبانٍ حجرية يمنية تقليدية على أطراف الطريق وقرب نقاط التفتيش
  const houseTargets = [0.04, 0.18, 0.2, 0.38, 0.4, 0.58, 0.78, 0.8, 0.96, 0.985];
  houseTargets.forEach((ht, idx) => {
    route.sampleAt(ht, pos, tan, right);
    const side = idx % 2 === 0 ? 1 : -1;
    const dist = route.spec.roadWidth / 2 + 10.5 + (idx % 3) * 3.8;
    const w = 6.2 + (idx % 3) * 1.6;
    const h = 5.4 + ((idx + 1) % 3) * 2.4;
    const d = 5.8 + (idx % 2) * 1.8;
    const house = buildYemeniHouse(
      w,
      h,
      d,
      idx % 2 === 0 ? textures.houseWall : textures.houseWallDark,
    );
    house.position.copy(pos).addScaledVector(right, side * dist);
    house.position.y -= 0.4;
    house.rotation.y = Math.atan2(-tan.x, -tan.z) + (idx % 2 === 0 ? 0.1 : -0.15);
    group.add(house);
  });

  // 9) بوابات نقاط التفتيش والنهاية
  route.spec.checkpoints.forEach((cp, idx) => {
    const isLast = idx === route.spec.checkpoints.length - 1;
    route.sampleAt(cp.t, pos, tan, right);
    const gate = buildCheckpointGate(cp.name, isLast);
    gate.position.copy(pos);
    gate.rotation.y = Math.atan2(-tan.x, -tan.z);
    group.add(gate);
  });

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  };

  return {group, dispose};
}
