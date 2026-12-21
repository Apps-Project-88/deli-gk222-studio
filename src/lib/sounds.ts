export interface StudioSoundDef {
  id: string;
  name: string;
  group: 'Classic' | 'Fun & Arcade' | 'Office & Tech' | 'Calm';
}

export const STUDIO_SOUNDS: StudioSoundDef[] = [
  { id: 'chime-warm', name: '1. Warm Chime (Default)', group: 'Classic' },
  { id: 'shutter-crisp', name: '2. DSLR Shutter Click', group: 'Office & Tech' },
  { id: 'apple-glass', name: '3. Crystal Glass Ping', group: 'Classic' },
  { id: 'cash-register', name: '4. Ka-Ching! (Receipt Bell)', group: 'Office & Tech' },
  { id: 'coin-collect', name: '5. Retro Coin Pickup', group: 'Fun & Arcade' },
  { id: 'level-up', name: '6. Level Up Fanfare', group: 'Fun & Arcade' },
  { id: 'success-chord', name: '7. Major Triad Bloom', group: 'Classic' },
  { id: 'pop-bubble', name: '8. Bubble Pop', group: 'Fun & Arcade' },
  { id: 'marimba-tap', name: '9. Marimba Double Tap', group: 'Calm' },
  { id: 'harp-gliss', name: '10. Harp Sparkle Run', group: 'Calm' },
  { id: 'laser-lock', name: '11. Sci-Fi Scanner Lock', group: 'Office & Tech' },
  { id: 'robot-confirm', name: '12. Mecha Confirm', group: 'Fun & Arcade' },
  { id: 'zen-gong', name: '13. Zen Singing Bowl', group: 'Calm' },
  { id: 'kalimba-pluck', name: '14. Kalimba Pluck', group: 'Calm' },
  { id: 'typewriter-bell', name: '15. Typewriter Ding!', group: 'Office & Tech' },
  { id: 'whatsapp-pop', name: '16. Quick Message Ping', group: 'Classic' },
  { id: 'radar-ping', name: '17. Sonar Ping', group: 'Office & Tech' },
  { id: 'trumpet-mini', name: '18. Victory Horn Hit', group: 'Fun & Arcade' },
  { id: 'piano-cadence', name: '19. Piano Resolve', group: 'Classic' },
  { id: 'wind-chime', name: '20. Breeze Wind Chime', group: 'Calm' },
  { id: 'click-mechanical', name: '21. Mechanical Key Thock', group: 'Office & Tech' },
  { id: 'magic-wand', name: '22. Magic Sparkle', group: 'Fun & Arcade' },
  { id: 'silent', name: 'Silent (No Sound)', group: 'Calm' },
];

let sharedCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  try {
    if (!sharedCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) sharedCtx = new Ctx();
    }
    if (sharedCtx && sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  dur: number,
  type: OscillatorType = 'sine',
  vol = 0.11,
  endFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export function playStudioSoundById(soundId: string, enabled = true) {
  if (!enabled || soundId === 'silent') return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (soundId) {
    case 'chime-warm':
      tone(ctx, 587.33, 0, 0.16, 'sine', 0.1);
      tone(ctx, 880, 0.09, 0.24, 'sine', 0.11);
      break;
    case 'shutter-crisp':
      tone(ctx, 960, 0, 0.05, 'triangle', 0.15, 220);
      tone(ctx, 1320, 0.055, 0.09, 'sine', 0.06);
      break;
    case 'apple-glass':
      tone(ctx, 1046.5, 0, 0.35, 'sine', 0.11);
      tone(ctx, 2093, 0, 0.25, 'sine', 0.04);
      break;
    case 'cash-register':
      tone(ctx, 1567.98, 0, 0.08, 'triangle', 0.12);
      tone(ctx, 2093, 0.07, 0.38, 'sine', 0.13);
      tone(ctx, 3135.96, 0.07, 0.32, 'sine', 0.05);
      break;
    case 'coin-collect':
      tone(ctx, 987.77, 0, 0.08, 'square', 0.07);
      tone(ctx, 1318.51, 0.075, 0.26, 'square', 0.07);
      break;
    case 'level-up':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone(ctx, f, i * 0.075, 0.18, 'triangle', 0.11)
      );
      break;
    case 'success-chord':
      [523.25, 659.25, 783.99, 1046.5].forEach((f) =>
        tone(ctx, f, 0, 0.42, 'sine', 0.06)
      );
      break;
    case 'pop-bubble':
      tone(ctx, 340, 0, 0.1, 'sine', 0.14, 920);
      break;
    case 'marimba-tap':
      tone(ctx, 698.46, 0, 0.12, 'triangle', 0.13);
      tone(ctx, 880, 0.095, 0.18, 'triangle', 0.13);
      break;
    case 'harp-gliss':
      [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone(ctx, f, i * 0.045, 0.28, 'sine', 0.08)
      );
      break;
    case 'laser-lock':
      tone(ctx, 620, 0, 0.07, 'sawtooth', 0.06, 1480);
      tone(ctx, 1180, 0.08, 0.12, 'sine', 0.09);
      break;
    case 'robot-confirm':
      tone(ctx, 310, 0, 0.08, 'sawtooth', 0.07, 620);
      tone(ctx, 620, 0.085, 0.08, 'square', 0.06, 930);
      tone(ctx, 930, 0.17, 0.16, 'triangle', 0.09);
      break;
    case 'zen-gong':
      tone(ctx, 432, 0, 0.7, 'sine', 0.12);
      tone(ctx, 864, 0, 0.55, 'sine', 0.04);
      break;
    case 'kalimba-pluck':
      tone(ctx, 659.25, 0, 0.2, 'sine', 0.12);
      tone(ctx, 987.77, 0.11, 0.26, 'sine', 0.1);
      break;
    case 'typewriter-bell':
      tone(ctx, 2349.32, 0, 0.42, 'sine', 0.12);
      tone(ctx, 3520, 0, 0.25, 'triangle', 0.04);
      break;
    case 'whatsapp-pop':
      tone(ctx, 740, 0, 0.065, 'sine', 0.11, 980);
      tone(ctx, 980, 0.06, 0.09, 'sine', 0.1);
      break;
    case 'radar-ping':
      tone(ctx, 1100, 0, 0.34, 'sine', 0.11);
      break;
    case 'trumpet-mini':
      tone(ctx, 523.25, 0, 0.09, 'sawtooth', 0.06);
      tone(ctx, 659.25, 0.09, 0.09, 'sawtooth', 0.06);
      tone(ctx, 783.99, 0.18, 0.26, 'sawtooth', 0.07);
      break;
    case 'piano-cadence':
      tone(ctx, 392, 0, 0.16, 'triangle', 0.11);
      tone(ctx, 523.25, 0.12, 0.3, 'triangle', 0.12);
      break;
    case 'wind-chime':
      [1318.5, 1567.98, 1975.53, 2349.32].forEach((f, i) =>
        tone(ctx, f, i * 0.055, 0.36, 'sine', 0.06)
      );
      break;
    case 'click-mechanical':
      tone(ctx, 420, 0, 0.03, 'square', 0.1, 140);
      tone(ctx, 1800, 0.015, 0.025, 'triangle', 0.08, 600);
      break;
    case 'magic-wand':
      [880, 1174.66, 1396.91, 1760, 2349.32].forEach((f, i) =>
        tone(ctx, f, i * 0.04, 0.22, 'sine', 0.07)
      );
      break;
    default:
      tone(ctx, 587.33, 0, 0.15, 'sine', 0.1);
      tone(ctx, 880, 0.09, 0.2, 'sine', 0.1);
      break;
  }
}
