// Every shipped part passes the validator, and the test part fails it on purpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const THREE = await imp('vendor/three.module.min.js');
const { staticCheck, metaCheck, runtimeCheck } = await imp('engine/validator/validate.js');
const { createPalette } = await imp('engine/palette/palette.js');
const { makeRng, hashString } = await imp('engine/core/rng.js');
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('test:' + k)), cell: 1 });

async function check(ref) {
  const file = resolve(root, 'parts', ref, 'part.js');
  const s = staticCheck(readFileSync(file, 'utf8'));
  if (!s.ok) return s;
  const mod = await import(pathToFileURL(file).href);
  const m = metaCheck(mod.meta);
  if (!m.ok) return m;
  assert.equal(`${mod.meta.name}@${mod.meta.version}`, ref, 'folder name matches meta');
  return runtimeCheck(THREE, mod, makeCtx);
}

for (const ref of readdirSync(resolve(root, 'parts')).filter(n => n.includes('@'))) {
  test(`part ${ref}`, async () => {
    const r = await check(ref);
    const failed = r.checks.filter(c => !c.ok).map(c => `${c.label}: ${c.detail}`);
    if (ref.startsWith('test-')) assert.ok(!r.ok, 'test part should fail');
    else assert.deepEqual(failed, []);
  });
}

test('validator rejects forbidden code', () => {
  for (const src of [
    'export const meta={}; export function build(){ fetch("x"); }',
    'import x from "y"; export const meta={}; export function build(){}',
    'export const meta={}; export function build(){} export default 1',
    'export const meta={}; export function build(){ return window }',
  ]) assert.ok(!staticCheck(src).ok, src);
});
