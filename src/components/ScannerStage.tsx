import { useState } from 'react';
import {
  Camera,
  RotateCw,
  FlipHorizontal2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  ScanLine,
  Play,
  Square,
  Timer,
  Hand,
  Zap,
  CreditCard,
  BookOpen,
  ReceiptText,
  FileText,
  Sparkles,
  RefreshCw,
  Sun,
  Flashlight,
  RotateCcw,
  Download,
  AlignVerticalJustifyCenter,
  Loader2,
  Plus,
  X,
  FolderOpen,
  CheckCircle2,
} from 'lucide-react';
import type {
  CameraInfo,
  Category,
  CompressionProfileId,
  FilterMode,
  LightingPresetId,
  LightingState,
  QuadPoints,
  ScanMode,
  TriggerMode,
} from '../types';
import { COMPRESSION_PROFILES, type BookCurveMode, type MotionState } from '../lib/vision';
import {
  buildSoftwareCssFilter,
  DEFAULT_LIGHTING,
  LIGHTING_PRESETS,
  type HardwareBridgeStatus,
  type HardwareLightCapabilities,
} from '../lib/lighting';
import type { DemoDocKind } from '../lib/camera';
import { getStrings, type Lang } from '../lib/i18n';
import { playStudioSoundById, STUDIO_SOUNDS } from '../lib/sounds';
import { Tip } from './Tip';

interface ScannerStageProps {
  lang: Lang;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameras: CameraInfo[];
  selectedCameraId: string;
  isCameraActive: boolean;
  cameraError: string | null;
  isDemoMode: boolean;
  demoDoc: DemoDocKind;
  rotation: 0 | 90 | 180 | 270;
  mirror: boolean;
  lighting: LightingState;
  lightCaps: HardwareLightCapabilities;
  hwBridge: HardwareBridgeStatus;
  autoCrop: boolean;
  autoDeskew: boolean;
  soundEnabled: boolean;
  scanSoundId: string;
  saveSoundId: string;
  liveQuad: QuadPoints | null;
  triggerMode: TriggerMode;
  isContinuousRunning: boolean;
  motionState: MotionState;
  motionProgress: number;
  timerCountdown: number | null;
  timerIntervalSec: number;
  timerRunCount: number;
  timerMaxDocs: number;
  scanMode: ScanMode;
  bookCurveMode: BookCurveMode;
  bookCleanSpine: boolean;
  bookRemoveFingers: boolean;
  idFrontPending: boolean;
  filter: FilterMode;
  compression: CompressionProfileId;
  categories: Category[];
  activeCategoryId: string;
  activeCategoryName: string;
  activeCategoryColor: string;
  filename: string;
  saveFolderName: string | null;
  aiBusy: boolean;
  pageCount: number;
  shutterFlash: boolean;
  isCapturing: boolean;
  onPickFolder: () => void;
  onSelectCategory: (id: string) => void;
  onAddCategory: (name: string) => void;
  onDeleteCategory: (id: string) => void;
  onChangeFilename: (val: string) => void;
  onTriggerAiName: () => void;
  onSelectCamera: (id: string) => void;
  onRefreshCameras: () => void;
  onStartDemo: () => void;
  onChangeDemoDoc: (doc: DemoDocKind) => void;
  onRotate: () => void;
  onToggleMirror: () => void;
  onChangeLighting: (patch: Partial<LightingState>) => void;
  onToggleHardwareLed: (on: boolean, level?: 0 | 1 | 2 | 3) => void;
  onReconnectBridge: () => void;
  onSelectLightingPreset: (preset: Exclude<LightingPresetId, 'custom'>) => void;
  onResetLighting: () => void;
  onToggleAutoCrop: () => void;
  onToggleAutoDeskew: () => void;
  onToggleSound: () => void;
  onChangeScanSound: (id: string) => void;
  onChangeSaveSound: (id: string) => void;
  onChangeTriggerMode: (mode: TriggerMode) => void;
  onChangeTimerSec: (sec: number) => void;
  onPrimaryAction: () => void;
  onChangeScanMode: (mode: ScanMode) => void;
  onChangeBookCurveMode: (mode: BookCurveMode) => void;
  onToggleBookCleanSpine: () => void;
  onToggleBookRemoveFingers: () => void;
  onCancelIdPending: () => void;
  onChangeFilter: (f: FilterMode) => void;
  onChangeCompression: (c: CompressionProfileId) => void;
  onCanvasContextMenu: (e: React.MouseEvent) => void;
  onCanvasLeftClick: () => void;
}

export function ScannerStage({
  lang,
  videoRef,
  cameras,
  selectedCameraId,
  isCameraActive,
  cameraError,
  isDemoMode,
  demoDoc,
  rotation,
  mirror,
  lighting,
  lightCaps,
  hwBridge,
  autoCrop,
  autoDeskew,
  soundEnabled,
  scanSoundId,
  saveSoundId,
  liveQuad,
  triggerMode,
  isContinuousRunning,
  motionState,
  motionProgress,
  timerCountdown,
  timerIntervalSec,
  timerRunCount,
  timerMaxDocs,
  scanMode,
  bookCurveMode,
  bookCleanSpine,
  bookRemoveFingers,
  idFrontPending,
  filter,
  compression,
  categories,
  activeCategoryId,
  activeCategoryName,
  activeCategoryColor,
  filename,
  saveFolderName,
  aiBusy,
  pageCount,
  shutterFlash,
  isCapturing,
  onPickFolder,
  onSelectCategory,
  onAddCategory,
  onDeleteCategory,
  onChangeFilename,
  onTriggerAiName,
  onSelectCamera,
  onRefreshCameras,
  onStartDemo,
  onChangeDemoDoc,
  onRotate,
  onToggleMirror,
  onChangeLighting,
  onToggleHardwareLed,
  onReconnectBridge,
  onSelectLightingPreset,
  onResetLighting,
  onToggleAutoCrop,
  onToggleAutoDeskew,
  onToggleSound,
  onChangeScanSound,
  onChangeSaveSound,
  onChangeTriggerMode,
  onChangeTimerSec,
  onPrimaryAction,
  onChangeScanMode,
  onChangeBookCurveMode,
  onToggleBookCleanSpine,
  onToggleBookRemoveFingers,
  onCancelIdPending,
  onChangeFilter,
  onChangeCompression,
  onCanvasContextMenu,
  onCanvasLeftClick,
}: ScannerStageProps) {
  const t = getStrings(lang);
  const [showCameraPopover, setShowCameraPopover] = useState(false);
  const [showLightPopover, setShowLightPopover] = useState(false);
  const [showSoundPopover, setShowSoundPopover] = useState(false);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const softwareFilter = buildSoftwareCssFilter(lighting, lightCaps);
  const isCustomLight =
    lighting.preset !== 'auto' ||
    !lighting.autoExposure ||
    !lighting.autoWhiteBalance ||
    lighting.brightness !== DEFAULT_LIGHTING.brightness ||
    lighting.contrast !== DEFAULT_LIGHTING.contrast ||
    lighting.glareReduction ||
    lighting.torch;

  const presetLabelMap: Record<LightingPresetId, string> = {
    auto: t.presetAuto,
    'bright-office': t.presetBright,
    'dim-desk': t.presetDim,
    'anti-glare': t.presetAntiGlare,
    'warm-lamp': t.presetWarm,
    custom: t.presetCustom,
  };
  const activePresetLabel = presetLabelMap[lighting.preset] || t.presetAuto;

  const transformStyle = {
    transform: `${mirror ? 'scaleX(-1) ' : ''}rotate(${rotation}deg)`,
    filter: softwareFilter || undefined,
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#F7F7F5] p-3 gap-2.5 overflow-hidden">
      {/* Top Bar: Scan Modes/Filter/Size (Row 1), Categories (Row 2), PDF Filename (Row 3) */}
      <div className="bg-white rounded-2xl border border-[#E4E6E8] px-3 py-2 shadow-2xs space-y-1.5 select-none">
        {/* Row 1: Document Type (Scan Modes), Enhancement Filter, and Smart File Size Preset */}
        <div
          className="flex flex-wrap items-center gap-2 pb-1.5 border-b border-[#EFEFEF]"
          data-tour="size-filter"
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mr-0.5 shrink-0">
            Document Type
          </span>
          {/* Special Scan Modes — always show icon + name */}
          <div className="inline-flex rounded-xl bg-[#F2F3F4] p-0.5 border border-[#E4E6E8] text-[11px]">
            {(
              [
                ['standard', t.scanDoc, FileText, t.tips.docMode],
                ['id-card', t.scanId, CreditCard, t.tips.idMode],
                ['multi-receipt', t.scanMultiReceipt, ReceiptText, t.tips.multiReceiptMode],
                ['book-split', t.scanBook, BookOpen, t.tips.bookMode],
              ] as const
            ).map(([m, label, Icon, tipText]) => (
              <Tip key={m} text={tipText} placement="bottom">
                <button
                  onClick={() => onChangeScanMode(m)}
                  className={`px-2.5 py-1 rounded-[9px] font-medium flex items-center gap-1 transition-all cursor-pointer ${
                    scanMode === m
                      ? 'bg-white text-[#14171A] shadow-2xs'
                      : 'text-[#6B7280] hover:text-[#14171A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              </Tip>
            ))}
          </div>

          {/* Document Filter */}
          <Tip text={t.tips.filterSelect} placement="bottom">
            <select
              value={filter}
              onChange={(e) => onChangeFilter(e.target.value as FilterMode)}
              className="h-7 px-2.5 rounded-xl border border-[#E4E6E8] bg-[#F7F7F5] text-[11.5px] font-medium text-[#14171A] cursor-pointer"
            >
              <option value="crisp">{t.filterCrisp}</option>
              <option value="bw">{t.filterBw}</option>
              <option value="grayscale">{t.filterGray}</option>
              <option value="original">{t.filterOriginal}</option>
            </select>
          </Tip>

          {/* Compact File Size / Resolution Profile */}
          <Tip text={t.tips.sizeSelect} placement="bottom">
            <select
              value={compression}
              onChange={(e) => onChangeCompression(e.target.value as CompressionProfileId)}
              className="h-7 px-2.5 rounded-xl border border-[#B7E1CA] bg-[#F0F9F4] text-[11.5px] font-medium text-[#1E6B45] cursor-pointer"
            >
              {Object.values(COMPRESSION_PROFILES).map((p) => (
                <option key={p.id} value={p.id}>
                  {t.sizePrefix}: {p.shortLabel} ({p.targetKb})
                </option>
              ))}
            </select>
          </Tip>
        </div>

        {/* Row 2: Categories chips with inline add/remove */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mr-0.5 shrink-0">
            {t.activeCategoryFolder}
          </span>
          {categories.map((cat) => {
            const active = cat.id === activeCategoryId;
            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className={`group/chip pl-2.5 pr-1.5 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#14171A] text-white border-[#14171A] shadow-2xs'
                    : 'bg-white text-[#4B5563] border-[#E4E6E8] hover:border-[#9CA3AF]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="max-w-[130px] truncate">{cat.name}</span>
                {categories.length > 1 && (
                  <span
                    role="button"
                    tabIndex={0}
                    title={lang === 'bm' ? `Buang "${cat.name}"` : `Remove "${cat.name}"`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCategory(cat.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onDeleteCategory(cat.id);
                      }
                    }}
                    className={`w-3.5 h-3.5 rounded-full flex items-center justify-center opacity-50 hover:opacity-100 transition-opacity ${
                      active
                        ? 'hover:bg-white/20 hover:text-[#FCA5A5]'
                        : 'hover:bg-[#FEE8E6] hover:text-[#D93829]'
                    }`}
                  >
                    <X className="w-2.5 h-2.5" />
                  </span>
                )}
              </button>
            );
          })}

          {addingCat ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newCatName.trim();
                if (trimmed) {
                  onAddCategory(trimmed);
                  setNewCatName('');
                  setAddingCat(false);
                }
              }}
              className="flex items-center gap-1"
            >
              <input
                autoFocus
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setAddingCat(false);
                    setNewCatName('');
                  }
                }}
                placeholder={t.addNewCatPlaceholder}
                className="w-32 px-2 py-0.5 rounded-full border border-[#D93829] bg-white text-[11px] text-[#14171A] focus:outline-none"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded-full bg-[#D93829] text-white text-[10.5px] font-semibold hover:bg-[#B82C20] cursor-pointer"
              >
                {t.addBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCat(false);
                  setNewCatName('');
                }}
                title={t.cancel}
                className="w-5 h-5 rounded-full bg-[#F2F3F4] text-[#4B5563] hover:text-[#14171A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </form>
          ) : (
            <button
              onClick={() => setAddingCat(true)}
              title={t.addNewCategory}
              className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-dashed border-[#CBD5E1] text-[#4B5563] hover:border-[#D93829] hover:text-[#D93829] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{t.addBtn}</span>
            </button>
          )}
        </div>

        {/* Row 3: Select Save Folder + PDF Filename input + AI Smart Name button */}
        <div className="flex flex-wrap items-center gap-2">
          <Tip text={t.tips.saveFolder} placement="bottom">
            <button
              data-tour="save-folder"
              onClick={onPickFolder}
              className={`h-7 px-2.5 rounded-lg text-[11.5px] font-medium flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
                saveFolderName
                  ? 'bg-[#F0F9F4] border-[#B7E1CA] text-[#1E6B45] hover:bg-[#E4F4EB]'
                  : 'bg-[#FFF5F4] border-[#F4C7C3] text-[#B82C20] hover:bg-[#FEEAE8]'
              }`}
            >
              {saveFolderName ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="max-w-[140px] truncate">
                {saveFolderName ? saveFolderName : t.selectSaveFolder}
              </span>
            </button>
          </Tip>
          <span className="h-4 w-px bg-[#E4E6E8] shrink-0" />
          <label className="text-[10.5px] font-medium text-[#6B7280] shrink-0">
            {t.pdfFilename}
          </label>
          <div className="flex-1 max-w-[420px] flex items-center rounded-lg border border-[#D8DCE0] bg-white overflow-hidden focus-within:border-[#D93829]">
            <input
              type="text"
              value={filename}
              onChange={(e) => onChangeFilename(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1 text-[11.5px] font-mono-num text-[#14171A] focus:outline-none"
            />
            <span className="px-2 text-[10.5px] font-mono-num text-[#9CA3AF] bg-[#F7F7F5] border-l border-[#EFEFEF] py-1">
              .pdf
            </span>
          </div>
          <Tip text={t.tips.aiSmartName} placement="bottom">
            <button
              onClick={onTriggerAiName}
              disabled={pageCount === 0 || aiBusy}
              className="h-7 px-2.5 rounded-lg border border-[#F4C7C3] bg-[#FFF5F4] text-[11px] font-medium text-[#D93829] hover:bg-[#FEE8E6] disabled:opacity-40 flex items-center gap-1 cursor-pointer shrink-0"
            >
              {aiBusy ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>{aiBusy ? t.aiAnalyzing : t.aiSmartName}</span>
            </button>
          </Tip>
        </div>
      </div>

      {/* Live Camera Viewfinder */}
      <div
        data-tour="stage"
        onContextMenu={onCanvasContextMenu}
        onClick={(e) => {
          if (e.button === 0 && triggerMode === 'manual' && isCameraActive) {
            onCanvasLeftClick();
          }
        }}
        className="relative flex-1 min-h-0 rounded-2xl bg-[#16191D] border border-[#2A2F36] overflow-hidden flex items-center justify-center shadow-inner select-none cursor-crosshair group"
      >
        {/* Live Video Stream */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={transformStyle}
          className={`max-w-full max-h-full object-contain transition-transform duration-200 ${
            isCameraActive ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Real-time Auto-Crop Bounding Quad Overlay */}
        {isCameraActive && autoCrop && liveQuad && scanMode !== 'book-split' && rotation === 0 && !mirror && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <polygon
              points={liveQuad.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
              fill="rgba(47, 133, 90, 0.08)"
              stroke="#48BB78"
              strokeWidth="0.45"
              strokeDasharray="1.5 1"
            />
            {liveQuad.map((p, i) => (
              <circle
                key={i}
                cx={p.x * 100}
                cy={p.y * 100}
                r="1.1"
                fill="#48BB78"
                stroke="#FFFFFF"
                strokeWidth="0.3"
              />
            ))}
          </svg>
        )}

        {/* Book Mode Center Spine Alignment Guide + Curve Correction Bar */}
        {isCameraActive && scanMode === 'book-split' && (
          <>
            <div className="absolute inset-y-4 left-1/2 -translate-x-1/2 w-[2px] border-l-2 border-dashed border-[#D93829]/85 pointer-events-none z-10" />
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-black/78 backdrop-blur-md border border-white/15 text-white text-[11.5px]"
            >
              <span className="text-white/80 font-medium flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#F87171]" />
                {t.bookSpineGuide}
              </span>
              <span className="h-3.5 w-px bg-white/20" />
              <div className="flex items-center gap-1">
                <span className="text-white/65">{t.bookCurveFix}:</span>
                {(['auto', 'strong', 'off'] as BookCurveMode[]).map((cm) => (
                  <button
                    key={cm}
                    onClick={() => onChangeBookCurveMode(cm)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize cursor-pointer ${
                      bookCurveMode === cm
                        ? 'bg-[#D93829] text-white'
                        : 'bg-white/10 text-white/75 hover:text-white'
                    }`}
                  >
                    {cm}
                  </button>
                ))}
              </div>
              <button
                onClick={onToggleBookCleanSpine}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                  bookCleanSpine
                    ? 'bg-[#1E6B45]/85 border-[#48BB78]/50 text-white'
                    : 'bg-white/10 border-white/15 text-white/70'
                }`}
              >
                {t.bookSpineClean}
              </button>
              <button
                onClick={onToggleBookRemoveFingers}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                  bookRemoveFingers
                    ? 'bg-[#1E6B45]/85 border-[#48BB78]/50 text-white'
                    : 'bg-white/10 border-white/15 text-white/70'
                }`}
              >
                {t.bookFingerClean}
              </button>
            </div>
          </>
        )}

        {/* Shutter Flash Overlay */}
        {shutterFlash && (
          <div className="absolute inset-0 bg-white pointer-events-none animate-shutter" />
        )}

        {/* Top HUD Bar: Active Category Pill (Left) + Camera & Light Function Bar (Top-Right) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 inset-x-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none"
        >
          {/* Top-Left HUD: Active Document Type Pill + Demo Doc Switcher */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onCanvasContextMenu(e);
              }}
              title="Right-click anywhere on camera (or click here) to switch or add Document Type"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-md text-white text-[12px] font-medium border border-white/15 transition-colors cursor-pointer"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeCategoryColor }}
              />
              <span>{activeCategoryName}</span>
              <span className="text-[10px] text-white/60 border-l border-white/20 pl-2">
                {t.rightClickToSwitch}
              </span>
            </button>

            {isDemoMode && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-[#14171A]/85 backdrop-blur-md border border-white/15 text-[11px] text-white">
                <span className="text-[#F59E0B] font-semibold px-1">DEMO:</span>
                {(
                  [
                    ['invoice', t.demoInvoice],
                    ['receipt', t.demoReceipt],
                    ['multi-receipt', t.demo2Receipts],
                    ['book', t.demoBook],
                    ['id-card', t.demoId],
                  ] as Array<[DemoDocKind, string]>
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => onChangeDemoDoc(k)}
                    className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                      demoDoc === k ? 'bg-[#D93829] text-white font-semibold' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right HUD: Camera & Light Controls Bar (popovers & tooltips open downward) */}
          <div className="pointer-events-auto relative flex flex-wrap items-center justify-end gap-1.5">
          {/* Quick Hardware LED ON / OFF Toggle */}
          <Tip text={t.tips.ledToggle} placement="bottom">
            <button
              onClick={() =>
                onToggleHardwareLed(!lighting.hardwareLedOn, lighting.hardwareLedOn ? 0 : (lighting.hardwareLedLevel || 2))
              }
              className={`h-8 px-2.5 rounded-lg border backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-semibold cursor-pointer transition-colors ${
                lighting.hardwareLedOn
                  ? 'bg-[#D97706]/90 border-[#FCD34D]/70 text-white shadow-xs'
                  : 'bg-black/70 hover:bg-black/85 border-white/15 text-white/75'
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
              <span>{lighting.hardwareLedOn ? t.ledOn : t.ledOff}</span>
            </button>
          </Tip>

          {/* Dedicated Light & Exposure Control Button */}
          <Tip text={t.tips.lightPanel} placement="bottom">
            <button
              data-tour="light-control"
              onClick={() => {
                setShowLightPopover((v) => !v);
                setShowCameraPopover(false);
                setShowSoundPopover(false);
              }}
              className={`h-8 px-2.5 rounded-lg border backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer transition-colors ${
                showLightPopover
                  ? 'bg-white text-[#14171A] border-white shadow-md'
                  : isCustomLight
                    ? 'bg-[#14171A]/90 border-[#FCD34D]/60 text-white'
                    : 'bg-black/65 hover:bg-black/85 border-white/15 text-white/95'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t.lightLabel}: {activePresetLabel}</span>
            </button>
          </Tip>

          <Tip text={t.tips.rotateBtn} placement="bottom">
            <button
              onClick={onRotate}
              className="h-8 px-2.5 rounded-lg bg-black/65 hover:bg-black/85 text-white/90 border border-white/15 backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{t.rotateLabel}</span>
              <span className="font-mono-num text-[10.5px] opacity-80">{rotation}°</span>
            </button>
          </Tip>

          <Tip text={t.tips.autoCropBtn} placement="bottom">
            <button
              onClick={onToggleAutoCrop}
              className={`h-8 px-2.5 rounded-lg border backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
                autoCrop
                  ? 'bg-[#1E6B45]/85 border-[#48BB78]/50 text-white'
                  : 'bg-black/65 border-white/15 text-white/75'
              }`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>{autoCrop ? t.autoCropOn : t.autoCropOff}</span>
            </button>
          </Tip>

          <Tip text={t.autoDeskewTip} placement="bottom">
            <button
              onClick={onToggleAutoDeskew}
              className={`h-8 px-2.5 rounded-lg border backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
                autoDeskew
                  ? 'bg-[#1E6B45]/85 border-[#48BB78]/50 text-white'
                  : 'bg-black/65 border-white/15 text-white/75'
              }`}
            >
              <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
              <span>{autoDeskew ? t.autoDeskewOn : t.autoDeskewOff}</span>
            </button>
          </Tip>

          <Tip text={t.tips.soundBtn} placement="bottom">
            <button
              onClick={() => {
                setShowSoundPopover((v) => !v);
                setShowLightPopover(false);
                setShowCameraPopover(false);
              }}
              className={`h-8 px-2.5 rounded-lg border backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
                showSoundPopover
                  ? 'bg-white text-[#14171A] border-white shadow-md'
                  : 'bg-black/65 hover:bg-black/85 text-white/90 border-white/15'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
              <span>{soundEnabled ? t.soundOn : t.soundMuted}</span>
            </button>
          </Tip>

          <Tip text={t.tips.cameraBtn} placement="bottom">
            <button
              onClick={() => {
                setShowCameraPopover((v) => !v);
                setShowLightPopover(false);
                setShowSoundPopover(false);
              }}
              className={`h-8 px-2.5 rounded-lg border backdrop-blur-md flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
                showCameraPopover
                  ? 'bg-white text-[#14171A] border-white'
                  : 'bg-black/65 hover:bg-black/85 text-white/90 border-white/15'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.cameraLabelBtn}</span>
            </button>
          </Tip>

          {/* Floating Sound Picker Popover (22 Sounds) */}
          {showSoundPopover && (
            <div className="absolute top-10 right-0 z-30 w-80 bg-white rounded-xl border border-[#D8DCE0] shadow-2xl p-3.5 text-[12px] text-[#14171A] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[12.5px] flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#D93829]" />
                  {t.soundsTitle}
                </span>
                <button
                  onClick={onToggleSound}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer border ${
                    soundEnabled
                      ? 'bg-[#F0F9F4] text-[#1E6B45] border-[#B7E1CA]'
                      : 'bg-[#F2F3F4] text-[#6B7280] border-[#E4E6E8]'
                  }`}
                >
                  {soundEnabled ? t.soundOn : t.soundMuted}
                </button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#4B5563] mb-1">
                    {t.pageScanSound}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={scanSoundId}
                      onChange={(e) => {
                        onChangeScanSound(e.target.value);
                        playStudioSoundById(e.target.value, true);
                      }}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-[#D8DCE0] bg-[#F7F7F5] text-[11.5px]"
                    >
                      {STUDIO_SOUNDS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => playStudioSoundById(scanSoundId, true)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#14171A] text-white text-[11px] font-semibold hover:bg-[#2A2F35] cursor-pointer shrink-0"
                    >
                      ▶ {t.testSoundBtn}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4B5563] mb-1">
                    {t.pdfDoneSound}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={saveSoundId}
                      onChange={(e) => {
                        onChangeSaveSound(e.target.value);
                        playStudioSoundById(e.target.value, true);
                      }}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-[#D8DCE0] bg-[#F7F7F5] text-[11.5px]"
                    >
                      {STUDIO_SOUNDS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => playStudioSoundById(saveSoundId, true)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#D93829] text-white text-[11px] font-semibold hover:bg-[#B82C20] cursor-pointer shrink-0"
                    >
                      ▶ {t.testSoundBtn}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Floating Light & Exposure Panel */}
          {showLightPopover && (
            <div className="absolute top-10 right-0 z-30 w-80 max-h-[calc(100vh-260px)] overflow-y-auto bg-white rounded-xl border border-[#D8DCE0] shadow-2xl p-3.5 text-[12px] text-[#14171A] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sun className="w-4 h-4 text-[#D97706]" />
                  <span className="font-semibold text-[12.5px]">{t.lightExposure}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${
                      lightCaps.hasHardwareControls && !isDemoMode
                        ? 'bg-[#F0F9F4] text-[#1E6B45] border-[#B7E1CA]'
                        : 'bg-[#F7F7F5] text-[#6B7280] border-[#E4E6E8]'
                    }`}
                  >
                    {lightCaps.hasHardwareControls && !isDemoMode ? t.gk222SensorSync : t.softwareLight}
                  </span>
                  <button
                    onClick={onResetLighting}
                    title="Reset all lighting to Auto"
                    className="text-[11px] text-[#D93829] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {t.reset}
                  </button>
                </div>
              </div>

              {/* 5 Instant Lighting Presets */}
              <div className="grid grid-cols-3 gap-1">
                {(Object.keys(LIGHTING_PRESETS) as Array<Exclude<LightingPresetId, 'custom'>>).map(
                  (pid) => {
                    const p = LIGHTING_PRESETS[pid];
                    const active = lighting.preset === pid;
                    return (
                      <button
                        key={pid}
                        onClick={() => onSelectLightingPreset(pid)}
                        title={p.description}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#14171A] text-white border-[#14171A]'
                            : 'bg-[#F7F7F5] text-[#4B5563] border-[#E4E6E8] hover:border-[#9CA3AF]'
                        }`}
                      >
                        {presetLabelMap[pid]}
                      </button>
                    );
                  }
                )}
              </div>

              {/* GK222 Hardware LED ON / OFF & Intensity Level */}
              <div className="rounded-xl bg-[#FAFBF9] border border-[#E4E6E8] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[11.5px] text-[#14171A] flex items-center gap-1.5">
                    <Flashlight className="w-3.5 h-3.5 text-[#D97706]" />
                    {t.hardwareLightTitle}
                  </span>
                  <button
                    onClick={() =>
                      onToggleHardwareLed(
                        !lighting.hardwareLedOn,
                        lighting.hardwareLedOn ? 0 : (lighting.hardwareLedLevel || 2)
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      lighting.hardwareLedOn
                        ? 'bg-[#D97706] text-white hover:bg-[#B45309]'
                        : 'bg-[#E5E7EB] text-[#374151] hover:bg-[#D1D5DB]'
                    }`}
                  >
                    {lighting.hardwareLedOn ? t.ledOn : t.ledOff}
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      [0, t.levelOff],
                      [1, t.levelLow],
                      [2, t.levelMed],
                      [3, t.levelHigh],
                    ] as Array<[0 | 1 | 2 | 3, string]>
                  ).map(([lvl, lbl]) => {
                    const active = (lighting.hardwareLedOn ? lighting.hardwareLedLevel : 0) === lvl;
                    return (
                      <button
                        key={lvl}
                        onClick={() => onToggleHardwareLed(lvl > 0, lvl)}
                        className={`py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                          active
                            ? 'bg-[#14171A] text-white border-[#14171A]'
                            : 'bg-white text-[#4B5563] border-[#E4E6E8] hover:border-[#9CA3AF]'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>

                {hwBridge.connected ? (
                  <div className="text-[10.5px] text-[#1E6B45] font-medium flex items-center justify-between">
                    <span>● {t.bridgeConnected} ({hwBridge.device})</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <a
                      href="./downloads/GK222-Light-Bridge.bat"
                      download="GK222-Light-Bridge.bat"
                      className="text-[10.5px] font-medium text-[#D93829] hover:underline flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      {t.bridgeDownloadBtn}
                    </a>
                    <button
                      onClick={onReconnectBridge}
                      className="text-[10.5px] px-2 py-0.5 rounded bg-white border border-[#D8DCE0] text-[#374151] hover:text-[#14171A] cursor-pointer"
                    >
                      {t.bridgeReconnect}
                    </button>
                  </div>
                )}
              </div>

              {/* Exposure / Light Level */}
              <div className="space-y-2 pt-1 border-t border-[#EFEFEF]">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-medium text-[#374151]">Exposure (Light Level)</span>
                    <label className="flex items-center gap-1 text-[10.5px] text-[#6B7280] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lighting.autoExposure}
                        onChange={(e) =>
                          onChangeLighting({ autoExposure: e.target.checked, preset: 'custom' })
                        }
                        className="accent-[#D93829]"
                      />
                      Auto
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={lighting.exposure}
                      onChange={(e) =>
                        onChangeLighting({
                          autoExposure: false,
                          exposure: Number(e.target.value),
                          preset: 'custom',
                        })
                      }
                      className="flex-1 accent-[#D97706]"
                    />
                    <span className="w-9 text-right font-mono-num text-[11px] text-[#4B5563]">
                      {lighting.autoExposure ? 'Auto' : `${lighting.exposure}%`}
                    </span>
                  </div>
                </div>

                {/* Brightness */}
                <div>
                  <div className="flex justify-between text-[11px] text-[#4B5563] mb-0.5">
                    <span>Brightness</span>
                    <span className="font-mono-num">{lighting.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={lighting.brightness}
                    onChange={(e) =>
                      onChangeLighting({ brightness: Number(e.target.value), preset: 'custom' })
                    }
                    className="w-full accent-[#D93829]"
                  />
                </div>

                {/* Contrast */}
                <div>
                  <div className="flex justify-between text-[11px] text-[#4B5563] mb-0.5">
                    <span>Contrast</span>
                    <span className="font-mono-num">{lighting.contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={160}
                    value={lighting.contrast}
                    onChange={(e) =>
                      onChangeLighting({ contrast: Number(e.target.value), preset: 'custom' })
                    }
                    className="w-full accent-[#D93829]"
                  />
                </div>

                {/* White Balance Color Temperature */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#4B5563]">White Balance (Warm ↔ Cool)</span>
                    <label className="flex items-center gap-1 text-[10.5px] text-[#6B7280] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lighting.autoWhiteBalance}
                        onChange={(e) =>
                          onChangeLighting({ autoWhiteBalance: e.target.checked, preset: 'custom' })
                        }
                        className="accent-[#D93829]"
                      />
                      Auto
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={2800}
                      max={6500}
                      step={100}
                      value={lighting.colorTemperature}
                      onChange={(e) =>
                        onChangeLighting({
                          autoWhiteBalance: false,
                          colorTemperature: Number(e.target.value),
                          preset: 'custom',
                        })
                      }
                      className="flex-1 accent-[#2563EB]"
                    />
                    <span className="w-12 text-right font-mono-num text-[11px] text-[#4B5563]">
                      {lighting.autoWhiteBalance ? 'Auto' : `${lighting.colorTemperature}K`}
                    </span>
                  </div>
                </div>

                {/* Hardware Gain (Low-Light Boost) */}
                <div>
                  <div className="flex justify-between text-[11px] text-[#4B5563] mb-0.5">
                    <span>{t.gainBoost}</span>
                    <span className="font-mono-num">{lighting.gain}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={lighting.gain}
                    onChange={(e) =>
                      onChangeLighting({ gain: Number(e.target.value), preset: 'custom' })
                    }
                    className="w-full accent-[#D97706]"
                  />
                </div>

                {/* Sharpness */}
                <div>
                  <div className="flex justify-between text-[11px] text-[#4B5563] mb-0.5">
                    <span>Sensor Sharpness</span>
                    <span className="font-mono-num">{lighting.sharpness} / 6</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={lighting.sharpness}
                    onChange={(e) =>
                      onChangeLighting({ sharpness: Number(e.target.value), preset: 'custom' })
                    }
                    className="w-full accent-[#14171A]"
                  />
                </div>
              </div>

              {/* Anti-Glare Highlight Control */}
              <label className="flex items-center gap-2 pt-1.5 border-t border-[#EFEFEF] text-[11.5px] text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={lighting.glareReduction}
                  onChange={(e) =>
                    onChangeLighting({ glareReduction: e.target.checked, preset: 'custom' })
                  }
                  className="accent-[#D93829]"
                />
                <span>{t.antiGlareLabel}</span>
              </label>

              <p className="text-[10px] leading-snug text-[#6B7280] bg-[#F7F7F5] rounded-lg px-2.5 py-1.5 border border-[#EFEFEF]">
                {t.lightTip}
              </p>
            </div>
          )}

          {showCameraPopover && (
            <div className="absolute top-10 right-0 z-30 w-72 bg-white rounded-xl border border-[#D8DCE0] shadow-2xl p-3.5 text-[12px] text-[#14171A] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[12.5px]">{t.cameraSource}</span>
                <button
                  onClick={onRefreshCameras}
                  className="text-[11px] text-[#4B5563] hover:text-[#14171A] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {t.refresh}
                </button>
              </div>
              <select
                value={isDemoMode ? '__demo__' : selectedCameraId}
                onChange={(e) => {
                  if (e.target.value === '__demo__') onStartDemo();
                  else onSelectCamera(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] bg-[#F7F7F5] text-[12px]"
              >
                {cameras.map((c) => (
                  <option key={c.deviceId} value={c.deviceId}>
                    {c.isGk222 ? '★ ' : ''}
                    {c.label}
                  </option>
                ))}
                <option value="__demo__">{t.demoOption}</option>
              </select>

              <div className="flex items-center justify-between pt-1 border-t border-[#EFEFEF]">
                <button
                  onClick={onToggleMirror}
                  className={`px-2.5 py-1 rounded-md border text-[11.5px] flex items-center gap-1.5 cursor-pointer ${
                    mirror
                      ? 'bg-[#14171A] text-white border-[#14171A]'
                      : 'bg-white text-[#4B5563] border-[#E4E6E8]'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  {t.mirrorFlip}
                </button>
                <button
                  onClick={() => {
                    setShowCameraPopover(false);
                    setShowLightPopover(true);
                  }}
                  className="text-[11px] text-[#D97706] font-medium hover:underline cursor-pointer"
                >
                  {t.openLightControls}
                </button>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Bottom-Left HUD: Continuous Auto-Detect / Timer Status Badge */}
        {isCameraActive && isContinuousRunning && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white text-[12px]"
          >
            {triggerMode === 'auto' ? (
              <>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    motionState === 'settling'
                      ? 'bg-[#F59E0B] animate-ping'
                      : motionState === 'moving'
                        ? 'bg-[#60A5FA]'
                        : 'bg-[#48BB78]'
                  }`}
                />
                <span className="font-medium">
                  {motionState === 'settling'
                    ? `${t.holdStill} ${Math.round(motionProgress * 100)}%`
                    : motionState === 'moving'
                      ? t.pageTurning
                      : t.autoScanArmed}
                </span>
              </>
            ) : (
              <>
                <Timer className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="font-mono-num font-semibold">
                  {t.nextSnapIn} {timerCountdown ?? timerIntervalSec}s
                </span>
                <span className="text-[11px] font-mono-num text-white/75 border-l border-white/20 pl-2">
                  {timerRunCount}/{timerMaxDocs}
                </span>
              </>
            )}
          </div>
        )}

        {/* ID Card Step 2 Banner */}
        {idFrontPending && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white shadow-xl border border-white/20 text-[12.5px]"
          >
            <CreditCard className="w-4 h-4 shrink-0" />
            <span>
              <strong>{t.idFrontCaptured}</strong> {t.idFlipPrompt}
            </span>
            <button
              onClick={onCancelIdPending}
              className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[11px] cursor-pointer"
            >
              {t.cancel}
            </button>
          </div>
        )}

        {/* Bottom-Right HUD: Trigger Mode (Auto-Turn / Manual / Timer) + Primary Scan Action */}
        <div
          data-tour="trigger-bar"
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 right-3 z-20 flex flex-wrap items-center justify-end gap-2"
        >
          <div className="inline-flex rounded-xl bg-[#1E3A8A]/90 backdrop-blur-md p-1 border border-[#60A5FA]/50 shadow-lg text-[11.5px] gap-0.5">
            {(
              [
                ['auto', t.modeAutoTurn, Zap, t.tips.autoTurn],
                ['timer', t.modeTimer, Timer, t.tips.timer],
                ['manual', t.modeManual, Hand, t.tips.manual],
              ] as const
            ).map(([m, label, Icon, tipText]) => (
              <Tip key={m} text={tipText}>
                <button
                  onClick={() => onChangeTriggerMode(m)}
                  className={`px-2.5 py-1.5 rounded-[9px] flex items-center gap-1 transition-all cursor-pointer ${
                    triggerMode === m
                      ? 'bg-[#2563EB] text-white font-semibold shadow-sm ring-1 ring-white/45'
                      : 'text-blue-100/85 font-medium hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              </Tip>
            ))}
          </div>

          {triggerMode === 'timer' && (
            <Tip text={t.customTimerTip}>
              <div className="inline-flex items-center gap-1.5">
                <div className="h-8 inline-flex items-center rounded-lg border border-white/20 bg-black/75 backdrop-blur-md overflow-hidden text-[11.5px] font-mono-num text-white">
                  <button
                    onClick={() => onChangeTimerSec(Math.max(1, timerIntervalSec - 1))}
                    className="px-2 h-full hover:bg-white/15 text-white/85 font-bold cursor-pointer"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={timerIntervalSec}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isNaN(v)) onChangeTimerSec(Math.max(1, Math.min(60, v)));
                    }}
                    className="w-10 text-center bg-black/40 h-full font-semibold text-white focus:outline-none border-x border-white/15"
                  />
                  <span className="px-1 text-[10.5px] text-white/70 bg-black/40 h-full flex items-center">
                    s
                  </span>
                  <button
                    onClick={() => onChangeTimerSec(Math.min(60, timerIntervalSec + 1))}
                    className="px-2 h-full hover:bg-white/15 text-white/85 font-bold cursor-pointer border-l border-white/15"
                  >
                    +
                  </button>
                </div>
                <span className="px-1.5 py-1 rounded-md bg-black/65 text-white/80 text-[10px] font-mono-num border border-white/15 backdrop-blur-md">
                  max {timerMaxDocs}
                </span>
              </div>
            </Tip>
          )}

          <Tip
            text={
              triggerMode === 'manual'
                ? t.tips.primaryManual
                : isContinuousRunning
                  ? t.tips.primaryRunning
                  : t.tips.primaryStart
            }
          >
            <button
              onClick={onPrimaryAction}
              disabled={!isCameraActive || isCapturing}
              className={`h-9 px-4 rounded-xl text-[12.5px] font-semibold flex items-center gap-2 transition-all shadow-lg disabled:opacity-45 cursor-pointer ${
                triggerMode === 'manual'
                  ? 'bg-[#D93829] hover:bg-[#B82C20] text-white'
                  : isContinuousRunning
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white ring-2 ring-[#FCA5A5]/45'
                    : 'bg-[#16A34A] hover:bg-[#15803D] text-white'
              }`}
            >
              {triggerMode === 'manual' ? (
                <>
                  <Camera className="w-4 h-4" />
                  <span>{idFrontPending ? t.captureIdBack : t.scanPageSpace}</span>
                </>
              ) : isContinuousRunning ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{t.pauseAutoScan}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t.startContinuous}</span>
                </>
              )}
            </button>
          </Tip>
        </div>

        {/* Empty / Disconnected Camera State */}
        {!isCameraActive && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#16191D]"
          >
            <div className="w-14 h-14 rounded-2xl bg-white/8 border border-white/12 flex items-center justify-center mb-4">
              <Camera className="w-7 h-7 text-white/80" />
            </div>
            <h3 className="text-white font-semibold text-[16px] mb-1">
              {cameraError ? t.cameraPermTitle : t.connectGk222Title}
            </h3>
            <p className="text-white/65 text-[12.5px] max-w-md mb-5 leading-relaxed">
              {cameraError || t.connectGk222Desc}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={onRefreshCameras}
                className="px-4 py-2 rounded-xl bg-[#D93829] hover:bg-[#B82C20] text-white text-[13px] font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {t.connectGk222Btn}
              </button>
              <button
                onClick={onStartDemo}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[13px] font-medium flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#F59E0B]" />
                {t.tryDemoBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
