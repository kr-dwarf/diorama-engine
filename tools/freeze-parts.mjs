#!/usr/bin/env node
// Writes parts/frozen.json: the SHA-256 of every released part (all parts except test-*).
// A frozen part never changes; to change it, add a new version folder (name@2).
// Usage: node tools/freeze-parts.mjs            (adds parts that are not frozen yet)
//        node tools/freeze-parts.mjs --check    (exits 1 if a frozen part changed)
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(root, 'parts/frozen.json');
const frozen = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { note: '', parts: {} };
frozen.note = 'Released parts. Never edit these files; publish name@<next version> instead. Checked by npm test.';
const hash = ref => createHash('sha256').update(readFileSync(resolve(root, 'parts', ref, 'part.js'))).digest('hex');
let bad = 0;
for (const ref of readdirSync(resolve(root, 'parts')).filter(n => n.includes('@') && !n.startsWith('test-')).sort()) {
  const h = hash(ref);
  if (!frozen.parts[ref]) { frozen.parts[ref] = h; if (!process.argv.includes('--check')) console.log('froze', ref); }
  else if (frozen.parts[ref] !== h) { console.log('CHANGED', ref); bad++; }
  else console.log('ok', ref);
}
if (!process.argv.includes('--check')) writeFileSync(file, JSON.stringify(frozen, null, 2) + '\n');
process.exit(bad ? 1 : 0);
