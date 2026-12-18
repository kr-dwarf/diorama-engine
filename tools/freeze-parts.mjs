#!/usr/bin/env node
// Releases parts: writes parts/frozen.json (the SHA-256 of every released part, all parts except test-*)
// and a manifest.json next to each released part (its facts in plain JSON, see engine/validator/validate.js).
// A frozen part never changes; to change it, add a new version folder (name@2).
// Usage: node tools/freeze-parts.mjs            (adds parts that are not frozen yet, writes missing manifests)
//        node tools/freeze-parts.mjs --check    (exits 1 if a frozen part changed or a manifest is missing or wrong)
// 0.62: it also writes parts/manifests.json, every manifest in one file, which the engine reads first.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { manifestFromMeta, manifestDiff } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const check = process.argv.includes('--check');
const file = resolve(root, 'parts/frozen.json');
const frozen = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { note: '', parts: {} };
frozen.note = 'Released parts. Never edit these files; publish name@<next version> instead. Checked by npm test.';
// Line endings count as \n, as in the engine (0.25), so a Windows checkout with \r\n line ends hashes the same
const hash = ref => createHash('sha256').update(readFileSync(resolve(root, 'parts', ref, 'part.js'), 'utf8').replace(/\r\n?/g, '\n')).digest('hex');
let bad = 0;
const all = {};
for (const ref of readdirSync(resolve(root, 'parts')).filter(n => n.includes('@') && !n.startsWith('test-')).sort()) {
  const h = hash(ref);
  if (!frozen.parts[ref]) { if (check) { console.log('NOT FROZEN', ref); bad++; continue; } frozen.parts[ref] = h; console.log('froze', ref); }
  else if (frozen.parts[ref] !== h) { console.log('CHANGED', ref); bad++; continue; }
  else console.log('ok', ref);
  const { meta } = await import(pathToFileURL(resolve(root, 'parts', ref, 'part.js')).href);
  const mfile = resolve(root, 'parts', ref, 'manifest.json');
  if (existsSync(mfile)) {
    const diff = manifestDiff(JSON.parse(readFileSync(mfile, 'utf8')), meta, h);
    if (diff.length) { console.log(`MANIFEST WRONG ${ref}: ${diff.join(', ')}`); bad++; }
  } else if (check) { console.log('NO MANIFEST', ref); bad++; }
  else { writeFileSync(mfile, JSON.stringify(manifestFromMeta(meta, h), null, 2) + '\n'); console.log('  wrote manifest', ref); }
  if (existsSync(mfile)) all[ref] = JSON.parse(readFileSync(mfile, 'utf8'));
}
const cfile = resolve(root, 'parts/manifests.json');
const ctext = JSON.stringify({ manifest: 1, note: 'Every released part\'s manifest.json in one file. Written by tools/freeze-parts.mjs.', parts: all }) + '\n';
if (check) {
  const now = existsSync(cfile) ? readFileSync(cfile, 'utf8').replace(/\r\n?/g, '\n') : null;
  if (now !== ctext) { console.log(now === null ? 'NO parts/manifests.json' : 'parts/manifests.json OUT OF DATE (run node tools/freeze-parts.mjs)'); bad++; }
  else console.log('ok parts/manifests.json');
} else if (!bad) { writeFileSync(cfile, ctext); console.log('wrote parts/manifests.json'); }
if (!check) writeFileSync(file, JSON.stringify(frozen, null, 2) + '\n');
process.exit(bad ? 1 : 0);
