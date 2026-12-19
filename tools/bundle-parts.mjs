#!/usr/bin/env node
// Part bundles (0.89): each example with many parts gets bundles/<name>.parts.json, the code of every
// released part it uses in one file, so opening it is one download instead of one per part. The engine takes a
// part from the bundle only when its code matches parts/manifests.json exactly; anything else is read from its file.
//   node tools/bundle-parts.mjs           writes the bundles
//   node tools/bundle-parts.mjs --check   exits 1 if a bundle is missing, out of date or left over
// Run it after tools/freeze-parts.mjs, since a bundle follows the manifests.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
export const BUNDLE_FROM = 15; // examples with fewer distinct parts load quickly enough as they are

export function bundles() {
  const mans = JSON.parse(readFileSync(resolve(root, 'parts/manifests.json'), 'utf8')).parts;
  const out = {};
  for (const f of readdirSync(resolve(root, 'scenes')).sort()) {
    const m = /^(.+)\.scene\.json$/.exec(f);
    if (!m) continue;
    const scene = JSON.parse(readFileSync(resolve(root, 'scenes', f), 'utf8'));
    const refs = [...new Set([...(scene.parts || []), ...(scene.movers || [])].map(e => e.part))].sort();
    const parts = {};
    for (const ref of refs) {
      const file = resolve(root, 'parts', ref, 'part.js');
      if (!mans[ref] || !existsSync(file)) continue;
      const src = readFileSync(file, 'utf8');
      if (createHash('sha256').update(src).digest('hex') !== mans[ref].sha256) continue; // changed since released
      parts[ref] = src;
    }
    if (Object.keys(parts).length < BUNDLE_FROM) continue;
    out[`${m[1]}.parts.json`] = JSON.stringify({ bundle: 1, scene: m[1], note: 'Written by tools/bundle-parts.mjs from parts/*/part.js. Do not edit.', parts }) + '\n';
  }
  return out;
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const dir = resolve(root, 'bundles');
  const want = bundles();
  const have = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.parts.json')) : [];
  if (process.argv.includes('--check')) {
    const bad = [];
    for (const [f, text] of Object.entries(want)) if (!have.includes(f) || readFileSync(resolve(dir, f), 'utf8') !== text) bad.push(f);
    for (const f of have) if (!want[f]) bad.push(f + ' (left over)');
    if (bad.length) { console.log('out of date, run node tools/bundle-parts.mjs:\n  ' + bad.join('\n  ')); process.exit(1); }
    console.log(`${have.length} bundles up to date`);
  } else {
    mkdirSync(dir, { recursive: true });
    for (const f of have) if (!want[f]) unlinkSync(resolve(dir, f));
    let bytes = 0;
    for (const [f, text] of Object.entries(want)) { writeFileSync(resolve(dir, f), text); bytes += text.length; }
    console.log(`${Object.keys(want).length} bundles, ${Math.round(bytes / 1000)} KB`);
  }
}
