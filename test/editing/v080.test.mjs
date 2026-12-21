// 0.80: features. Your own scene is kept when something replaces it; scenes saved to files and under names;
// roads drawn one after another; water, hills and erasing painted by dragging; R, Delete and Esc keys;
// and several parts picked at once, then moved, copied or removed together, each as one undo step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');
const my = await import(pathToFileURL(resolve(root, 'app/myscenes.js')).href);
const { createI18n } = await import(pathToFileURL(resolve(root, 'app/i18n.js')).href);

function memStore() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } };
}
async function smallTown() {
  const e = makeEngine();
  await e.loadScene({ engine: '0.9', ground: { width: 30, depth: 30 }, parts: [], movers: [] });
  const a = await e.place('house-basic@2', { gx: 5, gz: 5 }, {}, 0);
  const b = await e.place('tree-basic@1', { gx: 8.5, gz: 5.5 }, {}, 0);
  assert.ok(a.ok && b.ok);
  return e;
}
const spots = e => e.serialize().parts.map(p => p.at.join(',')).sort();

test('a box over the screen picks the parts in it, and they move together as one undo step', async () => {
  const e = await smallTown();
  const ids = e.thingsInBox(-1e4, -1e4, 1e4, 1e4);
  assert.equal(ids.length, 2);
  assert.deepEqual(e.thingsInBox(0, 0, 1, 1), []);
  e.selectMany(ids);
  assert.equal(e.manySelected.length, 2);
  const before = spots(e);
  const r = await e.moveMany(ids, { gx: 15, gz: 15 });
  assert.ok(r.ok);
  assert.equal(r.moved, 2);
  assert.notDeepEqual(spots(e), before);
  assert.equal(e.history.nextUndo, 'group');
  await e.undo();
  assert.deepEqual(spots(e), before);
});

test('a move that does not fit for every part moves nothing', async () => {
  const e = await smallTown();
  const ids = e.thingsInBox(-1e4, -1e4, 1e4, 1e4);
  const before = spots(e), steps = e.history.size.undo;
  const r = await e.moveMany(ids, { gx: 29, gz: 29 });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'manyBlocked');
  assert.deepEqual(spots(e), before);
  assert.equal(e.history.size.undo, steps);
});

test('copies of several parts paste in one step, and remove together comes back with one undo', async () => {
  const e = await smallTown();
  const ids = e.thingsInBox(-1e4, -1e4, 1e4, 1e4);
  const copy = e.copyMany(ids);
  assert.equal(copy.kind, 'many');
  assert.equal(copy.items.length, 2);
  let r = await e.pasteMany(copy, { gx: 20, gz: 20 });
  assert.equal(r.placed, 2);
  assert.equal(e.serialize().parts.length, 4);
  await e.undo();
  assert.equal(e.serialize().parts.length, 2);
  r = await e.removeMany(ids);
  assert.equal(r.removed, 2);
  assert.equal(e.serialize().parts.length, 0);
  await e.undo();
  assert.equal(e.serialize().parts.length, 2);
  assert.equal((await e.removeMany([])).code, 'nothingPicked');
});

test('a dragged stroke of water is one undo step, and drag tools leave the left button to painting', async () => {
  const e = await smallTown();
  const steps = e.history.size.undo;
  e.beginStroke();
  for (let x = 2; x < 6; x++) e.paintWater({ gx: x + 0.5, gz: 20.5 }, true, 1);
  e.endStroke();
  assert.equal(e.history.size.undo, steps + 1);
  assert.equal(e.history.nextUndo, 'group');
  await e.undo();
  assert.equal(e.history.size.undo, steps);
  assert.equal(e.setDragTool(true), true);
  assert.equal(e.dragTool, true);
  e.setDragTool(false);
  assert.equal(e.dragTool, false);
});

test('saved scenes: up to 8 names, saving over a name keeps one, and bad names are refused', () => {
  const s = my.createSlots(memStore());
  assert.equal(s.save('', '{}').code, 'noName');
  assert.equal(s.save('a', '').code, 'noScene');
  for (let i = 0; i < my.SLOT_MAX; i++) assert.ok(s.save(`town ${i}`, `{"n":${i}}`).ok);
  assert.equal(s.save('one more', '{}').code, 'slotsFull');
  const r = s.save('town 3', '{"n":33}');
  assert.ok(r.ok && r.replaced);
  assert.equal(s.list().length, 8);
  assert.equal(s.list()[0].name, 'town 3');
  assert.equal(s.get('town 3'), '{"n":33}');
  assert.ok(s.remove('town 3').ok);
  assert.equal(s.remove('town 3').code, 'noSlot');
  assert.equal(s.get('town 3'), null);
  assert.equal(s.save('x'.repeat(80), '{}').name.length, my.NAME_MAX);
  const full = { getItem: () => null, setItem: () => { throw new Error('full'); } };
  assert.equal(my.createSlots(full).save('a', '{}').code, 'noRoom');
});

test('the scene before, file names and the cells a fast drag crosses', () => {
  const st = memStore();
  assert.equal(my.readPrevious(st), null);
  assert.ok(my.keepPrevious(st, '{"a":1}'));
  assert.equal(my.readPrevious(st), '{"a":1}');
  assert.equal(my.sceneFileName('My Town!', new Date('2026-12-18T10:00:00Z')), 'my-town-2026-12-18.scene.json');
  assert.equal(my.sceneFileName('우리 마을', new Date('2026-12-18T10:00:00Z')), 'diorama-2026-12-18.scene.json');
  assert.ok(my.sameCell({ gx: 3.2, gz: 4.9 }, { gx: 3.8, gz: 4.1 }));
  assert.ok(!my.sameCell({ gx: 3.2, gz: 4.9 }, { gx: 4.1, gz: 4.1 }));
  assert.deepEqual(my.cellsBetween({ gx: 0.5, gz: 0.5 }, { gx: 4.5, gz: 0.5 }).map(c => c.x), [1, 2, 3, 4]);
  const diag = my.cellsBetween({ gx: 0.5, gz: 0.5 }, { gx: 3.5, gz: 3.5 });
  assert.deepEqual(diag.at(-1), { x: 3, z: 3 });
  assert.deepEqual(my.cellsBetween({ gx: 1, gz: 1 }, { gx: 1.5, gz: 1.5 }), []);
});

test('the page has the new controls, and every new word is in English and Korean', () => {
  const html = read('index.html');
  for (const id of ['boxsel', 'askbox', 'ask-yes', 'ask-no', 'road-stop', 'edit-many', 'many-card', 'many-move', 'many-copy', 'many-del',
    'slot', 'slot-open', 'slot-del', 'slot-name', 'slot-save', 'file-save', 'file-open', 'file-pick', 'prev-open']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const en = createI18n('en'), ko = createI18n('ko');
  for (const k of ['ask.replace', 'road.next', 'road.stop', 'drag.hint', 'many.start', 'many.hint', 'sec.mine', 'mine.save', 'file.save',
    'prev.open', 'hist.group', 'reason.manyBlocked', 'reason.slotsFull', 'reason.noRoom']) {
    assert.notEqual(en.t(k), k, k);
    assert.notEqual(ko.t(k), k, k);
  }
  assert.equal(ko.t('many.pasted', 3, 1), '3개 붙였어요. 1개는 자리가 없었어요');
});

test('the page asks before replacing your own scene, keeps roads going and paints by dragging', () => {
  const app = read('app/app.js');
  for (const at of ["$('demo').onclick", "$('make').onclick", "$('open').onclick", "$('slot-open').onclick", "$('file-pick').onchange"]) {
    const body = app.slice(app.indexOf(at), app.indexOf(at) + 700);
    assert.ok(body.includes('mayReplace()'), at);
  }
  assert.ok(app.includes("setRoadStep(t('road.next'))"));
  assert.ok(app.includes('sameCell(roadStart, g)'));
  assert.ok(app.includes('engine.setDragTool(dragWanted())'));
  assert.ok(app.includes('engine.beginStroke()') && app.includes('engine.endStroke()'));
  assert.ok(/ev\.key === 'Delete' \|\| ev\.key === 'Backspace'/.test(app));
  assert.ok(app.includes("ev.key === 'r' || ev.key === 'R'"));
});
