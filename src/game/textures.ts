/**
 * مولّد الخامات الإجرائية (CanvasTextures) — بدون أي ملفات خارجية لضمان التحميل الفوري
 * جميع خامات الألوان تضبط على SRGBColorSpace مع أقصى دقة anisotropy.
 */

import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  wornAsphalt: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  terrain: THREE.CanvasTexture;
  houseWall: THREE.CanvasTexture;
  houseWallDark: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustParticle: THREE.CanvasTexture;
  signBump: THREE.CanvasTexture;
  signCurve: THREE.CanvasTexture;
  signSlope: THREE.CanvasTexture;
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

/** خامة الأسفلت أو الأسفلت المتهالك */
function makeAsphaltCanvas(worn: boolean): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = worn ? '#49443e' : '#393735';
  ctx.fillRect(0, 0, size, size);

  // حبيبات الأسفلت
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 42 + Math.floor(Math.random() * (worn ? 54 : 36));
    ctx.fillStyle = `rgb(${v + 4},${v},${v - 3})`;
    ctx.fillRect(x, y, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }

  // تراكم غبار رملي على الحواف
  const leftDust = ctx.createLinearGradient(0, 0, 125, 0);
  leftDust.addColorStop(0, worn ? 'rgba(176,142,102,0.82)' : 'rgba(165,134,96,0.52)');
  leftDust.addColorStop(1, 'rgba(176,142,102,0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 125, size);

  const rightDust = ctx.createLinearGradient(size, 0, size - 125, 0);
  rightDust.addColorStop(0, worn ? 'rgba(176,142,102,0.82)' : 'rgba(165,134,96,0.52)');
  rightDust.addColorStop(1, 'rgba(176,142,102,0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(size - 125, 0, 125, size);

  // خطوط المسار الباهتة في المنتصف
  ctx.fillStyle = worn ? 'rgba(222, 198, 134, 0.42)' : 'rgba(232, 212, 148, 0.68)';
  for (let y = 18; y < size; y += 96) {
    ctx.fillRect(size / 2 - 5, y, 10, 52);
  }

  // شقوق وحفر صغيرة في الأسفلت المتهالك
  if (worn) {
    ctx.strokeStyle = 'rgba(26, 22, 19, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      let cx = 60 + Math.random() * (size - 120);
      let cy = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 44;
        cy += (Math.random() - 0.5) * 44;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    // رقع أسفلت أغمق
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(34, 30, 27, 0.45)';
      ctx.fillRect(
        70 + Math.random() * (size - 180),
        Math.random() * (size - 70),
        36 + Math.random() * 68,
        24 + Math.random() * 44,
      );
    }
  }

  // آثار الإطارات
  ctx.fillStyle = 'rgba(22, 20, 18, 0.14)';
  ctx.fillRect(size * 0.24, 0, 44, size);
  ctx.fillRect(size * 0.68, 0, 44, size);

  return c;
}

/** خامة طريق حصوي أو ترابي جبلي */
function makeDirtCanvas(isGravel: boolean): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = isGravel ? '#8d7355' : '#9c7852';
  ctx.fillRect(0, 0, size, size);

  // مسارات الإطارات المضغوطة
  ctx.fillStyle = isGravel ? 'rgba(92,72,52,0.34)' : 'rgba(116,84,54,0.32)';
  ctx.fillRect(size * 0.2, 0, 62, size);
  ctx.fillRect(size * 0.68, 0, 62, size);

  // تدرج الحصى والغبار
  const count = isGravel ? 9500 : 6000;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = (Math.random() - 0.5) * (isGravel ? 76 : 48);
    const r = Math.max(40, Math.min(230, (isGravel ? 142 : 158) + shade));
    const g = Math.max(35, Math.min(210, (isGravel ? 118 : 122) + shade * 0.85));
    const b = Math.max(30, Math.min(185, (isGravel ? 88 : 84) + shade * 0.68));
    ctx.fillStyle = `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`;
    const s = isGravel ? 2 + Math.random() * 5 : 2 + Math.random() * 3.5;
    ctx.fillRect(x, y, s, s);
  }

  // حواف أفتح مليئة بالتراب
  const gradL = ctx.createLinearGradient(0, 0, 76, 0);
  gradL.addColorStop(0, 'rgba(182, 146, 102, 0.7)');
  gradL.addColorStop(1, 'rgba(182, 146, 102, 0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(0, 0, 76, size);

  const gradR = ctx.createLinearGradient(size, 0, size - 76, 0);
  gradR.addColorStop(0, 'rgba(182, 146, 102, 0.7)');
  gradR.addColorStop(1, 'rgba(182, 146, 102, 0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(size - 76, 0, 76, size);

  return c;
}

/** خامة التضاريس الصخرية اليمنية */
function makeTerrainCanvas(): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#9e7d57';
  ctx.fillRect(0, 0, size, size);

  // طبقات صخرية مائلة بألوان جبال القبيطة وتعز
  for (let y = 0; y < size; y += 16) {
    const shade = (Math.sin(y * 0.08) + Math.random() - 0.5) * 26;
    ctx.fillStyle = `rgba(${145 + shade}, ${110 + shade * 0.8}, ${74 + shade * 0.5}, 0.45)`;
    ctx.fillRect(0, y, size, 12 + Math.random() * 14);
  }

  // صخور دقيقة وتنويع لوني
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 2 + Math.random() * 6;
    const pick = Math.random();
    if (pick < 0.35) {
      ctx.fillStyle = 'rgba(104, 80, 58, 0.42)';
    } else if (pick < 0.7) {
      ctx.fillStyle = 'rgba(178, 146, 104, 0.38)';
    } else {
      ctx.fillStyle = 'rgba(72, 62, 52, 0.35)';
    }
    ctx.fillRect(x, y, s, s);
  }
  return c;
}

/** خامة جدار بيت يمني حجري مع قمريات بيضاء */
function makeYemeniHouseCanvas(darkStone: boolean): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = darkStone ? '#7b634e' : '#b79772';
  ctx.fillRect(0, 0, size, size);

  // أحجار الجدار الأفقية
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const offset = (row % 2) * 14;
    for (let x = -offset; x < size; x += 28) {
      const d = Math.floor((Math.random() - 0.5) * 24);
      const base = darkStone ? [120, 96, 74] : [182, 150, 114];
      ctx.fillStyle = `rgb(${base[0] + d},${base[1] + d},${base[2] + d})`;
      ctx.fillRect(x + 1, y + 1, 26, 14);
    }
  }

  // أحزمة جصية بيضاء يمنية بين الطوابق
  ctx.fillStyle = '#efe7d8';
  ctx.fillRect(0, 42, size, 8);
  ctx.fillRect(0, 128, size, 8);
  ctx.fillRect(0, 214, size, 10);

  // نوافذ وقمريات مقوسة
  const drawWindow = (wx: number, wy: number) => {
    // إطار جص أبيض
    ctx.fillStyle = '#f2eadc';
    ctx.fillRect(wx - 4, wy - 4, 34, 42);
    ctx.beginPath();
    ctx.arc(wx + 13, wy - 4, 17, Math.PI, 0);
    ctx.fill();

    // زجاج/خشب مظلم
    ctx.fillStyle = '#2d241c';
    ctx.fillRect(wx + 1, wy + 2, 24, 30);

    // قمرية ملونة فوق النافذة
    ctx.beginPath();
    ctx.arc(wx + 13, wy - 3, 12, Math.PI, 0);
    ctx.fillStyle = '#c88c42';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wx + 13, wy - 3, 7, Math.PI, 0);
    ctx.fillStyle = '#e8d8a6';
    ctx.fill();
  };

  drawWindow(36, 72);
  drawWindow(116, 72);
  drawWindow(192, 72);
  drawWindow(36, 158);
  drawWindow(192, 158);

  return c;
}

/** ظل التلامس الأرضي الناعم */
function makeContactShadowCanvas(): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 12, 8, 0.85)');
  grad.addColorStop(0.55, 'rgba(18, 12, 8, 0.45)');
  grad.addColorStop(1, 'rgba(18, 12, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** جزيئة غبار ناعمة */
function makeDustCanvas(): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(218, 186, 140, 0.72)');
  grad.addColorStop(0.55, 'rgba(196, 162, 118, 0.35)');
  grad.addColorStop(1, 'rgba(196, 162, 118, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** لوحة تحذيرية مثلثة للطريق */
function makeSignCanvas(kind: 'bump' | 'curve' | 'slope'): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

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

export function createProceduralTextures(anisotropy: number): ProceduralTextureSet {
  const asphalt = finalizeTexture(makeAsphaltCanvas(false), anisotropy, 1, 1, true);
  const wornAsphalt = finalizeTexture(makeAsphaltCanvas(true), anisotropy, 1, 1, true);
  const gravel = finalizeTexture(makeDirtCanvas(true), anisotropy, 1, 1, true);
  const dirt = finalizeTexture(makeDirtCanvas(false), anisotropy, 1, 1, true);
  const terrain = finalizeTexture(makeTerrainCanvas(), anisotropy, 24, 24, true);
  const houseWall = finalizeTexture(makeYemeniHouseCanvas(false), anisotropy, 1, 1, true);
  const houseWallDark = finalizeTexture(makeYemeniHouseCanvas(true), anisotropy, 1, 1, true);

  const contactShadow = finalizeTexture(makeContactShadowCanvas(), anisotropy, 1, 1, true);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  const dustParticle = finalizeTexture(makeDustCanvas(), anisotropy, 1, 1, true);
  dustParticle.wrapS = THREE.ClampToEdgeWrapping;
  dustParticle.wrapT = THREE.ClampToEdgeWrapping;

  const signBump = finalizeTexture(makeSignCanvas('bump'), anisotropy, 1, 1, true);
  const signCurve = finalizeTexture(makeSignCanvas('curve'), anisotropy, 1, 1, true);
  const signSlope = finalizeTexture(makeSignCanvas('slope'), anisotropy, 1, 1, true);
  signBump.wrapS = signBump.wrapT = THREE.ClampToEdgeWrapping;
  signCurve.wrapS = signCurve.wrapT = THREE.ClampToEdgeWrapping;
  signSlope.wrapS = signSlope.wrapT = THREE.ClampToEdgeWrapping;

  const all = [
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
  ];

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
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
