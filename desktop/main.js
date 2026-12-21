// Diorama engine as a desktop app (0.67), made with Electron.
// The engine runs as it does in a browser, from the app's own files. Nothing is sent to the internet.
// 0.95: a menu with Help (version, log folder), a log file, help when the view stops or hangs, and --smoke-test.
'use strict';
const { app, BrowserWindow, Menu, dialog, protocol, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {
  SCHEME, START_URL, readAppFile, allowedRequest, opensOutside, windowOptions, PAGE_MEMORY_MB,
  HOME_PAGE, wordsFor, menuSpec, makeLog, crashCounter, SMOKE_TIMEOUT_MS, smokeDir, SMOKE_PROBE, smokeVerdict,
} = require('./lib.js');

// In a built app the engine's files sit in resources/engine; while trying it out, they are the folder above this one.
const ROOT = app.isPackaged ? path.join(process.resourcesPath, 'engine') : path.join(__dirname, '..');
const VERSION = app.getVersion();

// --smoke-test[=folder]: open, wait for the engine, save a picture and a result, close (0.95, for the build check)
const SMOKE = smokeDir(process.argv);
const SMOKE_DIR = SMOKE ? path.resolve(SMOKE) : null;
if (SMOKE) {
  app.setPath('userData', path.join(SMOKE_DIR, 'profile')); // a fresh profile, never the person's own scenes
  // A build computer often has no graphics card: draw with Chrome's software WebGL there
  app.commandLine.appendSwitch('use-gl', 'angle');
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
}

app.commandLine.appendSwitch('js-flags', `--max-old-space-size=${PAGE_MEMORY_MB}`);

// The app's own address works like https: modules, fetch and saved settings (localStorage) all work.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);

// One window only: opening the app again brings the first window forward.
if (!SMOKE && !app.requestSingleInstanceLock()) app.quit();

const log = makeLog(SMOKE ? SMOKE_DIR : app.getPath('logs'));
log(`start ${VERSION} (Electron ${process.versions.electron}, Chrome ${process.versions.chrome}, ${process.platform} ${process.arch})${SMOKE ? ' smoke test' : ''}`);

let win = null;
let words = wordsFor('en');
const crashes = crashCounter();

process.on('uncaughtException', err => {
  log('main error', err);
  if (SMOKE) { finishSmoke({ ok: false, why: [`main error: ${err && err.message}`] }); return; }
  try { dialog.showErrorBox(words.errorTitle, `${words.errorBody}\n\n${err && err.message}`); } catch { /* nothing more to do */ }
});
process.on('unhandledRejection', err => log('main promise error', err instanceof Error ? err : String(err)));

// 0.95.1: the app's files are read straight from the disk. 0.95.0 fetched them through Chrome's network, where the
// request blocker below (keepOffline) refused them, so the window could not open its first page.
function serveFiles() {
  protocol.handle(SCHEME, async request => {
    try {
      const r = await readAppFile(ROOT, request.url);
      if (r.status !== 200) log('not found', request.url);
      return new Response(r.body, { status: r.status, headers: r.headers });
    } catch (e) {
      log('serving failed', request.url, e);
      return new Response('Error', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  });
}

function keepOffline() {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest((details, done) => done({ cancel: !allowedRequest(details.url) }));
  // The engine asks for no camera, microphone, place or notices.
  ses.setPermissionRequestHandler((_wc, _perm, done) => done(false));
  ses.setPermissionCheckHandler(() => false);
}

function makeMenu() {
  const actions = {
    about: () => dialog.showMessageBox(win, {
      type: 'info', title: words.aboutTitle, message: words.aboutTitle, buttons: [words.ok],
      detail: words.aboutBody(VERSION, process.versions),
    }),
    logs: () => shell.openPath(path.dirname(log.file)),
    home: () => shell.openExternal(HOME_PAGE),
  };
  const withClicks = items => items.map(it => {
    const out = { ...it };
    delete out.id;
    if (it.submenu) out.submenu = withClicks(it.submenu);
    if (it.id && actions[it.id]) out.click = () => actions[it.id]();
    return out;
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate(withClicks(menuSpec(words, VERSION))));
}

// When the page's process ends on its own (a crash, or out of memory), say so and offer to open it again.
async function onViewGone(details) {
  log('view gone', details);
  if (SMOKE) { finishSmoke({ ok: false, why: [`the view closed (${details.reason})`] }); return; }
  if (!win || details.reason === 'clean-exit') return;
  if (!crashes.add()) {
    await dialog.showMessageBox(win, { type: 'error', title: words.goneTitle, message: words.goneTitle, detail: words.goneAgain, buttons: [words.close] });
    app.quit();
    return;
  }
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning', title: words.goneTitle, message: words.goneTitle, detail: words.goneBody,
    buttons: [words.reopen, words.close], defaultId: 0, cancelId: 1, noLink: true,
  });
  if (response === 0 && win) win.webContents.reload();
  else app.quit();
}

// When the page stops answering, ask whether to wait or open it again. The question goes away by itself if it answers.
let slowAsk = null;
async function onUnresponsive() {
  log('view not responding');
  if (SMOKE || !win || slowAsk) return;
  slowAsk = new AbortController();
  try {
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', title: words.slowTitle, message: words.slowTitle, detail: words.slowBody,
      buttons: [words.wait, words.reopen], defaultId: 0, cancelId: 0, noLink: true, signal: slowAsk.signal,
    });
    if (response === 1 && win) {
      log('reopening the view after it stopped answering');
      win.webContents.forcefullyCrashRenderer();
      win.webContents.reload();
    }
  } catch { /* closed because the page answered again */ }
  slowAsk = null;
}

function makeWindow() {
  win = new BrowserWindow({ ...windowOptions(), icon: path.join(__dirname, 'build', 'icon.png') });
  win.once('ready-to-show', () => win.show());
  // Links to the web open in the computer's browser; the app itself never leaves its own files.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (opensOutside(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => {
    if (allowedRequest(url) && !url.startsWith('blob:') && !url.startsWith('data:')) return;
    ev.preventDefault();
    if (opensOutside(url)) shell.openExternal(url);
  });
  win.webContents.on('render-process-gone', (_e, details) => { onViewGone(details); });
  win.on('unresponsive', () => { onUnresponsive(); });
  win.on('responsive', () => { log('view answering again'); if (slowAsk) slowAsk.abort(); });
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMainFrame) => {
    log('load failed', code, desc, url);
    // 0.95.1: the check ends at once when the first page cannot open, instead of waiting out its time
    if (SMOKE && isMainFrame !== false && code !== -3) finishSmoke({ ok: false, why: [`the first page did not open (${code} ${desc})`], probe: null });
  });
  // Errors the page writes to its console go to the log too, so a problem can be told about afterwards
  win.webContents.on('console-message', (e, level, message, line, source) => {
    const lvl = e && e.level !== undefined ? e.level : level;
    if (lvl === 'error' || lvl === 3) log('page error', (e && e.message) || message, `${(e && e.sourceId) || source || ''}:${(e && e.lineNumber) || line || ''}`);
  });
  win.on('closed', () => { win = null; });
  win.loadURL(START_URL);
}

let smokeDone = false;
async function finishSmoke(result) {
  if (smokeDone) return;
  smokeDone = true;
  const out = { ...result, version: VERSION, electron: process.versions.electron, at: new Date().toISOString() };
  log('smoke test', out);
  try {
    fs.mkdirSync(SMOKE_DIR, { recursive: true });
    if (win && !win.isDestroyed()) fs.writeFileSync(path.join(SMOKE_DIR, 'smoke.png'), (await win.webContents.capturePage()).toPNG());
  } catch (e) { log('smoke picture failed', e); }
  try { fs.writeFileSync(path.join(SMOKE_DIR, 'smoke.json'), JSON.stringify(out, null, 2)); } catch (e) { log('smoke result failed', e); }
  app.exit(out.ok ? 0 : 1);
}

function runSmoke() {
  const started = Date.now();
  // a page that never loads leaves the probe waiting, so this ends the check whatever happens
  setTimeout(() => finishSmoke({ ...smokeVerdict(null, VERSION), probe: null, seconds: Math.round((Date.now() - started) / 1000) }), SMOKE_TIMEOUT_MS + 15000);
  const tick = async () => {
    if (smokeDone) return;
    let probe = null;
    try { probe = win && !win.isDestroyed() ? await win.webContents.executeJavaScript(SMOKE_PROBE, true) : null; } catch (e) { log('smoke probe', e); }
    if (probe) {
      await new Promise(r => setTimeout(r, 3000)); // let a few pictures be drawn before the one that is kept
      finishSmoke({ ...smokeVerdict(probe, VERSION), probe, seconds: Math.round((Date.now() - started) / 1000) });
      return;
    }
    if (Date.now() - started > SMOKE_TIMEOUT_MS) { finishSmoke({ ...smokeVerdict(null, VERSION), probe: null, seconds: Math.round(SMOKE_TIMEOUT_MS / 1000) }); return; }
    setTimeout(tick, 1000);
  };
  setTimeout(tick, 1000);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.on('child-process-gone', (_e, details) => log('helper process gone', details));

app.whenReady().then(() => {
  words = wordsFor(app.getLocale());
  serveFiles();
  keepOffline();
  makeMenu();
  makeWindow();
  if (SMOKE) runSmoke();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) makeWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
