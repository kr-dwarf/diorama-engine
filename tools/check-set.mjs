#!/usr/bin/env node
// Set checker (0.33), without a browser: node tools/check-set.mjs [sets/<name>/set.json ...]
// Checks each set file (all sets in sets/index.json when none is named): the file's form, that every part passes
// its own checks and is a standing part, that the parts and roads fit inside the set without overlapping in all four
// turns, and that the whole set goes down on empty land and comes off again in one undo. Exits 1 if any set fails.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../test/headless.mjs';

const { normalizeSet } = await import(pathToFileURL(join(root, 'engine/core/set.js')).href);
const args = process.argv.slice(2);
const files = args.length ? args.map(a => resolve(a))
  : JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8')).sets.map(n => join(root, 'sets', n, 'set.json'));
const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;

let failed = 0;
for (const file of files) {
  const problems = [], notes = [];
  let set = null;
  try { set = normalizeSet(JSON.parse(readFileSync(file, 'utf8'))); } catch (e) { problems.push(String(e.message || e)); }
  if (set) {
    const side = Math.max(...set.size) + 8;
    for (const rot of [0, 90, 180, 270]) {
      const e = makeEngine();
      await e.loadScene({ engine: '0.8', seed: 1, ground: { width: side, depth: side }, parts: [], movers: [] });
      const g = { gx: side / 2, gz: side / 2 };
      const plan = await e.setPlan(set, g, rot);
      if (!plan.ok) { problems.push(`turned ${rot}°: ${plan.reason}`); break; }
      if (!plan.free) { problems.push(`turned ${rot}°: ${plan.why.reason}`); break; }
      const res = await e.placeSet(set, g, rot);
      if (!res.ok || res.missed) { problems.push(`turned ${rot}°: ${res.ok ? `${res.missed} piece(s) did not go down` : res.reason}`); break; }
      const back = await e.undo();
      const left = e.serialize();
      if (!back.ok || left.parts.length || left.ground.roads.length) { problems.push(`turned ${rot}°: one undo did not take the whole set away`); break; }
    }
    for (const ref of new Set(set.items.map(i => i.ref))) if (!frozen[ref]) notes.push(`${ref} is not frozen yet`);
  }
  const name = set ? `${set.name} (${set.size[0]}×${set.size[1]}, ${set.items.length} parts, ${set.roads.length} roads)` : file;
  if (problems.length) { failed++; console.log(`FAIL ${name}`); problems.forEach(p => console.log(`  - ${p}`)); }
  else console.log(`ok   ${name}`);
  notes.forEach(n => console.log(`  note: ${n}`));
}
process.exit(failed ? 1 : 0);
