// School (0.25): children walk to the nearest school in the morning, stay in until school is out, then go about
// like others. Also (0.25): a part file whose lines end in \r\n, as git on Windows makes, still passes its manifest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';
import * as THREE from '../../vendor/three.module.min.js';

const { metaCheck, loadPart, ACTIVITIES } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { sha256Hex } = await import(pathToFileURL(resolve(root, 'engine/core/hash.js')).href);
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { makeRng, hashString } = await import(pathToFileURL(resolve(root, 'engine/core/rng.js')).href);
const childMeta = (await import(pathToFileURL(resolve(root, 'parts/child@1/part.js')).href)).meta;

const flat = () => ({ engine: '0.8', seed: 9, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
async function town() {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('house-basic@2', { gx: 3, gz: 3 })).ok);
  assert.ok((await e.place('school@1', { gx: 14, gz: 14 })).ok);
  assert.ok((await e.place('child@1', { gx: 6.5, gz: 6.5 }, { top: 1 })).ok);
  assert.ok((await e.place('person-basic@1', { gx: 7.5, gz: 6.5 })).ok);
  assert.deepEqual(e.brokenList(), []);
  return e;
}
const kid = e => e.peopleState().find(p => p.child);
const grown = e => e.peopleState().find(p => !p.child);
const schoolId = e => e.serialize().parts.find(p => p.part === 'school@1').id;
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}

test('a child walks to school in the morning, stays in, and comes out in the afternoon', async () => {
  const e = await town();
  const sid = schoolId(e);
  assert.ok(e.placesState().some(pl => pl.id === sid && pl.does.includes('school')), 'the school is a place people can go');
  e.clock.set(7.6);
  let grownAtSchool = false;
  assert.ok(until(e, e => { if (grown(e).goal && grown(e).goal.act === 'school') grownAtSchool = true; const k = kid(e); return k.state === 'inside' && k.goal && k.goal.place === sid; }), 'the child gets to school');
  assert.equal(kid(e).visible, false);
  assert.equal(kid(e).part, 'child@1');
  e.clock.set(12);
  e.step(600);
  assert.equal(kid(e).goal.place, sid, 'still in class at noon');
  e.clock.set(16.4);
  assert.ok(until(e, e => kid(e).state !== 'inside' || kid(e).goal.place !== sid), 'out after school');
  let back = false;
  until(e, e => { const k = kid(e); if (k.goal && k.goal.act === 'school') back = true; return false; }, 60 * 30);
  assert.equal(back, false, 'does not go back to school the same afternoon');
  assert.equal(grownAtSchool, false, 'grown-ups do not go to school');
});

test('children are the same in two runs', async () => {
  const a = await town(), b = await town();
  for (const e of [a, b]) { e.clock.set(7.6); e.step(60 * 60); }
  assert.deepEqual(b.peopleState(), a.peopleState());
});

test('children carry no letters and take no bus', async () => {
  const e = await town();
  e.clock.set(16.5);
  until(e, e => { const k = kid(e); assert.notEqual(k.carry, 'letter'); assert.ok(!(k.goal && ['post', 'wait'].includes(k.goal.act))); return false; }, 60 * 120);
});

test('the part contract takes age and school', () => {
  assert.ok(ACTIVITIES.includes('school'));
  assert.ok(metaCheck(childMeta).ok);
  assert.ok(!metaCheck({ ...childMeta, age: 'teen' }).ok);
  assert.ok(!metaCheck({ name: 'box', version: 1, footprint: [1, 1], maxHeight: 1, age: 'child' }).ok, 'age is for people only');
});

test('a part file with \\r\\n line ends still matches its manifest', async () => {
  const src = readFileSync(resolve(root, 'parts/fence@1/part.js'), 'utf8');
  const crlf = src.replace(/\n/g, '\r\n');
  assert.notEqual(crlf, src);
  const man = JSON.parse(readFileSync(resolve(root, 'parts/fence@1/manifest.json'), 'utf8'));
  assert.equal(await sha256Hex(crlf), man.sha256);
  const dir = join(mkdtempSync(join(tmpdir(), 'crlf-')), 'fence@1');
  mkdirSync(dir);
  writeFileSync(join(dir, 'part.js'), crlf);
  copyFileSync(resolve(root, 'parts/fence@1/manifest.json'), join(dir, 'manifest.json'));
  const palette = createPalette(THREE);
  const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('t:' + k)), cell: 1 });
  const r = await loadPart(THREE, 'fence@1', pathToFileURL(join(dir, 'part.js')).href, makeCtx);
  assert.ok(r.ok, JSON.stringify(r.report.checks.filter(c => !c.ok)));
  assert.equal(r.report.sha256, man.sha256);
});
