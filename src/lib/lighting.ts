import type { LightingPresetId, LightingState } from '../types';

export interface NumericRange {
  min: number;
  max: number;
  step?: number;
}

export interface HardwareLightCapabilities {
  hasHardwareControls: boolean;
  brightness?: NumericRange;
  contrast?: NumericRange;
  exposureModes?: string[];
  exposureTime?: NumericRange;
  exposureCompensation?: NumericRange;
  whiteBalanceModes?: string[];
  colorTemperature?: NumericRange;
  sharpness?: NumericRange;
  torch?: boolean;
}

export const EMPTY_LIGHT_CAPS: HardwareLightCapabilities = {
  hasHardwareControls: false,
};

export const DEFAULT_LIGHTING: LightingState = {
  preset: 'auto',
  hardwareLedOn: true,
  hardwareLedLevel: 2,
  autoExposure: true,
  exposure: 50,
  brightness: 100,
  contrast: 100,
  gain: 0,
  autoWhiteBalance: true,
  colorTemperature: 4600,
  sharpness: 3,
  glareReduction: false,
  torch: false,
};

export interface HardwareBridgeStatus {
  available: boolean;
  connected: boolean;
  device: string;
  ledOn: boolean;
  ledLevel: 0 | 1 | 2 | 3;
}

const BRIDGE_BASE = 'http://127.0.0.1:47899';

export async function probeHardwareBridge(): Promise<HardwareBridgeStatus> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 900);
  try {
    const res = await fetch(`${BRIDGE_BASE}/status`, {
      cache: 'no-store',
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error('status');
    const d = await res.json();
    return {
      available: true,
      connected: Boolean(d.connected),
      device: d.device || 'GK222',
      ledOn: Boolean(d.ledOn),
      ledLevel: (Math.max(0, Math.min(3, Number(d.ledLevel) || 0)) as 0 | 1 | 2 | 3),
    };
  } catch {
    return { available: false, connected: false, device: '', ledOn: true, ledLevel: 2 };
  } finally {
    clearTimeout(timer);
  }
}

export async function setHardwareLed(
  on: boolean,
  level: 0 | 1 | 2 | 3
): Promise<HardwareBridgeStatus | null> {
  try {
    const res = await fetch(`${BRIDGE_BASE}/led`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on, level }),
    });
    if (!res.ok) return null;
    const d = await res.json();
    return {
      available: true,
      connected: Boolean(d.connected),
      device: d.device || 'GK222',
      ledOn: Boolean(d.ledOn),
      ledLevel: (Math.max(0, Math.min(3, Number(d.ledLevel) || 0)) as 0 | 1 | 2 | 3),
    };
  } catch {
    return null;
  }
}

export async function syncHardwareBridgeLight(state: LightingState): Promise<void> {
  try {
    await fetch(`${BRIDGE_BASE}/light`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        autoExposure: state.autoExposure,
        exposure: state.exposure,
        brightness: state.brightness,
        contrast: state.contrast,
        autoWhiteBalance: state.autoWhiteBalance,
        colorTemperature: state.colorTemperature,
        sharpness: state.sharpness,
        gain: state.gain,
      }),
    });
  } catch {
    // Bridge not running; browser UVC + software fallback handles it
  }
}

export const LIGHTING_PRESETS: Record<
  Exclude<LightingPresetId, 'custom'>,
  { label: string; shortLabel: string; description: string; patch: Partial<LightingState> }
> = {
  auto: {
    label: 'Auto',
    shortLabel: 'Auto',
    description: 'Automatic sensor exposure & white balance',
    patch: {
      preset: 'auto',
      autoExposure: true,
      exposure: 50,
      brightness: 100,
      contrast: 100,
      autoWhiteBalance: true,
      colorTemperature: 4600,
      sharpness: 3,
      glareReduction: false,
    },
  },
  'bright-office': {
    label: 'Bright Room',
    shortLabel: 'Bright Room',
    description: 'Lowers exposure & boosts contrast for bright overhead lights',
    patch: {
      preset: 'bright-office',
      autoExposure: false,
      exposure: 36,
      brightness: 94,
      contrast: 112,
      autoWhiteBalance: true,
      colorTemperature: 5000,
      sharpness: 4,
      glareReduction: false,
    },
  },
  'dim-desk': {
    label: 'Dim Desk',
    shortLabel: 'Dim Desk',
    description: 'Lifts exposure & brightness for night or dim lighting',
    patch: {
      preset: 'dim-desk',
      autoExposure: false,
      exposure: 72,
      brightness: 118,
      contrast: 106,
      autoWhiteBalance: true,
      colorTemperature: 4600,
      sharpness: 3,
      glareReduction: false,
    },
  },
  'anti-glare': {
    label: 'Anti-Glare',
    shortLabel: 'Anti-Glare',
    description: 'Prevents LED glare on shiny thermal receipts & laminated IDs',
    patch: {
      preset: 'anti-glare',
      autoExposure: false,
      exposure: 32,
      brightness: 96,
      contrast: 116,
      autoWhiteBalance: true,
      colorTemperature: 4800,
      sharpness: 4,
      glareReduction: true,
    },
  },
  'warm-lamp': {
    label: 'Warm Lamp',
    shortLabel: 'Warm Lamp',
    description: 'Neutralizes yellow desk lamps into clean white paper',
    patch: {
      preset: 'warm-lamp',
      autoExposure: true,
      exposure: 52,
      brightness: 104,
      contrast: 104,
      autoWhiteBalance: false,
      colorTemperature: 3400,
      sharpness: 3,
      glareReduction: false,
    },
  },
};

function readRange(val: unknown): NumericRange | undefined {
  if (
    val &&
    typeof val === 'object' &&
    typeof (val as NumericRange).min === 'number' &&
    typeof (val as NumericRange).max === 'number'
  ) {
    const r = val as NumericRange;
    if (r.max > r.min) return { min: r.min, max: r.max, step: r.step };
  }
  return undefined;
}

export function probeTrackLightCapabilities(stream: MediaStream | null): HardwareLightCapabilities {
  if (!stream) return EMPTY_LIGHT_CAPS;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== 'function') return EMPTY_LIGHT_CAPS;

  try {
    const raw = track.getCapabilities() as Record<string, unknown>;
    const brightness = readRange(raw.brightness);
    const contrast = readRange(raw.contrast);
    const exposureTime = readRange(raw.exposureTime);
    const exposureCompensation = readRange(raw.exposureCompensation);
    const colorTemperature = readRange(raw.colorTemperature);
    const sharpness = readRange(raw.sharpness);
    const exposureModes = Array.isArray(raw.exposureMode)
      ? (raw.exposureMode as string[])
      : undefined;
    const whiteBalanceModes = Array.isArray(raw.whiteBalanceMode)
      ? (raw.whiteBalanceMode as string[])
      : undefined;
    const torch = raw.torch === true;

    const hasHardwareControls = Boolean(
      brightness ||
        contrast ||
        exposureTime ||
        exposureCompensation ||
        colorTemperature ||
        sharpness ||
        torch
    );

    return {
      hasHardwareControls,
      brightness,
      contrast,
      exposureModes,
      exposureTime,
      exposureCompensation,
      whiteBalanceModes,
      colorTemperature,
      sharpness,
      torch,
    };
  } catch {
    return EMPTY_LIGHT_CAPS;
  }
}

function mapNormalized(norm01: number, range: NumericRange): number {
  const clamped = Math.max(0, Math.min(1, norm01));
  const raw = range.min + clamped * (range.max - range.min);
  if (range.step && range.step > 0) {
    return Math.round(raw / range.step) * range.step;
  }
  return Math.round(raw);
}

/**
 * Applies hardware UVC sensor lighting controls safely to the GK222 track.
 * Each constraint group runs in its own try/catch so an unsupported control
 * never blocks the remaining hardware controls.
 */
export async function applyTrackLighting(
  stream: MediaStream | null,
  state: LightingState,
  caps: HardwareLightCapabilities
): Promise<void> {
  if (!stream || !caps.hasHardwareControls) return;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.applyConstraints !== 'function') return;

  const tryApply = async (adv: Record<string, unknown>) => {
    try {
      await track.applyConstraints({
        advanced: [adv as MediaTrackConstraintSet],
      });
    } catch {
      // Ignore individual unsupported constraint
    }
  };

  // 1. Exposure mode + manual exposure time / compensation
  if (caps.exposureModes?.length) {
    if (state.autoExposure && caps.exposureModes.includes('continuous')) {
      await tryApply({ exposureMode: 'continuous' });
    } else if (!state.autoExposure && caps.exposureModes.includes('manual')) {
      await tryApply({ exposureMode: 'manual' });
      if (caps.exposureTime) {
        // Exponential curve feels much more natural for camera shutter exposure
        const norm = Math.pow(Math.max(0, Math.min(1, state.exposure / 100)), 1.6);
        await tryApply({ exposureTime: mapNormalized(norm, caps.exposureTime) });
      }
    }
  }
  if (caps.exposureCompensation && !state.autoExposure) {
    await tryApply({
      exposureCompensation: mapNormalized(state.exposure / 100, caps.exposureCompensation),
    });
  }

  // 2. Hardware Brightness (UI 50..160 -> sensor range)
  if (caps.brightness) {
    const norm = (state.brightness - 50) / 110;
    await tryApply({ brightness: mapNormalized(norm, caps.brightness) });
  }

  // 3. Hardware Contrast (UI 60..160 -> sensor range)
  if (caps.contrast) {
    const norm = (state.contrast - 60) / 100;
    await tryApply({ contrast: mapNormalized(norm, caps.contrast) });
  }

  // 4. Hardware White Balance & Color Temperature (2800K..6500K)
  if (caps.whiteBalanceModes?.length) {
    if (state.autoWhiteBalance && caps.whiteBalanceModes.includes('continuous')) {
      await tryApply({ whiteBalanceMode: 'continuous' });
    } else if (!state.autoWhiteBalance && caps.whiteBalanceModes.includes('manual')) {
      await tryApply({ whiteBalanceMode: 'manual' });
      if (caps.colorTemperature) {
        const clampedK = Math.max(
          caps.colorTemperature.min,
          Math.min(caps.colorTemperature.max, state.colorTemperature)
        );
        await tryApply({ colorTemperature: clampedK });
      }
    }
  }

  // 5. Hardware Sharpness (0..6)
  if (caps.sharpness) {
    const norm = state.sharpness / 6;
    await tryApply({ sharpness: mapNormalized(norm, caps.sharpness) });
  }

  // 6. Optional hardware LED Torch (if exposed by scanner)
  if (caps.torch) {
    await tryApply({ torch: state.torch });
  }
}

/**
 * Computes CSS/Canvas filter fallback so live preview & captured scans reflect
 * exposure, brightness, contrast, and warm/cool lighting smoothly even on
 * Demo Mode or browsers/webcams without full UVC hardware controls.
 */
export function buildSoftwareCssFilter(
  state: LightingState,
  caps: HardwareLightCapabilities
): string {
  const parts: string[] = [];

  // Exposure software fallback if camera doesn't support manual hardware exposure
  const hasHwExp = Boolean(
    caps.exposureModes?.includes('manual') && (caps.exposureTime || caps.exposureCompensation)
  );
  let effectiveBrightness = caps.brightness ? 100 : state.brightness;
  if (!state.autoExposure && !hasHwExp) {
    const expScale = 0.65 + (state.exposure / 100) * 0.7; // 0.65x .. 1.35x
    effectiveBrightness = Math.round(effectiveBrightness * expScale);
  }
  if (effectiveBrightness !== 100) {
    parts.push(`brightness(${effectiveBrightness}%)`);
  }

  const effectiveContrast = caps.contrast ? 100 : state.contrast;
  if (effectiveContrast !== 100) {
    parts.push(`contrast(${effectiveContrast}%)`);
  }

  // Subtle warm/cool tint fallback when manual WB isn't handled by hardware
  const hasHwWb = Boolean(caps.whiteBalanceModes?.includes('manual') && caps.colorTemperature);
  if (!state.autoWhiteBalance && !hasHwWb) {
    const delta = state.colorTemperature - 4600;
    if (delta < -300) {
      // Warm lamp compensation -> slight cool/crisp desaturation
      parts.push(`saturate(${Math.max(82, 100 + Math.round(delta / 120))}%)`);
    } else if (delta > 300) {
      parts.push(`sepia(${Math.min(14, Math.round(delta / 160))}%)`);
    }
  }

  return parts.join(' ');
}
