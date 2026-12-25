// Backend accepts logo data URLs up to 90k characters (JSON body limit is 100 KB).
const MAX_LENGTH = 85_000;

/**
 * Shrinks an image file to fit `max`×`max` and returns it as a data URL: PNG
 * (keeps transparency) unless that's too big, then WebP.
 */
export function resizeImageToDataUrl(file: File, max = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const png = canvas.toDataURL('image/png');
      if (png.length <= MAX_LENGTH) return resolve(png);
      const webp = canvas.toDataURL('image/webp', 0.85);
      if (webp.length <= MAX_LENGTH) return resolve(webp);
      reject(new Error('Image is too detailed. Try a simpler logo.'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the image.'));
    };
    img.src = url;
  });
}
