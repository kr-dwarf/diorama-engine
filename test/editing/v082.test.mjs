// 0.82: final check. Undo and redo give back the very same scene file: no default settings written in,
// a removed part goes back to its old place in the list, and an undone edit drops settings it had added.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeEngine, readScene, root } from '../headless.mjs';

const J = JSON.stringify;
// the first free spot on the ground, scanning row by row
async function placeFree(e, ref) {
  for (let z = 2; z < e.ground.depth - 2; z += 2) for (let x = 2; x < e.ground.width - 2; x += 2) {
    const r = await e.place(ref, { gx: x + 0.5, gz: z + 0.5 }, {}, 0);
    if (r && r.ok) return r;
  }
  return { ok: false };
}
const strip = s => { const c = structuredClone(s); for (const k of ['movers', 'people', 'clock', 'time', 'sim', 'systems']) delete c[k]; return c; };

test('moving several parts and undoing it writes no default settings', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  const a = await placeFree(e, 'traffic-light@2');
  const b = await placeFree(e, 'bench@2');
  assert.ok(a.ok && b.ok);
  const before = strip(e.serialize());
  e.selectMany([a.id, b.id]);
  let r = null;
  for (let z = 2; z < e.ground.depth - 2 && !(r && r.ok && r.moved); z += 3) for (let x = 2; x < e.ground.width - 2 && !(r && r.ok && r.moved); x += 3) r = await e.moveMany(e.manySelected, { gx: x, gz: z });
  assert.ok(r.ok && r.moved === 2);
  await e.undo();
  assert.equal(J(strip(e.serialize())), J(before));
  const light = e.serialize().parts.find(p => p.id === a.id);
  assert.deepEqual(light.params || {}, {});
  await e.redo();
  await e.undo();
  assert.equal(J(strip(e.serialize())), J(before));
});

test('undoing a remove puts the part back at its old place in the list', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  const before = strip(e.serialize());
  const id = before.parts[2].id;
  assert.ok(e.remove({ kind: 'part', id }));
  await e.undo();
  assert.equal(J(strip(e.serialize())), J(before));
});

test('undoing a settings change takes away a setting the change added', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  const p = await placeFree(e, 'traffic-light@2');
  assert.ok(p.ok);
  const before = strip(e.serialize());
  await e.edit({ kind: 'part', id: p.id }, { params: { height: 3 } });
  assert.equal(e.serialize().parts.find(x => x.id === p.id).params.height, 3);
  await e.undo();
  assert.equal(J(strip(e.serialize())), J(before));
});

test('random edits undo and redo to the same file, and all the way back to the start', async () => {
  const parts = ['house-basic@2', 'tree-basic@1', 'bench@2', 'traffic-light@2', 'streetlamp@2'];
  const e = makeEngine();
  await e.loadScene(readScene('harbor'));
  const start = strip(e.serialize());
  const W = e.ground.width, D = e.ground.depth;
  let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let n = 0;
  for (let i = 0; i < 30; i++) {
    const g = { gx: rnd() * W, gz: rnd() * D }, k = rnd();
    const before = strip(e.serialize()), u0 = e.history.size.undo;
    const list = e.serialize().parts;
    const p = list[Math.floor(rnd() * list.length)];
    if (k < 0.3) await e.place(parts[Math.floor(rnd() * parts.length)], g, {}, 90 * Math.floor(rnd() * 4));
    else if (k < 0.45) e.addRoad(g, { gx: Math.min(W - 1, g.gx + 6), gz: g.gz }, 2);
    else if (k < 0.6) { if (p) e.remove({ kind: 'part', id: p.id }); }
    else if (k < 0.8) { if (p) await e.edit({ kind: 'part', id: p.id }, { rotate: 90, to: g }); }
    else { const j = Math.floor(rnd() * Math.max(1, list.length - 3)); e.selectMany(list.slice(j, j + 3).map(x => x.id)); await e.moveMany(e.manySelected, g); }
    if (e.history.size.undo === u0) continue;
    n++;
    const mid = strip(e.serialize());
    await e.undo();
    assert.equal(J(strip(e.serialize())), J(before), `undo of step ${i}`);
    await e.redo();
    assert.equal(J(strip(e.serialize())), J(mid), `redo of step ${i}`);
  }
  assert.ok(n >= 10);
  while (e.history.size.undo) await e.undo();
  assert.equal(J(strip(e.serialize())), J(start));
});

test('the unused text is gone, and the usage guides cover the 0.70 to 0.81 features in both languages', () => {
  const i18n = readFileSync(resolve(root, 'app/i18n.js'), 'utf8');
  assert.ok(!i18n.includes('edit.paintNone'));
  for (const f of ['docs/usage.md', 'docs/usage.ko.md']) {
    const doc = readFileSync(resolve(root, f), 'utf8');
    for (const word of ['@2', 'Esc', '0.81']) assert.ok(doc.includes(word), `${f} mentions ${word}`);
  }
  const en = readFileSync(resolve(root, 'docs/usage.md'), 'utf8');
  for (const word of ['Pick several', 'size chart', 'two taps', 'mode strip', 'Weekend']) assert.ok(en.includes(word), `usage.md mentions ${word}`);
  const ko = readFileSync(resolve(root, 'docs/usage.ko.md'), 'utf8');
  for (const word of ['여러 개 고르기', '크기 기준', '두 번', '모드 띠', '주말']) assert.ok(ko.includes(word), `usage.ko.md mentions ${word}`);
  assert.ok(readFileSync(resolve(root, 'docs/try-it.md'), 'utf8').length > 500);
  assert.ok(readFileSync(resolve(root, 'docs/try-it.ko.md'), 'utf8').length > 300);
});
