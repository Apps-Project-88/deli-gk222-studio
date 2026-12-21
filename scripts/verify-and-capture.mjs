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

const PORT = 4179;
const CDP_PORT = 9233;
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

  // 1. Capture Welcome Tour screenshot (first visit auto-opens tour!)
  const tourVisible = await cdp.eval(`document.body.innerText.includes('Step 1 of 7')`);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-tour.png'));

  // Close tour
  await cdp.eval(`
    const btn = document.querySelector('button[title="Skip Tour"]');
    if (btn) btn.click();
  `);
  await delay(500);

  // 2. Capture 2 invoice scans in Demo Mode so Batch Panel looks rich & real
  await cdp.eval(`
    const scanBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Scan Page'));
    if (scanBtn) scanBtn.click();
  `);
  await delay(900);
  await cdp.eval(`
    const scanBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Scan Page'));
    if (scanBtn) scanBtn.click();
  `);
  await delay(900);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-main.png'));

  // 3. Trigger Smart Right-Click Context Menu on the live camera stage
  await cdp.eval(`
    const stage = document.querySelector('[data-tour="stage"]');
    const r = stage.getBoundingClientRect();
    stage.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, clientX: r.left + 440, clientY: r.top + 260, button: 2
    }));
  `);
  await delay(350);
  const ctxOpen = await cdp.eval(`document.body.innerText.includes('Add New Category')`);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-rightclick.png'));

  // Test inline "+ Add New Category" in the right-click menu
  await cdp.eval(`
    const addBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Add New Category'));
    if (addBtn) addBtn.click();
  `);
  await delay(150);
  const inlineInputVisible = await cdp.eval(`Boolean(document.querySelector('input[placeholder="New category name..."]'))`);
  // Close menu via Escape
  await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  await delay(250);

  // 4. Switch to Petty Receipt · Ultra-Light compression & Demo Receipt, scan it, and measure KB size!
  await cdp.eval(`
    const selects = Array.from(document.querySelectorAll('select'));
    const sizeSel = selects.find(s => s.title.includes('Resolution'));
    if (sizeSel) {
      sizeSel.value = 'receipt';
      sizeSel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const receiptDemoBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Receipt');
    if (receiptDemoBtn) receiptDemoBtn.click();
  `);
  await delay(500);
  await cdp.eval(`
    const scanBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Scan Page'));
    if (scanBtn) scanBtn.click();
  `);
  await delay(900);
  const pageSizes = await cdp.eval(`
    Array.from(document.querySelectorAll('aside span')).map(s => s.innerText).filter(t => /\\d+ KB/.test(t))
  `);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-receipt.png'));

  // 5. Open Guide & Download Hub modal
  await cdp.eval(`
    const guideBtn = document.querySelector('[data-tour="watch-guide"]');
    if (guideBtn) guideBtn.click();
  `);
  await delay(350);
  await cdp.screenshot(path.join(OUT_DIR, 'screen-guide.png'));

  console.log(
    JSON.stringify(
      {
        ok: cdp.errors.length === 0,
        tourVisible,
        ctxOpen,
        inlineInputVisible,
        pageSizes,
        errors: cdp.errors,
        screenshots: fs.readdirSync(OUT_DIR),
      },
      null,
      2
    )
  );
  cdp.close();
} finally {
  chrome.kill();
  server.close();
}
