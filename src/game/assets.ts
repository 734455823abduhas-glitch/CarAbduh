/**
 * نظام تحميل الأصول من public/assets/ مع نسبة تقدم حقيقية و Fallback برمجي نظيف.
 * يدعم إضافة الملفات الاختيارية في أي وقت دون تعديل الكود:
 * - public/assets/cockpit.png  (مقصورة شفافة مفرغة الزجاج)
 * - public/assets/asphalt.jpg  (خامة أسفلت)
 * - public/assets/rock.jpg     (خامة صخور الجبال)
 * - public/assets/dirt.jpg     (خامة تراب/حصى)
 */

export interface AssetProgress {
  percent: number;
  label: string;
  ready: boolean;
}

export interface LoadedGameAssets {
  cockpitPngUrl: string | null;
  asphaltImg: HTMLImageElement | null;
  rockImg: HTMLImageElement | null;
  dirtImg: HTMLImageElement | null;
}

const ASSET_BASE_URL = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const ASSET_PATHS = {
  cockpit: `${ASSET_BASE_URL}assets/cockpit.png`,
  asphalt: `${ASSET_BASE_URL}assets/asphalt.jpg`,
  rock: `${ASSET_BASE_URL}assets/rock.jpg`,
  dirt: `${ASSET_BASE_URL}assets/dirt.jpg`,
} as const;

function tryLoadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let done = false;
    const finish = (val: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), 1800);
    img.onload = () => {
      window.clearTimeout(timer);
      finish(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = url;
  });
}

let cachedAssets: LoadedGameAssets | null = null;

export function getCachedAssets(): LoadedGameAssets {
  return (
    cachedAssets ?? {
      cockpitPngUrl: null,
      asphaltImg: null,
      rockImg: null,
      dirtImg: null,
    }
  );
}

/**
 * تحميل اختياري للأصول مع إرسال نسبة التقدم لشاشة التحميل
 */
export async function loadGameAssets(
  onProgress?: (state: AssetProgress) => void,
): Promise<LoadedGameAssets> {
  if (cachedAssets) {
    onProgress?.({percent: 100, label: 'جاهز للانطلاق', ready: true});
    return cachedAssets;
  }

  const steps: Array<{key: keyof typeof ASSET_PATHS; label: string}> = [
    {key: 'asphalt', label: 'تهيئة خامات الأسفلت الجبلي...'},
    {key: 'rock', label: 'تجهيز تضاريس الصخور اليمنية...'},
    {key: 'dirt', label: 'تجهيز الطرق الفرعية والحصى...'},
    {key: 'cockpit', label: 'تحميل المقصورة الداخلية والمرايا...'},
  ];

  const results: Partial<Record<keyof typeof ASSET_PATHS, HTMLImageElement | null>> = {};
  let completed = 0;

  // تحميل متوازٍ حتى لا ينتظر كل ملف اختياري مهلة الملفات المفقودة قبله.
  const loaded = await Promise.all(
    steps.map(async (step) => {
      const image = await tryLoadImage(ASSET_PATHS[step.key]);
      completed += 1;
      onProgress?.({
        percent: Math.round(10 + (completed / steps.length) * 80),
        label: step.label,
        ready: false,
      });
      return [step.key, image] as const;
    }),
  );

  for (const [key, image] of loaded) results[key] = image;

  cachedAssets = {
    cockpitPngUrl: results.cockpit ? ASSET_PATHS.cockpit : null,
    asphaltImg: results.asphalt ?? null,
    rockImg: results.rock ?? null,
    dirtImg: results.dirt ?? null,
  };

  onProgress?.({percent: 100, label: 'جاهز للانطلاق', ready: true});
  return cachedAssets;
}
