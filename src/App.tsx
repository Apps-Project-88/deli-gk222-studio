import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppSettings,
  CameraInfo,
  Category,
  CompressionProfileId,
  ContextMenuState,
  FilterMode,
  LightingPresetId,
  LightingState,
  QuadPoints,
  SavedDocument,
  ScanMode,
  ScannedPage,
  TriggerMode,
} from './types';
import {
  captureVideoFrame,
  DemoCameraSimulator,
  listCameras,
  playStudioSound,
  startCameraStream,
  stopStream,
  type DemoDocKind,
} from './lib/camera';
import {
  autoDeskewCanvas,
  composeIdCardPage,
  compressToJpeg,
  dataUrlToCanvas,
  detectAndSplitMultipleReceipts,
  detectDocumentQuad,
  enhanceDocument,
  flattenAndSplitBookSpread,
  FULL_QUAD,
  isFullQuad,
  MotionDetector,
  perspectiveWarp,
  rotateCanvas,
  type BookCurveMode,
  type MotionState,
} from './lib/vision';
import {
  applyTrackLighting,
  buildSoftwareCssFilter,
  DEFAULT_LIGHTING,
  EMPTY_LIGHT_CAPS,
  LIGHTING_PRESETS,
  probeHardwareBridge,
  probeTrackLightCapabilities,
  setHardwareLed,
  syncHardwareBridgeLight,
  type HardwareBridgeStatus,
  type HardwareLightCapabilities,
} from './lib/lighting';
import { detectBarcodesAndQr, runOfflineOcr } from './lib/ocr';
import { buildSearchablePdf } from './lib/pdf';
import {
  clearDraftBatch,
  loadDraftBatch,
  loadPersistedDirHandle,
  pickSaveDirectory,
  saveDraftBatch,
  savePdfToCategoryFolder,
  type DirHandleLike,
} from './lib/storage';
import { suggestNameAndCategoryWithGemini } from './lib/gemini';
import { playStudioSoundById } from './lib/sounds';
import { parseShareAccessFromUrl, sharePdfBlobOutside } from './lib/share';
import type { Lang } from './lib/i18n';
import { Header } from './components/Header';
import { ScannerStage } from './components/ScannerStage';
import { BatchPanel } from './components/BatchPanel';
import { ContextMenu } from './components/ContextMenu';
import { CropModal } from './components/CropModal';
import { PageEditorModal } from './components/PageEditorModal';
import { WelcomeTour } from './components/WelcomeTour';
import { GuideModal } from './components/GuideModal';
import { SettingsModal } from './components/SettingsModal';
import { HistoryModal } from './components/HistoryModal';
import { ShareModal } from './components/ShareModal';

const DEFAULT_CATEGORIES: Category[] = [
  { id: 'utility-bills', name: 'Utility Bills', color: '#0891B2' },
  { id: 'receipt', name: 'Receipt', color: '#D93829' },
  { id: 'invoice', name: 'Invoice', color: '#2563EB' },
  { id: 'claim-staff', name: 'Claim Staff', color: '#D97706' },
  { id: 'claim-boss', name: 'Claim Boss', color: '#7C3AED' },
  { id: 'hr', name: 'HR', color: '#2F855A' },
  { id: 'admin', name: 'Admin', color: '#4B5563' },
  { id: 'finance', name: 'Finance', color: '#DB2777' },
];

const OLD_DEFAULT_CATEGORY_IDS = new Set([
  'petty-cash',
  'invoices',
  'claims',
  'contracts',
  'id-hr',
  'general',
]);

const TIMER_MAX_DOCS = 20;

const DEFAULT_SETTINGS: AppSettings = {
  ocrEnabled: false,
  ocrLanguages: ['eng'],
  autoCrop: true,
  autoDeskew: true,
  soundEnabled: true,
  scanSoundId: 'shutter-crisp',
  saveSoundId: 'chime-warm',
  geminiApiKey: '',
  autoAiNaming: false,
  filenamePattern: 'date-category',
  motionSensitivity: 6,
  settleDelayMs: 1100,
  timerIntervalSec: 2,
  barcodeAutoName: false,
  cameraResolution: 'max',
};

const CAT_COLORS = ['#D93829', '#2563EB', '#2F855A', '#D97706', '#7C3AED', '#0891B2', '#DB2777'];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadInitialCategories(): Category[] {
  const v2 = loadJson<Category[] | null>('deliscan_categories_v2', null);
  if (Array.isArray(v2) && v2.length > 0) return v2;
  const v1 = loadJson<Category[] | null>('deliscan_categories_v1', null);
  const customFromV1 = Array.isArray(v1)
    ? v1.filter((c) => c && c.id && c.name && !OLD_DEFAULT_CATEGORY_IDS.has(c.id))
    : [];
  return [...DEFAULT_CATEGORIES, ...customFromV1];
}

function makeDefaultFilename(catName: string, pattern: AppSettings['filenamePattern'], seq: number): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const cleanCat = catName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Scan';
  const num = String(seq).padStart(3, '0');
  return pattern === 'category-date'
    ? `${cleanCat}_${dateStr}_${num}`
    : `${dateStr}_${cleanCat}_${num}`;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem('deliscan_lang_v1') === 'bm' ? 'bm' : 'en';
    } catch {
      return 'en';
    }
  });
  const [categories, setCategories] = useState<Category[]>(() => loadInitialCategories());
  const [activeCategoryId, setActiveCategoryId] = useState<string>(() => {
    const cats = loadInitialCategories();
    return cats[0]?.id || 'utility-bills';
  });
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = loadJson<Partial<AppSettings>>('deliscan_settings_v1', {});
    const merged: AppSettings = { ...DEFAULT_SETTINGS, ...saved };
    try {
      if (localStorage.getItem('deliscan_timer_default_2s_v1') !== '1') {
        if (merged.timerIntervalSec === 3) merged.timerIntervalSec = 2;
        localStorage.setItem('deliscan_timer_default_2s_v1', '1');
      }
    } catch {
      // ignore
    }
    return merged;
  });

  // Camera & optics state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const demoSimRef = useRef<DemoCameraSimulator | null>(null);
  const motionDetectorRef = useRef<MotionDetector>(new MotionDetector());

  const [cameras, setCameras] = useState<CameraInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoDoc, setDemoDoc] = useState<DemoDocKind>('invoice');

  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [mirror, setMirror] = useState(false);
  const [lighting, setLighting] = useState<LightingState>(() => ({
    ...DEFAULT_LIGHTING,
    ...loadJson('deliscan_lighting_v1', {}),
  }));
  const [lightCaps, setLightCaps] = useState<HardwareLightCapabilities>(EMPTY_LIGHT_CAPS);
  const [hwBridge, setHwBridge] = useState<HardwareBridgeStatus>({
    available: false,
    connected: false,
    device: '',
    ledOn: true,
    ledLevel: 2,
  });
  const [liveQuad, setLiveQuad] = useState<QuadPoints | null>(null);

  // Scanning workflow state
  const [triggerMode, setTriggerMode] = useState<TriggerMode>('manual');
  const [isContinuousRunning, setIsContinuousRunning] = useState(false);
  const [motionState, setMotionState] = useState<MotionState>('idle');
  const [motionProgress, setMotionProgress] = useState(0);
  const [timerCountdown, setTimerCountdown] = useState<number | null>(null);
  const timerRunCountRef = useRef<number>(0);
  const [timerRunCount, setTimerRunCount] = useState<number>(0);
  const [scanMode, setScanMode] = useState<ScanMode>('standard');
  const [bookCurveMode, setBookCurveMode] = useState<BookCurveMode>('auto');
  const [bookCleanSpine, setBookCleanSpine] = useState(true);
  const [bookRemoveFingers, setBookRemoveFingers] = useState(true);
  const [filter, setFilter] = useState<FilterMode>('crisp');
  const [compression, setCompression] = useState<CompressionProfileId>('balanced');

  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [latestPageIds, setLatestPageIds] = useState<string[]>([]);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [idFrontCanvas, setIdFrontCanvas] = useState<HTMLCanvasElement | null>(null);
  const [docSeq, setDocSeq] = useState(1);
  const [filename, setFilename] = useState(() => {
    const initialCats = loadInitialCategories();
    return makeDefaultFilename(
      initialCats[0]?.name || DEFAULT_CATEGORIES[0].name,
      DEFAULT_SETTINGS.filenamePattern,
      1
    );
  });
  const [shutterFlash, setShutterFlash] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // OCR & AI state
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSuggestedCategory, setAiSuggestedCategory] = useState<string | null>(null);

  // Folder, History, Modals, Tour, PWA
  const [saveDir, setSaveDir] = useState<DirHandleLike | null>(null);
  const [history, setHistory] = useState<SavedDocument[]>([]);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [cropPageId, setCropPageId] = useState<string | null>(null);
  const [editPageId, setEditPageId] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [operatorLocked, setOperatorLocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('deliscan_operator_locked_v1') === '1';
    } catch {
      return false;
    }
  });
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [exitedCleanly, setExitedCleanly] = useState(false);
  const isCleanExitingRef = useRef(false);
  const [mathConfirm, setMathConfirm] = useState<{
    title: string;
    subtitle: string;
    dotColor?: string;
    confirmLabel: string;
    a: number;
    b: number;
    answer: string;
    wrong: boolean;
    onConfirm: () => void;
  } | null>(null);
  const [showTour, setShowTour] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('notour') === '1') return false;
    return localStorage.getItem('deliscan_tour_done') !== '1';
  });
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone?: 'ok' | 'info' | 'err' } | null>(null);

  const activeCategory =
    categories.find((c) => c.id === activeCategoryId) || categories[0] || DEFAULT_CATEGORIES[0];

  const showToast = useCallback((msg: string, tone: 'ok' | 'info' | 'err' = 'info') => {
    setToast({ msg, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist categories & settings
  useEffect(() => {
    try {
      localStorage.setItem('deliscan_lang_v1', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem('deliscan_categories_v2', JSON.stringify(categories));
    } catch {
      // ignore
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem('deliscan_settings_v1', JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem('deliscan_lighting_v1', JSON.stringify(lighting));
    } catch {
      // ignore
    }
  }, [lighting]);

  // Auto-detect local GK222 Hardware Light Bridge on startup
  const refreshHwBridge = useCallback(async () => {
    const st = await probeHardwareBridge();
    setHwBridge(st);
    if (st.connected) {
      setLighting((prev) => ({
        ...prev,
        hardwareLedOn: st.ledOn,
        hardwareLedLevel: st.ledLevel,
      }));
    }
    return st;
  }, []);

  useEffect(() => {
    refreshHwBridge();
  }, [refreshHwBridge]);

  // Apply hardware GK222 lighting constraints smoothly (60ms debounce)
  useEffect(() => {
    if (!isCameraActive || isDemoMode) return;
    const t = setTimeout(() => {
      if (lightCaps.hasHardwareControls) {
        applyTrackLighting(streamRef.current, lighting, lightCaps);
      }
      if (hwBridge.connected) {
        syncHardwareBridgeLight(lighting);
      }
    }, 60);
    return () => clearTimeout(t);
  }, [hwBridge.connected, isCameraActive, isDemoMode, lightCaps, lighting]);

  // Listen for PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstall(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Apply shared Staff/Intern access link (?setup=...) if present on load
  useEffect(() => {
    const preset = parseShareAccessFromUrl();
    if (!preset) return;
    setCategories(preset.categories);
    setActiveCategoryId(preset.categories[0].id);
    setLang(preset.lang);
    setFilter(preset.filter);
    setCompression(preset.compression);
    setSettings((prev) => ({
      ...prev,
      timerIntervalSec: preset.timerIntervalSec,
      filenamePattern: preset.filenamePattern,
    }));
    const locked = Boolean(preset.locked);
    setOperatorLocked(locked);
    try {
      localStorage.setItem('deliscan_operator_locked_v1', locked ? '1' : '0');
    } catch {
      // ignore
    }
    setFilename(makeDefaultFilename(preset.categories[0].name, preset.filenamePattern, 1));
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore
    }
    showToast(
      preset.lang === 'bm'
        ? `Setup kongsi berjaya dimuatkan${preset.sharedBy ? ` daripada ${preset.sharedBy}` : ''} (${preset.categories.length} category)!`
        : `Loaded shared workspace setup${preset.sharedBy ? ` from ${preset.sharedBy}` : ''} (${preset.categories.length} categories)!`,
      'ok'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load persisted folder handle & recover unsaved scans on startup (blackout/crash protection)
  useEffect(() => {
    loadPersistedDirHandle().then((h) => {
      if (h) setSaveDir(h);
    });
    loadDraftBatch()
      .then((draft) => {
        if (draft && Array.isArray(draft.pages) && draft.pages.length > 0) {
          setPages(draft.pages);
          if (draft.filename) setFilename(draft.filename);
          if (typeof draft.docSeq === 'number' && draft.docSeq >= 1) setDocSeq(draft.docSeq);
          if (draft.activeCategoryId) {
            setActiveCategoryId((curr) =>
              categories.some((c) => c.id === draft.activeCategoryId)
                ? draft.activeCategoryId
                : curr
            );
          }
          showToast(
            lang === 'bm'
              ? `Restore semula ${draft.pages.length} page scan yang belum save dari sesi sebelum ni.`
              : `Recovered ${draft.pages.length} unsaved scanned ${draft.pages.length === 1 ? 'page' : 'pages'} from previous session.`,
            'ok'
          );
        }
      })
      .finally(() => {
        setDraftHydrated(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-persist unsaved scanned pages to IndexedDB so blackouts/crashes never lose scans
  useEffect(() => {
    if (!draftHydrated) return;
    if (pages.length > 0) {
      saveDraftBatch({
        pages,
        activeCategoryId,
        filename,
        docSeq,
        updatedAt: Date.now(),
      }).catch(() => {});
    } else {
      clearDraftBatch().catch(() => {});
    }
  }, [activeCategoryId, docSeq, draftHydrated, filename, pages]);

  // Warn before closing/reloading browser tab if unsaved scans exist
  useEffect(() => {
    if (pages.length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isCleanExitingRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [pages.length]);

  // Start real GK222 camera or Demo Mode
  const startDemo = useCallback(
    (kind: DemoDocKind = 'invoice') => {
      stopStream(streamRef.current);
      streamRef.current = null;
      if (demoSimRef.current) demoSimRef.current.stop();
      const sim = new DemoCameraSimulator(kind);
      const stream = sim.start();
      demoSimRef.current = sim;
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      setDemoDoc(kind);
      setIsDemoMode(true);
      setLightCaps(EMPTY_LIGHT_CAPS);
      setIsCameraActive(true);
      setCameraError(null);
    },
    []
  );

  const connectCamera = useCallback(
    async (preferredId?: string) => {
      try {
        if (demoSimRef.current) {
          demoSimRef.current.stop();
          demoSimRef.current = null;
        }
        stopStream(streamRef.current);
        setIsDemoMode(false);
        setCameraError(null);

        // First enumerate; if labels are empty, request default stream to unlock labels
        let found = await listCameras();
        const targetId = preferredId || found[0]?.deviceId || undefined;
        const { stream } = await startCameraStream(
          targetId,
          settings.cameraResolution
        );
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        // Re-enumerate now that permission is granted so GK222 label is visible
        found = await listCameras();
        setCameras(found);
        const activeTrack = stream.getVideoTracks()[0];
        const activeId = activeTrack?.getSettings().deviceId || targetId || '';
        setSelectedCameraId(activeId);
        const caps = probeTrackLightCapabilities(stream);
        setLightCaps(caps);
        if (caps.hasHardwareControls) {
          applyTrackLighting(stream, lighting, caps);
        }
        setIsCameraActive(true);
      } catch (err) {
        setIsCameraActive(false);
        setCameraError(
          err instanceof Error
            ? err.message
            : 'Could not open camera. Plug in Deli GK222 and allow camera permission.'
        );
      }
    },
    [settings.cameraResolution]
  );

  // Auto-init on mount (?demo=1 opens demo mat directly, otherwise connects GK222)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1') {
      const kind = (params.get('doc') as DemoDocKind) || 'invoice';
      startDemo(kind);
    } else {
      connectCamera();
    }
    return () => {
      stopStream(streamRef.current);
      if (demoSimRef.current) demoSimRef.current.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconnect if camera resolution setting changes on live hardware
  useEffect(() => {
    if (isCameraActive && !isDemoMode && selectedCameraId) {
      connectCamera(selectedCameraId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.cameraResolution]);

  // Live Auto-Crop overlay polling (lightweight ~4Hz)
  useEffect(() => {
    if (!isCameraActive || !settings.autoCrop) {
      setLiveQuad(null);
      return;
    }
    const id = setInterval(() => {
      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return;
      const detected = detectDocumentQuad(vid);
      setLiveQuad(detected ? detected.quad : null);
    }, 260);
    return () => clearInterval(id);
  }, [isCameraActive, settings.autoCrop]);

  // Helper to process a raw canvas into a ScannedPage
  const buildPageFromCanvas = useCallback(
    async (
      rawCanvas: HTMLCanvasElement,
      opts?: { label?: string; skipQuadDetect?: boolean; forceFilter?: FilterMode }
    ): Promise<ScannedPage> => {
      const activeFilter = opts?.forceFilter ?? filter;
      const detected =
        settings.autoCrop && !opts?.skipQuadDetect ? detectDocumentQuad(rawCanvas) : null;
      const quad = detected ? detected.quad : FULL_QUAD;

      const warped = !isFullQuad(quad) ? perspectiveWarp(rawCanvas, quad, 2400) : rawCanvas;
      const enhanced = enhanceDocument(warped, activeFilter);
      const finalCanvas = settings.autoDeskew ? autoDeskewCanvas(enhanced).canvas : enhanced;
      const { dataUrl, width, height, sizeKb } = compressToJpeg(finalCanvas, compression);
      const barcodes = await detectBarcodesAndQr(finalCanvas);

      const page: ScannedPage = {
        id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        rawDataUrl: rawCanvas.toDataURL('image/jpeg', 0.85),
        processedDataUrl: dataUrl,
        width,
        height,
        sizeKb,
        quad,
        filter: activeFilter,
        compression,
        rotation: 0,
        barcodes: barcodes.length ? barcodes : undefined,
        label: opts?.label,
      };
      return page;
    },
    [compression, filter, settings.autoCrop, settings.autoDeskew]
  );

  // Trigger AI Smart Naming on Page 1
  const runAiSmartName = useCallback(
    async (targetPage: ScannedPage) => {
      if (!settings.geminiApiKey.trim()) {
        showToast('Add your free Gemini API key in Settings to use AI Smart Naming.', 'info');
        setShowSettings(true);
        return;
      }
      setAiBusy(true);
      try {
        const res = await suggestNameAndCategoryWithGemini(
          settings.geminiApiKey,
          targetPage.processedDataUrl,
          categories.map((c) => c.name)
        );
        setFilename(res.suggestedFilename);
        setAiSummary(
          res.totalAmount ? `${res.summary} (${res.totalAmount})` : res.summary
        );
        setAiSuggestedCategory(res.suggestedCategory);
        showToast(`AI suggested: ${res.suggestedFilename}`, 'ok');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'AI naming failed.', 'err');
      } finally {
        setAiBusy(false);
      }
    },
    [categories, settings.geminiApiKey, showToast]
  );

  // Core Capture Action
  const captureNow = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2 || isCapturing) return;
    setIsCapturing(true);
    setShutterFlash(true);
    playStudioSoundById(settings.scanSoundId, settings.soundEnabled);
    setTimeout(() => setShutterFlash(false), 240);

    try {
      const softwareFilter = buildSoftwareCssFilter(lighting, lightCaps);
      const frame = captureVideoFrame(
        vid,
        rotation,
        mirror,
        softwareFilter,
        lighting.glareReduction
      );
      const newPages: ScannedPage[] = [];

      if (scanMode === 'id-card') {
        const detected = settings.autoCrop ? detectDocumentQuad(frame) : null;
        const cropped = detected ? perspectiveWarp(frame, detected.quad, 1200) : frame;
        if (!idFrontCanvas) {
          setIdFrontCanvas(cropped);
          showToast('ID Front captured! Flip card over & capture Back.', 'info');
          if (isDemoMode) demoSimRef.current?.nextPage();
          setIsCapturing(false);
          return;
        } else {
          const composed = composeIdCardPage(idFrontCanvas, cropped);
          setIdFrontCanvas(null);
          const pg = await buildPageFromCanvas(composed, {
            label: 'ID F+B',
            skipQuadDetect: true,
          });
          newPages.push(pg);
        }
      } else if (scanMode === 'multi-receipt') {
        const splitReceipts = detectAndSplitMultipleReceipts(frame);
        for (let i = 0; i < splitReceipts.length; i++) {
          const pg = await buildPageFromCanvas(splitReceipts[i], {
            label: splitReceipts.length > 1 ? `Receipt ${i + 1}` : undefined,
            skipQuadDetect: true,
          });
          newPages.push(pg);
        }
      } else if (scanMode === 'book-split') {
        const [left, right] = flattenAndSplitBookSpread(frame, {
          curveMode: bookCurveMode,
          cleanSpineShadow: bookCleanSpine,
          removeFingers: bookRemoveFingers,
        });
        newPages.push(
          await buildPageFromCanvas(left, { label: 'L', skipQuadDetect: true }),
          await buildPageFromCanvas(right, { label: 'R', skipQuadDetect: true })
        );
      } else {
        newPages.push(await buildPageFromCanvas(frame));
      }

      if (newPages.length > 0) {
        const wasEmpty = pages.length === 0;
        setPages((prev) => [...prev, ...newPages]);
        setLatestPageIds(newPages.map((p) => p.id));

        // Barcode auto-naming
        const firstCode = newPages.find((p) => p.barcodes?.length)?.barcodes?.[0];
        if (firstCode && settings.barcodeAutoName && wasEmpty) {
          setFilename((prev) => `${prev}_${firstCode.slice(0, 24)}`);
        }

        // Advance demo page number so continuous demo scans look distinct
        if (isDemoMode) demoSimRef.current?.nextPage();

        // Background offline OCR if enabled
        if (settings.ocrEnabled) {
          setOcrRunning(true);
          for (const pg of newPages) {
            runOfflineOcr(
              pg.processedDataUrl,
              pg.width,
              pg.height,
              settings.ocrLanguages,
              (pct) => setOcrProgress(pct)
            )
              .then((ocr) => {
                setPages((curr) =>
                  curr.map((item) => (item.id === pg.id ? { ...item, ocr } : item))
                );
              })
              .catch(() => {})
              .finally(() => setOcrRunning(false));
          }
        }

        // Optional Auto Gemini AI naming on first page
        if (wasEmpty && settings.autoAiNaming && settings.geminiApiKey.trim()) {
          runAiSmartName(newPages[0]);
        }
      }
    } catch (err) {
      playStudioSound('error', settings.soundEnabled);
      showToast(err instanceof Error ? err.message : 'Capture failed.', 'err');
    } finally {
      setIsCapturing(false);
    }
  }, [
    bookCleanSpine,
    bookCurveMode,
    bookRemoveFingers,
    buildPageFromCanvas,
    idFrontCanvas,
    isCapturing,
    isDemoMode,
    lightCaps,
    lighting,
    mirror,
    pages.length,
    rotation,
    runAiSmartName,
    scanMode,
    settings.autoAiNaming,
    settings.autoCrop,
    settings.barcodeAutoName,
    settings.geminiApiKey,
    settings.ocrEnabled,
    settings.ocrLanguages,
    settings.scanSoundId,
    settings.soundEnabled,
    showToast,
  ]);

  // Reset Interval Timer document counter only when stopped or mode changes
  useEffect(() => {
    if (!isContinuousRunning || triggerMode !== 'timer') {
      timerRunCountRef.current = 0;
      setTimerRunCount(0);
    }
  }, [isContinuousRunning, triggerMode]);

  // Continuous Scanning Loops (Auto-Detect Motion + Interval Timer)
  useEffect(() => {
    if (!isCameraActive || !isContinuousRunning) {
      setMotionState('idle');
      setMotionProgress(0);
      setTimerCountdown(null);
      return;
    }

    if (triggerMode === 'auto') {
      motionDetectorRef.current.reset();
      const id = setInterval(() => {
        const vid = videoRef.current;
        if (!vid || vid.readyState < 2 || isCapturing) return;
        const res = motionDetectorRef.current.step(
          vid,
          settings.motionSensitivity,
          settings.settleDelayMs
        );
        setMotionState(res.state);
        setMotionProgress(res.progress);
        if (res.shouldCapture) {
          captureNow();
        }
      }, 140);
      return () => clearInterval(id);
    }

    if (triggerMode === 'timer') {
      if (timerRunCountRef.current >= TIMER_MAX_DOCS) {
        setIsContinuousRunning(false);
        return;
      }
      let remaining = settings.timerIntervalSec;
      setTimerCountdown(remaining);
      const id = setInterval(() => {
        if (isCapturing) return;
        remaining -= 1;
        if (remaining <= 0) {
          const nextCount = timerRunCountRef.current + 1;
          timerRunCountRef.current = nextCount;
          setTimerRunCount(nextCount);
          captureNow();
          if (nextCount >= TIMER_MAX_DOCS) {
            clearInterval(id);
            setIsContinuousRunning(false);
            showToast(
              lang === 'bm'
                ? 'Interval Timer auto-stop pada had 20 dokumen (elak overscan).'
                : 'Interval Timer stopped at 20-document limit (overscan protection).',
              'info'
            );
            return;
          }
          remaining = settings.timerIntervalSec;
        }
        setTimerCountdown(remaining);
      }, 1000);
      return () => clearInterval(id);
    }
  }, [
    captureNow,
    isCameraActive,
    isCapturing,
    isContinuousRunning,
    lang,
    settings.motionSensitivity,
    settings.settleDelayMs,
    settings.timerIntervalSec,
    showToast,
    triggerMode,
  ]);

  // Finalize & Save Current Batch PDF
  const saveCurrentBatch = useCallback(
    async (
      overridePages?: ScannedPage[],
      overrideCategory?: Category,
      overrideFilename?: string
    ): Promise<boolean> => {
      const targetPages = overridePages ?? pages;
      const targetCat = overrideCategory ?? activeCategory;
      const targetName = overrideFilename ?? filename;
      if (targetPages.length === 0) return false;

      setIsSaving(true);
      try {
        const { pdfBytes, sizeKb } = await buildSearchablePdf(targetPages, targetName);
        const { savedToFolder, finalFilename, blobUrl } = await savePdfToCategoryFolder(
          saveDir,
          targetCat.name,
          targetName,
          pdfBytes
        );

        const ocrSnippet = targetPages
          .map((p) => p.ocr?.text || '')
          .filter(Boolean)
          .join(' ')
          .slice(0, 220);

        const savedDoc: SavedDocument = {
          id: `doc_${Date.now()}`,
          filename: finalFilename,
          categoryId: targetCat.id,
          categoryName: targetCat.name,
          categoryColor: targetCat.color,
          pageCount: targetPages.length,
          sizeKb,
          savedAt: Date.now(),
          savedToFolder,
          ocrSnippet: ocrSnippet || undefined,
          pdfBlobUrl: blobUrl,
        };
        setHistory((prev) => [savedDoc, ...prev]);
        playStudioSoundById(settings.saveSoundId, settings.soundEnabled);

        if (!overridePages) {
          const nextSeq = docSeq + 1;
          setDocSeq(nextSeq);
          setPages([]);
          setLatestPageIds([]);
          setSelectedPageIds([]);
          setAiSummary(null);
          setAiSuggestedCategory(null);
          setFilename(makeDefaultFilename(targetCat.name, settings.filenamePattern, nextSeq));
        }

        showToast(
          savedToFolder
            ? `Saved "${targetCat.name}/${finalFilename}" (${targetPages.length} pg · ${sizeKb} KB)`
            : `Downloaded "${finalFilename}" (${targetPages.length} pg · ${sizeKb} KB)`,
          'ok'
        );
        return true;
      } catch (err) {
        playStudioSound('error', settings.soundEnabled);
        showToast(err instanceof Error ? err.message : 'Failed to save PDF.', 'err');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      activeCategory,
      docSeq,
      filename,
      pages,
      saveDir,
      settings.filenamePattern,
      settings.saveSoundId,
      settings.soundEnabled,
      showToast,
    ]
  );

  // Switch Category: auto-saves current unsaved batch into old category first!
  const handleSelectCategory = useCallback(
    async (newCatId: string) => {
      const nextCat = categories.find((c) => c.id === newCatId);
      if (!nextCat) return;
      if (newCatId === activeCategoryId) return;

      if (pages.length > 0) {
        await saveCurrentBatch();
      }
      playStudioSound('switch', settings.soundEnabled);
      setActiveCategoryId(newCatId);
      setAiSummary(null);
      setAiSuggestedCategory(null);
      setFilename(makeDefaultFilename(nextCat.name, settings.filenamePattern, docSeq + 1));
      showToast(`Switched category → ${nextCat.name}`, 'info');
    },
    [
      activeCategoryId,
      categories,
      docSeq,
      pages.length,
      saveCurrentBatch,
      settings.filenamePattern,
      settings.saveSoundId,
      settings.soundEnabled,
      showToast,
    ]
  );

  const handleAddCategory = useCallback(
    async (name: string, color?: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newCat: Category = {
        id: `cat_${Date.now()}`,
        name: trimmed,
        color: color || CAT_COLORS[categories.length % CAT_COLORS.length],
      };
      setCategories((prev) => [...prev, newCat]);
      if (pages.length > 0) {
        await saveCurrentBatch();
      }
      setActiveCategoryId(newCat.id);
      setFilename(makeDefaultFilename(newCat.name, settings.filenamePattern, docSeq + 1));
      showToast(`Added & switched to "${newCat.name}"`, 'ok');
    },
    [categories.length, docSeq, pages.length, saveCurrentBatch, settings.filenamePattern, showToast]
  );

  const openMathConfirm = useCallback(
    (opts: {
      title: string;
      subtitle: string;
      dotColor?: string;
      confirmLabel: string;
      onConfirm: () => void;
    }) => {
      const a = Math.floor(Math.random() * 5) + 1;
      const b = Math.floor(Math.random() * 4) + 1;
      setMathConfirm({ ...opts, a, b, answer: '', wrong: false });
    },
    []
  );

  const submitMathConfirm = useCallback(() => {
    if (!mathConfirm) return;
    const expected = mathConfirm.a + mathConfirm.b;
    const parsed = Number(mathConfirm.answer.trim());
    if (mathConfirm.answer.trim() === '' || parsed !== expected) {
      setMathConfirm((prev) => (prev ? { ...prev, wrong: true } : null));
      return;
    }
    const action = mathConfirm.onConfirm;
    setMathConfirm(null);
    action();
  }, [mathConfirm]);

  const handleDeleteCategory = useCallback(
    (id: string) => {
      if (categories.length <= 1) {
        showToast(
          lang === 'bm'
            ? 'Kena tinggal sekurang-kurangnya 1 Category.'
            : 'Keep at least 1 Category.',
          'info'
        );
        return;
      }
      const target = categories.find((c) => c.id === id);
      if (!target) return;
      openMathConfirm({
        title:
          lang === 'bm'
            ? `Confirm nak delete "${target.name}"?`
            : `Delete "${target.name}"?`,
        subtitle:
          lang === 'bm'
            ? 'Untuk elak ter-delete, jawab soalan senang ni dulu:'
            : 'To prevent accidental deletion, solve this quick question:',
        dotColor: target.color,
        confirmLabel: 'Confirm Delete',
        onConfirm: () => {
          setCategories((prev) => {
            const next = prev.filter((c) => c.id !== target.id);
            if (next.length === 0) return prev;
            if (activeCategoryId === target.id && next[0]) {
              setActiveCategoryId(next[0].id);
              if (pages.length === 0) {
                setFilename(makeDefaultFilename(next[0].name, settings.filenamePattern, docSeq));
              }
            }
            return next;
          });
          showToast(
            lang === 'bm' ? `Buang "${target.name}"` : `Removed "${target.name}"`,
            'info'
          );
        },
      });
    },
    [activeCategoryId, categories, docSeq, lang, openMathConfirm, pages.length, settings.filenamePattern, showToast]
  );

  const handleRequestClearBatch = useCallback(() => {
    if (pages.length === 0) return;
    const count = pages.length;
    openMathConfirm({
      title:
        lang === 'bm'
          ? `Confirm nak clear semua ${count} page?`
          : `Clear all ${count} scanned ${count === 1 ? 'page' : 'pages'}?`,
      subtitle:
        lang === 'bm'
          ? 'Untuk elak ter-clear scan anda, jawab soalan senang ni dulu:'
          : 'To prevent accidental clear, solve this quick question:',
      confirmLabel: 'Confirm Clear',
      onConfirm: () => {
        setPages([]);
        setLatestPageIds([]);
        setSelectedPageIds([]);
        setAiSummary(null);
        setAiSuggestedCategory(null);
        showToast(
          lang === 'bm' ? 'Batch scan dah clear.' : 'Cleared current unsaved batch.',
          'info'
        );
      },
    });
  }, [lang, openMathConfirm, pages.length, showToast]);

  const handleDeleteSelectedPages = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const count = ids.length;
      openMathConfirm({
        title:
          lang === 'bm'
            ? `Confirm nak delete ${count} page yang ditick?`
            : `Delete ${count} selected ${count === 1 ? 'page' : 'pages'}?`,
        subtitle:
          lang === 'bm'
            ? 'Untuk elak ter-delete, jawab soalan senang ni dulu:'
            : 'To prevent accidental deletion, solve this quick question:',
        confirmLabel: 'Confirm Delete',
        onConfirm: () => {
          const idSet = new Set(ids);
          setPages((prev) => prev.filter((p) => !idSet.has(p.id)));
          setSelectedPageIds((prev) => prev.filter((id) => !idSet.has(id)));
          setLatestPageIds((prev) => prev.filter((id) => !idSet.has(id)));
          showToast(
            lang === 'bm' ? `Dah buang ${count} page.` : `Deleted ${count} selected ${count === 1 ? 'page' : 'pages'}.`,
            'info'
          );
        },
      });
    },
    [lang, openMathConfirm, showToast]
  );

  const handleSaveSelectedMerged = useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      const picked = pages.filter((p) => idSet.has(p.id));
      if (picked.length === 0) return;
      const ok = await saveCurrentBatch(picked, activeCategory, filename);
      if (ok) {
        setPages((prev) => prev.filter((p) => !idSet.has(p.id)));
        setSelectedPageIds((prev) => prev.filter((id) => !idSet.has(id)));
        setLatestPageIds((prev) => prev.filter((id) => !idSet.has(id)));
        const nextSeq = docSeq + 1;
        setDocSeq(nextSeq);
        setFilename(makeDefaultFilename(activeCategory.name, settings.filenamePattern, nextSeq));
      }
    },
    [activeCategory, docSeq, filename, pages, saveCurrentBatch, settings.filenamePattern]
  );

  const handleSaveSelectedSeparately = useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      const picked = pages.filter((p) => idSet.has(p.id));
      if (picked.length === 0) return;
      const savedIds: string[] = [];
      for (let i = 0; i < picked.length; i++) {
        const singleName = makeDefaultFilename(
          activeCategory.name,
          settings.filenamePattern,
          docSeq + i
        );
        const ok = await saveCurrentBatch([picked[i]], activeCategory, singleName);
        if (ok) savedIds.push(picked[i].id);
        if (!saveDir && i < picked.length - 1) {
          await new Promise((r) => setTimeout(r, 180));
        }
      }
      if (savedIds.length > 0) {
        const savedSet = new Set(savedIds);
        setPages((prev) => prev.filter((p) => !savedSet.has(p.id)));
        setSelectedPageIds((prev) => prev.filter((id) => !savedSet.has(id)));
        setLatestPageIds((prev) => prev.filter((id) => !savedSet.has(id)));
        const nextSeq = docSeq + savedIds.length;
        setDocSeq(nextSeq);
        setFilename(makeDefaultFilename(activeCategory.name, settings.filenamePattern, nextSeq));
        showToast(
          lang === 'bm'
            ? `Dah save ${savedIds.length} PDF berasingan ke "${activeCategory.name}"!`
            : `Saved ${savedIds.length} separate PDFs into "${activeCategory.name}"!`,
          'ok'
        );
      }
    },
    [activeCategory, docSeq, lang, pages, saveCurrentBatch, saveDir, settings.filenamePattern, showToast]
  );

  const handleRestoreDefaultCategories = useCallback(() => {
    setCategories((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const customOnes = prev.filter((c) => !DEFAULT_CATEGORIES.some((d) => d.id === c.id));
      const keptDefaults = DEFAULT_CATEGORIES.filter((d) => existingIds.has(d.id)).map(
        (d) => prev.find((c) => c.id === d.id) || d
      );
      return [...DEFAULT_CATEGORIES.map((d) => keptDefaults.find((k) => k.id === d.id) || d), ...customOnes];
    });
    showToast(
      lang === 'bm'
        ? 'Default Categories dah restore!'
        : 'Default Categories restored!',
      'ok'
    );
  }, [lang, showToast]);

  // Move single scanned page thumbnail to another category (saves it cleanly as its own PDF in target category)
  const handleMovePageToCategory = useCallback(
    async (pageId: string, targetCatId: string) => {
      const pg = pages.find((p) => p.id === pageId);
      const targetCat = categories.find((c) => c.id === targetCatId);
      if (!pg || !targetCat) return;
      const moveName = makeDefaultFilename(targetCat.name, settings.filenamePattern, docSeq + 1);
      await saveCurrentBatch([pg], targetCat, moveName);
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      setDocSeq((s) => s + 1);
    },
    [categories, docSeq, pages, saveCurrentBatch, settings.filenamePattern]
  );

  // Re-process a single page (crop / filter / rotate)
  const reprocessPage = useCallback(
    async (
      pageId: string,
      updates: { quad?: QuadPoints; filter?: FilterMode; rotation?: 0 | 90 | 180 | 270 }
    ) => {
      const target = pages.find((p) => p.id === pageId);
      if (!target) return;
      const nextQuad = updates.quad ?? target.quad;
      const nextFilter = updates.filter ?? target.filter;
      const nextRot = updates.rotation ?? target.rotation;

      const rawCanvas = await dataUrlToCanvas(target.rawDataUrl);
      const warped = !isFullQuad(nextQuad) ? perspectiveWarp(rawCanvas, nextQuad, 2400) : rawCanvas;
      const rotated = rotateCanvas(warped, nextRot);
      const enhanced = enhanceDocument(rotated, nextFilter);
      const { dataUrl, width, height, sizeKb } = compressToJpeg(enhanced, target.compression);

      setPages((prev) =>
        prev.map((p) =>
          p.id === pageId
            ? {
                ...p,
                quad: nextQuad,
                filter: nextFilter,
                rotation: nextRot,
                processedDataUrl: dataUrl,
                width,
                height,
                sizeKb,
              }
            : p
        )
      );
      showToast('Updated page crop & enhancement.', 'ok');
    },
    [pages, showToast]
  );

  // One-click Auto-Straighten (Auto-Tegak) on any already-scanned page
  const handleDeskewPage = useCallback(
    async (pageId: string) => {
      const target = pages.find((p) => p.id === pageId);
      if (!target) return;
      const canvas = await dataUrlToCanvas(target.processedDataUrl);
      const { canvas: fixed, angleDeg } = autoDeskewCanvas(canvas);
      if (angleDeg === 0) {
        showToast(lang === 'bm' ? 'Page dah tegak & kemas!' : 'Page is already straight!', 'info');
        return;
      }
      const { dataUrl, width, height, sizeKb } = compressToJpeg(fixed, target.compression);
      setPages((prev) =>
        prev.map((p) =>
          p.id === pageId ? { ...p, processedDataUrl: dataUrl, width, height, sizeKb } : p
        )
      );
      showToast(
        lang === 'bm'
          ? `Auto-Tegak selesai (betulkan ${Math.abs(angleDeg)}°)`
          : `Auto-straightened by ${Math.abs(angleDeg)}°`,
        'ok'
      );
    },
    [lang, pages, showToast]
  );

  const handleOcrSinglePage = useCallback(
    async (pageId: string) => {
      const target = pages.find((p) => p.id === pageId);
      if (!target) return;
      setOcrRunning(true);
      showToast('Running offline OCR on page...', 'info');
      try {
        const ocr = await runOfflineOcr(
          target.processedDataUrl,
          target.width,
          target.height,
          settings.ocrLanguages,
          (pct) => setOcrProgress(pct)
        );
        setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, ocr } : p)));
        if (ocr.text) {
          await navigator.clipboard?.writeText(ocr.text).catch(() => {});
          showToast(`OCR complete (${ocr.words.length} words copied to clipboard)`, 'ok');
        } else {
          showToast('OCR complete (no readable text detected).', 'info');
        }
      } catch {
        showToast('OCR failed on this page.', 'err');
      } finally {
        setOcrRunning(false);
      }
    },
    [pages, settings.ocrLanguages, showToast]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        showGuide ||
        showSettings ||
        showHistory ||
        showShare ||
        cropPageId ||
        editPageId ||
        mathConfirm ||
        showExitModal ||
        exitedCleanly
      )
        return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (triggerMode === 'manual') captureNow();
        else setIsContinuousRunning((v) => !v);
      } else if (e.key === 'Enter' && pages.length > 0) {
        e.preventDefault();
        saveCurrentBatch();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && pages.length > 0) {
        e.preventDefault();
        setPages((prev) => prev.slice(0, -1));
        showToast('Undid last scanned page.', 'info');
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (categories[idx]) {
          handleSelectCategory(categories[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    captureNow,
    categories,
    cropPageId,
    editPageId,
    handleSelectCategory,
    pages.length,
    mathConfirm,
    showExitModal,
    exitedCleanly,
    saveCurrentBatch,
    showGuide,
    showHistory,
    showSettings,
    showShare,
    showToast,
    triggerMode,
  ]);

  const handlePickFolder = async () => {
    const dir = await pickSaveDirectory();
    if (dir) {
      setSaveDir(dir);
      showToast(`Connected "${dir.name}/" — category subfolders will auto-save here!`, 'ok');
    } else {
      showToast('Folder picker requires Chrome or Edge. PDFs will download directly instead.', 'info');
    }
  };

  const handleBuildCurrentPdfBlob = useCallback(async (): Promise<Blob | null> => {
    if (pages.length === 0) return null;
    try {
      const { pdfBytes } = await buildSearchablePdf(pages, filename);
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      return new Blob([copy.buffer], { type: 'application/pdf' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to build PDF for sharing.', 'err');
      return null;
    }
  }, [filename, pages, showToast]);

  const handleShareSavedDoc = useCallback(
    async (doc: SavedDocument) => {
      try {
        const res = await fetch(doc.pdfBlobUrl);
        const blob = await res.blob();
        const outcome = await sharePdfBlobOutside(
          blob,
          doc.filename,
          doc.filename,
          `${doc.categoryName} · ${doc.filename} (${doc.pageCount} pg)`
        );
        showToast(
          outcome === 'shared'
            ? lang === 'bm'
              ? 'Share sheet dibuka!'
              : 'Share dialog opened!'
            : lang === 'bm'
              ? `PDF "${doc.filename}" dah download untuk dikongsi!`
              : `Downloaded "${doc.filename}" for sharing!`,
          'ok'
        );
      } catch {
        showToast(
          lang === 'bm' ? 'Gagal kongsi PDF ini.' : 'Could not share this PDF.',
          'err'
        );
      }
    },
    [lang, showToast]
  );

  const handleUnlockOperator = useCallback(() => {
    setOperatorLocked(false);
    try {
      localStorage.setItem('deliscan_operator_locked_v1', '0');
    } catch {
      // ignore
    }
    showToast(
      lang === 'bm'
        ? 'Staff Mode dibuka — semua Category boleh diedit semula.'
        : 'Staff Mode unlocked — full Category controls restored.',
      'info'
    );
  }, [lang, showToast]);

  const finishCleanExit = useCallback(async () => {
    isCleanExitingRef.current = true;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (demoSimRef.current) {
      demoSimRef.current.stop();
      demoSimRef.current = null;
    }
    setIsCameraActive(false);
    setIsContinuousRunning(false);
    setPages([]);
    setLatestPageIds([]);
    setSelectedPageIds([]);
    setAiSummary(null);
    setAiSuggestedCategory(null);
    await clearDraftBatch();
    setShowExitModal(false);
    setExitedCleanly(true);
    try {
      window.close();
    } catch {
      // browsers may keep regular tabs open; Exited Safely overlay handles this cleanly
    }
  }, []);

  const handleRequestExit = useCallback(() => {
    if (pages.length > 0) {
      setShowExitModal(true);
    } else {
      finishCleanExit();
    }
  }, [finishCleanExit, pages.length]);

  const handleSaveAndExit = useCallback(async () => {
    const ok = await saveCurrentBatch();
    if (ok) {
      await finishCleanExit();
    }
  }, [finishCleanExit, saveCurrentBatch]);

  const handleInstallPwa = async () => {
    if (!deferredInstall) return;
    await deferredInstall.prompt();
    const res = await deferredInstall.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredInstall(null);
      showToast('DeliScan Studio installed as Desktop App!', 'ok');
    }
  };

  const cropPage = pages.find((p) => p.id === cropPageId) || null;
  const editPage = pages.find((p) => p.id === editPageId) || null;
  const editPageIndex = editPage ? pages.findIndex((p) => p.id === editPage.id) : -1;
  const activeSelectedIds = selectedPageIds.filter((id) => pages.some((p) => p.id === id));

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#F7F7F5] text-[#14171A]">
      <Header
        lang={lang}
        onChangeLang={setLang}
        canInstallPwa={Boolean(deferredInstall)}
        historyCount={history.length}
        operatorLocked={operatorLocked}
        onOpenGuide={() => setShowGuide(true)}
        onStartTour={() => setShowTour(true)}
        onInstallPwa={handleInstallPwa}
        onOpenShare={() => setShowShare(true)}
        onUnlockOperator={handleUnlockOperator}
        onOpenHistory={() => setShowHistory(true)}
        onOpenSettings={() => setShowSettings(true)}
        onRequestExit={handleRequestExit}
      />

      <main className="flex-1 min-h-0 flex overflow-hidden">
        <ScannerStage
          lang={lang}
          videoRef={videoRef}
          cameras={cameras}
          selectedCameraId={selectedCameraId}
          isCameraActive={isCameraActive}
          cameraError={cameraError}
          isDemoMode={isDemoMode}
          demoDoc={demoDoc}
          rotation={rotation}
          mirror={mirror}
          lighting={lighting}
          lightCaps={lightCaps}
          hwBridge={hwBridge}
          autoCrop={settings.autoCrop}
          autoDeskew={settings.autoDeskew}
          soundEnabled={settings.soundEnabled}
          scanSoundId={settings.scanSoundId}
          saveSoundId={settings.saveSoundId}
          liveQuad={liveQuad}
          triggerMode={triggerMode}
          isContinuousRunning={isContinuousRunning}
          motionState={motionState}
          motionProgress={motionProgress}
          timerCountdown={timerCountdown}
          timerIntervalSec={settings.timerIntervalSec}
          timerRunCount={timerRunCount}
          timerMaxDocs={TIMER_MAX_DOCS}
          scanMode={scanMode}
          bookCurveMode={bookCurveMode}
          bookCleanSpine={bookCleanSpine}
          bookRemoveFingers={bookRemoveFingers}
          idFrontPending={Boolean(idFrontCanvas)}
          filter={filter}
          compression={compression}
          categories={categories}
          categoriesLocked={operatorLocked}
          activeCategoryId={activeCategory.id}
          activeCategoryName={activeCategory.name}
          activeCategoryColor={activeCategory.color}
          filename={filename}
          saveFolderName={saveDir?.name || null}
          aiBusy={aiBusy}
          pageCount={pages.length}
          shutterFlash={shutterFlash}
          isCapturing={isCapturing}
          onPickFolder={handlePickFolder}
          onSelectCategory={handleSelectCategory}
          onAddCategory={(name) => handleAddCategory(name)}
          onDeleteCategory={handleDeleteCategory}
          onChangeFilename={setFilename}
          onTriggerAiName={() => pages[0] && runAiSmartName(pages[0])}
          onSelectCamera={(id) => connectCamera(id)}
          onRefreshCameras={() => connectCamera(selectedCameraId || undefined)}
          onStartDemo={() => startDemo(demoDoc)}
          onChangeDemoDoc={(kind) => {
            setDemoDoc(kind);
            demoSimRef.current?.setDoc(kind, 1);
          }}
          onRotate={() => setRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270)}
          onToggleMirror={() => setMirror((m) => !m)}
          onChangeLighting={(patch) => setLighting((prev) => ({ ...prev, ...patch }))}
          onToggleHardwareLed={async (on, level) => {
            const nextLvl = (level !== undefined ? level : on ? 2 : 0) as 0 | 1 | 2 | 3;
            setLighting((prev) => ({
              ...prev,
              hardwareLedOn: on,
              hardwareLedLevel: nextLvl,
              torch: on,
              // If bridge isn't running, also give gentle live brightness feedback
              brightness: !hwBridge.connected
                ? on
                  ? nextLvl === 1
                    ? 98
                    : nextLvl === 3
                      ? 122
                      : 108
                  : 82
                : prev.brightness,
            }));
            if (hwBridge.connected) {
              const updated = await setHardwareLed(on, nextLvl);
              if (updated) setHwBridge(updated);
              showToast(
                on
                  ? `GK222 Hardware Light ON (Level ${nextLvl}/3)`
                  : 'GK222 Hardware Light OFF',
                'ok'
              );
            } else {
              showToast(
                on
                  ? `Light ON (Level ${nextLvl}/3) · Run Hardware Helper (.bat) for direct GK222 LED`
                  : 'Light OFF',
                'info'
              );
            }
          }}
          onReconnectBridge={async () => {
            const st = await refreshHwBridge();
            showToast(
              st.connected
                ? `Connected to ${st.device} Hardware Light Bridge!`
                : 'Hardware Bridge not detected yet. Double-click GK222-Light-Bridge.bat first.',
              st.connected ? 'ok' : 'info'
            );
          }}
          onSelectLightingPreset={(pid: Exclude<LightingPresetId, 'custom'>) => {
            setLighting((prev) => ({ ...prev, ...LIGHTING_PRESETS[pid].patch }));
            showToast(`Light preset → ${LIGHTING_PRESETS[pid].label}`, 'info');
          }}
          onResetLighting={() => {
            setLighting({ ...DEFAULT_LIGHTING });
            showToast('Lighting reset to Auto.', 'info');
          }}
          onToggleAutoCrop={() => setSettings((s) => ({ ...s, autoCrop: !s.autoCrop }))}
          onToggleAutoDeskew={() => setSettings((s) => ({ ...s, autoDeskew: !s.autoDeskew }))}
          onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
          onChangeScanSound={(id) => setSettings((s) => ({ ...s, scanSoundId: id }))}
          onChangeSaveSound={(id) => setSettings((s) => ({ ...s, saveSoundId: id }))}
          onChangeTriggerMode={(mode) => {
            setTriggerMode(mode);
            setIsContinuousRunning(false);
          }}
          onChangeTimerSec={(sec) => setSettings((s) => ({ ...s, timerIntervalSec: sec }))}
          onPrimaryAction={() => {
            if (triggerMode === 'manual') captureNow();
            else setIsContinuousRunning((v) => !v);
          }}
          onChangeScanMode={(m) => {
            setScanMode(m);
            setIdFrontCanvas(null);
            if (isDemoMode) {
              const demoMap: Record<ScanMode, DemoDocKind> = {
                standard: 'invoice',
                'id-card': 'id-card',
                'multi-receipt': 'multi-receipt',
                'book-split': 'book',
              };
              setDemoDoc(demoMap[m]);
              demoSimRef.current?.setDoc(demoMap[m], 1);
            }
          }}
          onChangeBookCurveMode={setBookCurveMode}
          onToggleBookCleanSpine={() => setBookCleanSpine((v) => !v)}
          onToggleBookRemoveFingers={() => setBookRemoveFingers((v) => !v)}
          onCancelIdPending={() => setIdFrontCanvas(null)}
          onChangeFilter={setFilter}
          onChangeCompression={setCompression}
          onCanvasContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ type: 'canvas', x: e.clientX, y: e.clientY });
          }}
          onCanvasLeftClick={captureNow}
        />

        <BatchPanel
          lang={lang}
          activeCategory={activeCategory}
          pages={pages}
          latestPageIds={latestPageIds}
          selectedPageIds={activeSelectedIds}
          filename={filename}
          ocrEnabled={settings.ocrEnabled}
          ocrRunning={ocrRunning}
          ocrProgress={ocrProgress}
          isSaving={isSaving}
          aiSummary={aiSummary}
          aiSuggestedCategory={aiSuggestedCategory}
          onToggleOcr={() => setSettings((s) => ({ ...s, ocrEnabled: !s.ocrEnabled }))}
          onAcceptAiCategory={(catName) => {
            const match = categories.find((c) => c.name.toLowerCase() === catName.toLowerCase());
            if (match) handleSelectCategory(match.id);
          }}
          onMovePageOrder={(idx, dir) => {
            setPages((prev) => {
              const next = [...prev];
              const targetIdx = idx + dir;
              if (targetIdx < 0 || targetIdx >= next.length) return prev;
              [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
              return next;
            });
          }}
          onToggleSelectPage={(id) =>
            setSelectedPageIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onSelectAllPages={() => setSelectedPageIds(pages.map((p) => p.id))}
          onClearSelection={() => setSelectedPageIds([])}
          onEditPage={(id) => setEditPageId(id)}
          onCropPage={(id) => setCropPageId(id)}
          onPageContextMenu={(e, pageId) => {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu({ type: 'page', x: e.clientX, y: e.clientY, pageId });
          }}
          onSaveBatch={() => saveCurrentBatch()}
          onSaveSelectedMerged={handleSaveSelectedMerged}
          onSaveSelectedSeparately={handleSaveSelectedSeparately}
          onDeleteSelectedPages={handleDeleteSelectedPages}
          onClearBatch={handleRequestClearBatch}
        />
      </main>

      {/* Smart Right-Click Context Menu */}
      <ContextMenu
        lang={lang}
        menu={contextMenu}
        categories={categories}
        activeCategoryId={activeCategory.id}
        batchCount={pages.length}
        isAutoRunning={isContinuousRunning}
        scanMode={scanMode}
        onClose={() => setContextMenu(null)}
        onSelectCategory={handleSelectCategory}
        onAddCategory={(name) => handleAddCategory(name)}
        onStartNewDoc={() => saveCurrentBatch()}
        onUndoLastPage={() => {
          setPages((prev) => prev.slice(0, -1));
          showToast('Removed last scanned page.', 'info');
        }}
        onToggleContinuous={() => {
          if (triggerMode === 'manual') {
            setTriggerMode('auto');
            setIsContinuousRunning(true);
          } else {
            setIsContinuousRunning((v) => !v);
          }
        }}
        onRotateCamera={() => setRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270)}
        onChangeScanMode={(m) => {
          setScanMode(m);
          setIdFrontCanvas(null);
        }}
        onEditPage={(id) => setEditPageId(id)}
        onDeskewPage={handleDeskewPage}
        onMovePageToCategory={handleMovePageToCategory}
        onCropPage={(id) => setCropPageId(id)}
        onChangePageFilter={(id, f) => reprocessPage(id, { filter: f })}
        onRotatePage={(id) => {
          const pg = pages.find((p) => p.id === id);
          if (pg) reprocessPage(id, { rotation: ((pg.rotation + 90) % 360) as 0 | 90 | 180 | 270 });
        }}
        onOcrPage={handleOcrSinglePage}
        onDeletePage={(id) => {
          setPages((prev) => prev.filter((p) => p.id !== id));
          showToast('Deleted page.', 'info');
        }}
      />

      {/* Modals & Interactive Welcome Tour */}
      <CropModal
        lang={lang}
        page={cropPage}
        onClose={() => setCropPageId(null)}
        onApply={(pageId, quad) => reprocessPage(pageId, { quad })}
      />

      <PageEditorModal
        lang={lang}
        page={editPage}
        filename={filename}
        pageNumber={editPageIndex >= 0 ? editPageIndex + 1 : undefined}
        onClose={() => setEditPageId(null)}
        onOpenCrop={(id) => setCropPageId(id)}
        onSaveEdited={(pageId, res) => {
          setPages((prev) =>
            prev.map((p) =>
              p.id === pageId
                ? {
                    ...p,
                    processedDataUrl: res.processedDataUrl,
                    width: res.width,
                    height: res.height,
                    sizeKb: res.sizeKb,
                  }
                : p
            )
          );
          showToast('Saved page edits!', 'ok');
        }}
      />

      <WelcomeTour
        lang={lang}
        open={showTour}
        onClose={() => {
          setShowTour(false);
          try {
            localStorage.setItem('deliscan_tour_done', '1');
          } catch {
            // ignore
          }
        }}
        onOpenGuide={() => setShowGuide(true)}
      />

      <GuideModal
        lang={lang}
        open={showGuide}
        canInstallPwa={Boolean(deferredInstall)}
        onClose={() => setShowGuide(false)}
        onInstallPwa={handleInstallPwa}
        onStartTour={() => setShowTour(true)}
      />

      <SettingsModal
        lang={lang}
        open={showSettings}
        settings={settings}
        categories={categories}
        onClose={() => setShowSettings(false)}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onAddCategory={(name, color) => handleAddCategory(name, color)}
        onDeleteCategory={handleDeleteCategory}
        onRestoreDefaultCategories={handleRestoreDefaultCategories}
        onRenameCategory={(id, name) => {
          setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name } : c)));
        }}
      />

      <HistoryModal
        lang={lang}
        open={showHistory}
        items={history}
        onClose={() => setShowHistory(false)}
        onShareDoc={handleShareSavedDoc}
        onCopyText={(txt) => {
          navigator.clipboard?.writeText(txt).catch(() => {});
          showToast('Copied OCR text to clipboard.', 'ok');
        }}
      />

      <ShareModal
        lang={lang}
        open={showShare}
        categories={categories}
        activeCategory={activeCategory}
        filter={filter}
        compression={compression}
        settings={settings}
        pages={pages}
        filename={filename}
        history={history}
        onClose={() => setShowShare(false)}
        onBuildCurrentPdfBlob={handleBuildCurrentPdfBlob}
        onShareSavedDoc={handleShareSavedDoc}
        onToast={showToast}
      />

      {/* Reusable Easy Math Confirmation Modal (Category Delete, Clear Batch, Delete Selected) */}
      {mathConfirm && (
        <div
          onClick={() => setMathConfirm(null)}
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              submitMathConfirm();
            }}
            className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-sm p-5 space-y-4 text-[#14171A]"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {mathConfirm.dotColor && (
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: mathConfirm.dotColor }}
                  />
                )}
                <h3 className="font-semibold text-[15px]">{mathConfirm.title}</h3>
              </div>
              <p className="text-[12px] text-[#6B7280]">{mathConfirm.subtitle}</p>
            </div>

            <div className="flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-[#F7F7F5] border border-[#E4E6E8]">
              <span className="text-[20px] font-bold font-mono-num text-[#14171A]">
                {mathConfirm.a} + {mathConfirm.b} =
              </span>
              <input
                autoFocus
                type="number"
                inputMode="numeric"
                value={mathConfirm.answer}
                onChange={(e) =>
                  setMathConfirm((prev) =>
                    prev ? { ...prev, answer: e.target.value, wrong: false } : null
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setMathConfirm(null);
                }}
                placeholder="?"
                className={`w-20 h-10 text-center text-[18px] font-bold font-mono-num rounded-lg border bg-white focus:outline-none ${
                  mathConfirm.wrong
                    ? 'border-[#D93829] ring-2 ring-[#D93829]/20'
                    : 'border-[#D8DCE0] focus:border-[#D93829]'
                }`}
              />
            </div>

            {mathConfirm.wrong && (
              <p className="text-center text-[11.5px] font-medium text-[#D93829]">
                {lang === 'bm' ? 'Jawapan salah, cuba lagi.' : 'Wrong answer, try again.'}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMathConfirm(null)}
                className="h-9 px-3.5 rounded-xl border border-[#E4E6E8] bg-white text-[12.5px] font-medium text-[#4B5563] hover:text-[#14171A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  mathConfirm.answer.trim() === '' ||
                  Number(mathConfirm.answer.trim()) !== mathConfirm.a + mathConfirm.b
                }
                className="h-9 px-4 rounded-xl bg-[#D93829] hover:bg-[#B82C20] text-white text-[12.5px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
              >
                {mathConfirm.confirmLabel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Save-Before-Exit Confirmation Modal */}
      {showExitModal && (
        <div
          onClick={() => setShowExitModal(false)}
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-md p-5 space-y-4 text-[#14171A]"
          >
            <div className="space-y-1.5">
              <h3 className="font-semibold text-[16px]">
                {lang === 'bm'
                  ? `Save ${pages.length} page scan dulu sebelum keluar?`
                  : `Save ${pages.length} scanned ${pages.length === 1 ? 'page' : 'pages'} before exiting?`}
              </h3>
              <p className="text-[12.5px] text-[#6B7280] leading-relaxed">
                {lang === 'bm'
                  ? 'Gambar scan anda kekal disimpan selamat walaupun berlaku blackout atau crash — hanya dipadam bila anda delete atau exit dengan betul.'
                  : 'Your scanned images stay safely protected against blackouts or crashes — they are only removed when you delete them or exit properly.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                disabled={isSaving}
                className="h-9 px-3.5 rounded-xl border border-[#E4E6E8] bg-white text-[12.5px] font-medium text-[#4B5563] hover:text-[#14171A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => finishCleanExit()}
                disabled={isSaving}
                className="h-9 px-3.5 rounded-xl border border-[#F4C7C3] bg-[#FFF5F4] hover:bg-[#FEE8E6] text-[#B82C20] text-[12.5px] font-semibold cursor-pointer transition-colors"
              >
                {lang === 'bm' ? 'Discard & Exit' : 'Discard & Exit'}
              </button>
              <button
                type="button"
                onClick={handleSaveAndExit}
                disabled={isSaving}
                className="h-9 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[12.5px] font-semibold disabled:opacity-45 cursor-pointer transition-colors"
              >
                {isSaving
                  ? lang === 'bm'
                    ? 'Tengah save...'
                    : 'Saving...'
                  : lang === 'bm'
                    ? 'Save PDF & Exit'
                    : 'Save PDF & Exit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Exit Confirmation Screen (when browser keeps regular tab open) */}
      {exitedCleanly && (
        <div className="fixed inset-0 z-[70] bg-[#F7F7F5] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl border border-[#E4E6E8] shadow-xl max-w-md w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F0F9F4] border border-[#B7E1CA] flex items-center justify-center text-[#1E6B45] text-[22px] font-bold">
              ✓
            </div>
            <div className="space-y-1">
              <h2 className="font-semibold text-[17px] text-[#14171A]">
                {lang === 'bm' ? 'DocScanner ditutup dengan selamat' : 'DocScanner closed cleanly'}
              </h2>
              <p className="text-[12.5px] text-[#6B7280] leading-relaxed">
                {lang === 'bm'
                  ? 'Semua scan sementara telah dikosongkan dan camera telah dimatikan. Anda boleh tutup tab browser ini sekarang.'
                  : 'All temporary unsaved images have been cleared and the camera is off. You can safely close this browser tab now.'}
              </p>
            </div>
            <button
              onClick={() => {
                isCleanExitingRef.current = false;
                setExitedCleanly(false);
                connectCamera();
              }}
              className="h-10 px-5 rounded-xl bg-[#14171A] hover:bg-[#2A2F35] text-white text-[13px] font-semibold cursor-pointer transition-colors"
            >
              {lang === 'bm' ? 'Buka Semula Scanner' : 'Reopen Scanner'}
            </button>
          </div>
        </div>
      )}

      {/* Non-blocking Floating Status Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full shadow-xl text-[12.5px] font-medium border flex items-center gap-2 transition-all ${
            toast.tone === 'ok'
              ? 'bg-[#14171A] text-white border-[#2F855A]'
              : toast.tone === 'err'
                ? 'bg-[#B82C20] text-white border-[#F4C7C3]'
                : 'bg-[#14171A] text-white border-white/15'
          }`}
        >
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
