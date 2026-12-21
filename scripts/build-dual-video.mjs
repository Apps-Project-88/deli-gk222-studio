import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const langArgIdx = process.argv.indexOf('--lang');
const lang = langArgIdx >= 0 ? process.argv[langArgIdx + 1] : 'en';
if (lang !== 'en' && lang !== 'bm') {
  console.error('Usage: node scripts/build-dual-video.mjs --lang <en|bm>');
  process.exit(1);
}

const manifestPath = path.resolve(`video/assets/vo-manifest-${lang}.json`);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const total = manifest.totalDuration;

// Ensure ambient-bed.mp3 is long enough for this video
const bedPath = path.resolve('video/assets/ambient-bed.mp3');
const bedLongPath = path.resolve(`video/assets/ambient-bed-${lang}.mp3`);
if (fs.existsSync(bedPath)) {
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-stream_loop',
      '-1',
      '-i',
      bedPath,
      '-t',
      String(Math.ceil(total + 2)),
      '-af',
      `afade=t=in:st=0:d=1.2,afade=t=out:st=${Math.max(1, total - 2).toFixed(2)}:d=2`,
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      bedLongPath,
    ],
    { stdio: 'ignore' }
  );
}

// Flatten all captions and clamp ends so NO two caption pills ever overlap
const allCaps = manifest.scenes.flatMap((sc) => sc.captions.map((c) => ({ ...c })));
for (let i = 0; i < allCaps.length; i++) {
  if (i < allCaps.length - 1) {
    const maxEnd = Math.max(allCaps[i].start + 0.35, allCaps[i + 1].start - 0.04);
    if (allCaps[i].end > maxEnd) allCaps[i].end = Number(maxEnd.toFixed(3));
  }
}

const escHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 1. Write video/compositions/captions.html
const capDivs = allCaps
  .map(
    (c, idx) =>
      `    <div id="cap-${idx}" class="cap-wrap"><span class="cap-pill">${escHtml(c.text)}</span></div>`
  )
  .join('\n');

const capTweens = allCaps
  .map((c, idx) => {
    const fadeOutStart = Math.max(c.start + 0.14, Number((c.end - 0.12).toFixed(3)));
    return `    tl.fromTo("#cap-${idx}", { opacity: 0, y: 10, visibility: "visible" }, { opacity: 1, y: 0, visibility: "visible", duration: 0.14, ease: "power2.out" }, ${c.start})
      .to("#cap-${idx}", { opacity: 0, y: -4, duration: 0.12, ease: "power2.in" }, ${fadeOutStart})
      .set("#cap-${idx}", { opacity: 0, visibility: "hidden" }, ${c.end});`;
  })
  .join('\n');

const captionsHtml = `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: visible;
    }
    .cap-wrap {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 42px;
      text-align: center;
      padding: 0 160px;
      opacity: 0;
      visibility: hidden;
    }
    .cap-pill {
      display: inline-block;
      background: rgba(18, 21, 26, 0.90);
      color: #FFFFFF;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 31px;
      font-weight: 600;
      line-height: 1.3;
      padding: 12px 26px;
      border-radius: 14px;
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.38);
      letter-spacing: -0.01em;
    }
  </style>
  <div id="root" data-composition-id="captions" data-width="1920" data-height="1080">
${capDivs}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${capTweens}
    window.__timelines["captions"] = tl;
  </script>
</template>
`;

fs.writeFileSync(path.resolve('video/compositions/captions.html'), captionsHtml, 'utf-8');

// 2. Write video/index.html synced to exact voiceover durations
const sceneDivs = manifest.scenes
  .map(
    (sc) => `      <div
        id="${sc.id}"
        class="clip"
        data-composition-id="${sc.id}"
        data-composition-src="compositions/${sc.id}.html"
        data-start="${sc.sceneStart}"
        data-duration="${sc.sceneDuration}"
        data-track-index="0"
        data-track-kind="graphics"
        data-width="1920"
        data-height="1080"
      ></div>`
  )
  .join('\n\n');

const voAudios = manifest.scenes
  .map(
    (sc, idx) => `      <audio
        id="vo-${idx + 1}"
        src="assets/${sc.file}"
        data-start="${sc.voStart}"
        data-duration="${sc.voDuration}"
        data-volume="1.0"
      ></audio>`
  )
  .join('\n');

const indexHtml = `<!DOCTYPE html>
<html lang="${lang === 'bm' ? 'ms' : 'en'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, initial-scale=1.0" />
    <title>DeliScan Studio — GK222 Explainer Video (${lang.toUpperCase()})</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1920px;
        height: 1080px;
        overflow: hidden;
        background: #F7F7F5;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #14171A;
      }
      #root {
        position: relative;
        width: 1920px;
        height: 1080px;
        overflow: hidden;
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${total}"
      data-width="1920"
      data-height="1080"
    >
${sceneDivs}

      <!-- Burned-in Subtitles Track -->
      <div
        id="captions"
        class="clip"
        data-composition-id="captions"
        data-composition-src="compositions/captions.html"
        data-start="0"
        data-duration="${total}"
        data-track-index="1"
        data-track-kind="captions"
        data-width="1920"
        data-height="1080"
        style="position:absolute;inset:0;z-index:50;pointer-events:none;"
      ></div>

      <!-- Ducked ambient bed + Neural Voiceover -->
      <audio
        id="bg-music"
        src="assets/ambient-bed-${lang}.mp3"
        data-start="0"
        data-duration="${total}"
        data-volume="0.14"
      ></audio>
${voAudios}
    </div>

    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;

fs.writeFileSync(path.resolve('video/index.html'), indexHtml, 'utf-8');

// 3. Write WebVTT sidecar
function fmtVtt(sec) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = (sec % 60).toFixed(3).padStart(6, '0');
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${s}`;
}
const vtt =
  'WEBVTT\n\n' +
  allCaps.map((c, i) => `${i + 1}\n${fmtVtt(c.start)} --> ${fmtVtt(c.end)}\n${c.text}\n`).join('\n');
fs.mkdirSync(path.resolve('public/media'), { recursive: true });
fs.writeFileSync(path.resolve(`public/media/explainer.${lang}.vtt`), vtt, 'utf-8');

console.log(
  JSON.stringify({
    ok: true,
    lang,
    totalDuration: total,
    captionCount: allCaps.length,
    vtt: `public/media/explainer.${lang}.vtt`,
  })
);
