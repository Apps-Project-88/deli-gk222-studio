export type Lang = 'en' | 'bm';

export interface Strings {
  // Header
  subtitle: string;
  demoMat: string;
  noCamera: string;
  selectSaveFolder: string;
  videoGuideDownload: string;
  guideShort: string;
  tour: string;
  installApp: string;
  history: string;
  settingsTitle: string;

  // Scanner Stage HUD
  rightClickToSwitch: string;
  demoInvoice: string;
  demoReceipt: string;
  demo2Receipts: string;
  demoBook: string;
  demoId: string;
  holdStill: string;
  pageTurning: string;
  autoScanArmed: string;
  nextSnapIn: string;
  idFrontCaptured: string;
  idFlipPrompt: string;
  cancel: string;
  lightLabel: string;
  lightExposure: string;
  gk222SensorSync: string;
  softwareLight: string;
  reset: string;
  hwLedFill: string;
  exposureLevel: string;
  brightness: string;
  contrast: string;
  whiteBalance: string;
  sensorSharpness: string;
  antiGlareLabel: string;
  lightTip: string;
  cameraSource: string;
  refresh: string;
  demoOption: string;
  mirrorFlip: string;
  openLightControls: string;
  autoCropOn: string;
  autoCropOff: string;
  cameraPermTitle: string;
  connectGk222Title: string;
  connectGk222Desc: string;
  connectGk222Btn: string;
  tryDemoBtn: string;

  // Bottom Control Dock
  modeAutoTurn: string;
  modeManual: string;
  modeTimer: string;
  captureIdBack: string;
  scanPageSpace: string;
  pauseAutoScan: string;
  startContinuous: string;
  scanDoc: string;
  scanId: string;
  scanMultiReceipt: string;
  scanBook: string;
  bookSpineGuide: string;
  bookCurveFix: string;
  bookSpineClean: string;
  bookFingerClean: string;
  filterCrisp: string;
  filterBw: string;
  filterGray: string;
  filterOriginal: string;
  sizePrefix: string;

  // Light Preset Labels
  presetAuto: string;
  presetBright: string;
  presetDim: string;
  presetAntiGlare: string;
  presetWarm: string;
  presetCustom: string;

  // Batch Panel
  activeCategoryFolder: string;
  pageQueued: (n: number) => string;
  pdfFilename: string;
  aiAnalyzing: string;
  aiSmartName: string;
  switchCatTo: (name: string) => string;
  searchablePdfOcr: string;
  readyContinuousTitle: string;
  readyContinuousBody: (catName: string) => string;
  estPdfSize: string;
  buildingPdf: string;
  finishSavePdf: string;

  // Context Menu
  saveBatchSwitchCat: string;
  documentCategory: string;
  keys19: string;
  addNewCatPlaceholder: string;
  addBtn: string;
  addNewCategory: string;
  saveStartNewDoc: string;
  undoLastScan: string;
  pauseContinuous: string;
  resumeContinuous: string;
  rotateCamera90: string;
  quickScanMode: string;
  scannedPageActions: string;
  movePageToCat: string;
  adjustCrop: string;
  reEnhanceFilter: string;
  rotatePage90: string;
  runOcrCopy: string;
  deletePage: string;

  // Crop Modal
  cropTitle: string;
  cropDesc: string;
  resetFullFrame: string;
  applyCrop: string;

  // Guide Modal
  guideTitle: string;
  guideSub: string;
  explainerHeading: string;
  replayTour: string;
  opt1Title: string;
  opt1Badge: string;
  opt1Body: string;
  opt1Point1: string;
  opt1Point2: string;
  installDesktopNow: string;
  installChromeTip: string;
  opt2Title: string;
  opt2Badge: string;
  opt2Body: string;
  downloadOfflineZip: string;
  shortcutsHeading: string;
  shortcuts: Array<[string, string]>;

  // Settings Modal
  settingsHeading: string;
  categoriesHeading: string;
  categoriesDesc: string;
  addNewCatInput: string;
  ocrBarcodeHeading: string;
  barcodeAutoNameLabel: string;
  geminiHeading: string;
  geminiDesc: string;
  autoAiNamingLabel: string;
  motionSensorHeading: string;
  pageTurnSensitivity: string;
  settleDelay: string;
  cameraStreamLabel: string;
  filenamePatternLabel: string;
  done: string;

  // History Modal
  historyHeading: (n: number) => string;
  historySub: string;
  exportAllZip: string;
  historyEmpty: string;
  savedToFolder: string;

  // Welcome Tour
  stepOf: (cur: number, total: number) => string;
  tipLabel: string;
  back: string;
  next: string;
  watchVideo: string;
  startScanning: string;
  tourSteps: Array<{ target: string; title: string; body: string; tip?: string }>;
}

const EN: Strings = {
  subtitle: 'Windows & Mac Overhead Scanner',
  demoMat: 'Demo Scanner Mat',
  noCamera: 'No Camera',
  selectSaveFolder: 'Select Save Folder',
  videoGuideDownload: 'Video Guide & Download',
  guideShort: 'Guide',
  tour: 'Tour',
  installApp: 'Install App',
  history: 'History',
  settingsTitle: 'Scanner & AI Settings',

  rightClickToSwitch: 'Right-Click to switch',
  demoInvoice: 'Invoice',
  demoReceipt: 'Receipt',
  demo2Receipts: '2 Receipts',
  demoBook: 'Book',
  demoId: 'ID',
  holdStill: 'Hold still...',
  pageTurning: 'Page turning detected...',
  autoScanArmed: 'Auto-Scan Armed · Place next page',
  nextSnapIn: 'Next snap in',
  idFrontCaptured: 'ID Front captured!',
  idFlipPrompt: 'Flip the card over and capture the Back side.',
  cancel: 'Cancel',
  lightLabel: 'Light',
  lightExposure: 'Light & Exposure',
  gk222SensorSync: 'GK222 Sensor Sync',
  softwareLight: 'Software Light',
  reset: 'Reset',
  hwLedFill: 'Hardware LED Fill Light',
  exposureLevel: 'Exposure (Light Level)',
  brightness: 'Brightness',
  contrast: 'Contrast',
  whiteBalance: 'White Balance (Warm ↔ Cool)',
  sensorSharpness: 'Sensor Sharpness',
  antiGlareLabel: 'Anti-Glare mode (glossy IDs & thermal receipts)',
  lightTip:
    "Tip: Use the GK222 arm's touch button for physical LED intensity, and these controls for live sensor exposure, white balance & glare.",
  cameraSource: 'Camera Source',
  refresh: 'Refresh',
  demoOption: 'Demo Scanner Mat (No Hardware)',
  mirrorFlip: 'Mirror Flip',
  openLightControls: 'Open Light Controls →',
  autoCropOn: 'Auto-Crop ON',
  autoCropOff: 'Auto-Crop OFF',
  cameraPermTitle: 'Camera Permission Needed',
  connectGk222Title: 'Connect Your Deli GK222 Scanner',
  connectGk222Desc:
    'Plug your Deli GK222 into USB on Windows or Mac and allow camera access. Zero Chinese drivers needed.',
  connectGk222Btn: 'Connect GK222 Camera',
  tryDemoBtn: 'Try Demo Scanner Mat',

  modeAutoTurn: 'Auto-Turn',
  modeManual: 'Manual',
  modeTimer: 'Timer',
  captureIdBack: 'Capture ID Back',
  scanPageSpace: 'Scan Page (Space)',
  pauseAutoScan: 'Pause Auto-Scan',
  startContinuous: 'Start Continuous',
  scanDoc: 'Doc',
  scanId: 'ID F+B',
  scanMultiReceipt: 'Multi-Receipt',
  scanBook: 'Book',
  bookSpineGuide: 'Align book spine with red center line',
  bookCurveFix: 'Curve Fix',
  bookSpineClean: 'Spine Shadow Clean',
  bookFingerClean: 'Finger Clean',
  filterCrisp: 'Filter: Crisp White',
  filterBw: 'Filter: B&W Copy',
  filterGray: 'Filter: Grayscale',
  filterOriginal: 'Filter: Original Color',
  sizePrefix: 'Size',

  presetAuto: 'Auto',
  presetBright: 'Bright Room',
  presetDim: 'Dim Desk',
  presetAntiGlare: 'Anti-Glare',
  presetWarm: 'Warm Lamp',
  presetCustom: 'Custom',

  activeCategoryFolder: 'Active Category Folder',
  pageQueued: (n) => `${n} ${n === 1 ? 'page' : 'pages'} queued`,
  pdfFilename: 'PDF Filename',
  aiAnalyzing: 'Analyzing...',
  aiSmartName: 'AI Smart Name',
  switchCatTo: (name) => `Switch category to "${name}" →`,
  searchablePdfOcr: 'Searchable PDF (Offline OCR)',
  readyContinuousTitle: 'Ready for Continuous Scanning',
  readyContinuousBody: (cat) =>
    `Scan pages into ${cat}. Right-click the camera anytime to switch or add categories.`,
  estPdfSize: 'Estimated PDF size',
  buildingPdf: 'Building PDF...',
  finishSavePdf: 'Finish & Save PDF (Enter)',

  saveBatchSwitchCat: 'Save Batch & Switch Category',
  documentCategory: 'Document Category',
  keys19: 'Keys 1–9',
  addNewCatPlaceholder: 'New category name...',
  addBtn: 'Add',
  addNewCategory: 'Add New Category...',
  saveStartNewDoc: 'Save & Start New Doc (same category)',
  undoLastScan: 'Undo Last Scan',
  pauseContinuous: 'Pause Continuous Scan',
  resumeContinuous: 'Resume Continuous Scan',
  rotateCamera90: 'Rotate Camera 90°',
  quickScanMode: 'Quick Scan Mode',
  scannedPageActions: 'Scanned Page Actions',
  movePageToCat: 'Move Page to Category',
  adjustCrop: 'Adjust 4-Corner Crop',
  reEnhanceFilter: 'Re-enhance Filter',
  rotatePage90: 'Rotate Page 90°',
  runOcrCopy: 'Run OCR & Copy Text',
  deletePage: 'Delete Page',

  cropTitle: 'Adjust 4-Corner Perspective Crop',
  cropDesc: 'Drag the 4 red corner handles to match the paper edges, then click Confirm.',
  resetFullFrame: 'Reset to Full Frame',
  applyCrop: 'Confirm Straighten & Crop',

  guideTitle: 'How to Use DeliScan Studio & Download for Windows / Mac',
  guideSub:
    'Watch the narrated walkthrough with English subtitles, install as a desktop app, or download the offline package.',
  explainerHeading: 'Explainer Video (Voiceover + English Subtitles)',
  replayTour: 'Replay Interactive Tour →',
  opt1Title: 'Option 1: 1-Click Desktop App (Recommended)',
  opt1Badge: 'Zero Setup',
  opt1Body:
    'Install DeliScan Studio directly onto your Windows Start Menu or macOS Applications Dock. Works offline and auto-saves directly into your Category folders in Chrome or Edge.',
  opt1Point1: 'Works identically on Windows 10/11 & macOS (Intel & Apple Silicon)',
  opt1Point2: 'No Chinese drivers or Python needed — talks directly to GK222 USB',
  installDesktopNow: 'Install Desktop App Now',
  installChromeTip:
    'In Chrome or Edge, click the Install icon (⊕) in the address bar (or Menu → Save & Share → Install DeliScan Studio).',
  opt2Title: 'Option 2: Download Offline ZIP (Win + Mac)',
  opt2Badge: 'Portable',
  opt2Body:
    'Need to share the scanner app on offline office PCs? Download the portable ZIP bundle containing 1-click launchers for both Windows and macOS.',
  downloadOfflineZip: 'Download Offline Bundle (.zip)',
  shortcutsHeading: 'Fast One-Handed Mouse & Keyboard Shortcuts',
  shortcuts: [
    ['Right-Click Camera', 'Switch/Add category (auto-saves current PDF) & quick actions'],
    ['Right-Click Thumbnail', 'Move scanned page to another category, crop, rotate or OCR'],
    ['Left-Click / Spacebar', 'Capture immediately (Manual mode)'],
    ['Enter', 'Confirm & save current multi-page PDF'],
    ['Keys 1 – 9', 'Instant switch category (saves current batch first)'],
    ['Ctrl+Z / Cmd+Z', 'Undo / delete the last scanned page'],
  ],

  settingsHeading: 'Scanner, Categories & AI Settings',
  categoriesHeading: 'Document Categories (Subfolders)',
  categoriesDesc:
    'Each category saves into its own subfolder automatically. You can also add categories inline via Right-Click.',
  addNewCatInput: 'Add new category...',
  ocrBarcodeHeading: 'Offline OCR & Barcode / QR',
  barcodeAutoNameLabel: 'Automatically append detected Barcode / QR code into filename',
  geminiHeading: 'Optional Gemini AI Smart Naming',
  geminiDesc:
    "Paste your own free Google AI Studio Gemini API key. It stays 100% private in your browser's localStorage and lets you auto-name receipts & suggest categories with 1 click.",
  autoAiNamingLabel: 'Auto-suggest filename & category on first page of each new batch',
  motionSensorHeading: 'Auto-Detect Motion & Camera Sensor',
  pageTurnSensitivity: 'Page-Turn Sensitivity',
  settleDelay: 'Settle Delay Before Snap',
  cameraStreamLabel: 'GK222 Live Camera Capture Stream',
  filenamePatternLabel: 'Default Filename Pattern',
  done: 'Confirm',

  historyHeading: (n) => `Saved Documents This Session (${n})`,
  historySub:
    'Re-download any PDF or export the entire session neatly organized into Category folders (.zip).',
  exportAllZip: 'Export All (.zip)',
  historyEmpty:
    'No saved PDFs yet. Scan documents and press Enter or switch categories via Right-Click.',
  savedToFolder: 'Saved to folder',

  stepOf: (c, t) => `Step ${c} of ${t}`,
  tipLabel: 'Tip:',
  back: 'Back',
  next: 'Next',
  watchVideo: 'Watch Video',
  startScanning: 'Start Scanning',
  tourSteps: [
    {
      target: 'brand',
      title: 'Welcome to DeliScan Studio (GK222)',
      body: 'A fast English & Malay overhead scanner built for your Deli GK222. Works on both Windows & Mac with zero Chinese drivers—and installs as an offline desktop app.',
      tip: 'Plug in your GK222 via USB and Chrome/Edge detects it automatically.',
    },
    {
      target: 'save-folder',
      title: '1. Pick Your Save Folder Once',
      body: 'Choose a root folder (like "Scans") in Chrome or Edge. DeliScan automatically creates a subfolder for every Category and saves multi-page PDFs silently.',
      tip: 'On Safari/Firefox, PDFs download automatically with category prefixes.',
    },
    {
      target: 'stage',
      title: '2. Live GK222 Display, Auto-Crop & Light',
      body: 'Place any receipt, invoice, book, or ID on your scanner mat. The green frame tracks paper edges, straightens tilt, and you can tune live Light & Exposure anytime.',
    },
    {
      target: 'trigger-bar',
      title: '3. Hands-Free Continuous Scanning',
      body: 'Switch between Auto-Turn (waits for you to flip a page, pauses until your hand leaves, then snaps automatically), Manual (Left-Click / Spacebar), or Timer.',
    },
    {
      target: 'stage',
      title: '4. The Magic Right-Click Category Menu',
      body: 'Keep scanning continuously without touching the keyboard. Whenever the document type changes, Right-Click anywhere on the camera display to pick or "+ Add" a category!',
      tip: 'Right-click any scanned page thumbnail on the right to move it to another category.',
    },
    {
      target: 'size-filter',
      title: '5. Tiny Print-Ready Files & Smart Modes',
      body: 'Pick "Petty Receipt · Ultra-Light" (~35–75 KB/page) so small receipts never waste space, or "Print & View" for crisp A4 docs. Use ID Card, Multi-Receipt, or Book Split anytime.',
    },
    {
      target: 'batch-panel',
      title: '6. Offline OCR, AI Naming & Explainer Video',
      body: 'Turn on Offline OCR (English, Malay & Chinese) for searchable PDFs, or paste your Gemini API key in Settings for 1-click AI Smart Naming. Ready to watch the quick guide?',
    },
  ],
};

// Natural KL / Bangsar everyday office Malay — keeps natural English tech terms
// (mouse, display, confirm, cancel, right-click, folder, category, filter, exposure, etc.)
const BM: Strings = {
  subtitle: 'Overhead Scanner Windows & Mac',
  demoMat: 'Demo Scanner Mat',
  noCamera: 'Tiada Camera',
  selectSaveFolder: 'Pilih Save Folder',
  videoGuideDownload: 'Video Guide & Download',
  guideShort: 'Guide',
  tour: 'Tour',
  installApp: 'Install App',
  history: 'History',
  settingsTitle: 'Settings Scanner & AI',

  rightClickToSwitch: 'Right-Click untuk tukar',
  demoInvoice: 'Invoice',
  demoReceipt: 'Receipt',
  demo2Receipts: '2 Receipts',
  demoBook: 'Buku',
  demoId: 'ID',
  holdStill: 'Tahan jap...',
  pageTurning: 'Page tengah tukar...',
  autoScanArmed: 'Auto-Scan Ready · Letak page next',
  nextSnapIn: 'Auto snap dalam',
  idFrontCaptured: 'ID Depan dah scan!',
  idFlipPrompt: 'Terbalikkan kad & scan bahagian Belakang.',
  cancel: 'Cancel',
  lightLabel: 'Light',
  lightExposure: 'Light & Exposure',
  gk222SensorSync: 'GK222 Sensor Sync',
  softwareLight: 'Software Light',
  reset: 'Reset',
  hwLedFill: 'Hardware LED Fill Light',
  exposureLevel: 'Exposure (Level Cahaya)',
  brightness: 'Brightness',
  contrast: 'Contrast',
  whiteBalance: 'White Balance (Warm ↔ Cool)',
  sensorSharpness: 'Sensor Sharpness',
  antiGlareLabel: 'Anti-Glare mode (ID berkilat & thermal receipt)',
  lightTip:
    'Tip: Tekan touch button kat arm GK222 untuk adjust lampu LED fizikal, guna slider ni untuk exposure, white balance & anti-glare.',
  cameraSource: 'Camera Source',
  refresh: 'Refresh',
  demoOption: 'Demo Scanner Mat (Tanpa Hardware)',
  mirrorFlip: 'Mirror Flip',
  openLightControls: 'Buka Light Controls →',
  autoCropOn: 'Auto-Crop ON',
  autoCropOff: 'Auto-Crop OFF',
  cameraPermTitle: 'Perlu Permission Camera',
  connectGk222Title: 'Plug In Deli GK222 Scanner Anda',
  connectGk222Desc:
    'Cucuk USB Deli GK222 kat Windows atau Mac dan allow camera access. Tak payah install driver China.',
  connectGk222Btn: 'Connect GK222 Camera',
  tryDemoBtn: 'Cuba Demo Scanner Mat',

  modeAutoTurn: 'Auto-Turn',
  modeManual: 'Manual',
  modeTimer: 'Timer',
  captureIdBack: 'Scan ID Belakang',
  scanPageSpace: 'Scan Page (Space)',
  pauseAutoScan: 'Pause Auto-Scan',
  startContinuous: 'Start Continuous',
  scanDoc: 'Doc',
  scanId: 'ID Depan+Blkg',
  scanMultiReceipt: 'Multi-Receipt',
  scanBook: 'Buku',
  bookSpineGuide: 'Letak tengah buku selari dengan garisan merah',
  bookCurveFix: 'Curve Fix',
  bookSpineClean: 'Buang Bayang Tengah',
  bookFingerClean: 'Auto Buang Jari',
  filterCrisp: 'Filter: Crisp White',
  filterBw: 'Filter: B&W Copy',
  filterGray: 'Filter: Grayscale',
  filterOriginal: 'Filter: Original Color',
  sizePrefix: 'Saiz',

  presetAuto: 'Auto',
  presetBright: 'Bilik Terang',
  presetDim: 'Meja Gelap',
  presetAntiGlare: 'Anti-Glare',
  presetWarm: 'Lampu Kuning',
  presetCustom: 'Custom',

  activeCategoryFolder: 'Active Category Folder',
  pageQueued: (n) => `${n} page dalam queue`,
  pdfFilename: 'Nama File PDF',
  aiAnalyzing: 'Tengah analyze...',
  aiSmartName: 'AI Smart Name',
  switchCatTo: (name) => `Tukar category ke "${name}" →`,
  searchablePdfOcr: 'Searchable PDF (Offline OCR)',
  readyContinuousTitle: 'Ready untuk Continuous Scan',
  readyContinuousBody: (cat) =>
    `Terus scan masuk ${cat}. Right-click je kat camera bila nak tukar atau tambah category.`,
  estPdfSize: 'Anggaran saiz PDF',
  buildingPdf: 'Tengah buat PDF...',
  finishSavePdf: 'Confirm & Save PDF (Enter)',

  saveBatchSwitchCat: 'Save Batch & Tukar Category',
  documentCategory: 'Category Dokumen',
  keys19: 'Key 1–9',
  addNewCatPlaceholder: 'Nama category baru...',
  addBtn: 'Tambah',
  addNewCategory: 'Tambah Category Baru...',
  saveStartNewDoc: 'Save & Mula Doc Baru (category sama)',
  undoLastScan: 'Undo Scan Last',
  pauseContinuous: 'Pause Continuous Scan',
  resumeContinuous: 'Resume Continuous Scan',
  rotateCamera90: 'Rotate Camera 90°',
  quickScanMode: 'Quick Scan Mode',
  scannedPageActions: 'Option Page Ni',
  movePageToCat: 'Move Page ke Category',
  adjustCrop: 'Adjust 4-Corner Crop',
  reEnhanceFilter: 'Tukar Filter',
  rotatePage90: 'Rotate Page 90°',
  runOcrCopy: 'Run OCR & Copy Text',
  deletePage: 'Delete Page',

  cropTitle: 'Adjust 4-Corner Perspective Crop',
  cropDesc: 'Drag 4 bulatan merah ikut tepi kertas, lepas tu tekan Confirm.',
  resetFullFrame: 'Reset Full Frame',
  applyCrop: 'Confirm Straighten & Crop',

  guideTitle: 'Cara Guna DeliScan Studio & Download (Windows / Mac)',
  guideSub:
    'Tengok video guide dengan voiceover & English subtitle, install jadi desktop app, atau download offline ZIP.',
  explainerHeading: 'Explainer Video (Voiceover + English Subtitles)',
  replayTour: 'Ulang Welcome Tour →',
  opt1Title: 'Option 1: Install Desktop App 1-Click (Recommended)',
  opt1Badge: 'Zero Setup',
  opt1Body:
    'Install DeliScan Studio terus masuk Windows Start Menu atau macOS Dock. Boleh guna offline & auto-save masuk subfolder Category bila guna Chrome atau Edge.',
  opt1Point1: 'Jalan smooth kat Windows 10/11 & macOS (Intel & Apple Silicon)',
  opt1Point2: 'Tak payah driver China atau Python — connect terus USB GK222',
  installDesktopNow: 'Install Desktop App Sekarang',
  installChromeTip:
    'Kat Chrome atau Edge, klik icon Install (⊕) di address bar (atau Menu → Save & Share → Install DeliScan Studio).',
  opt2Title: 'Option 2: Download Offline ZIP (Win + Mac)',
  opt2Badge: 'Portable',
  opt2Body:
    'Nak share kat PC office yang takde internet? Download portable ZIP ni, dah siap launcher 1-click untuk Windows dan Mac.',
  downloadOfflineZip: 'Download Offline Bundle (.zip)',
  shortcutsHeading: 'Shortcut Mouse & Keyboard (Sebelah Tangan Je)',
  shortcuts: [
    ['Right-Click Camera', 'Tukar/Tambah category (auto-save PDF lama) & quick action'],
    ['Right-Click Thumbnail', 'Move page ke category lain, crop, rotate atau OCR'],
    ['Left-Click / Spacebar', 'Terus scan (Manual mode)'],
    ['Enter', 'Confirm & save PDF multi-page sekarang'],
    ['Key 1 – 9', 'Tukar category laju-laju (auto-save batch lama dulu)'],
    ['Ctrl+Z / Cmd+Z', 'Undo / buang page yang baru scan'],
  ],

  settingsHeading: 'Settings Scanner, Category & AI',
  categoriesHeading: 'Category Dokumen (Subfolder)',
  categoriesDesc:
    'Setiap category akan auto-save dalam subfolder sendiri. Boleh juga tambah category terus guna Right-Click mouse.',
  addNewCatInput: 'Tambah category baru...',
  ocrBarcodeHeading: 'Offline OCR & Barcode / QR',
  barcodeAutoNameLabel: 'Auto-masuk kod Barcode / QR dalam nama file PDF',
  geminiHeading: 'Optional Gemini AI Smart Naming',
  geminiDesc:
    'Paste Gemini API key free anda sendiri. Key disimpan 100% private dalam browser localStorage untuk auto-name receipt & cadang category dengan 1 klik.',
  autoAiNamingLabel: 'Auto-cadang nama file & category pada page pertama setiap batch baru',
  motionSensorHeading: 'Auto-Detect Motion & Camera Sensor',
  pageTurnSensitivity: 'Sensitiviti Tukar Page',
  settleDelay: 'Delay Tunggu Stabil Sebelum Snap',
  cameraStreamLabel: 'Resolusi Live Camera GK222',
  filenamePatternLabel: 'Format Nama File Default',
  done: 'Confirm',

  historyHeading: (n) => `Dokumen Dah Save Sesi Ini (${n})`,
  historySub:
    'Download semula mana-mana PDF atau export semua sekali tersusun dalam folder Category (.zip).',
  exportAllZip: 'Export Semua (.zip)',
  historyEmpty:
    'Belum ada PDF yang di-save. Scan dokumen & tekan Enter atau right-click untuk tukar category.',
  savedToFolder: 'Saved dalam folder',

  stepOf: (c, t) => `Step ${c} / ${t}`,
  tipLabel: 'Tip:',
  back: 'Back',
  next: 'Next',
  watchVideo: 'Tengok Video',
  startScanning: 'Mula Scan',
  tourSteps: [
    {
      target: 'brand',
      title: 'Welcome ke DeliScan Studio (GK222)',
      body: 'Scanner app versi English & BM santai khas untuk Deli GK222. Jalan kat Windows & Mac tanpa driver China — dan boleh install jadi offline desktop app.',
      tip: 'Cucuk je USB GK222, Chrome/Edge terus detect.',
    },
    {
      target: 'save-folder',
      title: '1. Pilih Save Folder Sekali Je',
      body: 'Pilih satu folder utama (contoh "Scans") kat Chrome/Edge. DeliScan akan auto-create subfolder untuk setiap Category dan save PDF terus tanpa popup.',
      tip: 'Kalau guna Safari/Firefox, PDF auto-download dengan nama category.',
    },
    {
      target: 'stage',
      title: '2. Live Display GK222, Auto-Crop & Light',
      body: 'Letak receipt, invoice, buku atau ID kat mat scanner. Frame hijau auto-detect tepi kertas, luruskan senget, dan boleh adjust Light & Exposure live kat bawah.',
    },
    {
      target: 'trigger-bar',
      title: '3. Continuous Scan (Tak Payah Tekan Banyak Kali)',
      body: 'Pilih Auto-Turn (tunggu anda selak page, tangan keluar, terus auto-snap!), Manual (Left-Click mouse / Spacebar), atau Timer.',
    },
    {
      target: 'stage',
      title: '4. Magic Right-Click Mouse untuk Category',
      body: 'Kalau tak right-click, dia terus continuous scan masuk PDF category sama. Bila dokumen dah tukar jenis, Right-Click je kat display camera untuk tukar atau "+ Tambah" category!',
      tip: 'Right-click mana-mana thumbnail kat kanan kalau nak move page tu ke category lain.',
    },
    {
      target: 'size-filter',
      title: '5. Saiz File Kecik & Sharp untuk Print',
      body: 'Guna preset "Petty Receipt" (~35–75 KB/page) supaya resit kecil tak makan space, atau "Print & View" untuk A4. Ada juga mode ID Card, Multi-Receipt & Book Split.',
    },
    {
      target: 'batch-panel',
      title: '6. Offline OCR, AI Naming & Video Guide',
      body: 'On Offline OCR (English, BM & Chinese) untuk searchable PDF, atau letak Gemini API key dalam Settings untuk 1-click AI Smart Name. Jom tengok video guide!',
    },
  ],
};

export function getStrings(lang: Lang): Strings {
  return lang === 'bm' ? BM : EN;
}
