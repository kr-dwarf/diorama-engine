// 0.51: adding parts stays safe as packs grow. One test looks over every pack and set at once (names in both
// languages, a Korean counting word, released and unchanged files, nothing cut or left out by a limit);
// a load the network spoiled is tried again; a released part is checked lightly; pictures let their shapes go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const { normalizePack, packWarnings, indexWarnings, clip, PACK_LIMITS } = await imp('engine/core/pack.js');
const { normalizeSet } = await imp('engine/core/set.js');
const { loadPart, runtimeCheck } = await imp('engine/validator/validate.js');
const json = p => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const frozen = json('parts/frozen.json').parts;
const i18n = readFileSync(resolve(root, 'app/i18n.js'), 'utf8');
const sha = p => createHash('sha256').update(readFileSync(p, 'utf8').replace(/\r\n?/g, '\n')).digest('hex');
const packIdx = json('packs/index.json').packs, setIdx = json('sets/index.json').sets;

test('every pack: within its limits, released parts only, each named in both languages with a counting word', () => {
  assert.deepEqual(indexWarnings(packIdx, PACK_LIMITS.packs, 'packs'), [], 'packs/index.json is within its limit');
  for (const n of packIdx) {
    const raw = json(`packs/${n}/pack.json`);
    assert.deepEqual(packWarnings(raw), [], `${n}: nothing is cut or left out`);
    const p = normalizePack(raw);
    assert.equal(p.parts.length, raw.parts.length, `${n}: every part is kept`);
    for (const { ref } of p.parts) {
      assert.ok(frozen[ref], `${n}: ${ref} is released (parts/frozen.json)`);
      assert.equal(sha(resolve(root, `parts/${ref}/part.js`)), frozen[ref], `${n}: ${ref} is unchanged since release`);
      assert.equal(json(`parts/${ref}/manifest.json`).sha256, frozen[ref], `${n}: ${ref} manifest matches`);
      assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${n}: ${ref} has an English and a Korean name in the app`);
      assert.ok(i18n.includes(`'${ref}': '`), `${n}: ${ref} has a Korean counting word`);
    }
  }
});

test('every set: within the limit, and made only of released parts', () => {
  assert.deepEqual(indexWarnings(setIdx, PACK_LIMITS.sets, 'sets'), [], 'sets/index.json is within its limit');
  for (const n of setIdx) {
    const s = normalizeSet(json(`sets/${n}/set.json`));
    for (const it of s.items) assert.ok(frozen[it.ref], `set ${n}: ${it.ref} is released`);
  }
});

test('limits: long text is cut at a sentence end, and the cut is reported', () => {
  const s = 'One two three. Four five six. Seven eight nine.';
  assert.equal(clip(s, 100), s);
  assert.equal(clip(s, 35), 'One two three. Four five six.');
  const raw = json('packs/today/pack.json');
  const big = { ...raw, about: { en: 'A town. '.repeat(100), ko: raw.about.ko }, style: 'x'.repeat(PACK_LIMITS.style + 5), parts: Array.from({ length: PACK_LIMITS.parts + 6 }, (_, i) => ({ ref: `p${i}@1` })) };
  const w = packWarnings(big);
  assert.ok(w.some(t => t.startsWith(`${PACK_LIMITS.parts + 6} parts; only the first ${PACK_LIMITS.parts}`)));
  assert.ok(w.some(t => /^about\.en is 800 characters/.test(t)));
  assert.ok(w.some(t => /^style is/.test(t)));
  const p = normalizePack(big);
  assert.equal(p.parts.length, PACK_LIMITS.parts);
  assert.ok(p.about.en.endsWith('.') && p.about.en.length <= PACK_LIMITS.about);
  assert.deepEqual(indexWarnings(Array(20).fill('a'), 16, 'packs'), ['20 packs; only the first 16 are loaded']);
});

test('a part the network could not read is tried again; a missing file is not', async () => {
  const THREE = await import('three');
  const makeCtx = () => ({ THREE, palette: null, mat: () => new THREE.MeshStandardMaterial(), rng: Math.random, cell: 1 });
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new TypeError('network down'); };
    let r = await loadPart(THREE, 'bench@1', pathToFileURL(resolve(root, 'parts/bench@1/part.js')).href, makeCtx);
    assert.equal(r.ok, false); assert.equal(r.report.retry, true);
    globalThis.fetch = async () => ({ ok: false, status: 503, text: async () => '' });
    r = await loadPart(THREE, 'bench@1', 'x', makeCtx);
    assert.equal(r.report.retry, true);
    globalThis.fetch = async () => ({ ok: false, status: 404, text: async () => '' });
    r = await loadPart(THREE, 'bench@1', 'x', makeCtx);
    assert.ok(!r.report.retry);
  } finally { globalThis.fetch = real; }

  // In the engine: the first read fails, the next place reads the file again and works
  const e = makeEngine();
  await e.loadScene({ format: 'diorama-scene', version: '0.7', seed: 1, ground: { width: 12, depth: 12, tiles: [], roads: [] }, parts: [], movers: [] });
  let fail = true;
  globalThis.fetch = async url => { if (fail && String(url).includes('beehives@1/part.js')) throw new TypeError('network down'); return real(url); };
  try {
    assert.equal(await e.partMeta('beehives@1'), null, 'the first try fails');
    fail = false;
    const m = await e.partMeta('beehives@1');
    assert.equal(m && m.name, 'beehives', 'the next try reads the file again');
    assert.equal((await e.place('beehives@1', { gx: 3, gz: 3 }, {})).ok, true);
  } finally { globalThis.fetch = real; }
});

test('a released part matching its manifest is checked with one build; a changed or new part gets all nine', async () => {
  const THREE = await import('three');
  const { createPalette } = await imp('engine/palette/palette.js');
  const pal = createPalette(THREE);
  const makeCtx = () => ({ THREE, palette: pal, mat: pal.mat, rng: Math.random, cell: 1 });
  let builds = 0;
  const count = mod => ({ ...mod, build: (c, p) => { builds++; return mod.build(c, p); } });
  const mod = await imp('parts/taxi@1/part.js');
  builds = 0; runtimeCheck(THREE, count(mod), makeCtx, { light: true }); assert.equal(builds, 1);
  builds = 0; runtimeCheck(THREE, count(mod), makeCtx); assert.equal(builds, 9);
  const r = await loadPart(THREE, 'taxi@1', pathToFileURL(resolve(root, 'parts/taxi@1/part.js')).href, makeCtx);
  assert.equal(r.ok, true);
  assert.match(r.report.checks.find(c => c.id === 'builds').detail, /one build with the defaults/);
  // a copy whose file no longer matches its manifest is refused before any build
  const dir = mkdtempSync(join(tmpdir(), 'v051-'));
  cpSync(resolve(root, 'parts/taxi@1'), join(dir, 'taxi@1'), { recursive: true });
  writeFileSync(join(dir, 'taxi@1/part.js'), readFileSync(join(dir, 'taxi@1/part.js'), 'utf8') + '\n// changed\n');
  const c = await loadPart(THREE, 'taxi@1', pathToFileURL(join(dir, 'taxi@1/part.js')).href, makeCtx);
  assert.equal(c.ok, false);
});

test('picker pictures let their shapes go once drawn', () => {
  const src = readFileSync(resolve(root, 'app/thumbs.js'), 'utf8');
  assert.match(src, /toDataURL[\s\S]*geometry\.dispose\(\)/);
});

test('packs and sets are read all at once, in their index order', () => {
  const src = readFileSync(resolve(root, 'app/parts-ui.js'), 'utf8');
  assert.match(src, /Promise\.all\(\(idx\.packs/);
  assert.match(src, /Promise\.all\(\(idx\.sets/);
  assert.doesNotMatch(src, /slice\(0, 16\)|slice\(0, 32\)/);
});
