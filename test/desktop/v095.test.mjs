// 0.95: the Windows app. An icon, an installer and a portable app, a build on GitHub Actions that runs every test
// first and opens the built app once (--smoke-test), help when the view stops or hangs, a log file, and a Help menu
// with the version. Electron itself is not needed for these tests: they check the helpers, the settings and the files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { root } from '../headless.mjs';

const require = createRequire(import.meta.url);
const lib = require(join(root, 'desktop/lib.js'));
const read = f => readFileSync(join(root, f), 'utf8');
const pkg = JSON.parse(read('desktop/package.json'));
const { VERSION } = await import(pathToFileURL(join(root, 'engine/version.js')).href);
const release = await import(pathToFileURL(join(root, 'tools/release.mjs')).href);

test('the icon: a PNG for the window and an ICO with every size Windows asks for', () => {
  const png = readFileSync(join(root, 'desktop/build/icon.png'));
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.ok(png.readUInt32BE(16) >= 512 && png.readUInt32BE(20) >= 512, 'big enough for every size');
  const ico = readFileSync(join(root, 'desktop/build/icon.ico'));
  assert.equal(ico.readUInt16LE(2), 1, 'an icon file');
  const sizes = [];
  for (let i = 0; i < ico.readUInt16LE(4); i++) sizes.push(ico[6 + i * 16] || 256);
  for (const s of [16, 32, 48, 256]) assert.ok(sizes.includes(s), `${s} px`);
  assert.equal(pkg.build.win.icon, 'build/icon.ico');
  assert.ok(pkg.build.files.includes('build/icon.png'));
  assert.match(read('desktop/main.js'), /icon: path\.join\(__dirname, 'build', 'icon\.png'\)/);
  assert.ok(existsSync(join(root, 'tools/make-icon.py')), 'the icon can be drawn again');
});

test('the Windows build: an installer and a portable app, with the version in their names, and nothing for macOS or Linux', () => {
  const b = pkg.build;
  assert.deepEqual(b.win.target.map(t => [t.target, t.arch]), [['nsis', ['x64']], ['portable', ['x64']]]);
  assert.equal(b.mac, undefined);
  assert.equal(b.linux, undefined);
  assert.equal(b.nsis.artifactName, 'Diorama-Engine-Setup-${version}.${ext}');
  assert.equal(b.portable.artifactName, 'Diorama-Engine-${version}-portable.${ext}');
  assert.equal(b.nsis.oneClick, false);
  assert.equal(b.nsis.allowToChangeInstallationDirectory, true);
  assert.equal(b.nsis.createDesktopShortcut, true);
  assert.equal(b.nsis.createStartMenuShortcut, true);
  assert.equal(b.nsis.deleteAppDataOnUninstall, false, 'saved scenes stay when the app is removed');
  assert.deepEqual(b.nsis.installerLanguages, ['ko_KR', 'en_US']);
  assert.equal(b.nsis.multiLanguageInstaller, true);
  assert.equal(b.directories.buildResources, 'build');
  assert.equal(b.publish, null, 'the build itself publishes nothing');
  assert.match(pkg.scripts.dist, /--win --publish never/);
  assert.match(pkg.scripts.smoke, /--smoke-test/);
});

test('the lock file pins the same Electron and electron-builder as package.json', () => {
  const lock = JSON.parse(read('desktop/package-lock.json'));
  for (const [name, v] of Object.entries(pkg.devDependencies)) assert.equal(lock.packages[`node_modules/${name}`].version, v, name);
  assert.ok(read('.gitignore').includes('desktop/smoke/'));
});

test('--smoke-test: where the result goes, and what counts as the engine coming up', () => {
  assert.equal(lib.smokeDir(['app.exe']), null);
  assert.equal(lib.smokeDir(['app.exe', '--smoke-test']), 'smoke');
  assert.equal(lib.smokeDir(['app.exe', '--smoke-test=C:\\out']), 'C:\\out');
  assert.equal(lib.smokeDir(['app.exe', '--smoke-test=']), 'smoke');
  assert.doesNotThrow(() => new Function(`return ${lib.SMOKE_PROBE}`), 'the probe is one expression');
  assert.match(lib.SMOKE_PROBE, /window\.__ready/);
  assert.match(read('app/app.js'), /window\.__ready = true;/, 'the page says when it is ready');
  const good = { ready: true, version: '1.2.3', webgl: true, canvas: [800, 600], objects: 40 };
  assert.deepEqual(lib.smokeVerdict(good, '1.2.3'), { ok: true, why: [] });
  assert.equal(lib.smokeVerdict(null, '1.2.3').ok, false);
  assert.match(lib.smokeVerdict({ ...good, webgl: false }, '1.2.3').why.join(), /WebGL/);
  assert.match(lib.smokeVerdict({ ...good, canvas: [0, 0] }, '1.2.3').why.join(), /size/);
  assert.match(lib.smokeVerdict({ ...good, objects: 0 }, '1.2.3').why.join(), /empty/);
  assert.match(lib.smokeVerdict({ ...good, version: '1.2.2' }, '1.2.3').why.join(), /1\.2\.2/);
  assert.ok(lib.SMOKE_TIMEOUT_MS >= 60000);
  const main = read('desktop/main.js');
  for (const s of ["setPath('userData'", 'enable-unsafe-swiftshader', 'capturePage', 'smoke.json', 'app.exit(out.ok ? 0 : 1)', 'SMOKE_TIMEOUT_MS + 15000'])
    assert.ok(main.includes(s), s);
});

test('when the view stops: offer to open it again, but not after three times in a minute', () => {
  const c = lib.crashCounter();
  assert.equal(c.add(0), true);
  assert.equal(c.add(10000), true);
  assert.equal(c.add(20000), false, 'the third time within a minute');
  assert.equal(lib.crashCounter().add(0), true);
  const d = lib.crashCounter();
  d.add(0); d.add(10000);
  assert.equal(d.add(75000), true, 'the first two were more than a minute ago');
  const main = read('desktop/main.js');
  for (const s of ["'render-process-gone'", "'unresponsive'", "'responsive'", "'console-message'", "'did-fail-load'", "'child-process-gone'",
    "'uncaughtException'", 'webContents.reload()', 'forcefullyCrashRenderer', 'signal: slowAsk.signal'])
    assert.ok(main.includes(s), s);
});

test('the log: one line per event with the time, kept to about two files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'diorama-log-'));
  try {
    const log = lib.makeLog(dir, { maxBytes: 200, now: () => new Date('2026-12-21T00:00:00Z') });
    log('start', '0.95.0');
    log('page error', new Error('boom'));
    const text = readFileSync(log.file, 'utf8');
    assert.match(text, /^2026-12-21T00:00:00\.000Z start 0\.95\.0\n/);
    assert.match(text, /page error Error: boom/);
    for (let i = 0; i < 20; i++) log('x'.repeat(30));
    assert.ok(existsSync(join(dir, 'main.old.log')), 'the full file moved aside');
    assert.ok(readFileSync(log.file, 'utf8').length < 400);
    writeFileSync(join(dir, 'blocker'), '');
    assert.doesNotThrow(() => lib.makeLog(join(dir, 'blocker', 'no'))('never stops the app'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the menu bar shows View and Help, with the version, the log folder and the home page, in Korean or English', () => {
  assert.equal(lib.windowOptions().autoHideMenuBar, false);
  assert.deepEqual(Object.keys(lib.WORDS.ko).sort(), Object.keys(lib.WORDS.en).sort());
  assert.equal(lib.wordsFor('ko-KR'), lib.WORDS.ko);
  assert.equal(lib.wordsFor('en-US'), lib.WORDS.en);
  assert.equal(lib.wordsFor(''), lib.WORDS.en);
  for (const w of [lib.WORDS.ko, lib.WORDS.en]) {
    const [view, help] = lib.menuSpec(w, '0.95.0');
    assert.deepEqual(view.submenu.map(i => i.role), ['togglefullscreen', 'toggleDevTools'], 'no reload or zoom keys');
    assert.deepEqual(help.submenu.filter(i => i.id).map(i => i.id), ['about', 'logs', 'home']);
    assert.ok(help.submenu[0].label.includes('0.95.0'));
    assert.match(w.aboutBody('0.95.0', { electron: '45', chrome: '140', node: '22' }), /0\.95\.0[\s\S]*Electron 45/);
  }
  assert.equal(lib.opensOutside(lib.HOME_PAGE), true);
  assert.match(read('desktop/main.js'), /Menu\.setApplicationMenu/);
});

test('GitHub Actions: tests on every push; the Windows app only after the tests pass, and a release only as a draft', () => {
  const tests = read('.github/workflows/tests.yml');
  assert.match(tests, /branches: \[main\]/);
  assert.match(tests, /workflow_call:/);
  assert.match(tests, /run: npm test/);
  assert.match(tests, /node tools\/release\.mjs check/);
  const app = read('.github/workflows/windows-app.yml');
  assert.match(app, /tags: \['v\*'\]/);
  assert.match(app, /workflow_dispatch:/);
  assert.match(app, /^permissions:\n {2}contents: read$/m, 'read only, except the job that makes the draft');
  assert.match(app, /uses: \.\/\.github\/workflows\/tests\.yml/);
  assert.match(app, /build:\n {4}needs: test\n {4}runs-on: windows-latest/);
  assert.match(app, /npm ci/);
  assert.match(app, /--smoke-test=/);
  assert.match(app, /draft-release:\n {4}needs: build\n {4}if: github\.ref_type == 'tag'/);
  assert.match(app, /gh release create "\$TAG" [^\n]*--draft/);
  assert.equal((app.match(/contents: write/g) || []).length, 1);
  assert.ok(!/--publish always|publish: always/.test(app));
});

test('tools/release.mjs: every version agrees, the tag must match, and the notes come from the changelog', () => {
  assert.deepEqual(release.checkVersions(), []);
  assert.deepEqual(release.checkVersions(`v${VERSION}`), []);
  assert.match(release.checkVersions('v0.0.1').join(), /should be v/);
  const part = release.changelogPart(VERSION);
  assert.ok(part.startsWith(`## ${VERSION} `));
  assert.ok(!part.slice(3).includes('\n## '), 'only this version');
  assert.equal(release.changelogPart('9.9.9'), '');
  // 0.95.1: a fix release carries the earlier patches of its minor version too
  const notes = release.releaseNotes('0.95.1');
  assert.ok(notes.startsWith('## 0.95.1 ') && notes.includes('\n## 0.95.0 ') && !notes.includes('## 0.94.0'));
  assert.equal(release.releaseNotes('9.9.9'), '');
});

test('the README and the launchers send people to the Windows app; part check results stay out of git', () => {
  for (const f of ['README.md', 'README.ko.md']) assert.ok(read(f).includes('https://github.com/kr-dwarf/diorama-engine/releases'), f);
  assert.match(read('README.md'), /\*\*More info\*\*, then \*\*Run anyway\*\*/);
  assert.match(read('README.ko.md'), /\*\*추가 정보\*\*를 누르고 \*\*실행\*\*/);
  for (const f of ['start-windows.bat', 'desktop/start-desktop-windows.bat']) assert.match(read(f), /Releases page/, f);
  assert.match(read('.gitignore'), /^parts\/\*\/report\.json$/m);
  assert.match(read('package.json'), /"test": "node --test \\"test\/\*\*\/\*\.test\.mjs\\""/);
});

test('0.95 has a changelog entry, a roadmap line and Windows app checks in both try-it files', () => {
  assert.match(read('CHANGELOG.md'), /^## 0\.95\.0 — Windows app$/m);
  assert.match(read('README.md'), /^33\. \*\*0\.95, Windows app:\*\*/m);
  assert.match(read('README.ko.md'), /^33\. \*\*0\.95, Windows 앱:\*\*/m);
  assert.match(read('docs/try-it.md'), /^## Windows app \(0\.95\)$/m);
  assert.match(read('docs/try-it.ko.md'), /^## Windows 앱 \(0\.95\)$/m);
  assert.ok(!/So far: terrain/.test(read('README.md')) && !/지금까지: 지형/.test(read('README.ko.md')), 'the running history lives in the changelog');
});

test('0.95.1: the app reads its own files straight from the disk, not through the network it blocks', async () => {
  const at = p => `${lib.SCHEME}://${lib.HOST}${p}`;
  const index = await lib.readAppFile(root, at('/'));
  assert.equal(index.status, 200);
  assert.match(index.headers['Content-Type'], /^text\/html/);
  assert.equal(index.body.toString('utf8'), read('index.html'));
  assert.equal(index.headers['Content-Length'], String(index.body.length));
  const mod = await lib.readAppFile(root, at('/app/app.js'));
  assert.equal(mod.status, 200);
  assert.match(mod.headers['Content-Type'], /^text\/javascript/);
  const part = await lib.readAppFile(root, at('/parts/air-taxi%401/part.js'));
  assert.equal(part.status, 200);
  assert.equal((await lib.readAppFile(root, at('/scenes/demo.scene.json'))).headers['Content-Type'], 'application/json; charset=utf-8');
  for (const bad of ['/app', '/nope.js', '/../package.json', '/desktop/main.js', '/.git/config', '/test/desktop/v095.test.mjs'])
    assert.equal((await lib.readAppFile(root, at(bad))).status, 404, bad);
  assert.equal((await lib.readAppFile(root, 'https://example.com/index.html')).status, 404);
  const main = read('desktop/main.js');
  assert.ok(!main.includes('net.fetch'), 'no file is fetched through the network, where the blocker refuses it');
  assert.match(main, /await readAppFile\(ROOT, request\.url\)/);
  assert.match(main, /'serving failed'/);
  // the request blocker still refuses everything else
  assert.equal(lib.allowedRequest('file:///C:/Windows/win.ini'), false);
  assert.equal(lib.allowedRequest('https://example.com/'), false);
});

test('0.95.1: the build check ends at once when the first page cannot open', () => {
  const main = read('desktop/main.js');
  assert.match(main, /'did-fail-load', \(_e, code, desc, url, isMainFrame\)/);
  assert.match(main, /if \(SMOKE && isMainFrame !== false && code !== -3\) finishSmoke\(/);
});
