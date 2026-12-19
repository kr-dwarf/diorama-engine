#!/usr/bin/env node
// Part checker CLI: checks one part file without a browser.
// Usage: node tools/check-part.mjs parts/house-basic@1/part.js
// Exits 0 on pass, 1 on fail. The result is also written to report.json next to the part.
// Since 0.84 a failed check says how to fix it, and a part that passes also gets quality warnings (size, detail,
// colors, shadows, night lights, params): they do not fail it, but a good part has none.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const { staticCheck, metaCheck, runtimeCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { qualityCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/quality.js')).href);
const { withFixes } = await import(pathToFileURL(resolve(root, 'engine/validator/hints.js')).href);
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
withFixes(checks);
for (const c of checks) {
  console.log(`${c.ok ? '✓' : '✗'} ${c.label}: ${c.detail}`);
  if (c.fix) console.log(`    fix: ${c.fix}`);
}
let quality = null;
if (ok) {
  try { quality = qualityCheck(THREE, mod, makeCtx, { src }); }
  catch (e) { quality = { warnings: [{ id: 'quality', label: 'Quality check', detail: String(e.message || e), fix: 'build threw while being measured; run it again after fixing the error' }], facts: {} }; }
  const f = quality.facts;
  if (f.size) console.log(`\n  ${f.pieces} pieces, ${f.triangles} triangles, ${f.colors} colors, ${f.size.w}×${f.size.len} cells, ${f.size.h} high${f.kind ? `, measured as ${f.kind}` : ''}`);
  for (const w of quality.warnings) console.log(`! ${w.label}: ${w.detail}\n    fix: ${w.fix}`);
}
console.log(ok ? (quality && quality.warnings.length ? `\nPASS with ${quality.warnings.length} warning${quality.warnings.length > 1 ? 's' : ''}` : '\nPASS') : '\nFAIL');
try {
  writeFileSync(resolve(dirname(path), 'report.json'), JSON.stringify({ part: mod ? `${mod.meta.name}@${mod.meta.version}` : basename(dirname(path)), ok, triangles, checks, ...(quality ? { warnings: quality.warnings, facts: quality.facts } : {}) }, null, 2) + '\n');
} catch { /* the result is printed above even if the file cannot be written */ }
process.exit(ok ? 0 : 1);
