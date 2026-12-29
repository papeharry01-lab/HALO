/**
 * Lightweight zero-dependency dominant color extractor for dynamic
 * "From the music" Overglow backgrounds and accent hues.
 * Samples down to 24x24 pixels on an offscreen canvas so RAM overhead is negligible.
 */

export interface ExtractedPalette {
  bgBase: string;
  glowA: string;
  glowB: string;
  glowC: string;
  accent: string;
  accentText: string;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const cache = new Map<string, ExtractedPalette>();

export function extractPaletteFromImage(url: string | undefined): Promise<ExtractedPalette | null> {
  if (!url) return Promise.resolve(null);
  const cached = cache.get(url);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;
        let bestSat = -1;
        let accentH = 18;
        let accentS = 0.55;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          const [h, s, l] = rgbToHsl(r, g, b);
          if (l > 0.08 && l < 0.92) {
            sumR += r;
            sumG += g;
            sumB += b;
            count++;
          }
          const score = s * (1 - Math.abs(l - 0.58) * 1.4);
          if (score > bestSat && l > 0.2 && l < 0.88) {
            bestSat = score;
            accentH = h;
            accentS = Math.max(0.32, Math.min(0.75, s));
          }
        }

        if (count === 0) {
          resolve(null);
          return;
        }

        const avgH = rgbToHsl(sumR / count, sumG / count, sumB / count)[0];
        const palette: ExtractedPalette = {
          bgBase: hslToHex(avgH, 0.2, 0.14),
          glowA: hslToHex(accentH, Math.min(0.45, accentS * 0.72), 0.36),
          glowB: hslToHex((avgH + 28) % 360, 0.28, 0.28),
          glowC: hslToHex((accentH + 332) % 360, 0.24, 0.2),
          accent: hslToHex(accentH, Math.min(0.72, accentS * 0.95 + 0.12), 0.82),
          accentText: hslToHex(accentH, 0.34, 0.11),
        };
        if (cache.size > 40) {
          const first = cache.keys().next().value;
          if (first) cache.delete(first);
        }
        cache.set(url, palette);
        resolve(palette);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = url;
  });
}
