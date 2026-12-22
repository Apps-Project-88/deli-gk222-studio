import type { AppSettings, Category, CompressionProfileId, FilterMode } from '../types';
import type { Lang } from './i18n';
import { triggerDownload } from './storage';

export interface SharedWorkspacePreset {
  v: 1;
  categories: Category[];
  lang: Lang;
  filter: FilterMode;
  compression: CompressionProfileId;
  timerIntervalSec: number;
  filenamePattern: AppSettings['filenamePattern'];
  locked?: boolean;
  sharedBy?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareAccessUrl(preset: SharedWorkspacePreset): string {
  const payload = toBase64Url(JSON.stringify(preset));
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://www.docscanner.labbwork.com/';
  return `${base}?setup=${payload}`;
}

export function parseShareAccessFromUrl(): SharedWorkspacePreset | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('setup');
    if (!raw) return null;
    const parsed = JSON.parse(fromBase64Url(raw)) as Partial<SharedWorkspacePreset>;
    if (!parsed || !Array.isArray(parsed.categories) || parsed.categories.length === 0) {
      return null;
    }
    const cleanCategories: Category[] = parsed.categories
      .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.name.trim())
      .map((c) => ({
        id: c.id,
        name: c.name.trim().slice(0, 60),
        color: typeof c.color === 'string' ? c.color : '#2563EB',
      }));
    if (cleanCategories.length === 0) return null;

    return {
      v: 1,
      categories: cleanCategories,
      lang: parsed.lang === 'bm' ? 'bm' : 'en',
      filter:
        parsed.filter === 'original' || parsed.filter === 'bw' || parsed.filter === 'grayscale'
          ? parsed.filter
          : 'crisp',
      compression:
        parsed.compression === 'receipt' ||
        parsed.compression === 'sharp' ||
        parsed.compression === 'raw'
          ? parsed.compression
          : 'balanced',
      timerIntervalSec:
        typeof parsed.timerIntervalSec === 'number' &&
        parsed.timerIntervalSec >= 1 &&
        parsed.timerIntervalSec <= 60
          ? parsed.timerIntervalSec
          : 2,
      filenamePattern:
        parsed.filenamePattern === 'category-date' ? 'category-date' : 'date-category',
      locked: Boolean(parsed.locked),
      sharedBy: typeof parsed.sharedBy === 'string' ? parsed.sharedBy.trim().slice(0, 60) : undefined,
    };
  } catch {
    return null;
  }
}

export async function sharePdfBlobOutside(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'downloaded'> {
  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  const file = new File([blob], safeName, { type: 'application/pdf' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };

  if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall through to direct download on unsupported OS share targets
    }
  }

  const url = URL.createObjectURL(blob);
  triggerDownload(url, safeName);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

export function openWhatsAppShare(message: string): void {
  window.open(
    `https://wa.me/?text=${encodeURIComponent(message)}`,
    '_blank',
    'noopener,noreferrer'
  );
}

export function openEmailShare(subject: string, body: string): void {
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
