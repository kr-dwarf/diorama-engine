// Diorama engine as a desktop app (0.67), made with Electron.
// The engine runs as it does in a browser, from the app's own files. Nothing is sent to the internet.
'use strict';
const { app, BrowserWindow, protocol, session, shell, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { SCHEME, START_URL, typeOf, fileFor, allowedRequest, opensOutside, windowOptions, PAGE_MEMORY_MB } = require('./lib.js');

// In a built app the engine's files sit in resources/engine; while trying it out, they are the folder above this one.
const ROOT = app.isPackaged ? path.join(process.resourcesPath, 'engine') : path.join(__dirname, '..');

app.commandLine.appendSwitch('js-flags', `--max-old-space-size=${PAGE_MEMORY_MB}`);

// The app's own address works like https: modules, fetch and saved settings (localStorage) all work.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);

// One window only: opening the app again brings the first window forward.
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

function serveFiles() {
  protocol.handle(SCHEME, async request => {
    const file = fileFor(ROOT, request.url);
    if (!file) return new Response('Not found', { status: 404 });
    try {
      const st = await fs.promises.stat(file);
      if (!st.isFile()) return new Response('Not found', { status: 404 });
    } catch { return new Response('Not found', { status: 404 }); }
    const res = await net.fetch(pathToFileURL(file).toString());
    return new Response(res.body, { status: 200, headers: { 'Content-Type': typeOf(file), 'Cache-Control': 'no-store' } });
  });
}

function keepOffline() {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest((details, done) => done({ cancel: !allowedRequest(details.url) }));
  // The engine asks for no camera, microphone, place or notices.
  ses.setPermissionRequestHandler((_wc, _perm, done) => done(false));
  ses.setPermissionCheckHandler(() => false);
}

function makeWindow() {
  win = new BrowserWindow(windowOptions());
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
  win.on('closed', () => { win = null; });
  win.loadURL(START_URL);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  serveFiles();
  keepOffline();
  makeWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) makeWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
