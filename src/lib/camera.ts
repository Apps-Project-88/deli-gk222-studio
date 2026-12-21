import type { CameraInfo } from '../types';

const GK222_PATTERN = /GK222|Deli|Evisuals|Doc|Scanner|GaoPai|Visual/i;

export async function listCameras(): Promise<CameraInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  const videos = devices
    .filter((d) => d.kind === 'videoinput')
    .map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label || `USB Camera ${idx + 1}`,
      isGk222: GK222_PATTERN.test(d.label || ''),
    }));

  // Prioritize GK222 / overhead document cameras first
  videos.sort((a, b) => Number(b.isGk222) - Number(a.isGk222));
  return videos;
}

const RES_TARGETS: Record<'max' | 'sharp' | 'fast', Array<{ w: number; h: number }>> = {
  max: [
    { w: 3264, h: 2448 },
    { w: 2592, h: 1944 },
    { w: 1920, h: 1080 },
    { w: 1280, h: 720 },
  ],
  sharp: [
    { w: 2592, h: 1944 },
    { w: 1920, h: 1080 },
    { w: 1280, h: 720 },
  ],
  fast: [
    { w: 1920, h: 1080 },
    { w: 1600, h: 1200 },
    { w: 1280, h: 720 },
  ],
};

export async function startCameraStream(
  deviceId: string | undefined,
  resolution: 'max' | 'sharp' | 'fast' = 'max'
): Promise<{ stream: MediaStream; width: number; height: number; deviceLabel: string }> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API is unavailable in this browser context. Open over HTTPS or localhost.');
  }

  const targets = RES_TARGETS[resolution];
  let lastErr: unknown = null;

  for (const t of targets) {
    try {
      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: t.w },
        height: { ideal: t.h },
      };
      if (deviceId) {
        videoConstraints.deviceId = { exact: deviceId };
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings();
      return {
        stream,
        width: settings.width || t.w,
        height: settings.height || t.h,
        deviceLabel: track.label || 'USB Document Scanner',
      };
    } catch (err) {
      lastErr = err;
    }
  }

  // Final unconstrained fallback
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: deviceId ? { deviceId: { exact: deviceId } } : true,
      audio: false,
    });
    const track = stream.getVideoTracks()[0];
    const settings = track.getSettings();
    return {
      stream,
      width: settings.width || 1280,
      height: settings.height || 720,
      deviceLabel: track.label || 'USB Document Scanner',
    };
  } catch (err) {
    throw err || lastErr || new Error('Unable to access camera.');
  }
}

export function stopStream(stream: MediaStream | null) {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
}

export function captureVideoFrame(
  video: HTMLVideoElement,
  rotationDeg: 0 | 90 | 180 | 270,
  mirror: boolean,
  filterCss = '',
  glareReduction = false
): HTMLCanvasElement {
  const vw = video.videoWidth || 1600;
  const vh = video.videoHeight || 1200;
  const swapped = rotationDeg === 90 || rotationDeg === 270;
  const outW = swapped ? vh : vw;
  const outH = swapped ? vw : vh;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  ctx.save();
  if (filterCss) {
    ctx.filter = filterCss;
  }
  ctx.translate(outW / 2, outH / 2);
  if (rotationDeg) ctx.rotate((rotationDeg * Math.PI) / 180);
  if (mirror) ctx.scale(-1, 1);
  ctx.drawImage(video, -vw / 2, -vh / 2, vw, vh);
  ctx.restore();

  // Soft highlight roll-off for shiny laminated IDs & glossy thermal receipts under LED
  if (glareReduction) {
    const img = ctx.getImageData(0, 0, outW, outH);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const v = d[i + c];
        if (v > 218) {
          d[i + c] = 218 + Math.round((v - 218) * 0.65);
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  return canvas;
}

// Synthesized crisp tactile audio feedback via Web Audio API
let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playStudioSound(
  kind: 'capture' | 'save' | 'switch' | 'error',
  enabled: boolean
) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  if (kind === 'capture') {
    // Crisp camera shutter click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } else if (kind === 'save') {
    // Warm two-note confirmation chime
    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.09, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.17);
    });
  } else if (kind === 'switch') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.06);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } else if (kind === 'error') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 190;
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }
}

export type DemoDocKind = 'invoice' | 'receipt' | 'multi-receipt' | 'book' | 'id-card';

/**
 * Generates a realistic live overhead camera MediaStream on a dark Deli GK222 mat
 * so users without a camera plugged in (and automated tests / video captures) can
 * experience auto-crop, perspective straighten, filters, OCR, and multi-receipt split.
 */
export class DemoCameraSimulator {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private stream: MediaStream | null = null;
  private docKind: DemoDocKind = 'invoice';
  private pageNum = 1;
  private pulseTick = 0;

  constructor(initialDoc: DemoDocKind = 'invoice') {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1600;
    this.canvas.height = 1200;
    this.ctx = this.canvas.getContext('2d')!;
    this.docKind = initialDoc;
  }

  setDoc(kind: DemoDocKind, pageNum = 1) {
    this.docKind = kind;
    this.pageNum = pageNum;
    this.drawFrame();
  }

  nextPage() {
    this.pageNum += 1;
    this.drawFrame();
  }

  start(): MediaStream {
    this.drawFrame();
    this.stream = this.canvas.captureStream(15);
    const tick = () => {
      this.pulseTick += 1;
      if (this.pulseTick % 20 === 0) {
        this.drawFrame();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
    return this.stream;
  }

  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    stopStream(this.stream);
    this.stream = null;
  }

  private drawMat() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    // Matte charcoal Deli GK222 scanner pad
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 80, w * 0.5, h * 0.5, w * 0.65);
    grad.addColorStop(0, '#2a2d31');
    grad.addColorStop(1, '#191b1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle A4 alignment corner marks printed on the Deli mat
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(180, 90, w - 360, h - 180);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText('A4', 194, 118);
    ctx.fillText('DELI GK222 MAT', w - 340, h - 104);
  }

  private drawFrame() {
    const { ctx } = this;
    this.drawMat();

    if (this.docKind === 'invoice') {
      ctx.save();
      ctx.translate(800, 600);
      ctx.rotate(-0.032); // Slight realistic paper tilt for auto-deskew demo
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#f3f1ec';
      ctx.fillRect(-355, -490, 710, 980);
      ctx.shadowBlur = 0;

      // Subtle overhead lighting gradient
      const lg = ctx.createLinearGradient(-355, -490, 355, 490);
      lg.addColorStop(0, 'rgba(255,255,255,0.25)');
      lg.addColorStop(1, 'rgba(0,0,0,0.06)');
      ctx.fillStyle = lg;
      ctx.fillRect(-355, -490, 710, 980);

      // Header band
      ctx.fillStyle = '#14171A';
      ctx.font = '700 34px Inter, sans-serif';
      ctx.fillText('PACIFIC OFFICE SUPPLIES SDN BHD', -305, -415);
      ctx.fillStyle = '#D93829';
      ctx.fillRect(-305, -395, 610, 4);

      ctx.fillStyle = '#333';
      ctx.font = '600 22px Inter, sans-serif';
      ctx.fillText(`TAX INVOICE  #INV-2026-08${40 + this.pageNum}`, -305, -350);
      ctx.font = '400 18px Inter, sans-serif';
      ctx.fillStyle = '#555';
      ctx.fillText(`Date: 22 Dec 2026   ·   Page ${this.pageNum}   ·   Terms: Net 30`, -305, -318);

      // Table header
      ctx.fillStyle = '#e6e4de';
      ctx.fillRect(-305, -265, 610, 42);
      ctx.fillStyle = '#14171A';
      ctx.font = '600 18px Inter, sans-serif';
      ctx.fillText('Description', -290, -238);
      ctx.fillText('Qty', 90, -238);
      ctx.fillText('Amount (RM)', 175, -238);

      const rows = [
        ['Deli GK222 Overhead Scanner Unit', '2', '698.00'],
        ['A4 80gsm Copy Paper (Box of 5 Reams)', '6', '420.00'],
        ['Heavy Duty Arch Lever Files (Black)', '12', '108.00'],
        ['Thermal Receipt Paper Rolls 80mm', '20', '96.00'],
        ['Shipping & Calibration Support', '1', '35.00'],
      ];
      ctx.font = '400 18px Inter, sans-serif';
      rows.forEach((r, idx) => {
        const y = -188 + idx * 54;
        ctx.fillStyle = '#1f2328';
        ctx.fillText(r[0], -290, y);
        ctx.fillText(r[1], 100, y);
        ctx.fillText(r[2], 210, y);
        ctx.strokeStyle = '#dcdad2';
        ctx.beginPath();
        ctx.moveTo(-305, y + 18);
        ctx.lineTo(305, y + 18);
        ctx.stroke();
      });

      // Total box
      ctx.fillStyle = '#14171A';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText('TOTAL DUE: RM 1,357.00', 10, 155);

      // Red "APPROVED" rubber stamp
      ctx.save();
      ctx.translate(-150, 220);
      ctx.rotate(-0.14);
      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 4;
      ctx.strokeRect(-95, -28, 190, 56);
      ctx.fillStyle = '#C92A2A';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText('VERIFIED', -64, 9);
      ctx.restore();

      ctx.fillStyle = '#666';
      ctx.font = '400 15px Inter, sans-serif';
      ctx.fillText('Thank you for your business. Scanned cleanly with DeliScan Studio.', -305, 420);
      ctx.restore();
    } else if (this.docKind === 'receipt') {
      ctx.save();
      ctx.translate(800, 600);
      ctx.rotate(0.025);
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#f6f5f0';
      ctx.fillRect(-195, -390, 390, 780);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#111';
      ctx.font = '700 28px monospace';
      ctx.fillText('SHELL STATION KL', -135, -320);
      ctx.font = '400 18px monospace';
      ctx.fillText('PETTY CASH FUEL RECEIPT', -135, -285);
      ctx.fillText('--------------------------------', -160, -250);
      ctx.fillText(`DATE: 22/12/2026  #${100 + this.pageNum}`, -155, -210);
      ctx.fillText('PUMP 04  PRIMAX 95', -155, -165);
      ctx.fillText('LITRES:  31.70 L', -155, -125);
      ctx.fillText('PRICE:   RM 2.05 / L', -155, -85);
      ctx.fillText('--------------------------------', -160, -40);
      ctx.font = '700 26px monospace';
      ctx.fillText('TOTAL: RM 65.00', -130, 15);
      ctx.font = '400 18px monospace';
      ctx.fillText('PAID BY: PETTY CASH', -155, 70);
      ctx.fillText('THANK YOU · DRIVE SAFE', -130, 145);
      ctx.restore();
    } else if (this.docKind === 'multi-receipt') {
      // Two separate petty receipts side-by-side on the dark mat
      const drawMiniReceipt = (cx: number, cy: number, rot: number, title: string, total: string) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = '#f5f4ef';
        ctx.fillRect(-165, -280, 330, 560);
        ctx.fillStyle = '#14171A';
        ctx.font = '700 24px monospace';
        ctx.fillText(title, -125, -215);
        ctx.font = '400 17px monospace';
        ctx.fillText('22 Dec 2026 · Receipt', -125, -170);
        ctx.fillText('-----------------------', -125, -130);
        ctx.fillText('Item 1 ......... 14.50', -125, -80);
        ctx.fillText('Item 2 ......... 18.00', -125, -40);
        ctx.font = '700 22px monospace';
        ctx.fillText(`TOTAL: ${total}`, -125, 45);
        ctx.restore();
      };
      drawMiniReceipt(520, 590, -0.04, 'KOPI STUDIO', 'RM 32.50');
      drawMiniReceipt(1080, 610, 0.03, 'PARKING TICKET', 'RM 12.00');
    } else if (this.docKind === 'book') {
      // Realistic curved open book with bowed top/bottom edges & center spine shadow
      ctx.save();
      ctx.translate(800, 600);
      ctx.fillStyle = '#f4f1e8';
      ctx.beginPath();
      ctx.moveTo(-560, -395);
      ctx.quadraticCurveTo(-240, -430, 0, -345); // Left page top curve dipping into spine
      ctx.quadraticCurveTo(240, -430, 560, -395); // Right page top curve
      ctx.lineTo(560, 395);
      ctx.quadraticCurveTo(240, 430, 0, 345); // Right page bottom curve dipping at spine
      ctx.quadraticCurveTo(-240, 430, -560, 395); // Left page bottom curve
      ctx.closePath();
      ctx.fill();

      // Realistic dark binding spine crease shadow
      const spine = ctx.createLinearGradient(-75, 0, 75, 0);
      spine.addColorStop(0, 'rgba(0,0,0,0)');
      spine.addColorStop(0.45, 'rgba(0,0,0,0.28)');
      spine.addColorStop(0.5, 'rgba(0,0,0,0.44)');
      spine.addColorStop(0.55, 'rgba(0,0,0,0.28)');
      spine.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spine;
      ctx.fillRect(-75, -390, 150, 780);

      ctx.fillStyle = '#1a1d20';
      ctx.font = '700 26px Georgia, serif';
      ctx.fillText(`Chapter ${this.pageNum} — Left Page`, -490, -295);
      ctx.fillText(`Chapter ${this.pageNum} — Right Page`, 70, -295);
      ctx.font = '400 18px Georgia, serif';
      for (let i = 0; i < 13; i++) {
        ctx.fillText('Curved book pages bow downward near the center binding.', -490, -225 + i * 38);
        ctx.fillText('Auto Curve Fix flattens the bow and removes spine shadow.', 70, -225 + i * 38);
      }
      ctx.restore();
    } else if (this.docKind === 'id-card') {
      ctx.save();
      ctx.translate(800, 600);
      ctx.fillStyle = '#e8f1fa';
      ctx.fillRect(-260, -165, 520, 330);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-260, -165, 520, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText(this.pageNum % 2 === 1 ? 'STAFF ID CARD — FRONT' : 'STAFF ID CARD — BACK', -235, -130);
      ctx.fillStyle = '#14171A';
      ctx.font = '600 20px Inter, sans-serif';
      ctx.fillText(this.pageNum % 2 === 1 ? 'NAME: AMIR HAKIM' : 'EMERGENCY CONTACT: +60 12-345 6789', -235, -45);
      ctx.font = '400 18px Inter, sans-serif';
      ctx.fillText(this.pageNum % 2 === 1 ? 'ID: EMP-2026-0412' : 'VALID THRU: 12 / 2029', -235, 0);
      ctx.restore();
    }
  }
}
