// Small helpers for the desktop app (0.67). Kept apart from main.js so they can be tested without Electron.
'use strict';
const path = require('node:path');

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
    autoHideMenuBar: true,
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

module.exports = { SCHEME, HOST, START_URL, APP_FILES, typeOf, fileFor, allowedRequest, opensOutside, windowOptions, PAGE_MEMORY_MB };
