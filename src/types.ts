export type TriggerMode = 'auto' | 'manual' | 'timer';

export type ScanMode = 'standard' | 'id-card' | 'multi-receipt' | 'book-split';

export type FilterMode = 'crisp' | 'original' | 'bw' | 'grayscale';

export type LightingPresetId =
  | 'auto'
  | 'bright-office'
  | 'dim-desk'
  | 'anti-glare'
  | 'warm-lamp'
  | 'custom';

export interface LightingState {
  preset: LightingPresetId;
  hardwareLedOn: boolean;
  hardwareLedLevel: 0 | 1 | 2 | 3;
  autoExposure: boolean;
  exposure: number; // 0..100 (50 = neutral)
  brightness: number; // 50..160 (100 = neutral)
  contrast: number; // 60..160 (100 = neutral)
  gain: number; // 0..100 hardware low-light boost
  autoWhiteBalance: boolean;
  colorTemperature: number; // 2800..6500 K (4600 = neutral)
  sharpness: number; // 0..6 (3 = neutral)
  glareReduction: boolean;
  torch: boolean;
}

export type CompressionProfileId = 'receipt' | 'balanced' | 'sharp' | 'raw';

export interface CompressionProfile {
  id: CompressionProfileId;
  label: string;
  shortLabel: string;
  description: string;
  maxEdgePx: number;
  jpegQuality: number;
  targetKb: string;
  dpiLabel: string;
}

export interface Point2D {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export type QuadPoints = [Point2D, Point2D, Point2D, Point2D]; // TL, TR, BR, BL

export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface OcrWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

export interface OcrResult {
  text: string;
  words: OcrWord[];
  width: number;
  height: number;
  confidence: number;
}

export interface ScannedPage {
  id: string;
  createdAt: number;
  /** Raw captured full-frame dataUrl (kept so user can re-crop or change filter anytime) */
  rawDataUrl: string;
  /** Processed & compressed JPEG dataUrl ready for PDF */
  processedDataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
  quad: QuadPoints;
  filter: FilterMode;
  compression: CompressionProfileId;
  rotation: 0 | 90 | 180 | 270;
  ocr?: OcrResult;
  barcodes?: string[];
  label?: string;
}

export interface SavedDocument {
  id: string;
  filename: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  pageCount: number;
  sizeKb: number;
  savedAt: number;
  savedToFolder: boolean;
  ocrSnippet?: string;
  barcodes?: string[];
  pdfBlobUrl: string;
}

export interface AppSettings {
  ocrEnabled: boolean;
  ocrLanguages: string[]; // e.g. ['eng', 'msa', 'chi_sim']
  autoCrop: boolean;
  autoDeskew: boolean;
  soundEnabled: boolean;
  scanSoundId: string;
  saveSoundId: string;
  geminiApiKey: string;
  autoAiNaming: boolean;
  filenamePattern: 'date-category' | 'category-date';
  motionSensitivity: number; // 1..10
  settleDelayMs: number; // 600..2000
  timerIntervalSec: number; // 2 | 3 | 5
  barcodeAutoName: boolean;
  cameraResolution: 'max' | 'sharp' | 'fast';
}

export interface CameraInfo {
  deviceId: string;
  label: string;
  isGk222: boolean;
}

export type ContextMenuState =
  | { type: 'canvas'; x: number; y: number }
  | { type: 'page'; x: number; y: number; pageId: string }
  | null;
