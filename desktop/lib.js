// Small helpers for the desktop app (0.67). Kept apart from main.js so they can be tested without Electron.
'use strict';
const path = require('node:path');
const fs = require('node:fs');

// The app's own address. Every file of the engine is served from here, so modules, fetch and saved
// settings work as on a web host, and nothing reaches the network.
const SCHEME = 'diorama';
const HOST = 'app';
const START_URL = `${SCHEME}://${HOST}/index.html`;

// What the engine needs to run, as folders and files next to index.html (tests check this list).
const APP_FILES = ['index.html', 'app', 'engine', 'parts', 'packs', 'sets', 'scenes', 'bundles', 'vendor', 'prompts', 'LICENSE'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
};
const typeOf = file => TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';

// The file an address asks for, or null when it is not one of the app's own files.
// Only the app's host, only a path inside root, no dot-files, and '/' means index.html.
function fileFor(root, address) {
  let u;
  try { u = new URL(address); } catch { return null; }
  if (u.protocol !== `${SCHEME}:` || u.host !== HOST) return null;
  let rel;
  try { rel = decodeURIComponent(u.pathname); } catch { return null; }
  if (rel.includes('\0') || rel.includes('\\')) return null;
  if (rel === '' || rel === '/') rel = '/index.html';
  const parts = rel.split('/').filter(Boolean);
  if (!parts.length || parts.some(p => p === '..' || p === '.' || p.startsWith('.'))) return null;
  if (!APP_FILES.includes(parts[0])) return null;
  const full = path.resolve(root, ...parts);
  const base = path.resolve(root);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  return full;
}

// 0.95.1: the answer to a request for one of the app's own files, read straight from the disk: { status, headers, body }.
// It never goes through Chrome's network (the request blocker in main.js would stop that, as it did in 0.95.0).
async function readAppFile(root, address) {
  const file = fileFor(root, address);
  const missing = { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'Not found' };
  if (!file) return missing;
  try {
    const st = await fs.promises.stat(file);
    if (!st.isFile()) return missing;
    const body = await fs.promises.readFile(file);
    return { status: 200, headers: { 'Content-Type': typeOf(file), 'Content-Length': String(body.length), 'Cache-Control': 'no-store' }, body };
  } catch { return missing; }
}

// Requests the app may make: its own files, and data it makes itself (pictures, videos, saved parts).
// Everything else, the web included, is refused, so the app works the same with no internet.
function allowedRequest(address) {
  let u;
  try { u = new URL(address); } catch { return false; }
  if (u.protocol === 'blob:' || u.protocol === 'data:' || u.protocol === 'devtools:') return true;
  return u.protocol === `${SCHEME}:` && u.host === HOST;
}

// A link to a web page opens in the computer's own browser, never inside the app.
function opensOutside(address) {
  try { const u = new URL(address); return u.protocol === 'https:'; } catch { return false; }
}

// The main window. The page gets no Node.js and runs in a sandbox, like a page in a browser.
function windowOptions() {
  return {
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#1d2026',
    show: false,
    autoHideMenuBar: false, // 0.95: the menu bar shows, so Help and the version can be found
    title: 'Diorama engine',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  };
}

// Memory for the page's JavaScript, in MB. Big land (2000 x 2000) uses about 700 MB, so a computer gets more room
// than a browser tab usually gives.
const PAGE_MEMORY_MB = 4096;

// 0.95: the app's home page, for the Help menu
const HOME_PAGE = 'https://github.com/kr-dwarf/diorama-engine';

// 0.95: words the app itself shows (the page has its own). Korean on a Korean computer, English elsewhere.
const WORDS = {
  ko: {
    view: '보기', fullscreen: '전체 화면', devtools: '개발자 도구',
    help: '도움말', about: v => `디오라마 엔진 ${v} 정보`, logs: '기록 폴더 열기', home: 'GitHub 페이지',
    aboutTitle: '디오라마 엔진', aboutBody: (v, e) => `버전 ${v}\n\nElectron ${e.electron}, Chrome ${e.chrome}, Node.js ${e.node}\nMIT 라이선스`,
    ok: '확인',
    goneTitle: '화면이 멈췄어요', goneBody: '엔진 화면이 갑자기 닫혔어요. 저장해 둔 장면은 그대로 있어요. 다시 열까요?',
    goneAgain: '엔진 화면이 짧은 사이에 여러 번 닫혔어요. 앱을 닫고 다시 켜 주세요. 무엇이 있었는지는 도움말 > 기록 폴더 열기에 남아 있어요.',
    reopen: '다시 열기', close: '앱 닫기',
    slowTitle: '응답이 없어요', slowBody: '엔진 화면이 응답하지 않아요. 큰 장면이면 조금 더 기다리면 돌아올 수 있어요.',
    wait: '기다리기',
    errorTitle: '오류', errorBody: '앱에 오류가 생겼어요. 무엇이 있었는지는 도움말 > 기록 폴더 열기에 남아 있어요.',
  },
  en: {
    view: 'View', fullscreen: 'Full screen', devtools: 'Developer tools',
    help: 'Help', about: v => `About Diorama Engine ${v}`, logs: 'Open log folder', home: 'GitHub page',
    aboutTitle: 'Diorama Engine', aboutBody: (v, e) => `Version ${v}\n\nElectron ${e.electron}, Chrome ${e.chrome}, Node.js ${e.node}\nMIT license`,
    ok: 'OK',
    goneTitle: 'The view stopped', goneBody: 'The engine view closed suddenly. Your saved scene is still there. Open it again?',
    goneAgain: 'The engine view closed several times in a short while. Please close the app and start it again. What happened is in Help > Open log folder.',
    reopen: 'Open again', close: 'Close the app',
    slowTitle: 'Not responding', slowBody: 'The engine view is not responding. With a big scene it may come back if you wait a little.',
    wait: 'Wait',
    errorTitle: 'Error', errorBody: 'Something went wrong in the app. What happened is in Help > Open log folder.',
  },
};
const wordsFor = locale => (String(locale || '').toLowerCase().startsWith('ko') ? WORDS.ko : WORDS.en);

// 0.95: the menu bar. Only full screen and developer tools under View (no reload or zoom keys that could take a key
// the page uses), and Help with the version, the log folder and the home page. main.js gives each id its action.
function menuSpec(w, version) {
  return [
    { label: w.view, submenu: [{ role: 'togglefullscreen', label: w.fullscreen }, { role: 'toggleDevTools', label: w.devtools }] },
    { label: w.help, submenu: [{ id: 'about', label: w.about(version) }, { type: 'separator' }, { id: 'logs', label: w.logs }, { id: 'home', label: w.home }] },
  ];
}

// 0.95: a small log file in the app's log folder. Each line starts with the time. When the file passes maxBytes it
// becomes main.old.log and a new one starts, so the folder never holds more than about two files of that size.
// A log that cannot be written never stops the app.
function makeLog(dir, { maxBytes = 1024 * 1024, now = () => new Date() } = {}) {
  const file = path.join(dir, 'main.log');
  const old = path.join(dir, 'main.old.log');
  let lines = 0;
  function log(...words) {
    try {
      if (lines > 2000) return; // one run never fills the disk, even when the page writes an error every frame
      lines++;
      fs.mkdirSync(dir, { recursive: true });
      try { if (fs.statSync(file).size > maxBytes) fs.renameSync(file, old); } catch { /* no file yet */ }
      const text = words.map(x => (x instanceof Error ? (x.stack || x.message) : typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
      fs.appendFileSync(file, `${now().toISOString()} ${text.replace(/\r?\n/g, '\n    ')}\n`);
    } catch { /* never stop the app over its log */ }
  }
  log.file = file;
  return log;
}

// 0.95: when the page's process ends on its own, the app offers to open it again, unless it already ended three
// times within a minute: then something is badly wrong and opening it again would only loop.
function crashCounter({ limit = 3, withinMs = 60000 } = {}) {
  const times = [];
  return {
    add(at = Date.now()) {
      times.push(at);
      while (times.length && at - times[0] > withinMs) times.shift();
      return times.length < limit; // true: offer to open it again
    },
    get count() { return times.length; },
  };
}

// 0.95: the check after a build (--smoke-test). The built app opens on its own, waits for the page to say it is ready
// (window.__ready, set at the end of app/app.js), takes a picture and closes: 0 when the engine came up, 1 when not.
const SMOKE_TIMEOUT_MS = 180000;
function smokeDir(argv) {
  for (const a of argv || []) {
    if (a === '--smoke-test') return 'smoke';
    if (typeof a === 'string' && a.startsWith('--smoke-test=')) return a.slice('--smoke-test='.length) || 'smoke';
  }
  return null;
}
// Runs in the page; returns null until the page is ready.
const SMOKE_PROBE = `(() => {
  if (!window.__ready || !window.__engine) return null;
  const e = window.__engine, gl = e.renderer && e.renderer.getContext && e.renderer.getContext();
  const c = document.getElementById('view');
  return {
    ready: true,
    version: e.version,
    webgl: !!gl && !(gl.isContextLost && gl.isContextLost()),
    canvas: c ? [c.width, c.height] : null,
    objects: e.scene && e.scene.children ? e.scene.children.length : 0,
    title: document.title,
  };
})()`;
// What counts as up: the page said it is ready, WebGL works, the picture has a size, the scene holds something, and
// the engine's version is the app's.
function smokeVerdict(probe, version) {
  const why = [];
  if (!probe || !probe.ready) why.push('the page never said it was ready');
  else {
    if (!probe.webgl) why.push('no WebGL');
    if (!probe.canvas || !(probe.canvas[0] > 0 && probe.canvas[1] > 0)) why.push('the view has no size');
    if (!(probe.objects > 0)) why.push('the scene is empty');
    if (version && probe.version !== version) why.push(`engine version ${probe.version} is not the app's ${version}`);
  }
  return { ok: why.length === 0, why };
}

module.exports = {
  SCHEME, HOST, START_URL, APP_FILES, typeOf, fileFor, readAppFile, allowedRequest, opensOutside, windowOptions, PAGE_MEMORY_MB,
  HOME_PAGE, WORDS, wordsFor, menuSpec, makeLog, crashCounter, SMOKE_TIMEOUT_MS, smokeDir, SMOKE_PROBE, smokeVerdict,
};
