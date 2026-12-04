/**
 * Compress an uploaded image file to a compact base64 data URL.
 * Scales down dimensions and applies aggressive WebP/JPEG compression
 * to minimize database storage size while keeping reference details readable.
 */
export async function compressImageToBase64(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WebP, etc.) are allowed.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to read the selected image.'));
      el.src = objectUrl;
    });

    const encodeAt = (maxDim: number, mime: string, quality: number): string => {
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * ratio));
      const height = Math.max(1, Math.round(img.height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL(mime, quality);
    };

    // Prefer WebP for best compression; fall back to JPEG if browser encodes PNG
    const webpProbe = encodeAt(32, 'image/webp', 0.4);
    const mime = webpProbe.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';

    const attempts: Array<[number, number]> = [
      [960, 0.45],
      [800, 0.35],
      [640, 0.28],
    ];

    let result = '';
    for (const [maxDim, quality] of attempts) {
      result = encodeAt(maxDim, mime, quality);
      // Stop early once compressed under ~90 KB
      if (result.length <= 120_000) break;
    }

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function estimateBase64Kb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.max(1, Math.round((b64.length * 3) / 4 / 1024));
}

export function downloadBase64Image(dataUrl: string, filenameBase: string): void {
  const mimeMatch = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,/);
  const rawExt = mimeMatch?.[1]?.toLowerCase() ?? 'jpg';
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${filenameBase}-reference.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
