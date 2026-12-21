import type {
  CompressionProfile,
  CompressionProfileId,
  FilterMode,
  Point2D,
  QuadPoints,
} from '../types';

export const COMPRESSION_PROFILES: Record<CompressionProfileId, CompressionProfile> = {
  receipt: {
    id: 'receipt',
    label: 'Petty Receipt · Ultra-Light',
    shortLabel: 'Petty Receipt',
    description: 'Compact & crisp for small receipts, claims & daily filing',
    maxEdgePx: 1100,
    jpegQuality: 0.62,
    targetKb: '~35–75 KB/pg',
    dpiLabel: '140 DPI',
  },
  balanced: {
    id: 'balanced',
    label: 'Print & View · Balanced',
    shortLabel: 'Print & View',
    description: 'Sharp enough to print & read clearly without wasting storage',
    maxEdgePx: 1650,
    jpegQuality: 0.72,
    targetKb: '~90–170 KB/pg',
    dpiLabel: '200 DPI',
  },
  sharp: {
    id: 'sharp',
    label: 'Contracts · Sharp 300 DPI',
    shortLabel: 'Sharp 300 DPI',
    description: 'Fine print, legal contracts & small signatures',
    maxEdgePx: 2480,
    jpegQuality: 0.82,
    targetKb: '~240–420 KB/pg',
    dpiLabel: '300 DPI',
  },
  raw: {
    id: 'raw',
    label: 'Full 8MP Sensor',
    shortLabel: 'Full 8MP',
    description: 'Native GK222 3264×2448 resolution',
    maxEdgePx: 3264,
    jpegQuality: 0.9,
    targetKb: '~600+ KB/pg',
    dpiLabel: 'Max',
  },
};

export const FULL_QUAD: QuadPoints = [
  { x: 0.02, y: 0.02 },
  { x: 0.98, y: 0.02 },
  { x: 0.98, y: 0.98 },
  { x: 0.02, y: 0.98 },
];

/**
 * Fast document quad detector optimized for overhead scanners (like Deli GK222)
 * where light paper sits on a darker mat/desk.
 */
export function detectDocumentQuad(
  source: HTMLCanvasElement | HTMLVideoElement
): { quad: QuadPoints; confidence: number } | null {
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!sw || !sh) return null;

  const scale = Math.min(1, 320 / Math.max(sw, sh));
  const w = Math.max(64, Math.round(sw * scale));
  const h = Math.max(48, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h).data;

  // 1. Estimate background mat luminance from outer 5% border ring
  const lum = new Uint8Array(w * h);
  let borderSum = 0;
  let borderCount = 0;
  const bx = Math.max(4, Math.floor(w * 0.05));
  const by = Math.max(4, Math.floor(h * 0.05));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const l = (img[idx] * 77 + img[idx + 1] * 150 + img[idx + 2] * 29) >> 8;
      lum[y * w + x] = l;
      if (x < bx || x >= w - bx || y < by || y >= h - by) {
        borderSum += l;
        borderCount++;
      }
    }
  }
  const bgLum = borderCount > 0 ? borderSum / borderCount : 40;
  const thresh = Math.min(210, Math.max(bgLum + 38, 105));

  // 2. Build foreground mask + find largest connected component
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (lum[i] >= thresh) mask[i] = 1;
  }

  const visited = new Uint8Array(w * h);
  let bestPixels: number[] = [];
  const queue = new Int32Array(w * h);

  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      const start = y * w + x;
      if (!mask[start] || visited[start]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      const comp: number[] = [];

      while (head < tail) {
        const cur = queue[head++];
        comp.push(cur);
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx > 0 && mask[cur - 1] && !visited[cur - 1]) {
          visited[cur - 1] = 1;
          queue[tail++] = cur - 1;
        }
        if (cx < w - 1 && mask[cur + 1] && !visited[cur + 1]) {
          visited[cur + 1] = 1;
          queue[tail++] = cur + 1;
        }
        if (cy > 0 && mask[cur - w] && !visited[cur - w]) {
          visited[cur - w] = 1;
          queue[tail++] = cur - w;
        }
        if (cy < h - 1 && mask[cur + w] && !visited[cur + w]) {
          visited[cur + w] = 1;
          queue[tail++] = cur + w;
        }
      }

      if (comp.length > bestPixels.length) {
        bestPixels = comp;
      }
    }
  }

  const areaRatio = bestPixels.length / (w * h);
  if (areaRatio < 0.06 || areaRatio > 0.96) return null;

  // 3. Collect boundary pixels of the paper component and compute 2D Convex Hull
  const boundary: Array<[number, number]> = [];
  for (let i = 0; i < bestPixels.length; i++) {
    const p = bestPixels[i];
    const x = p % w;
    const y = (p - x) / w;
    if (
      x === 0 ||
      x === w - 1 ||
      y === 0 ||
      y === h - 1 ||
      !mask[p - 1] ||
      !mask[p + 1] ||
      !mask[p - w] ||
      !mask[p + w]
    ) {
      boundary.push([x, y]);
    }
  }
  if (boundary.length < 4) return null;

  // Andrew's monotone chain convex hull
  boundary.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: Array<[number, number]> = [];
  for (const pt of boundary) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) {
      lower.pop();
    }
    lower.push(pt);
  }
  const upper: Array<[number, number]> = [];
  for (let i = boundary.length - 1; i >= 0; i--) {
    const pt = boundary[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) {
      upper.pop();
    }
    upper.push(pt);
  }
  lower.pop();
  upper.pop();
  const hull = lower.concat(upper);
  if (hull.length < 3) return null;

  // 4. Rotating Calipers: find exact Minimum-Area RIGID 90° Rectangle enclosing the paper
  // This guarantees ZERO perspective shear and preserves exact original text/table geometry!
  let bestArea = Infinity;
  let bestCorners: Array<[number, number]> | null = null;

  for (let i = 0; i < hull.length; i++) {
    const p1 = hull[i];
    const p2 = hull[(i + 1) % hull.length];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const ux = dx / len;
    const uy = dy / len;
    const vx = -uy;
    const vy = ux;

    let minU = Infinity,
      maxU = -Infinity,
      minV = Infinity,
      maxV = -Infinity;
    for (let j = 0; j < hull.length; j++) {
      const px = hull[j][0];
      const py = hull[j][1];
      const pu = px * ux + py * uy;
      const pv = px * vx + py * vy;
      if (pu < minU) minU = pu;
      if (pu > maxU) maxU = pu;
      if (pv < minV) minV = pv;
      if (pv > maxV) maxV = pv;
    }

    const area = (maxU - minU) * (maxV - minV);
    if (area < bestArea) {
      bestArea = area;
      // Add tiny 0.5% outward safety pad so border text is never sliced off
      const padU = (maxU - minU) * 0.005;
      const padV = (maxV - minV) * 0.005;
      const u0 = minU - padU;
      const u1 = maxU + padU;
      const v0 = minV - padV;
      const v1 = maxV + padV;
      bestCorners = [
        [u0 * ux + v0 * vx, u0 * uy + v0 * vy],
        [u1 * ux + v0 * vx, u1 * uy + v0 * vy],
        [u1 * ux + v1 * vx, u1 * uy + v1 * vy],
        [u0 * ux + v1 * vx, u0 * uy + v1 * vy],
      ];
    }
  }

  if (!bestCorners) return null;

  // Order rigid corners strictly clockwise starting from Top-Left (smallest x+y)
  const cx = bestCorners.reduce((s, p) => s + p[0], 0) / 4;
  const cy = bestCorners.reduce((s, p) => s + p[1], 0) / 4;
  const sorted = [...bestCorners].sort(
    (a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)
  );
  // Rotate sorted list so index 0 is the corner closest to top-left (min x + y)
  let tlIdx = 0;
  let bestSum = Infinity;
  for (let i = 0; i < 4; i++) {
    const s = sorted[i][0] + sorted[i][1];
    if (s < bestSum) {
      bestSum = s;
      tlIdx = i;
    }
  }
  const ordered = [
    sorted[tlIdx],
    sorted[(tlIdx + 1) % 4],
    sorted[(tlIdx + 2) % 4],
    sorted[(tlIdx + 3) % 4],
  ];

  const clamp = (v: number) => Math.max(0.003, Math.min(0.997, v));
  const quad: QuadPoints = [
    { x: clamp(ordered[0][0] / w), y: clamp(ordered[0][1] / h) },
    { x: clamp(ordered[1][0] / w), y: clamp(ordered[1][1] / h) },
    { x: clamp(ordered[2][0] / w), y: clamp(ordered[2][1] / h) },
    { x: clamp(ordered[3][0] / w), y: clamp(ordered[3][1] / h) },
  ];

  // Validate quad sanity (non-degenerate width/height)
  const topW = Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y);
  const botW = Math.hypot(quad[2].x - quad[3].x, quad[2].y - quad[3].y);
  const leftH = Math.hypot(quad[3].x - quad[0].x, quad[3].y - quad[0].y);
  const rightH = Math.hypot(quad[2].x - quad[1].x, quad[2].y - quad[1].y);
  if (Math.min(topW, botW, leftH, rightH) < 0.12) return null;

  return { quad, confidence: Math.min(1, areaRatio * 2.2) };
}

/**
 * Solves 8-DOF homography mapping destination rectangle (0..dstW, 0..dstH) -> source quad
 * so we can inverse-map every destination pixel cleanly with bilinear interpolation.
 */
function computeHomography(
  srcPts: [number, number][],
  dstPts: [number, number][]
): number[] {
  // Solve A * h = b for 8 unknowns (h8 = 1)
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = srcPts[i];
    const [u, v] = dstPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  // Gaussian elimination with partial pivoting
  const n = 8;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(A[r][i]) > Math.abs(A[maxRow][i])) maxRow = r;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];

    const pivot = A[i][i] || 1e-12;
    for (let c = i; c < n; c++) A[i][c] /= pivot;
    b[i] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = A[r][i];
      for (let c = i; c < n; c++) A[r][c] -= factor * A[i][c];
      b[r] -= factor * b[i];
    }
  }
  return [...b, 1];
}

export function perspectiveWarp(
  source: HTMLCanvasElement,
  quad: QuadPoints,
  maxEdgePx = 2200
): HTMLCanvasElement {
  const sw = source.width;
  const sh = source.height;
  const pts: [number, number][] = quad.map((p) => [p.x * sw, p.y * sh]);

  const topW = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  const botW = Math.hypot(pts[2][0] - pts[3][0], pts[2][1] - pts[3][1]);
  const leftH = Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]);
  const rightH = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);

  let outW = Math.max(120, Math.round((topW + botW) / 2));
  let outH = Math.max(120, Math.round((leftH + rightH) / 2));
  const longest = Math.max(outW, outH);
  if (longest > maxEdgePx) {
    const scale = maxEdgePx / longest;
    outW = Math.round(outW * scale);
    outH = Math.round(outH * scale);
  }

  const dstPts: [number, number][] = [
    [0, 0],
    [outW - 1, 0],
    [outW - 1, outH - 1],
    [0, outH - 1],
  ];
  // Inverse homography: dst -> src
  const H = computeHomography(dstPts, pts);

  const srcCtx = source.getContext('2d', { willReadFrequently: true })!;
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const outCtx = out.getContext('2d', { willReadFrequently: true })!;
  const outImg = outCtx.createImageData(outW, outH);
  const dst = outImg.data;

  const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = H;
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = h6 * x + h7 * y + h8;
      const sx = (h0 * x + h1 * y + h2) / denom;
      const sy = (h3 * x + h4 * y + h5) / denom;
      const dstIdx = (y * outW + x) * 4;

      if (sx < 0 || sy < 0 || sx >= sw - 1 || sy >= sh - 1) {
        dst[dstIdx] = 255;
        dst[dstIdx + 1] = 255;
        dst[dstIdx + 2] = 255;
        dst[dstIdx + 3] = 255;
        continue;
      }

      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      dst[dstIdx] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
      dst[dstIdx + 1] =
        srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11;
      dst[dstIdx + 2] =
        srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11;
      dst[dstIdx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return out;
}

/**
 * Document enhancement filters:
 * - crisp: background illumination normalization -> pure white paper + rich dark text & colored stamps
 * - bw: fast integral-image adaptive thresholding (B&W photocopy)
 * - grayscale: clean contrast-stretched grayscale
 * - original: clean color with slight auto-white balance
 */
export function enhanceDocument(source: HTMLCanvasElement, filter: FilterMode): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);

  if (filter === 'original') return out;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  if (filter === 'crisp') {
    // Estimate local illumination by downscaling strongly then upscaling smoothly
    const bw = Math.max(24, Math.round(w / 28));
    const bh = Math.max(24, Math.round(h / 28));
    const bgSmall = document.createElement('canvas');
    bgSmall.width = bw;
    bgSmall.height = bh;
    const bsCtx = bgSmall.getContext('2d')!;
    bsCtx.filter = 'blur(3px)';
    bsCtx.drawImage(source, 0, 0, bw, bh);

    const bgFull = document.createElement('canvas');
    bgFull.width = w;
    bgFull.height = h;
    const bfCtx = bgFull.getContext('2d', { willReadFrequently: true })!;
    bfCtx.imageSmoothingEnabled = true;
    bfCtx.drawImage(bgSmall, 0, 0, w, h);
    const bgData = bfCtx.getImageData(0, 0, w, h).data;

    for (let i = 0; i < d.length; i += 4) {
      const bgR = Math.max(90, bgData[i]);
      const bgG = Math.max(90, bgData[i + 1]);
      const bgB = Math.max(90, bgData[i + 2]);

      let r = (d[i] / bgR) * 255;
      let g = (d[i + 1] / bgG) * 255;
      let b = (d[i + 2] / bgB) * 255;

      // Gentle white-point snap (238) + midtone darkening so fine gray print & table borders stay crisp
      r = r > 238 ? 255 : Math.max(0, Math.pow(Math.min(1, r / 238), 1.22) * 238);
      g = g > 238 ? 255 : Math.max(0, Math.pow(Math.min(1, g / 238), 1.22) * 238);
      b = b > 238 ? 255 : Math.max(0, Math.pow(Math.min(1, b / 238), 1.22) * 238);

      d[i] = r > 255 ? 255 : r;
      d[i + 1] = g > 255 ? 255 : g;
      d[i + 2] = b > 255 ? 255 : b;
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (filter === 'grayscale') {
    for (let i = 0; i < d.length; i += 4) {
      let l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      l = Math.max(0, Math.min(255, Math.round((l - 20) * 1.15)));
      d[i] = d[i + 1] = d[i + 2] = l;
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (filter === 'bw') {
    // Fast adaptive thresholding using integral image
    const gray = new Uint8Array(w * h);
    const integral = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const l = (d[idx] * 77 + d[idx + 1] * 150 + d[idx + 2] * 29) >> 8;
        gray[y * w + x] = l;
        rowSum += l;
        integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
      }
    }

    const r = Math.max(10, Math.round(Math.min(w, h) / 48));
    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - r);
      const y2 = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - r);
        const x2 = Math.min(w - 1, x + r);
        const count = (x2 - x1 + 1) * (y2 - y1 + 1);
        const sum =
          integral[(y2 + 1) * (w + 1) + (x2 + 1)] -
          integral[y1 * (w + 1) + (x2 + 1)] -
          integral[(y2 + 1) * (w + 1) + x1] +
          integral[y1 * (w + 1) + x1];
        const mean = sum / count;
        const val = gray[y * w + x] < mean * 0.88 ? 18 : 255;
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = val;
      }
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  return out;
}

export function rotateCanvas(
  source: HTMLCanvasElement,
  rotation: 0 | 90 | 180 | 270
): HTMLCanvasElement {
  if (rotation === 0) return source;
  const swapped = rotation === 90 || rotation === 270;
  const out = document.createElement('canvas');
  out.width = swapped ? source.height : source.width;
  out.height = swapped ? source.width : source.height;
  const ctx = out.getContext('2d')!;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return out;
}

export function compressToJpeg(
  source: HTMLCanvasElement,
  profileId: CompressionProfileId
): { dataUrl: string; width: number; height: number; sizeKb: number } {
  const profile = COMPRESSION_PROFILES[profileId];
  let w = source.width;
  let h = source.height;
  const longest = Math.max(w, h);

  let target = source;
  if (longest > profile.maxEdgePx) {
    const scale = profile.maxEdgePx / longest;
    w = Math.round(w * scale);
    h = Math.round(h * scale);
    target = document.createElement('canvas');
    target.width = w;
    target.height = h;
    const ctx = target.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, w, h);
  }

  const dataUrl = target.toDataURL('image/jpeg', profile.jpegQuality);
  const base64Len = dataUrl.length - 'data:image/jpeg;base64,'.length;
  const bytes = Math.round((base64Len * 3) / 4);
  const sizeKb = Math.max(1, Math.round(bytes / 1024));
  return { dataUrl, width: w, height: h, sizeKb };
}

export type BookCurveMode = 'auto' | 'strong' | 'off';

export interface BookFlattenOptions {
  curveMode: BookCurveMode;
  cleanSpineShadow: boolean;
  removeFingers: boolean;
  gutterMarginPct?: number;
}

export function splitBookSpread(
  source: HTMLCanvasElement,
  gutterMarginPct = 0.015
): [HTMLCanvasElement, HTMLCanvasElement] {
  const w = source.width;
  const h = source.height;
  const half = Math.floor(w / 2);
  const margin = Math.floor(w * gutterMarginPct);

  const left = document.createElement('canvas');
  left.width = Math.max(60, half - margin);
  left.height = h;
  left.getContext('2d')!.drawImage(source, 0, 0, left.width, h, 0, 0, left.width, h);

  const right = document.createElement('canvas');
  right.width = Math.max(60, w - half - margin);
  right.height = h;
  right
    .getContext('2d')!
    .drawImage(source, half + margin, 0, right.width, h, 0, 0, right.width, h);

  return [left, right];
}

function smoothArray(arr: Float32Array, radius: number): Float32Array {
  const n = arr.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let cnt = 0;
    const a = Math.max(0, i - radius);
    const b = Math.min(n - 1, i + radius);
    for (let j = a; j <= b; j++) {
      sum += arr[j];
      cnt++;
    }
    out[i] = cnt > 0 ? sum / cnt : arr[i];
  }
  return out;
}

function eraseSpineShadowOnPage(canvas: HTMLCanvasElement, spineSide: 'right' | 'left') {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const bandW = Math.max(12, Math.round(w * 0.22));

  // Estimate clean paper white from the flat middle of the page
  let refSamples: number[] = [];
  const midX0 = Math.round(w * 0.35);
  const midX1 = Math.round(w * 0.65);
  for (let y = Math.round(h * 0.1); y < Math.round(h * 0.9); y += 6) {
    for (let x = midX0; x < midX1; x += 6) {
      const idx = (y * w + x) * 4;
      refSamples.push((d[idx] * 77 + d[idx + 1] * 150 + d[idx + 2] * 29) >> 8);
    }
  }
  refSamples.sort((a, b) => a - b);
  const paperRef = refSamples.length ? refSamples[Math.floor(refSamples.length * 0.88)] : 235;
  if (paperRef < 120) return;

  for (let bx = 0; bx < bandW; bx++) {
    const x = spineSide === 'right' ? w - 1 - bx : bx;
    const colLums: number[] = [];
    for (let y = Math.round(h * 0.08); y < Math.round(h * 0.92); y += 3) {
      const idx = (y * w + x) * 4;
      colLums.push((d[idx] * 77 + d[idx + 1] * 150 + d[idx + 2] * 29) >> 8);
    }
    colLums.sort((a, b) => a - b);
    const colPaper = colLums.length ? colLums[Math.floor(colLums.length * 0.85)] : paperRef;
    if (colPaper >= paperRef - 4 || colPaper < 65) continue;

    // Smooth falloff from spine edge inward
    const fade = 1 - bx / bandW;
    const gain = 1 + (paperRef / colPaper - 1) * (0.45 + 0.55 * fade);
    const clampedGain = Math.min(2.1, Math.max(1, gain));

    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      d[idx] = Math.min(255, Math.round(d[idx] * clampedGain));
      d[idx + 1] = Math.min(255, Math.round(d[idx + 1] * clampedGain));
      d[idx + 2] = Math.min(255, Math.round(d[idx + 2] * clampedGain));
    }
  }
  ctx.putImageData(img, 0, 0);
}

function cleanOuterEdgeFingers(canvas: HTMLCanvasElement, outerSide: 'left' | 'right') {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const marginW = Math.max(10, Math.round(w * 0.085));

  for (let y = 0; y < h; y++) {
    for (let bx = 0; bx < marginW; bx++) {
      const x = outerSide === 'left' ? bx : w - 1 - bx;
      const idx = (y * w + x) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      // Standard YCbCr/RGB skin-hue cluster check on outer page margin
      const isSkin =
        r > 85 &&
        g > 35 &&
        b > 18 &&
        r > g &&
        r > b &&
        r - Math.min(g, b) > 18 &&
        Math.abs(r - g) > 10;
      if (isSkin) {
        d[idx] = 248;
        d[idx + 1] = 248;
        d[idx + 2] = 248;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Overhead Book Curve Auto-Correction:
 * 1. Traces real curved top & bottom paper contours across the open book on the dark GK222 mat.
 * 2. Auto-detects the exact center spine crease X.
 * 3. Unwarps vertical page bowing + horizontal spine foreshortening per page using bilinear sampling.
 * 4. Optionally flattens dark center spine shadow and cleans thumb/finger edges.
 */
export function flattenAndSplitBookSpread(
  source: HTMLCanvasElement,
  opts: BookFlattenOptions
): [HTMLCanvasElement, HTMLCanvasElement] {
  if (opts.curveMode === 'off') {
    const [l, r] = splitBookSpread(source, opts.gutterMarginPct ?? 0.012);
    if (opts.cleanSpineShadow) {
      eraseSpineShadowOnPage(l, 'right');
      eraseSpineShadowOnPage(r, 'left');
    }
    if (opts.removeFingers) {
      cleanOuterEdgeFingers(l, 'left');
      cleanOuterEdgeFingers(r, 'right');
    }
    return [l, r];
  }

  const sw = source.width;
  const sh = source.height;
  const scale = Math.min(1, 320 / Math.max(sw, sh));
  const w = Math.max(80, Math.round(sw * scale));
  const h = Math.max(60, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wCtx = work.getContext('2d', { willReadFrequently: true })!;
  wCtx.drawImage(source, 0, 0, w, h);
  const wData = wCtx.getImageData(0, 0, w, h).data;

  // Estimate dark mat background luminance from outer border
  const lum = new Uint8Array(w * h);
  let borderSum = 0;
  let borderCnt = 0;
  const bx = Math.max(4, Math.floor(w * 0.04));
  const by = Math.max(4, Math.floor(h * 0.04));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const l = (wData[idx] * 77 + wData[idx + 1] * 150 + wData[idx + 2] * 29) >> 8;
      lum[y * w + x] = l;
      if (x < bx || x >= w - bx || y < by || y >= h - by) {
        borderSum += l;
        borderCnt++;
      }
    }
  }
  const bgLum = borderCnt > 0 ? borderSum / borderCnt : 38;
  const paperThresh = Math.min(195, Math.max(bgLum + 32, 95));

  // Trace topY[x] & botY[x] per column
  const rawTop = new Float32Array(w);
  const rawBot = new Float32Array(w);
  const validCol = new Uint8Array(w);
  let xLeft = w;
  let xRight = 0;

  for (let x = 2; x < w - 2; x++) {
    let top = -1;
    let bot = -1;
    for (let y = 2; y < h - 2; y++) {
      if (lum[y * w + x] >= paperThresh) {
        top = y;
        break;
      }
    }
    for (let y = h - 3; y >= 2; y--) {
      if (lum[y * w + x] >= paperThresh) {
        bot = y;
        break;
      }
    }
    if (top >= 0 && bot - top > h * 0.28) {
      rawTop[x] = top;
      rawBot[x] = bot;
      validCol[x] = 1;
      if (x < xLeft) xLeft = x;
      if (x > xRight) xRight = x;
    }
  }

  // Fallback if book fills full frame without dark mat border
  if (xRight - xLeft < w * 0.35) {
    xLeft = Math.round(w * 0.02);
    xRight = Math.round(w * 0.98);
    for (let x = xLeft; x <= xRight; x++) {
      rawTop[x] = h * 0.02;
      rawBot[x] = h * 0.98;
      validCol[x] = 1;
    }
  } else {
    // Fill any tiny column gaps linearly
    let lastTop = rawTop[xLeft];
    let lastBot = rawBot[xLeft];
    for (let x = xLeft; x <= xRight; x++) {
      if (!validCol[x]) {
        rawTop[x] = lastTop;
        rawBot[x] = lastBot;
      } else {
        lastTop = rawTop[x];
        lastBot = rawBot[x];
      }
    }
  }

  const topSmooth = smoothArray(rawTop, Math.max(4, Math.round((xRight - xLeft) * 0.025)));
  const botSmooth = smoothArray(rawBot, Math.max(4, Math.round((xRight - xLeft) * 0.025)));

  // Auto-locate center spine X inside the middle 38%..62% of the book span
  const spanW = xRight - xLeft;
  const searchStart = Math.round(xLeft + spanW * 0.38);
  const searchEnd = Math.round(xLeft + spanW * 0.62);
  let spineX = Math.round((xLeft + xRight) / 2);
  let bestSpineScore = Infinity;

  for (let x = searchStart; x <= searchEnd; x++) {
    let colSum = 0;
    const y0 = Math.max(2, Math.round(topSmooth[x] + 4));
    const y1 = Math.min(h - 3, Math.round(botSmooth[x] - 4));
    for (let y = y0; y <= y1; y++) colSum += lum[y * w + x];
    const avgLum = colSum / Math.max(1, y1 - y0 + 1);
    // Darker crease + slight preference for center
    const centerBias = Math.abs(x - (xLeft + xRight) / 2) * 0.35;
    const score = avgLum + centerBias;
    if (score < bestSpineScore) {
      bestSpineScore = score;
      spineX = x;
    }
  }

  const srcCtx = source.getContext('2d', { willReadFrequently: true })!;
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;
  const hStretchStrength = opts.curveMode === 'strong' ? 0.16 : 0.09;
  const gutterTrim = Math.max(1, Math.round(spanW * (opts.gutterMarginPct ?? 0.008)));

  const dewarpHalf = (colStart: number, colEnd: number, spineSide: 'right' | 'left'): HTMLCanvasElement => {
    const halfSpanSmall = Math.max(20, colEnd - colStart);
    const sxStart = (colStart / w) * sw;
    const sxEnd = (colEnd / w) * sw;
    const rawPageW = sxEnd - sxStart;

    // Average vertical height across this page half
    let avgH = 0;
    for (let c = colStart; c <= colEnd; c++) {
      avgH += ((botSmooth[c] - topSmooth[c]) / h) * sh;
    }
    avgH /= Math.max(1, colEnd - colStart + 1);

    let outW = Math.max(120, Math.round(rawPageW * (1 + hStretchStrength * 0.35)));
    let outH = Math.max(120, Math.round(avgH));
    const maxEdge = 2200;
    if (Math.max(outW, outH) > maxEdge) {
      const s = maxEdge / Math.max(outW, outH);
      outW = Math.round(outW * s);
      outH = Math.round(outH * s);
    }

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const oCtx = out.getContext('2d', { willReadFrequently: true })!;
    const oImg = oCtx.createImageData(outW, outH);
    const dst = oImg.data;

    for (let ox = 0; ox < outW; ox++) {
      const u = ox / Math.max(1, outW - 1); // 0..1 across flat output page

      // Horizontal arc-length un-foreshortening near the spine edge
      // Spine edge is u=1 for Left page, u=0 for Right page
      let uSrc = u;
      if (spineSide === 'right') {
        // Compress sampling slightly near u -> 1 so spine text stretches back to natural width
        const dist = 1 - u;
        uSrc = 1 - Math.pow(dist, 1 - hStretchStrength);
      } else {
        uSrc = Math.pow(u, 1 - hStretchStrength);
      }

      const sx = sxStart + uSrc * rawPageW;
      const smallColF = colStart + uSrc * halfSpanSmall;
      const c0 = Math.max(colStart, Math.min(colEnd, Math.floor(smallColF)));
      const c1 = Math.max(colStart, Math.min(colEnd, c0 + 1));
      const cf = smallColF - c0;

      const topY = ((topSmooth[c0] * (1 - cf) + topSmooth[c1] * cf) / h) * sh;
      const botY = ((botSmooth[c0] * (1 - cf) + botSmooth[c1] * cf) / h) * sh;
      const pageSpanY = Math.max(20, botY - topY);

      const x0 = Math.max(0, Math.min(sw - 2, sx | 0));
      const fx = Math.max(0, Math.min(1, sx - x0));

      for (let oy = 0; oy < outH; oy++) {
        const v = oy / Math.max(1, outH - 1);
        const sy = topY + v * pageSpanY;
        const y0 = Math.max(0, Math.min(sh - 2, sy | 0));
        const fy = Math.max(0, Math.min(1, sy - y0));

        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;

        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const dIdx = (oy * outW + ox) * 4;
        dst[dIdx] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
        dst[dIdx + 1] =
          srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11;
        dst[dIdx + 2] =
          srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11;
        dst[dIdx + 3] = 255;
      }
    }

    oCtx.putImageData(oImg, 0, 0);
    if (opts.cleanSpineShadow) eraseSpineShadowOnPage(out, spineSide);
    if (opts.removeFingers) cleanOuterEdgeFingers(out, spineSide === 'right' ? 'left' : 'right');
    return out;
  };

  const leftCanvas = dewarpHalf(xLeft, Math.max(xLeft + 20, spineX - gutterTrim), 'right');
  const rightCanvas = dewarpHalf(Math.min(xRight - 20, spineX + gutterTrim), xRight, 'left');
  return [leftCanvas, rightCanvas];
}

/**
 * Connected-components multi-receipt splitter: finds every distinct bright receipt
 * sitting on the dark Deli GK222 mat and returns cropped canvases sorted left-to-right.
 */
export function detectAndSplitMultipleReceipts(source: HTMLCanvasElement): HTMLCanvasElement[] {
  const sw = source.width;
  const sh = source.height;
  const scale = Math.min(1, 320 / Math.max(sw, sh));
  const w = Math.round(sw * scale);
  const h = Math.round(sh * scale);

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h).data;

  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const l = (img[i * 4] * 77 + img[i * 4 + 1] * 150 + img[i * 4 + 2] * 29) >> 8;
    if (l > 115) mask[i] = 1;
  }

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const boxes: Array<{ x0: number; y0: number; x1: number; y1: number; area: number }> = [];

  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      const start = y * w + x;
      if (!mask[start] || visited[start]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0,
        area = 0;

      while (head < tail) {
        const cur = queue[head++];
        area++;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx < x0) x0 = cx;
        if (cx > x1) x1 = cx;
        if (cy < y0) y0 = cy;
        if (cy > y1) y1 = cy;
        if (cx > 0 && mask[cur - 1] && !visited[cur - 1]) {
          visited[cur - 1] = 1;
          queue[tail++] = cur - 1;
        }
        if (cx < w - 1 && mask[cur + 1] && !visited[cur + 1]) {
          visited[cur + 1] = 1;
          queue[tail++] = cur + 1;
        }
        if (cy > 0 && mask[cur - w] && !visited[cur - w]) {
          visited[cur - w] = 1;
          queue[tail++] = cur - w;
        }
        if (cy < h - 1 && mask[cur + w] && !visited[cur + w]) {
          visited[cur + w] = 1;
          queue[tail++] = cur + w;
        }
      }

      if (area / (w * h) > 0.035) {
        boxes.push({ x0, y0, x1, y1, area });
      }
    }
  }

  if (boxes.length <= 1) return [source];

  boxes.sort((a, b) => a.x0 - b.x0);
  return boxes.slice(0, 6).map((b) => {
    const sx0 = Math.max(0, Math.floor((b.x0 / w) * sw));
    const sy0 = Math.max(0, Math.floor((b.y0 / h) * sh));
    const sx1 = Math.min(sw, Math.ceil((b.x1 / w) * sw));
    const sy1 = Math.min(sh, Math.ceil((b.y1 / h) * sh));
    const c = document.createElement('canvas');
    c.width = Math.max(40, sx1 - sx0);
    c.height = Math.max(40, sy1 - sy0);
    c.getContext('2d')!.drawImage(source, sx0, sy0, c.width, c.height, 0, 0, c.width, c.height);
    return c;
  });
}

export function composeIdCardPage(
  front: HTMLCanvasElement,
  back: HTMLCanvasElement
): HTMLCanvasElement {
  const outW = 1240;
  const outH = 1754; // Crisp A4 aspect ratio
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);

  const drawCentered = (card: HTMLCanvasElement, centerY: number, label: string) => {
    const maxW = outW * 0.68;
    const maxH = outH * 0.34;
    const scale = Math.min(maxW / card.width, maxH / card.height);
    const dw = Math.round(card.width * scale);
    const dh = Math.round(card.height * scale);
    const dx = Math.round((outW - dw) / 2);
    const dy = Math.round(centerY - dh / 2);

    ctx.strokeStyle = '#E4E6E8';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx - 2, dy - 2, dw + 4, dh + 4);
    ctx.drawImage(card, dx, dy, dw, dh);

    ctx.fillStyle = '#6B7280';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, outW / 2, dy + dh + 36);
  };

  drawCentered(front, outH * 0.29, 'FRONT');
  drawCentered(back, outH * 0.71, 'BACK');
  return out;
}

export async function dataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      c.getContext('2d')!.drawImage(img, 0, 0);
      resolve(c);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export type MotionState = 'idle' | 'moving' | 'settling' | 'captured';

/**
 * Hands-free page-turn motion & stability detector.
 * Waits for a real page change (motion), waits until the hand leaves and image settles,
 * triggers capture ONCE, then requires another significant change before re-arming.
 */
export class MotionDetector {
  private work: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private prevFrame: Uint8Array | null = null;
  private lastCapturedFrame: Uint8Array | null = null;
  private state: MotionState = 'idle';
  private settleStartMs = 0;

  constructor() {
    this.work = document.createElement('canvas');
    this.work.width = 160;
    this.work.height = 120;
    this.ctx = this.work.getContext('2d', { willReadFrequently: true })!;
  }

  reset() {
    this.prevFrame = null;
    this.lastCapturedFrame = null;
    this.state = 'idle';
    this.settleStartMs = 0;
  }

  private sample(video: HTMLVideoElement): Uint8Array {
    this.ctx.drawImage(video, 0, 0, 160, 120);
    const d = this.ctx.getImageData(0, 0, 160, 120).data;
    const g = new Uint8Array(160 * 120);
    for (let i = 0; i < g.length; i++) {
      g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    }
    return g;
  }

  private diffRatio(a: Uint8Array, b: Uint8Array): number {
    let changed = 0;
    for (let i = 0; i < a.length; i++) {
      if (Math.abs(a[i] - b[i]) > 22) changed++;
    }
    return changed / a.length;
  }

  step(
    video: HTMLVideoElement,
    sensitivity: number, // 1..10 (higher = more sensitive)
    settleDelayMs: number
  ): { state: MotionState; progress: number; shouldCapture: boolean } {
    const cur = this.sample(video);
    if (!this.prevFrame) {
      this.prevFrame = cur;
      return { state: 'idle', progress: 0, shouldCapture: false };
    }

    const frameDiff = this.diffRatio(cur, this.prevFrame);
    this.prevFrame = cur;

    // Sensitivity 1..10 maps motion threshold from 0.08 down to 0.015
    const motionThresh = Math.max(0.012, 0.085 - sensitivity * 0.007);
    const stableThresh = motionThresh * 0.45;

    if (this.state === 'captured') {
      const diffFromCaptured = this.lastCapturedFrame
        ? this.diffRatio(cur, this.lastCapturedFrame)
        : 1;
      if (frameDiff > motionThresh || diffFromCaptured > motionThresh * 1.4) {
        this.state = 'moving';
      }
      return { state: this.state, progress: 0, shouldCapture: false };
    }

    if (frameDiff > motionThresh) {
      this.state = 'moving';
      this.settleStartMs = 0;
      return { state: 'moving', progress: 0, shouldCapture: false };
    }

    if (this.state === 'moving' && frameDiff <= stableThresh) {
      this.state = 'settling';
      this.settleStartMs = performance.now();
    }

    if (this.state === 'settling') {
      if (frameDiff > motionThresh) {
        this.state = 'moving';
        this.settleStartMs = 0;
        return { state: 'moving', progress: 0, shouldCapture: false };
      }
      const elapsed = performance.now() - this.settleStartMs;
      const progress = Math.min(1, elapsed / Math.max(400, settleDelayMs));
      if (progress >= 1) {
        this.state = 'captured';
        this.lastCapturedFrame = cur;
        return { state: 'captured', progress: 1, shouldCapture: true };
      }
      return { state: 'settling', progress, shouldCapture: false };
    }

    return { state: 'idle', progress: 0, shouldCapture: false };
  }
}

export function isFullQuad(q: QuadPoints): boolean {
  return (
    q[0].x <= 0.03 &&
    q[0].y <= 0.03 &&
    q[1].x >= 0.97 &&
    q[1].y <= 0.03 &&
    q[2].x >= 0.97 &&
    q[2].y >= 0.97 &&
    q[3].x <= 0.03 &&
    q[3].y >= 0.97
  );
}

export function cloneQuad(q: QuadPoints): QuadPoints {
  return [
    { ...q[0] },
    { ...q[1] },
    { ...q[2] },
    { ...q[3] },
  ];
}

/**
 * Fast two-stage horizontal projection-profile skew detector (±20° coarse 1° -> fine 0.25°).
 * Finds the exact tilt angle of text lines & document borders so fast tilted scans
 * auto-straighten cleanly upright.
 */
export function detectSkewAngle(source: HTMLCanvasElement): { angleDeg: number; confidence: number } {
  const sw = source.width;
  const sh = source.height;
  if (sw < 60 || sh < 60) return { angleDeg: 0, confidence: 0 };

  const scale = Math.min(1, 320 / Math.max(sw, sh));
  const w = Math.max(64, Math.round(sw * scale));
  const h = Math.max(64, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  // Compute mean luminance & collect dark ink / strong horizontal edge points
  const gray = new Uint8Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    const l = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    gray[i] = l;
    sum += l;
  }
  const mean = sum / (w * h);
  const inkThresh = Math.max(45, Math.min(205, mean - 26));

  const ptsX: number[] = [];
  const ptsY: number[] = [];
  const cx = w / 2;
  const cy = h / 2;
  const marginX = Math.floor(w * 0.05);
  const marginY = Math.floor(h * 0.05);

  for (let y = marginY; y < h - marginY; y += 2) {
    for (let x = marginX; x < w - marginX; x += 2) {
      const idx = y * w + x;
      const l = gray[idx];
      const vGrad = Math.abs(gray[(y + 1) * w + x] - gray[(y - 1) * w + x]);
      if (l < inkThresh || vGrad > 36) {
        ptsX.push(x - cx);
        ptsY.push(y - cy);
      }
    }
  }

  if (ptsX.length < 40) return { angleDeg: 0, confidence: 0 };

  const maxBins = Math.ceil(Math.hypot(w, h)) + 4;
  const halfBins = Math.floor(maxBins / 2);
  const bins = new Int32Array(maxBins);

  const scoreAngle = (deg: number): number => {
    bins.fill(0);
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (let i = 0; i < ptsX.length; i++) {
      const ry = Math.round(ptsY[i] * cos - ptsX[i] * sin) + halfBins;
      if (ry >= 0 && ry < maxBins) bins[ry]++;
    }
    let energy = 0;
    for (let i = 0; i < maxBins; i++) {
      const c = bins[i];
      if (c > 0) energy += c * c;
    }
    return energy;
  };

  const zeroEnergy = scoreAngle(0);
  let bestAngle = 0;
  let bestEnergy = zeroEnergy;

  // Stage 1: Coarse sweep -18°..+18° (step 0.8°)
  for (let deg = -18; deg <= 18; deg += 0.8) {
    const e = scoreAngle(deg);
    if (e > bestEnergy) {
      bestEnergy = e;
      bestAngle = deg;
    }
  }

  // Stage 2: Fine sweep ±1.0° (step 0.2°)
  const fineStart = Math.max(-18, bestAngle - 1.0);
  const fineEnd = Math.min(18, bestAngle + 1.0);
  for (let deg = fineStart; deg <= fineEnd; deg += 0.2) {
    const e = scoreAngle(deg);
    if (e > bestEnergy) {
      bestEnergy = e;
      bestAngle = deg;
    }
  }

  const gainRatio = zeroEnergy > 0 ? bestEnergy / zeroEnergy : 1;
  if (Math.abs(bestAngle) < 0.35 || gainRatio < 1.018) {
    return { angleDeg: 0, confidence: 0 };
  }

  return {
    angleDeg: Number(bestAngle.toFixed(2)),
    confidence: Math.min(1, (gainRatio - 1) * 5),
  };
}

/**
 * Rigidly rotates a document canvas cleanly onto an expanded white background
 * so zero corners or text lines near the edge are ever clipped or sheared.
 */
export function autoDeskewCanvas(
  source: HTMLCanvasElement,
  manualAngleDeg?: number
): { canvas: HTMLCanvasElement; angleDeg: number } {
  const angleDeg =
    manualAngleDeg !== undefined ? manualAngleDeg : detectSkewAngle(source).angleDeg;

  if (Math.abs(angleDeg) < 0.35) {
    return { canvas: source, angleDeg: 0 };
  }

  const w = source.width;
  const h = source.height;
  const rad = (-angleDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  // Expand canvas slightly so rotated document corners are never cut off
  const outW = Math.ceil(w * absCos + h * absSin);
  const outH = Math.ceil(w * absSin + h * absCos);

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(rad);
  ctx.drawImage(source, -w / 2, -h / 2);

  return { canvas: out, angleDeg };
}

export type { Point2D };
