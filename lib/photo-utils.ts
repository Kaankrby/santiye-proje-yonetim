export const MAX_PHOTOS_PER_ENTRY = 4;
const MAX_RAW_PHOTO_BYTES = 15 * 1024 * 1024; // 15 MB raw upload cap

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Fotoğraf dosyası okunamadı.'));
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Fotoğraf verisi dönüştürülemedi.'));
      }
    };
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel çözümlenemedi.'));
    img.src = src;
  });
}

/**
 * Compresses a browser image File to a lightweight JPEG data URL
 * (max 960px on the long edge, ~45–80 KB) for reliable JSONB storage
 * and fast mobile 4G loading without requiring external storage buckets.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options?: { maxDimension?: number; quality?: number },
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`Desteklenmeyen dosya türü: ${file.name}`);
  }
  if (file.size > MAX_RAW_PHOTO_BYTES) {
    throw new Error(
      `Fotoğraf boyutu çok yüksek (${Math.round(file.size / (1024 * 1024))} MB). En fazla 15 MB yüklenebilir.`,
    );
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined') {
    return rawDataUrl;
  }

  const maxDimension = options?.maxDimension ?? 960;
  const quality = options?.quality ?? 0.72;

  try {
    const img = await loadImage(rawDataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return rawDataUrl;

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressed = canvas.toDataURL('image/jpeg', quality);
    return compressed.length < rawDataUrl.length ? compressed : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}
