# DeliScan Studio — English Scanner for Deli GK222 (Windows & Mac)

A fast, zero-driver, cross-platform English overhead document scanner built for the **Deli GK222** (UVC USB document camera) — usable directly in Chrome/Edge on **Windows & macOS**, installable as a **1-click offline Desktop App (PWA)**, or downloadable as a **portable Offline ZIP**.

**Live Free Website:** https://apps-project-88.github.io/deli-gk222-studio/

## Key Features
- **Zero Chinese Drivers (Windows & Mac):** Connects directly to `GK222(0.0.4)` over standard USB UVC up to full `3264×2448` (8MP).
- **Hands-Free Continuous Scanning:** Switch seamlessly between **Auto-Detect Page Turn**, **Manual (Left-Click / Spacebar)**, and **Interval Timer (2s / 3s / 5s)**.
- **Smart Right-Click Category Workflow:**
  - Don't right-click → keeps scanning continuously into the current category's multi-page PDF.
  - **Right-click the live camera** → auto-saves the current PDF into its Category subfolder and switches to the chosen category (with inline **`+ Add New Category`** right inside the menu!).
  - **Right-click any scanned page thumbnail** → move that page to another category, adjust 4-corner crop, change filter, rotate, or run OCR.
- **Compact Print-Ready File Sizes:** Dedicated **Petty Receipt · Ultra-Light** (`~35–75 KB/page`) and **Print & View · Balanced** (`~90–170 KB/page`) presets so small receipts never waste storage.
- **Auto-Crop, Perspective Straighten & Filters:** Automatically detects paper on the dark GK222 mat, straightens tilt, and cleans shadows to Crisp White, B&W Photocopy, Grayscale, or Original Color.
- **Special Scan Modes:** Standard Document, **ID Card (Front + Back on 1 A4 page)**, **Multi-Receipt Auto-Split**, and **Book Spread Split**.
- **Offline Searchable PDF OCR + Optional Gemini AI Smart Naming:** Client-side OCR (`English`, `Malay`, `Chinese`) + Barcode/QR detection + optional bring-your-own Gemini API key for 1-click filename & category suggestions.
- **Interactive Welcome Tour & Embedded 45s Explainer Video** built right into the website.

## Development
```bash
npm install
npm run dev
npm run build
npm run build:offline
```
