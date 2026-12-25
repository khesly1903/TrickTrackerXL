const SIZE = 160;
const MAX_CHARS = 80_000; // matches the API limit (request bodies stay well under 100 KB)

const IMAGE_TYPES = /^image\/(png|jpeg|webp|svg\+xml)$/;
const TYPE_ERROR = 'Use a PNG, JPEG, WebP or SVG image.';
/** For <input accept>. */
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml';

const isSvg = (file: File) => file.type === 'image/svg+xml';

const readDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });

// SVGs go through an <img> (createImageBitmap doesn't take them everywhere); ones
// without a size get 512px so they rasterise sharply.
async function loadImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (!isSvg(file)) {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height };
  }
  const img = new Image();
  img.src = await readDataUrl(file);
  await img.decode().catch(() => {
    throw new Error('Could not read the SVG.');
  });
  const width = img.naturalWidth || 512;
  const height = img.naturalHeight || 512;
  return { source: img, width, height };
}

// Square-crops and downsizes an uploaded image into a small data URL for a badge.
export async function toBadgeImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.test(file.type)) throw new Error(TYPE_ERROR);
  const { source, width, height } = await loadImage(file);
  const side = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not read the image.');
  ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  for (const quality of [0.9, 0.75, 0.6]) {
    const webp = canvas.toDataURL('image/webp', quality);
    const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_CHARS) return url;
  }
  throw new Error('That image is too detailed — try a simpler one.');
}

const LOGO_MAX_SIDE = 320;
const LOGO_MAX_CHARS = 45_000; // matches the API limit (both logos fit one request)

// Downsizes a logo (keeps its shape and transparency) into a small data URL.
// A small enough SVG stays vector (sharp at any print size); a big one is rasterised.
export async function toLogoImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.test(file.type)) throw new Error(TYPE_ERROR);
  if (isSvg(file)) {
    const url = await readDataUrl(file);
    if (url.startsWith('data:image/svg+xml;base64,') && url.length <= LOGO_MAX_CHARS) return url;
  }
  const { source, width, height } = await loadImage(file);
  const scale = Math.min(isSvg(file) ? Infinity : 1, LOGO_MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not read the image.');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.92, 0.8, 0.65]) {
    const webp = canvas.toDataURL('image/webp', quality);
    // No WebP encoder (older Safari): PNG keeps the transparency.
    const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
    if (url.length <= LOGO_MAX_CHARS) return url;
  }
  throw new Error('That logo is too detailed — try a simpler or smaller one.');
}
