import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('video/assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json',
  '.mp4': 'video/mp4',
  '.zip': 'application/zip',
};

function startStaticServer(port) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function findChrome() {
  const candidates = [
    path.join(
      process.env.USERPROFILE || '',
      '.cache/hyperframes/chrome/chrome-headless-shell/win64-158.0.8127.107/chrome-headless-shell-win64/chrome-headless-shell.exe'
    ),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No headless Chrome/Edge binary found.');
}

async function waitForCdp(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('CDP did not become ready.');
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    });
    return res?.result?.value;
  }
  async screenshot(outPath) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  }
  close() {
    this.ws.close();
  }
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

const PORT = 4182;
const CDP_PORT = 9236;
const server = await startStaticServer(PORT);
const chromePath = findChrome();
const chrome = spawn(
  chromePath,
  [
    `--remote-debugging-port=${CDP_PORT}`,
    '--headless=new',
    '--window-size=1920,1080',
    '--disable-gpu',
    '--no-sandbox',
    `http://127.0.0.1:${PORT}/?demo=1`,
  ],
  { stdio: 'ignore' }
);

try {
  const wsUrl = await waitForCdp(CDP_PORT);
  const cdp = new CdpClient(wsUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await delay(1400);

  // Dismiss Welcome Tour cleanly (click the X button inside the tour card)
  await cdp.eval(`
    const buttons = Array.from(document.querySelectorAll('button'));
    const xBtn = buttons.find(b => b.title === 'Skip Tour' || (b.querySelector('svg') && b.closest('.fixed')));
    if (xBtn) xBtn.click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  `);
  await delay(500);
  const stillTour = await cdp.eval(`document.body.innerText.includes('Step 1 of 7')`);
  if (stillTour) {
    // Fallback: click all small icon buttons in fixed overlays
    await cdp.eval(`
      Array.from(document.querySelectorAll('.fixed button')).forEach(b => {
        if (!b.innerText.includes('Next')) b.click();
      });
    `);
    await delay(400);
  }

  // Switch to Manual so we can capture 2 crisp scans deterministically
  await cdp.eval(`
    const manualBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Manual');
    if (manualBtn) manualBtn.click();
  `);
  await delay(250);

  // Scan 2 pages (Invoice + Receipt)
  await cdp.eval(`
    const scanBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Scan Page'));
    if (scanBtn) scanBtn.click();
  `);
  await delay(900);
  await cdp.eval(`
    const receiptDemoBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Receipt');
    if (receiptDemoBtn) receiptDemoBtn.click();
  `);
  await delay(450);
  await cdp.eval(`
    const scanBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Scan Page'));
    if (scanBtn) scanBtn.click();
  `);
  await delay(900);

  // Switch back to Invoice demo & Auto-Turn pill for clean hero main shot
  await cdp.eval(`
    const invBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Invoice');
    if (invBtn) invBtn.click();
    const autoBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Auto-Turn');
    if (autoBtn) autoBtn.click();
  `);
  await delay(500);

  // 1. Main Studio (labeled buttons, EN|BM, Auto-Straighten ON, modes, 2 pages in batch)
  await cdp.screenshot(path.join(OUT_DIR, 'screen-v2-main.png'));

  // 2. Right-Click Category Context Menu open
  await cdp.eval(`
    const stage = document.querySelector('[data-tour="stage"]');
    const r = stage.getBoundingClientRect();
    stage.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, clientX: r.left + 460, clientY: r.top + 250, button: 2
    }));
  `);
  await delay(350);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-v2-rightclick.png'));
  await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  await delay(250);

  // 3. Book Mode + Curve Fix + Light & Exposure popover open
  await cdp.eval(`
    const bookDemoBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Book');
    if (bookDemoBtn) bookDemoBtn.click();
    const bookModeBtn = Array.from(document.querySelectorAll('button')).filter(b => b.innerText.trim() === 'Book').pop();
    if (bookModeBtn) bookModeBtn.click();
  `);
  await delay(450);
  await cdp.eval(`
    const lightBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Light:'));
    if (lightBtn) lightBtn.click();
  `);
  await delay(350);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-v2-book-light.png'));
  // Close Light popover & return to Doc mode
  await cdp.eval(`
    const lightBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Light:'));
    if (lightBtn) lightBtn.click();
    const docModeBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Doc');
    if (docModeBtn) docModeBtn.click();
  `);
  await delay(300);

  // 4. Double-click full-screen Page Editor Modal
  await cdp.eval(`
    const thumb = document.querySelector('aside img');
    if (thumb) {
      thumb.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    }
  `);
  await delay(500);
  const editorOpen = await cdp.eval(`document.body.innerText.includes('Whiteout') || document.body.innerText.includes('Highlight') || document.body.innerText.includes('Save')`);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-v2-editor.png'));
  // Close editor
  await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  await delay(300);
  await cdp.eval(`
    const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Cancel' || b.innerText.trim() === 'Close');
    if (closeBtn) closeBtn.click();
  `);
  await delay(300);

  // 5. Timer Mode with Custom Seconds + 22-Sound Picker popover open
  await cdp.eval(`
    const timerBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Timer');
    if (timerBtn) timerBtn.click();
  `);
  await delay(250);
  await cdp.eval(`
    const soundBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Sound'));
    if (soundBtn) soundBtn.click();
  `);
  await delay(350);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-v2-sounds-timer.png'));

  console.log(JSON.stringify({ ok: cdp.errors.length === 0, editorOpen, errors: cdp.errors }, null, 2));
  cdp.close();
} finally {
  chrome.kill();
  server.close();
}
