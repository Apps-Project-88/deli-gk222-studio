import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { ScannedPage } from '../types';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

// Keep PDF text layer ASCII-safe for StandardFonts.Helvetica (WinAnsi)
function toWinAnsiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ').trim();
}

/**
 * Builds a compact, print-ready multi-page PDF from scanned pages.
 * Embeds already-compressed JPEG bytes directly (zero re-inflation) and
 * overlays an invisible selectable OCR text layer when OCR data is present.
 */
export async function buildSearchablePdf(
  pages: ScannedPage[],
  title: string
): Promise<{ pdfBytes: Uint8Array; sizeKb: number }> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(title);
  pdfDoc.setCreator('DeliScan Studio (GK222)');
  pdfDoc.setProducer('DeliScan Studio');
  pdfDoc.setCreationDate(new Date());

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (const p of pages) {
    const jpgBytes = dataUrlToUint8Array(p.processedDataUrl);
    const jpgImage = await pdfDoc.embedJpg(jpgBytes);

    // Fit proportionally to A4 width (595.28pt) so printing is 1:1 clean
    const isLandscape = p.width > p.height * 1.1;
    const targetW = isLandscape ? 841.89 : 595.28;
    const scale = targetW / p.width;
    const pageW = targetW;
    const pageH = p.height * scale;

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width: pageW,
      height: pageH,
    });

    // Embed invisible searchable OCR text layer aligned to word bounding boxes
    if (p.ocr && p.ocr.words.length > 0 && p.ocr.width > 0 && p.ocr.height > 0) {
      const sx = pageW / p.ocr.width;
      const sy = pageH / p.ocr.height;
      for (const word of p.ocr.words) {
        const safe = toWinAnsiSafe(word.text);
        if (!safe) continue;
        const x = word.bbox.x0 * sx;
        const boxH = Math.max(6, (word.bbox.y1 - word.bbox.y0) * sy);
        const y = pageH - word.bbox.y1 * sy;
        const fontSize = Math.min(24, Math.max(6, boxH * 0.85));
        try {
          page.drawText(safe, {
            x,
            y,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
            opacity: 0,
          });
        } catch {
          // Skip unencodable glyph
        }
      }
    }
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  return {
    pdfBytes,
    sizeKb: Math.max(1, Math.round(pdfBytes.byteLength / 1024)),
  };
}
