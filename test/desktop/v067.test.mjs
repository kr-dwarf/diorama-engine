// 0.67: the desktop app (desktop/, made with Electron). Electron itself is not needed for these tests:
// they check the app's helpers, its settings and that every file the engine reads is packed into the app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { createRequire } from 'node:module';
import { root } from '../headless.mjs';

const require = createRequire(import.meta.url);
const lib = require(join(root, 'desktop/lib.js'));
const read = f => readFileSync(join(root, f), 'utf8');
const pkg = JSON.parse(read('desktop/package.json'));
const at = p => `${lib.SCHEME}://${lib.HOST}${p}`;

test('the app serves only its own files, from inside the engine folder', () => {
  assert.equal(lib.fileFor(root, at('/')), join(root, 'index.html'));
  assert.equal(lib.fileFor(root, at('/index.html')), join(root, 'index.html'));
  assert.equal(lib.fileFor(root, at('/app/app.js')), join(root, 'app/app.js'));
  assert.equal(lib.fileFor(root, at('/scenes/big-land.scene.json')), join(root, 'scenes/big-land.scene.json'));
  assert.equal(lib.fileFor(root, at('/parts/air-taxi%401/part.js')), join(root, 'parts/air-taxi@1/part.js'));
  for (const bad of ['/../package.json', '/%2e%2e/package.json', '/app/%2e%2e/%2e%2e/etc/passwd', '/app/..%2f..%2fx',
    '/.git/config', '/app/.hidden', '/test/desktop/v067.test.mjs', '/tools/serve.py', '/node_modules/x', '/desktop/main.js',
    '/app%5capp.js', '/app/%00.js', '/%E0%A4%A']) {
    assert.equal(lib.fileFor(root, at(bad)), null, bad);
  }
  assert.equal(lib.fileFor(root, 'https://app/index.html'), null);
  assert.equal(lib.fileFor(root, `${lib.SCHEME}://other/index.html`), null);
  assert.equal(lib.fileFor(root, 'not a url'), null);
});

test('the app reaches nothing on the network, and web links open in the computer browser', () => {
  for (const ok of [at('/index.html'), 'blob:diorama://app/1234', 'data:image/png;base64,AAAA', 'devtools://devtools/x'])
    assert.equal(lib.allowedRequest(ok), true, ok);
  for (const no of ['https://example.com/', 'http://localhost:8765/', 'http://127.0.0.1/', 'file:///etc/passwd',
    `${lib.SCHEME}://other/x`, 'ws://example.com/', 'nonsense'])
    assert.equal(lib.allowedRequest(no), false, no);
  assert.equal(lib.opensOutside('https://github.com/'), true);
  for (const no of ['http://example.com/', 'file:///x', 'javascript:alert(1)', at('/')]) assert.equal(lib.opensOutside(no), false, no);
});

test('the window runs the page like a browser tab: no Node.js, sandboxed', () => {
  const w = lib.windowOptions().webPreferences;
  assert.equal(w.contextIsolation, true);
  assert.equal(w.nodeIntegration, false);
  assert.equal(w.sandbox, true);
  assert.equal(w.webSecurity, true);
  assert.equal(w.allowRunningInsecureContent, false);
  assert.equal('preload' in w, false, 'the page gets nothing from Node.js');
  const main = read('desktop/main.js');
  for (const s of ['protocol.handle(', 'onBeforeRequest', 'setWindowOpenHandler', "'will-navigate'", 'setPermissionRequestHandler',
    'requestSingleInstanceLock', 'max-old-space-size'])
    assert.ok(main.includes(s), s);
  assert.ok(lib.PAGE_MEMORY_MB >= 2048);
});

test('every file the engine reads is in the list the app serves and packs', () => {
  for (const f of lib.APP_FILES) assert.ok(existsSync(join(root, f)), f);
  // index.html's own files
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]);
  const im = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  refs.push(...Object.values(im).map(v => v.replace(/^\.\//, '')));
  // every module the app imports, followed through
  const seen = new Set(), todo = ['app/app.js'];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    const src = read(f);
    for (const m of src.matchAll(/(?:import|export)[^'"]*?from\s*'(\.{1,2}\/[^']+)'|import\(\s*'(\.{1,2}\/[^']+)'\s*\)/g)) {
      const to = relative(root, resolve(dirname(join(root, f)), m[1] || m[2])).split(sep).join('/');
      if (existsSync(join(root, to)) && statSync(join(root, to)).isFile()) todo.push(to);
      else assert.fail(`${f} imports ${m[1] || m[2]}, which is not there`);
    }
  }
  refs.push(...seen);
  // folders the app fetches from
  refs.push('scenes/x', 'prompts/video-script.md', 'prompts/part-request.md', 'packs/index.json', 'sets/index.json', 'parts/manifests.json');
  assert.ok(seen.size > 20, 'the app imports its modules');
  for (const r of refs) {
    const top = r.replace(/^\.\//, '').split('/')[0];
    assert.ok(lib.APP_FILES.includes(top), `${r} is outside the files the app serves`);
  }
});

test('the app package packs the same files, makes no release, and has the engine version', () => {
  assert.equal(pkg.version, JSON.parse(read('package.json')).version);
  assert.equal(pkg.main, 'main.js');
  assert.deepEqual(pkg.build.files.sort(), ['build/icon.png', 'lib.js', 'main.js', 'package.json']); // 0.95: the icon
  assert.equal(pkg.build.publish, null);
  assert.match(pkg.scripts.dist, /--publish never/);
  for (const v of Object.values(pkg.devDependencies)) assert.match(v, /^\d+\.\d+\.\d+$/, 'exact versions');
  const filter = pkg.build.extraResources[0].filter;
  assert.equal(pkg.build.extraResources[0].to, 'engine');
  for (const f of lib.APP_FILES) {
    const isDir = statSync(join(root, f)).isDirectory();
    assert.ok(filter.includes(isDir ? `${f}/**` : f), `${f} is packed`);
  }
  assert.ok(filter.includes('!**/report.json') && filter.includes('!**/.*'));
  assert.ok(read('.gitignore').includes('desktop/dist/'));
});

test('the files the app serves get the right type', () => {
  assert.match(lib.typeOf('a/b.js'), /^text\/javascript/);
  assert.match(lib.typeOf('a.JSON'), /^application\/json/);
  assert.match(lib.typeOf('index.html'), /^text\/html/);
  assert.match(lib.typeOf('x.css'), /^text\/css/);
  assert.equal(lib.typeOf('x.unknown'), 'application/octet-stream');
});
