/**
 * مولّد الخامات الإجرائية عالية الدقة (CanvasTextures + BumpMap + RoughnessMap)
 * بدون أي ملفات خارجية لضمان التحميل الفوري مع تباين خشونة أسفلت وتراب واقعي.
 */

import * as THREE from 'three';
import type {LoadedGameAssets} from './assets';

export interface SurfaceMaterialMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface ProceduralTextureSet {
  asphalt: SurfaceMaterialMaps;
  wornAsphalt: SurfaceMaterialMaps;
  gravel: SurfaceMaterialMaps;
  dirt: SurfaceMaterialMaps;
  terrain: SurfaceMaterialMaps;
  houseWall: THREE.CanvasTexture;
  houseWallDark: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustParticle: THREE.CanvasTexture;
  signBump: THREE.CanvasTexture;
  signCurve: THREE.CanvasTexture;
  signSlope: THREE.CanvasTexture;
  signFuel: THREE.CanvasTexture;
  fuelBanner: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** توليد ثلاث خرائط متزامنة (اللون + البروز Bump + الخشونة Roughness) للأسفلت */
function makeAsphaltSet(worn: boolean, anisotropy: number): SurfaceMaterialMaps {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cCol.width = cBump.width = cRough.width = size;
  cCol.height = cBump.height = cRough.height = size;

  const ctxCol = cCol.getContext('2d')!;
  const ctxBump = cBump.getContext('2d')!;
  const ctxRough = cRough.getContext('2d')!;

  // الأساس الداكن المستوحى من الأسفلت الجبلي الواقعي المتآكل
  ctxCol.fillStyle = worn ? '#312f2e' : '#242426';
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = worn ? '#e0e0e0' : '#c6c6c6';
  ctxRough.fillRect(0, 0, size, size);

  // حبيبات الركام والحصى الدقيق
  const grainCount = worn ? 11000 : 8500;
  for (let i = 0; i < grainCount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 38 + Math.floor(Math.random() * (worn ? 66 : 44));
    const s = 1 + Math.random() * 2.6;
    ctxCol.fillStyle = `rgb(${v + 4},${v},${v - 3})`;
    ctxCol.fillRect(x, y, s, s);

    const b = 95 + Math.floor(Math.random() * 120);
    ctxBump.fillStyle = `rgb(${b},${b},${b})`;
    ctxBump.fillRect(x, y, s, s);

    const r = 175 + Math.floor(Math.random() * 75);
    ctxRough.fillStyle = `rgb(${r},${r},${r})`;
    ctxRough.fillRect(x, y, s, s);
  }

  // آثار الإطارات اللامعة قليلاً (خشونة أقل)
  ctxCol.fillStyle = 'rgba(20, 18, 16, 0.2)';
  ctxCol.fillRect(size * 0.22, 0, 52, size);
  ctxCol.fillRect(size * 0.68, 0, 52, size);
  ctxRough.fillStyle = 'rgba(130, 130, 130, 0.48)';
  ctxRough.fillRect(size * 0.22, 0, 52, size);
  ctxRough.fillRect(size * 0.68, 0, 52, size);

  // تراب متراكم على حواف الطريق الجبلي
  const dustAlpha = worn ? 0.88 : 0.56;
  const leftDust = ctxCol.createLinearGradient(0, 0, 128, 0);
  leftDust.addColorStop(0, `rgba(176,138,96,${dustAlpha})`);
  leftDust.addColorStop(1, 'rgba(176,138,96,0)');
  ctxCol.fillStyle = leftDust;
  ctxCol.fillRect(0, 0, 128, size);

  const rightDust = ctxCol.createLinearGradient(size, 0, size - 128, 0);
  rightDust.addColorStop(0, `rgba(176,138,96,${dustAlpha})`);
  rightDust.addColorStop(1, 'rgba(176,138,96,0)');
  ctxCol.fillStyle = rightDust;
  ctxCol.fillRect(size - 128, 0, 128, size);

  // خطوط جانبية صفراء/بيضاء باهتة وخط منتصف متقطع
  ctxCol.fillStyle = worn ? 'rgba(235, 224, 198, 0.35)' : 'rgba(240, 232, 210, 0.72)';
  ctxCol.fillRect(36, 0, 8, size);
  ctxCol.fillRect(size - 44, 0, 8, size);

  ctxCol.fillStyle = worn ? 'rgba(230, 186, 86, 0.52)' : 'rgba(242, 198, 78, 0.82)';
  for (let y = 16; y < size; y += 96) {
    ctxCol.fillRect(size / 2 - 6, y, 12, 54);
  }

  // تشققات ورقع عميقة واضحة في البروز (BumpMap)
  const crackCount = worn ? 28 : 10;
  ctxCol.strokeStyle = worn ? 'rgba(14, 13, 12, 0.88)' : 'rgba(14, 14, 16, 0.56)';
  ctxBump.strokeStyle = '#121212';
  ctxCol.lineWidth = worn ? 2.8 : 1.7;
  ctxBump.lineWidth = worn ? 3.5 : 2.1;
  for (let i = 0; i < crackCount; i++) {
    let cx = 48 + Math.random() * (size - 96);
    let cy = Math.random() * size;
    ctxCol.beginPath();
    ctxBump.beginPath();
    ctxCol.moveTo(cx, cy);
    ctxBump.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (Math.random() - 0.5) * 52;
      cy += (Math.random() - 0.5) * 48;
      ctxCol.lineTo(cx, cy);
      ctxBump.lineTo(cx, cy);
    }
    ctxCol.stroke();
    ctxBump.stroke();
  }
  if (worn) {
    // رقع أسفلت أقدم
    for (let i = 0; i < 8; i++) {
      const px = 64 + Math.random() * (size - 180);
      const py = Math.random() * (size - 90);
      const pw = 40 + Math.random() * 82;
      const ph = 28 + Math.random() * 54;
      ctxCol.fillStyle = 'rgba(20, 19, 18, 0.52)';
      ctxCol.fillRect(px, py, pw, ph);
      ctxBump.fillStyle = 'rgba(170, 170, 170, 0.35)';
      ctxBump.fillRect(px, py, pw, ph);
    }
  }

  return {
    map: finalizeTexture(cCol, anisotropy, 1, 1, true),
    bumpMap: finalizeTexture(cBump, anisotropy, 1, 1, false),
    roughnessMap: finalizeTexture(cRough, anisotropy, 1, 1, false),
  };
}

/** توليد ثلاث خرائط للطرق الترابية والحصوية اليمنية */
function makeDirtSet(isGravel: boolean, anisotropy: number): SurfaceMaterialMaps {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cCol.width = cBump.width = cRough.width = size;
  cCol.height = cBump.height = cRough.height = size;

  const ctxCol = cCol.getContext('2d')!;
  const ctxBump = cBump.getContext('2d')!;
  const ctxRough = cRough.getContext('2d')!;

  ctxCol.fillStyle = isGravel ? '#8c7050' : '#9c754d';
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#757575';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#f2f2f2';
  ctxRough.fillRect(0, 0, size, size);

  // أخاديد الإطارات الطولية
  ctxCol.fillStyle = isGravel ? 'rgba(78,60,42,0.4)' : 'rgba(104,72,44,0.38)';
  ctxCol.fillRect(size * 0.2, 0, 66, size);
  ctxCol.fillRect(size * 0.66, 0, 66, size);
  ctxBump.fillStyle = 'rgba(42,42,42,0.65)';
  ctxBump.fillRect(size * 0.2, 0, 66, size);
  ctxBump.fillRect(size * 0.66, 0, 66, size);

  // حصى وحجارة صغيرة بارزة
  const count = isGravel ? 12000 : 7500;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = (Math.random() - 0.5) * (isGravel ? 88 : 54);
    const r = Math.max(36, Math.min(235, (isGravel ? 140 : 156) + shade));
    const g = Math.max(30, Math.min(212, (isGravel ? 114 : 118) + shade * 0.85));
    const b = Math.max(24, Math.min(185, (isGravel ? 84 : 80) + shade * 0.68));
    const s = isGravel ? 2 + Math.random() * 5.8 : 2 + Math.random() * 4;

    ctxCol.fillStyle = `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`;
    ctxCol.fillRect(x, y, s, s);

    const bv = Math.max(40, Math.min(245, 130 + shade * 1.4));
    ctxBump.fillStyle = `rgb(${Math.floor(bv)},${Math.floor(bv)},${Math.floor(bv)})`;
    ctxBump.fillRect(x, y, s, s);
  }

  // حواف ترابية فاتحة
  const gradL = ctxCol.createLinearGradient(0, 0, 82, 0);
  gradL.addColorStop(0, 'rgba(184, 146, 100, 0.78)');
  gradL.addColorStop(1, 'rgba(184, 146, 100, 0)');
  ctxCol.fillStyle = gradL;
  ctxCol.fillRect(0, 0, 82, size);

  const gradR = ctxCol.createLinearGradient(size, 0, size - 82, 0);
  gradR.addColorStop(0, 'rgba(184, 146, 100, 0.78)');
  gradR.addColorStop(1, 'rgba(184, 146, 100, 0)');
  ctxCol.fillStyle = gradR;
  ctxCol.fillRect(size - 82, 0, 82, size);

  return {
    map: finalizeTexture(cCol, anisotropy, 1, 1, true),
    bumpMap: finalizeTexture(cBump, anisotropy, 1, 1, false),
    roughnessMap: finalizeTexture(cRough, anisotropy, 1, 1, false),
  };
}

/** خامة الصخور الجبلية اليمنية بدرجات رمادية وترابية وطبقات واضحة */
function makeTerrainSet(anisotropy: number): SurfaceMaterialMaps {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cCol.width = cBump.width = cRough.width = size;
  cCol.height = cBump.height = cRough.height = size;

  const ctxCol = cCol.getContext('2d')!;
  const ctxBump = cBump.getContext('2d')!;
  const ctxRough = cRough.getContext('2d')!;

  ctxCol.fillStyle = '#80766c';
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#7f7f7f';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#f2f2f2';
  ctxRough.fillRect(0, 0, size, size);

  // طبقات صخرية رسوبية وبركانية مائلة بدرجات رمادية وترابية
  for (let y = 0; y < size; y += 12) {
    const wave = Math.sin(y * 0.085);
    const shade = (wave + (Math.random() - 0.5)) * 28;
    const h = 8 + Math.random() * 14;
    const isGreyLayer = Math.random() < 0.45;
    if (isGreyLayer) {
      ctxCol.fillStyle = `rgba(${114 + shade}, ${110 + shade}, ${106 + shade}, 0.62)`;
    } else {
      ctxCol.fillStyle = `rgba(${146 + shade}, ${118 + shade * 0.78}, ${88 + shade * 0.56}, 0.58)`;
    }
    ctxCol.fillRect(0, y, size, h);
    const b = 108 + shade * 2.1;
    ctxBump.fillStyle = `rgba(${b}, ${b}, ${b}, 0.72)`;
    ctxBump.fillRect(0, y, size, h);
  }

  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 2 + Math.random() * 7;
    const pick = Math.random();
    if (pick < 0.34) {
      ctxCol.fillStyle = 'rgba(78, 75, 72, 0.48)';
      ctxBump.fillStyle = 'rgba(48, 48, 48, 0.52)';
    } else if (pick < 0.68) {
      ctxCol.fillStyle = 'rgba(166, 138, 102, 0.42)';
      ctxBump.fillStyle = 'rgba(218, 218, 218, 0.44)';
    } else {
      ctxCol.fillStyle = 'rgba(54, 52, 50, 0.4)';
      ctxBump.fillStyle = 'rgba(32, 32, 32, 0.5)';
    }
    ctxCol.fillRect(x, y, s, s);
    ctxBump.fillRect(x, y, s, s);
  }

  return {
    map: finalizeTexture(cCol, anisotropy, 24, 24, true),
    bumpMap: finalizeTexture(cBump, anisotropy, 24, 24, false),
    roughnessMap: finalizeTexture(cRough, anisotropy, 24, 24, false),
  };
}

/** واجهة بيت يمني حجري مع قمريات وأحزمة جصية بيضاء */
function makeYemeniHouseCanvas(darkStone: boolean): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = darkStone ? '#765e48' : '#b5946c';
  ctx.fillRect(0, 0, size, size);

  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const offset = (row % 2) * 14;
    for (let x = -offset; x < size; x += 28) {
      const d = Math.floor((Math.random() - 0.5) * 26);
      const base = darkStone ? [118, 94, 72] : [182, 148, 110];
      ctx.fillStyle = `rgb(${base[0] + d},${base[1] + d},${base[2] + d})`;
      ctx.fillRect(x + 1, y + 1, 26, 14);
    }
  }

  // أحزمة جصية بيضاء
  ctx.fillStyle = '#f2eadd';
  ctx.fillRect(0, 40, size, 9);
  ctx.fillRect(0, 126, size, 9);
  ctx.fillRect(0, 212, size, 10);

  const drawWindow = (wx: number, wy: number) => {
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(wx - 4, wy - 4, 34, 42);
    ctx.beginPath();
    ctx.arc(wx + 13, wy - 4, 17, Math.PI, 0);
    ctx.fill();
    // نوافذ وقمريات زرقاء مستوحاة من العمارة اليمنية في الصورة المرجعية
    ctx.fillStyle = '#2d6fa8';
    ctx.fillRect(wx + 1, wy + 2, 24, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(wx + 12, wy + 2, 2, 30);
    ctx.fillRect(wx + 1, wy + 16, 24, 2);
    ctx.beginPath();
    ctx.arc(wx + 13, wy - 3, 12, Math.PI, 0);
    ctx.fillStyle = '#4ea3e0';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wx + 13, wy - 3, 6.5, Math.PI, 0);
    ctx.fillStyle = '#dbeeff';
    ctx.fill();
  };

  drawWindow(34, 70);
  drawWindow(114, 70);
  drawWindow(192, 70);
  drawWindow(34, 156);
  drawWindow(192, 156);

  return c;
}

function makeContactShadowCanvas(): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(14, 10, 6, 0.88)');
  grad.addColorStop(0.55, 'rgba(14, 10, 6, 0.45)');
  grad.addColorStop(1, 'rgba(14, 10, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeDustCanvas(): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(224, 192, 146, 0.78)');
  grad.addColorStop(0.5, 'rgba(198, 162, 114, 0.38)');
  grad.addColorStop(1, 'rgba(198, 162, 114, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeSignCanvas(kind: 'bump' | 'curve' | 'slope' | 'fuel'): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  if (kind === 'fuel') {
    ctx.fillStyle = '#1f4d35';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#f2c144';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, size - 12, size - 12);
    ctx.fillStyle = '#f8f2e4';
    ctx.fillRect(42, 34, 34, 58);
    ctx.fillStyle = '#1f4d35';
    ctx.fillRect(48, 42, 22, 18);
    ctx.strokeStyle = '#f8f2e4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(76, 48);
    ctx.lineTo(90, 56);
    ctx.lineTo(90, 84);
    ctx.stroke();
    return c;
  }

  ctx.fillStyle = '#e7b538';
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(64, 10);
  ctx.lineTo(118, 112);
  ctx.lineTo(10, 112);
  ctx.closePath();
  ctx.fillStyle = '#f2c144';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#9e261b';
  ctx.stroke();

  ctx.fillStyle = '#1b1612';
  ctx.strokeStyle = '#1b1612';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'bump') {
    ctx.beginPath();
    ctx.moveTo(30, 92);
    ctx.lineTo(44, 92);
    ctx.quadraticCurveTo(64, 54, 84, 92);
    ctx.lineTo(98, 92);
    ctx.stroke();
  } else if (kind === 'curve') {
    ctx.beginPath();
    ctx.moveTo(46, 94);
    ctx.quadraticCurveTo(46, 62, 74, 58);
    ctx.lineTo(80, 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(78, 38);
    ctx.lineTo(90, 52);
    ctx.lineTo(72, 58);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(34, 94);
    ctx.lineTo(96, 64);
    ctx.lineTo(96, 94);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

/** لوحة مضيئة لمحطات الوقود اليمنية */
function makeFuelBannerCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#0f3622');
  grad.addColorStop(0.5, '#195434');
  grad.addColorStop(1, '#0f3622');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f2c144';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  // أيقونة مضخة صغيرة على اليمين واليسار
  ctx.fillStyle = '#f2c144';
  ctx.fillRect(28, 34, 28, 56);
  ctx.fillRect(456, 34, 28, 56);
  ctx.fillStyle = '#14442b';
  ctx.fillRect(33, 42, 18, 18);
  ctx.fillRect(461, 42, 18, 18);

  ctx.fillStyle = '#fff5dc';
  ctx.font = 'bold 44px Cairo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('محطة وقود / بترول', 256, 52);

  ctx.fillStyle = '#ffd670';
  ctx.font = 'bold 22px Cairo, Arial, sans-serif';
  ctx.fillText('ديزل • بنزين • إصلاح سريع', 256, 94);
  return c;
}

function imageToTexture(
  img: HTMLImageElement,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
): THREE.Texture {
  const tex = new THREE.Texture(img);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  anisotropy: number,
  custom?: LoadedGameAssets,
): ProceduralTextureSet {
  const asphalt = makeAsphaltSet(false, anisotropy);
  const wornAsphalt = makeAsphaltSet(true, anisotropy);
  const gravel = makeDirtSet(true, anisotropy);
  const dirt = makeDirtSet(false, anisotropy);
  const terrain = makeTerrainSet(anisotropy);

  if (custom?.asphaltImg) {
    asphalt.map = imageToTexture(custom.asphaltImg, anisotropy, 1, 1) as unknown as THREE.CanvasTexture;
    wornAsphalt.map = imageToTexture(custom.asphaltImg, anisotropy, 1, 1) as unknown as THREE.CanvasTexture;
  }
  if (custom?.rockImg) {
    terrain.map = imageToTexture(custom.rockImg, anisotropy, 24, 24) as unknown as THREE.CanvasTexture;
  }
  if (custom?.dirtImg) {
    dirt.map = imageToTexture(custom.dirtImg, anisotropy, 1, 1) as unknown as THREE.CanvasTexture;
    gravel.map = imageToTexture(custom.dirtImg, anisotropy, 1, 1) as unknown as THREE.CanvasTexture;
  }
  const houseWall = finalizeTexture(makeYemeniHouseCanvas(false), anisotropy, 1, 1, true);
  const houseWallDark = finalizeTexture(makeYemeniHouseCanvas(true), anisotropy, 1, 1, true);

  const contactShadow = finalizeTexture(makeContactShadowCanvas(), anisotropy, 1, 1, true);
  contactShadow.wrapS = contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  const dustParticle = finalizeTexture(makeDustCanvas(), anisotropy, 1, 1, true);
  dustParticle.wrapS = dustParticle.wrapT = THREE.ClampToEdgeWrapping;

  const signBump = finalizeTexture(makeSignCanvas('bump'), anisotropy, 1, 1, true);
  const signCurve = finalizeTexture(makeSignCanvas('curve'), anisotropy, 1, 1, true);
  const signSlope = finalizeTexture(makeSignCanvas('slope'), anisotropy, 1, 1, true);
  const signFuel = finalizeTexture(makeSignCanvas('fuel'), anisotropy, 1, 1, true);
  const fuelBanner = finalizeTexture(makeFuelBannerCanvas(), anisotropy, 1, 1, true);
  signBump.wrapS = signBump.wrapT = THREE.ClampToEdgeWrapping;
  signCurve.wrapS = signCurve.wrapT = THREE.ClampToEdgeWrapping;
  signSlope.wrapS = signSlope.wrapT = THREE.ClampToEdgeWrapping;
  signFuel.wrapS = signFuel.wrapT = THREE.ClampToEdgeWrapping;
  fuelBanner.wrapS = fuelBanner.wrapT = THREE.ClampToEdgeWrapping;

  const disposeSet = (s: SurfaceMaterialMaps) => {
    s.map.dispose();
    s.bumpMap.dispose();
    s.roughnessMap.dispose();
  };

  return {
    asphalt,
    wornAsphalt,
    gravel,
    dirt,
    terrain,
    houseWall,
    houseWallDark,
    contactShadow,
    dustParticle,
    signBump,
    signCurve,
    signSlope,
    signFuel,
    fuelBanner,
    dispose: () => {
      disposeSet(asphalt);
      disposeSet(wornAsphalt);
      disposeSet(gravel);
      disposeSet(dirt);
      disposeSet(terrain);
      houseWall.dispose();
      houseWallDark.dispose();
      contactShadow.dispose();
      dustParticle.dispose();
      signBump.dispose();
      signCurve.dispose();
      signSlope.dispose();
      signFuel.dispose();
      fuelBanner.dispose();
    },
  };
}
