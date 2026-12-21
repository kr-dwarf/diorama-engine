// 0.61: fantasy. Nine original fantasy places (no symbols, real scripts or lettering), a wizard (job 'wizard') and a
// griffin, a new activity (portal: walk into one gate and come out of another), a "Fantasy" pack and example. Scenes
// with fewer than two portals choose exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { metaCheck, JOBS, ACTIVITIES } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

const PLACES = ['wizard-tower', 'stone-portal', 'crystal-cluster', 'mushroom-house', 'floating-isle', 'fairy-ring', 'elder-tree', 'potion-stall', 'rune-stone'];
const NEW = [...PLACES, 'griffin', 'wizard'];
const packOf = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8'));
const pack = n => packOf(n).parts.map(p => typeof p === 'string' ? p : p.ref);
const flat = () => ({ engine: '0.53', seed: 11, ground: { width: 24, depth: 24 }, parts: [], movers: [] });
const idOf = (e, part, k = 0) => e.serialize().parts.filter(p => p.part === part)[k].id;

test('the eleven new parts pass the contract and are frozen; wizard is a job and portal an activity', async () => {
  const frozen = JSON.stringify(JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')));
  for (const ref of NEW) {
    assert.ok(metaCheck((await mod(`${ref}@1`)).meta).ok, ref);
    assert.ok(frozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  }
  assert.ok(JOBS.includes('wizard'));
  assert.ok(ACTIVITIES.includes('portal'));
  const m = async r => (await mod(`${r}@1`)).meta;
  assert.equal((await m('wizard')).job, 'wizard');
  assert.equal((await m('griffin')).travel, 'air');
  assert.deepEqual((await m('stone-portal')).does, ['portal']);
  assert.deepEqual((await m('wizard-tower')).jobs, ['wizard']);
  assert.deepEqual((await m('mushroom-house')).does, ['home']);
  assert.deepEqual((await m('elder-tree')).does, ['visit']);
});

test('people walk into one portal and come out of another', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('stone-portal@1', { gx: 4, gz: 3 })).ok);
  assert.ok((await e.place('stone-portal@1', { gx: 19, gz: 19 })).ok);
  for (const [x, z] of [[6.5, 12.5], [10.5, 14.5], [14.5, 10.5], [16.5, 6.5]]) assert.ok((await e.place('person-basic@2', { gx: x, gz: z })).ok);
  assert.deepEqual(e.brokenList(), []);
  const ids = [idOf(e, 'stone-portal@1', 0), idOf(e, 'stone-portal@1', 1)];
  const spot = {};
  for (const id of ids) {
    const pl = e.placesState().find(p => p.id === id);
    assert.equal(pl.spots.portal.length, 1, 'one spot in front of the gate');
    spot[id] = pl.spots.portal[0];
    const part = e.serialize().parts.find(p => p.id === id);
    assert.equal(spot[id].z, part.at[1] + 1 + 0.5, 'just in front');
  }
  e.clock.set(10);
  const inside = new Map();
  let hop = null;
  for (let s = 0; s < 60 * 240 && !hop; s += 1) {
    e.step(1);
    for (const p of e.peopleState()) {
      if (p.goal && p.goal.act === 'portal' && p.state === 'inside') { assert.equal(p.visible, false, 'out of sight in the light'); inside.set(p.id, p.goal.place); continue; }
      const from = inside.get(p.id);
      if (from && !(p.goal && p.goal.act === 'portal' && p.state === 'inside')) {
        const to = ids.find(i => i !== from);
        hop = { p, from, to };
        inside.delete(p.id);
      }
    }
  }
  assert.ok(hop, 'someone went through');
  // Right after coming out they are at the other gate (or already walking off from it)
  const there = spot[hop.to];
  assert.ok(Math.hypot(hop.p.x - there.x, hop.p.z - there.z) < 1.6, `out at the other portal (${hop.p.x.toFixed(2)}, ${hop.p.z.toFixed(2)})`);
  assert.equal(hop.p.visible, true);
});

test('with a single portal nobody goes in, and old scenes choose exactly as in 0.60', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('stone-portal@1', { gx: 8, gz: 3 })).ok);
  for (const [x, z] of [[3.5, 15.5], [8.5, 17.5], [14.5, 16.5]]) assert.ok((await e.place('person-basic@2', { gx: x, gz: z })).ok);
  e.clock.set(10);
  for (let i = 0; i < 80; i++) { e.step(6); assert.ok(!e.peopleState().some(p => p.goal && p.goal.act === 'portal'), 'one portal leads nowhere'); }
  // Where the first people are after four minutes from 10:30, recorded with the 0.60 engine. Since 0.71 the fourth
  // person in the medieval village stops on the way home to talk with a friend, so is a little farther back. Since 0.72
  // the third person in the landmark park passes the bench where a stranger sits and walks to an empty one, and in
  // the medieval village the third and sixth people walk to the counter in front of a market stall, not its side.
  // 0.73: people keep to pavements and crosswalks, so some walkers end elsewhere (in the airport the workers walk new ways to work too); the rest is as before
  // 0.75: the medieval village is in spring, when people like benches more, so the fourth and sixth people go to sit
  const was = {
      "landmark-park": "guide-1:8.41,9.39:work guide-2:21.30,26.30:work guide-3:40.79,27.38:work person-1:8.41,14.19:sit person-2:11.50,9.50:visit person-3:19.63,13.54:sit",
      "medieval-village": "person-basic-1:17.94,9.46:sit person-basic-2:19.73,12.79:sit person-basic-3:13.53,13.55:shop person-basic-4:16.30,17.53:sit person-basic-5:9.67,15.54:shop person-basic-6:22.65,12.33:sit",
      "airport": "pilot-1:5.89,22.98:work pilot-2:25.47,23.55:work crew-1:34.58,23.33:work crew-2:38.03,22.48:work crew-3:27.97,18.07:work person-1:10.79,19.02:wait"
    };
  for (const [name, line] of Object.entries(was)) {
    const g = makeEngine(); await g.loadScene(readScene(name));
    g.clock.set(10.5);
    for (let i = 0; i < 40; i++) g.step(6);
    assert.equal(g.peopleState().slice(0, 6).map(p => `${p.id}:${p.x.toFixed(2)},${p.z.toFixed(2)}:${p.goal ? p.goal.act : '-'}`).join(' '), line, name);
  }
});

test('wizards work at the wizard tower, one out in front with the staff raised', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('wizard-tower@1', { gx: 10, gz: 5 })).ok);
  assert.ok((await e.place('wizard@1', { gx: 4.5, gz: 15.5 })).ok);
  const id = idOf(e, 'wizard-tower@1');
  e.clock.set(9.5);
  let at = null;
  for (let s = 0; s < 60 * 60 && !at; s += 6) {
    e.step(6);
    at = e.peopleState().find(p => p.job === 'wizard' && p.goal && p.goal.place === id && p.state === 'do');
  }
  assert.ok(at, 'the wizard is at work outside the tower');
  assert.equal(at.action, 'work');
});

test('packs: a Fantasy pack with its names, listed in the index', () => {
  const idx = JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8'));
  assert.ok(idx.packs.includes('fantasy'));
  const p = packOf('fantasy');
  assert.ok(p.title.en && p.title.ko && p.about.en && p.about.ko);
  for (const ref of NEW) assert.ok(pack('fantasy').includes(`${ref}@1`), ref);
  for (const it of p.parts.filter(x => typeof x !== 'string')) assert.ok(it.names.en && it.names.ko, it.ref);
});

test('the Fantasy glade example loads whole: portals, wizards at work and a griffin in the sky', async () => {
  const scene = readScene('fantasy-glade');
  const e = makeEngine(); await e.loadScene(scene);
  const out = e.serialize();
  assert.equal(out.parts.length, scene.parts.length);
  assert.equal(out.movers.length, scene.movers.length);
  assert.deepEqual(e.brokenList(), []);
  const places = e.placesState();
  assert.equal(places.filter(p => p.spots.portal).length, 3, 'three portals');
  assert.ok(places.some(p => p.spots.visit), 'the elder tree is a sight');
  assert.ok(scene.movers.some(m => m.part === 'griffin@1') && scene.movers.some(m => m.part === 'wizard@1'));
  const app = readFileSync(resolve(root, 'app/app.js'), 'utf8');
  assert.ok(app.includes("'fantasy-glade'"));
});

test('a host that answers a missing manifest with its own HTML page still loads the part, with the full check', async () => {
  const THREE = await import('three');
  const { loadPart } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
  const makeCtx = () => ({ THREE, palette: null, mat: () => new THREE.MeshStandardMaterial(), rng: Math.random, cell: 1 });
  const real = globalThis.fetch;
  const url = pathToFileURL(resolve(root, 'parts/bench@1/part.js')).href;
  const page = '<!DOCTYPE html><html><body>app</body></html>';
  try {
    globalThis.fetch = async u => /manifests?\.json$/.test(String(u))
      ? { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, text: async () => page }
      : real(u);
    let r = await loadPart(THREE, 'bench@1', url, makeCtx);
    assert.equal(r.ok, true, 'loads');
    assert.ok(!r.report.checks.some(c => c.id === 'manifest'), 'no manifest was used');
    globalThis.fetch = async u => /manifests?\.json$/.test(String(u))
      ? { ok: true, status: 200, text: async () => '\n  ' + page }
      : real(u);
    r = await loadPart(THREE, 'bench@1', url, makeCtx);
    assert.equal(r.ok, true, 'loads without a content type too');
    globalThis.fetch = async u => /manifests?\.json$/.test(String(u))
      ? { ok: true, status: 200, headers: { get: () => 'application/json' }, text: async () => '{"name": broken' }
      : real(u);
    r = await loadPart(THREE, 'bench@1', url, makeCtx);
    assert.equal(r.ok, false, 'a manifest that is not valid JSON still stops the part');
  } finally { globalThis.fetch = real; }
});
