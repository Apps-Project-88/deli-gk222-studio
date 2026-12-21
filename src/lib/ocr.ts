import jsQR from 'jsqr';
import type { OcrResult, OcrWord } from '../types';

interface TesseractWorker {
  recognize: (image: string) => Promise<{
    data: {
      text: string;
      confidence: number;
      blocks?: Array<{
        paragraphs?: Array<{
          lines?: Array<{
            words?: Array<{
              text: string;
              bbox: { x0: number; y0: number; x1: number; y1: number };
            }>;
          }>;
        }>;
      }>;
    };
  }>;
  terminate: () => Promise<void>;
}

let cachedWorker: TesseractWorker | null = null;
let cachedLangKey = '';

export async function runOfflineOcr(
  dataUrl: string,
  width: number,
  height: number,
  languages: string[] = ['eng'],
  onProgress?: (pct: number) => void
): Promise<OcrResult> {
  const langKey = (languages.length ? languages : ['eng']).join('+');

  if (!cachedWorker || cachedLangKey !== langKey) {
    if (cachedWorker) {
      await cachedWorker.terminate().catch(() => {});
      cachedWorker = null;
    }
    const Tesseract = await import('tesseract.js');
    const worker = await Tesseract.createWorker(langKey, 1, {
      logger: (m: { status?: string; progress?: number }) => {
        if (onProgress && typeof m.progress === 'number') {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });
    cachedWorker = worker as unknown as TesseractWorker;
    cachedLangKey = langKey;
  }

  const res = await cachedWorker.recognize(dataUrl);
  const words: OcrWord[] = [];
  for (const block of res.data.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        for (const w of line.words || []) {
          if (w.text && w.text.trim()) {
            words.push({ text: w.text.trim(), bbox: w.bbox });
          }
        }
      }
    }
  }

  return {
    text: (res.data.text || '').trim(),
    words,
    width,
    height,
    confidence: Math.round(res.data.confidence || 0),
  };
}

interface NativeBarcodeDetector {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
}

export async function detectBarcodesAndQr(canvas: HTMLCanvasElement): Promise<string[]> {
  const results = new Set<string>();

  // 1. Native Chrome/Edge BarcodeDetector (supports 1D barcodes + QR + DataMatrix + PDF417)
  try {
    const Win = window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
    };
    if (Win.BarcodeDetector) {
      const detector = new Win.BarcodeDetector({
        formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'data_matrix'],
      });
      const found = await detector.detect(canvas);
      for (const item of found) {
        if (item.rawValue) results.add(item.rawValue.trim());
      }
    }
  } catch {
    // Fallback below
  }

  // 2. Fallback QR reader via jsQR (works in Safari, Firefox, and Chrome)
  if (results.size === 0) {
    try {
      const scale = Math.min(1, 900 / Math.max(canvas.width, canvas.height));
      const w = Math.round(canvas.width * scale);
      const h = Math.round(canvas.height * scale);
      const tmp = document.createElement('canvas');
      tmp.width = w;
      tmp.height = h;
      const ctx = tmp.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(canvas, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const code = jsQR(imgData.data, w, h);
      if (code?.data) results.add(code.data.trim());
    } catch {
      // ignore
    }
  }

  return Array.from(results);
}
