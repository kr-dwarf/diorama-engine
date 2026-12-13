#!/usr/bin/env node
// Part checker CLI: checks one part file without a browser.
// Usage: node tools/check-part.mjs parts/house-basic@1/part.js
// Exits 0 on pass, 1 on fail. The result is also written to report.json next to the part.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const { staticCheck, metaCheck, runtimeCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { makeRng, hashString } = await import(pathToFileURL(resolve(root, 'engine/core/rng.js')).href);

const file = process.argv[2];
if (!file) { console.error('usage: node tools/check-part.mjs <part file>'); process.exit(2); }
const path = resolve(file);
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('check:' + k)), cell: 1 });

const checks = [];
let ok = false, triangles = 0, mod = null;
const src = readFileSync(path, 'utf8');
const s = staticCheck(src);
checks.push(...s.checks);
if (s.ok) {
  try { mod = await import(pathToFileURL(path).href); }
  catch (e) { checks.push({ id: 'load', label: 'Load module', ok: false, detail: String(e.message || e) }); }
}
if (mod) {
  const m = metaCheck(mod.meta);
  checks.push(...m.checks);
  const folder = basename(dirname(path));
  if (m.ok && folder !== `${mod.meta.name}@${mod.meta.version}`) {
    checks.push({ id: 'ref', label: 'name@version matches', ok: false, detail: `folder is ${folder}, meta is ${mod.meta.name}@${mod.meta.version}` });
  } else if (m.ok) {
    const r = runtimeCheck(THREE, mod, makeCtx);
    checks.push(...r.checks);
    triangles = r.triangles;
  }
}
ok = checks.length > 0 && checks.every(c => c.ok);
for (const c of checks) console.log(`${c.ok ? '✓' : '✗'} ${c.label}: ${c.detail}`);
console.log(ok ? '\nPASS' : '\nFAIL');
try {
  writeFileSync(resolve(dirname(path), 'report.json'), JSON.stringify({ part: mod ? `${mod.meta.name}@${mod.meta.version}` : basename(dirname(path)), ok, triangles, checks }, null, 2) + '\n');
} catch { /* the result is printed above even if the file cannot be written */ }
process.exit(ok ? 0 : 1);
