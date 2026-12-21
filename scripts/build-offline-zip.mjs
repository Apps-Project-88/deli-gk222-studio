import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const DIST_DIR = path.resolve('dist');
const PUBLIC_DL_DIR = path.resolve('public/downloads');
const DIST_DL_DIR = path.resolve('dist/downloads');
const ZIP_NAME = 'deli-gk222-studio-offline.zip';

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ not found. Run npm.cmd run build first.');
  process.exit(1);
}

const zip = new JSZip();

function addDirRecursive(baseDir, relPrefix) {
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const full = path.join(baseDir, entry.name);
    const rel = path.posix.join(relPrefix, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'downloads') continue;
      addDirRecursive(full, rel);
    } else {
      // Keep offline ZIP nimble (< 6 MB); skip secondary BM video inside ZIP (both stay live online)
      if (rel.endsWith('explainer-bm.mp4')) {
        continue;
      }
      if (rel.endsWith('explainer.mp4') && fs.statSync(full).size > 8 * 1024 * 1024) {
        continue;
      }
      zip.file(rel, fs.readFileSync(full));
    }
  }
}

addDirRecursive(DIST_DIR, 'app');

// Also include standalone GK222 Hardware Light Bridge PowerShell script for Windows
const psBridgePath = path.resolve('scripts/gk222-light-bridge.ps1');
if (fs.existsSync(psBridgePath)) {
  const psContent = fs.readFileSync(psBridgePath, 'utf-8');
  zip.file('gk222-light-bridge.ps1', psContent);

  // Also emit self-contained 1-click public/downloads/GK222-Light-Bridge.bat for online website users
  const b64 = Buffer.from(psContent, 'utf8').toString('base64');
  const standaloneBat = `@echo off
setlocal
title DeliScan Studio - GK222 Hardware Light Bridge
echo =========================================================
echo   DeliScan Studio - GK222 Hardware Light Bridge
echo   Enables direct Hardware LED ON/OFF & Light Controls
echo   on https://www.docscanner.labbwork.com/
echo   Keep this window minimized while scanning.
echo =========================================================
echo.
set "PSFILE=%TEMP%\\gk222-light-bridge.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "[IO.File]::WriteAllBytes('%PSFILE%', [Convert]::FromBase64String('${b64}'))"
powershell -NoProfile -ExecutionPolicy Bypass -File "%PSFILE%"
pause
`;
  fs.mkdirSync(PUBLIC_DL_DIR, { recursive: true });
  fs.mkdirSync(DIST_DL_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DL_DIR, 'GK222-Light-Bridge.bat'), standaloneBat.replace(/\r?\n/g, '\r\n'));
  fs.writeFileSync(path.join(DIST_DL_DIR, 'GK222-Light-Bridge.bat'), standaloneBat.replace(/\r?\n/g, '\r\n'));
}

const START_WINDOWS_BAT = `@echo off
setlocal
title DeliScan Studio (GK222) - Local Offline Server
cd /d "%~dp0"
set PORT=8765

echo =====================================================
echo   DeliScan Studio (Deli GK222 English Edition)
echo   Starting local offline server on http://localhost:%PORT%
echo   Keep this window open while scanning.
echo =====================================================
echo.

REM Auto-start GK222 Hardware Light Bridge in background window
if exist "%~dp0gk222-light-bridge.ps1" (
  start "GK222 Light Bridge" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0gk222-light-bridge.ps1"
)

start "" "http://localhost:%PORT%"

where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server %PORT% --directory "%~dp0app" --bind 127.0.0.1
  goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -m http.server %PORT% --directory "%~dp0app" --bind 127.0.0.1
  goto :eof
)

REM Zero-dependency Windows PowerShell fallback HTTP server
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = Join-Path '%~dp0' 'app'; $listener = New-Object System.Net.HttpListener; $listener.Prefixes.Add('http://localhost:%PORT%/'); $listener.Start(); Write-Host 'Serving on http://localhost:%PORT%/ (Press Ctrl+C to stop)'; $mime = @{'.html'='text/html';'.js'='application/javascript';'.css'='text/css';'.svg'='image/svg+xml';'.png'='image/png';'.jpg'='image/jpeg';'.webmanifest'='application/manifest+json';'.mp4'='video/mp4'}; while ($listener.IsListening) { $ctx = $listener.GetContext(); $p = $ctx.Request.Url.AbsolutePath.TrimStart('/'); if ([string]::IsNullOrEmpty($p)) { $p = 'index.html' }; $f = Join-Path $root $p; if (!(Test-Path $f -PathType Leaf)) { $f = Join-Path $root 'index.html' }; $ext = [System.IO.Path]::GetExtension($f).ToLower(); $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }; $b = [System.IO.File]::ReadAllBytes($f); $ctx.Response.ContentLength64 = $b.Length; $ctx.Response.OutputStream.Write($b, 0, $b.Length); $ctx.Response.OutputStream.Close() }"
`;

const START_MAC_COMMAND = `#!/bin/bash
cd "$(dirname "$0")"
PORT=8765
echo "====================================================="
echo "  DeliScan Studio (Deli GK222 English Edition)"
echo "  Starting local offline server on http://localhost:$PORT"
echo "  Keep this window open while scanning."
echo "====================================================="
(sleep 1 && open "http://localhost:$PORT") &
if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server $PORT --directory "./app" --bind 127.0.0.1
elif command -v python >/dev/null 2>&1; then
  cd "./app" && python -m SimpleHTTPServer $PORT
else
  echo "Python 3 not found. Please open in Chrome via https://www.docscanner.labbwork.com/"
  read -p "Press Enter to exit..."
fi
`;

const README_TXT = `DeliScan Studio — Portable Offline Bundle (Windows & macOS)
===========================================================

HOW TO RUN OFFLINE:
1. Unzip this entire folder anywhere on your computer (e.g., Desktop or Documents).
2. Plug in your Deli GK222 USB scanner (no Chinese drivers needed).
3. Launch:
   - Windows: Double-click "Start-Windows.bat"
   - macOS:   Double-click "Start-Mac.command"
              (If macOS asks for permission the first time, right-click -> Open -> Open.)

WHY A LOCAL LAUNCHER?
Chrome and Edge require http://localhost (or HTTPS) to unlock USB Camera access
and automatic Category Subfolder saving. The launcher runs a tiny offline server
on your computer only — nothing ever leaves your PC.

RECOMMENDED BROWSER:
Google Chrome or Microsoft Edge (enables automatic Category subfolder saving).

ONLINE WEBSITE & 1-CLICK INSTALL:
https://www.docscanner.labbwork.com/
`;

zip.file('Start-Windows.bat', START_WINDOWS_BAT.replace(/\r?\n/g, '\r\n'));
zip.file('Start-Mac.command', START_MAC_COMMAND.replace(/\r?\n/g, '\n'), {
  unixPermissions: '755',
});
zip.file('README.txt', README_TXT.replace(/\r?\n/g, '\r\n'));

const buf = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
  platform: 'UNIX',
});

fs.mkdirSync(PUBLIC_DL_DIR, { recursive: true });
fs.mkdirSync(DIST_DL_DIR, { recursive: true });
fs.writeFileSync(path.join(PUBLIC_DL_DIR, ZIP_NAME), buf);
fs.writeFileSync(path.join(DIST_DL_DIR, ZIP_NAME), buf);

console.log(
  `Built ${ZIP_NAME}: ${(buf.byteLength / 1024).toFixed(1)} KB -> public/downloads/ & dist/downloads/`
);
