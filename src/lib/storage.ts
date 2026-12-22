import JSZip from 'jszip';
import type { ScannedPage } from '../types';

export interface DirHandleLike {
  name: string;
  getDirectoryHandle: (
    name: string,
    opts?: { create?: boolean }
  ) => Promise<DirHandleLike>;
  getFileHandle: (
    name: string,
    opts?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Uint8Array | Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
  queryPermission?: (opts: { mode: 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
  requestPermission?: (opts: { mode: 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickSaveDirectory(): Promise<DirHandleLike | null> {
  if (!supportsDirectoryPicker()) return null;
  try {
    const picker = (
      window as unknown as {
        showDirectoryPicker: (opts?: { mode?: 'readwrite' }) => Promise<DirHandleLike>;
      }
    ).showDirectoryPicker;
    const handle = await picker({ mode: 'readwrite' });
    await persistDirHandle(handle).catch(() => {});
    return handle;
  } catch {
    return null;
  }
}

export function sanitizeName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90) || 'Document';
}

export async function savePdfToCategoryFolder(
  rootDir: DirHandleLike | null,
  categoryName: string,
  baseFilename: string,
  pdfBytes: Uint8Array
): Promise<{ savedToFolder: boolean; finalFilename: string; blobUrl: string }> {
  const safeCategory = sanitizeName(categoryName);
  const safeBase = sanitizeName(baseFilename.replace(/\.pdf$/i, ''));
  const finalFilename = `${safeBase}.pdf`;
  const pdfCopy = new Uint8Array(pdfBytes.byteLength);
  pdfCopy.set(pdfBytes);
  const blob = new Blob([pdfCopy.buffer], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  if (rootDir) {
    try {
      let perm: 'granted' | 'prompt' | 'denied' = 'granted';
      if (rootDir.queryPermission) {
        perm = await rootDir.queryPermission({ mode: 'readwrite' });
      }
      if (perm !== 'granted' && rootDir.requestPermission) {
        perm = await rootDir.requestPermission({ mode: 'readwrite' });
      }
      if (perm === 'granted') {
        const catDir = await rootDir.getDirectoryHandle(safeCategory, { create: true });
        const fileHandle = await catDir.getFileHandle(finalFilename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(pdfBytes);
        await writable.close();
        return { savedToFolder: true, finalFilename, blobUrl };
      }
    } catch {
      // Fallback to browser download below
    }
  }

  // Fallback: direct browser download prefixed with category
  triggerDownload(blobUrl, `[${safeCategory}] ${finalFilename}`);
  return { savedToFolder: false, finalFilename, blobUrl };
}

export function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportHistoryAsZip(
  items: Array<{ categoryName: string; filename: string; pdfBlobUrl: string }>
): Promise<void> {
  const zip = new JSZip();
  for (const item of items) {
    try {
      const res = await fetch(item.pdfBlobUrl);
      const buf = await res.arrayBuffer();
      const folder = sanitizeName(item.categoryName);
      zip.file(`${folder}/${sanitizeName(item.filename)}`, buf);
    } catch {
      // ignore expired blob
    }
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const today = new Date().toISOString().slice(0, 10);
  triggerDownload(url, `DeliScan_Batch_${today}.zip`);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Tiny IndexedDB helper to remember last chosen save folder across page reloads
const DB_NAME = 'deliscan_fs_v1';
const STORE_NAME = 'handles';

function openFsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function persistDirHandle(handle: DirHandleLike): Promise<void> {
  const db = await openFsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(handle, 'rootSaveDir');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadPersistedDirHandle(): Promise<DirHandleLike | null> {
  try {
    const db = await openFsDb();
    return await new Promise<DirHandleLike | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('rootSaveDir');
      req.onsuccess = () => resolve((req.result as DirHandleLike) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

// Crash / Blackout-proof IndexedDB persistence for unsaved scanned pages
const DRAFT_DB_NAME = 'deliscan_draft_v1';
const DRAFT_STORE = 'drafts';
const DRAFT_KEY = 'activeBatch';

export interface PersistedDraftBatch {
  pages: ScannedPage[];
  activeCategoryId: string;
  filename: string;
  docSeq: number;
  updatedAt: number;
}

function openDraftDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DRAFT_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DRAFT_STORE)) {
        req.result.createObjectStore(DRAFT_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDraftBatch(draft: PersistedDraftBatch): Promise<void> {
  try {
    const db = await openDraftDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DRAFT_STORE, 'readwrite');
      tx.objectStore(DRAFT_STORE).put(draft, DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore quota or private-mode IDB errors
  }
}

export async function loadDraftBatch(): Promise<PersistedDraftBatch | null> {
  try {
    const db = await openDraftDb();
    return await new Promise<PersistedDraftBatch | null>((resolve) => {
      const tx = db.transaction(DRAFT_STORE, 'readonly');
      const req = tx.objectStore(DRAFT_STORE).get(DRAFT_KEY);
      req.onsuccess = () => resolve((req.result as PersistedDraftBatch) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearDraftBatch(): Promise<void> {
  try {
    const db = await openDraftDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DRAFT_STORE, 'readwrite');
      tx.objectStore(DRAFT_STORE).delete(DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
