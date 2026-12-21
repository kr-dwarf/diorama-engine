// 0.84: a stronger part contract, so a part made by any AI comes out close to the parts already here.
// sizeAs in meta; quality warnings after a pass; a fix line for every failure; six templates to copy; a style guide;
// a brief to paste into another AI; and the contract laid out as Start here, Must, Should, then the reference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const THREE = await imp('vendor/three.module.min.js');
const { staticCheck, metaCheck, runtimeCheck } = await imp('engine/validator/validate.js');
const { qualityCheck } = await imp('engine/validator/quality.js');
const { fixFor, withFixes } = await imp('engine/validator/hints.js');
const { partKind, sizeCheck, SIZE_AS } = await imp('engine/core/sizes.js');
const { createPalette } = await imp('engine/palette/palette.js');
const { makeRng, hashString } = await imp('engine/core/rng.js');
const { createI18n } = await imp('app/i18n.js');
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('t84:' + k)), cell: 1 });
const ids = q => q.warnings.map(w => w.id);

const TEMPLATES = ['template-house@1', 'template-car@1', 'template-person@1', 'template-tree@1', 'template-wall@1', 'template-boat@1'];

test('sizeAs and floors are checked in meta and pick the size chart row', () => {
  const base = { name: 'x', version: 1, footprint: [1, 2], maxHeight: 1 };
  assert.ok(metaCheck({ ...base, sizeAs: 'car' }).ok);
  assert.ok(!metaCheck({ ...base, sizeAs: 'spaceship' }).ok);
  assert.ok(!metaCheck({ ...base, floors: 2 }).ok, 'floors needs sizeAs building');
  assert.ok(metaCheck({ ...base, sizeAs: 'building', floors: 2 }).ok);
  assert.ok(!metaCheck({ ...base, sizeAs: 'building', floors: 0 }).ok);
  assert.ok(SIZE_AS.includes('building') && !SIZE_AS.includes('storey'));
  assert.deepEqual(partKind({ name: 'my-thing', sizeAs: 'car' }), { kind: 'car' });
  assert.deepEqual(partKind({ name: 'my-thing', sizeAs: 'building', floors: 3 }), { kind: 'storey', floors: 3 });
  assert.deepEqual(partKind({ name: 'my-thing', sizeAs: 'building', params: { floors: { type: 'number', min: 1, max: 4, default: 2 } } }), { kind: 'storey', floors: 2 });
  assert.deepEqual(partKind({ name: 'my-thing', sizeAs: 'building' }), { kind: 'storey', floors: 1 });
  // A known part by name is measured as before
  assert.deepEqual(partKind({ name: 'taxi' }), { kind: 'car' });
  assert.equal(sizeCheck({ name: 'my-thing', sizeAs: 'car' }, { len: 3, h: 0.6 }).ok, false);
});

for (const ref of TEMPLATES) {
  test(`template ${ref} passes every check with no warnings`, async () => {
    const file = resolve(root, 'templates', ref, 'part.js');
    const src = readFileSync(file, 'utf8');
    assert.ok(staticCheck(src).ok);
    const mod = await import(pathToFileURL(file).href);
    assert.ok(metaCheck(mod.meta).ok);
    assert.equal(`${mod.meta.name}@${mod.meta.version}`, ref);
    assert.ok(typeof mod.meta.sizeAs === 'string', 'says what it is');
    const r = runtimeCheck(THREE, mod, makeCtx);
    assert.ok(r.ok, JSON.stringify(r.checks.filter(c => !c.ok)));
    const q = qualityCheck(THREE, mod, makeCtx, { src });
    assert.deepEqual(q.warnings, []);
    assert.ok(/CHANGE/.test(src), 'marks what to change');
  });
}

test('the templates are listed, and are not released parts', () => {
  const list = read('templates/README.md');
  for (const ref of TEMPLATES) assert.ok(list.includes(ref), ref);
  assert.deepEqual(readdirSync(resolve(root, 'templates')).filter(n => n.includes('@')).sort(), [...TEMPLATES].sort());
  assert.ok(!existsSync(resolve(root, 'parts/template-house@1')));
  assert.ok(!read('parts/frozen.json').includes('template-'));
});

// Small parts made badly on purpose
const box = (h = 0.5, color = '#888888') => ({ THREE, mat }) => new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.4).translate(0, h / 2, 0), mat(color));
const part = (meta, build, extra = {}) => ({ meta: { version: 1, maxHeight: 4, ...meta }, build, ...extra });

test('quality warnings: one box, one color, no shadow, unknown kind, too small for its cells', () => {
  const q = qualityCheck(THREE, part({ name: 'blob', footprint: [2, 2] }, box()), makeCtx);
  for (const id of ['plain', 'oneColor', 'shadow', 'sizeAs', 'fill']) assert.ok(ids(q).includes(id), id);
  for (const w of q.warnings) assert.ok(w.fix && w.fix.length > 10, `${w.id} has a fix`);
});

test('quality warnings: wrong size for its kind', () => {
  const q = qualityCheck(THREE, part({ name: 'tall-car', footprint: [1, 2], sizeAs: 'car', kind: 'mover', speed: 2 }, box(1.5)), makeCtx);
  const w = q.warnings.find(x => x.id === 'size' && /height/.test(x.detail));
  assert.ok(w, JSON.stringify(q.warnings));
  assert.match(w.fix, /0\.54 and 0\.68/);
});

test('quality warnings: a home that stays dark at night, then one that lights up', () => {
  const dark = part({ name: 'dark-home', footprint: [1, 1], does: ['home'] }, box());
  assert.ok(ids(qualityCheck(THREE, dark, makeCtx)).includes('night'));
  const deaf = part({ name: 'deaf-home', footprint: [1, 1], does: ['home'], listens: ['dayPhase'] }, box(), { react() {} });
  assert.ok(ids(qualityCheck(THREE, deaf, makeCtx)).includes('night'));
  const lit = part({ name: 'lit-home', footprint: [1, 1], does: ['home'], listens: ['dayPhase'] }, ctx => {
    const m = box()(ctx);
    m.userData = { dark: ctx.mat('glass'), lit: ctx.mat('glassLit') };
    return m;
  }, { react(obj, s) { if (s.dayPhase) obj.material = s.dayPhase === 'night' ? obj.userData.lit : obj.userData.dark; } });
  assert.ok(!ids(qualityCheck(THREE, lit, makeCtx)).includes('night'));
});

test('quality warnings: a param that changes nothing, unless the code uses it', () => {
  const p = part({ name: 'idle-param', footprint: [1, 1], params: { tone: { type: 'number', min: 0, max: 3, default: 0 } } }, box());
  assert.ok(ids(qualityCheck(THREE, p, makeCtx)).includes('param'));
  assert.ok(!ids(qualityCheck(THREE, p, makeCtx, { src: 'export function tick(o, dt) { o.userData.tone; }' })).includes('param'));
});

test('a failed build names every problem, each side and how far, and a fix line', () => {
  const wide = part({ name: 'wide', footprint: [1, 1], maxHeight: 0.3 }, ({ THREE, mat }) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.4).translate(0, 0.25, 0), mat('wall')));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(0, 1, 0), mat('wall')));
    return g;
  });
  const r = runtimeCheck(THREE, wide, makeCtx);
  const c = r.checks.find(x => x.id === 'sandbox');
  assert.ok(c && !c.ok);
  assert.match(c.detail, /\+x by 0\.20/);
  assert.match(c.detail, /-x by 0\.20/);
  assert.match(c.detail, /height 1\.10 > 0\.3/);
  assert.match(c.detail, /floating piece/);
  assert.match(c.detail, /0\.40 above what is under it/);
  withFixes(r.checks);
  assert.ok(c.fix && /±width\/2/.test(c.fix));
  assert.equal(fixFor({ id: 'budget', ok: false }).length > 10, true);
  assert.equal(fixFor({ id: 'budget', ok: true }), '');
  assert.match(fixFor({ id: 'sandbox', ok: false, detail: 'default: 1 floating piece(s) ...' }), /gap/);
});

test('the checker CLI and the page show the fix lines and the warnings', () => {
  const cli = read('tools/check-part.mjs');
  assert.ok(cli.includes('qualityCheck(THREE, mod, makeCtx, { src })') && cli.includes('fix: ${c.fix}') && cli.includes('PASS with'));
  for (const f of ['app/app.js', 'app/parts-ui.js']) assert.ok(read(f).includes("fixFor(c)"), f);
  for (const lang of ['en', 'ko']) assert.notEqual(createI18n(lang).t('report.fix'), 'report.fix');
});

test('the contract starts with Start here, Must and Should, in both languages', () => {
  const en = read('docs/part-contract.md'), ko = read('docs/part-contract.ko.md');
  assert.ok(en.startsWith('# Part contract (engine 0.84'));
  assert.ok(ko.startsWith('# 부품 계약 (engine 0.84'));
  const order = (s, hs) => hs.map(h => s.indexOf(h)).every((v, i, a) => v > 0 && (i === 0 || v > a[i - 1]));
  assert.ok(order(en, ['## Start here', '## Must', '## Should', '## Exports', '## meta', '## Checks']));
  assert.ok(order(ko, ['## 여기서 시작', '## 꼭 지킬 것', '## 있으면 좋은 것', '## 내보내는 것', '## meta', '## 검사 (']));
  for (const s of [en, ko]) for (const w of ['sizeAs', 'templates/README.md', 'size-chart', 'joinsDiagonal', 'emergency', 'portal', 'manifests.json']) assert.ok(s.includes(w), w);
  for (const w of ['part-style.md', 'ai-brief.md']) assert.ok(en.includes(w), w);
  for (const w of ['part-style.ko.md', 'ai-brief.ko.md']) assert.ok(ko.includes(w), w);
});

test('the style guide and the AI brief, in both languages', () => {
  for (const f of ['docs/part-style.md', 'docs/part-style.ko.md']) {
    const s = read(f);
    for (const w of ['glassLit', 'castShadow', 'sizeAs', 'house-basic@2']) assert.ok(s.includes(w), `${f} ${w}`);
  }
  for (const f of ['docs/ai-brief.md', 'docs/ai-brief.ko.md']) {
    const s = read(f);
    for (const w of ['export const meta', 'ctx.rng()', 'Math.random()', 'glassLit', 'sizeAs', "my-", 'check-part.mjs', 'frames', 'constructor', 'pose(obj, s)']) assert.ok(s.includes(w), `${f} ${w}`);
  }
});

test('the request the page copies is the AI brief, in both languages', () => {
  for (const [brief, req, tail] of [['docs/ai-brief.md', 'prompts/part-request.md', '\nPart to make:'], ['docs/ai-brief.ko.md', 'prompts/part-request.ko.md', '\n만들 부품:']]) {
    const b = read(brief).split('\n---\n')[1].trim();
    const r = read(req).split('\n---\n')[1];
    assert.ok(r.includes(tail), req);
    assert.equal(r.split(tail)[0].trim(), b, `${req} matches ${brief}`);
  }
});
