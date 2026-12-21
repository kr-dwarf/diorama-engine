// 0.36: still pieces whose materials differ only in color are joined, with their colors in the corners (vehicles,
// houses and people draw in far fewer meshes, the same picture), painting works on corner colors (people of 0.35
// included), and a fifth set, the near-future block.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { mergeStill } = await import(pathToFileURL(join(root, 'engine/core/merge.js')).href);
const empty = (w = 40, d = 40) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });

// Triangles drawn, counted by the color they show (the material's color times the corner color)
function shown(e, only = null) {
  e.scene.updateMatrixWorld(true);
  let meshes = 0;
  const by = new Map();
  const visit = o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    meshes++;
    const g = o.geometry, C = o.material.vertexColors && g.attributes.color;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    for (let k = 0; k < tris; k++) {
      const v = g.index ? g.index.getX(k * 3) : k * 3;
      const c = o.material.color.clone();
      if (C) c.multiply(c.clone().setRGB(C.getX(v), C.getY(v), C.getZ(v)));
      const key = `${c.getHexString()}|${o.material.roughness}|${o.material.emissive ? o.material.emissive.getHexString() : ''}`;
      by.set(key, (by.get(key) || 0) + 1);
    }
  };
  (only || e.scene).traverseVisible(visit);
  return { meshes, by };
}
const differences = (A, B) => {
  let n = 0;
  for (const [k, v] of A.by) if ((B.by.get(k) || 0) !== v) n++;
  for (const k of B.by.keys()) if (!A.by.has(k)) n++;
  return n;
};

test('pieces of several colors are joined: far fewer meshes, the same triangles in the same colors', async () => {
  // 0.35 drew city-1980s with 562 meshes and railway-town with 523
  for (const [name, before] of [['city-1980s', 562], ['railway-town', 523], ['medieval-village', 549], ['joseon-village', null]]) {
    const a = makeEngine({ merge: false }); await a.loadScene(readScene(name));
    const b = makeEngine(); await b.loadScene(readScene(name));
    let n = 0;
    b.scene.traverse(o => { if (o.isMesh) n++; });
    if (before) assert.ok(n < before * 0.85, `${name}: ${before} -> ${n} meshes`);
    for (const set of [() => {}, e => { e.setSeason('winter'); e.setWeather('snow'); }, e => { e.setSeason('autumn'); e.setWeather('rain'); }]) {
      set(a); set(b); a.step(60); b.step(60);
      assert.equal(differences(shown(a), shown(b)), 0, `${name}: same colors`);
    }
  }
});

test('vehicles draw in fewer meshes', async () => {
  // 0.79: the examples drive the true-size vehicles (name@2), drawn in as few meshes as before
  const most = { 'car-basic@2': 5, 'bus-basic@2': 4, 'steam-train@2': 18, 'train@2': 12 };
  const seen = new Set();
  for (const name of ['city-1980s', 'railway-town', 'steam-valley', 'small-town']) {
    const s = readScene(name);
    const e = makeEngine(); await e.loadScene(s); e.step(10);
    e.scene.traverse(o => {
      if (!o.userData || !o.userData.moverId) return;
      const part = (s.movers.find(m => m.id === o.userData.moverId) || {}).part;
      if (!most[part]) return;
      let k = 0; o.traverse(c => { if (c.isMesh) k++; });
      assert.ok(k <= most[part], `${part}: ${k} meshes`);
      seen.add(part);
    });
  }
  assert.ok(seen.has('car-basic@2') && seen.has('bus-basic@2'), [...seen].join());
});

test('painting a joined part changes its corner colors, and taking the paint away brings them back', async () => {
  const s = readScene('city-1980s');
  const a = makeEngine({ merge: false, batch: false }); await a.loadScene(s);
  const b = makeEngine({ batch: false }); await b.loadScene(s);
  const targets = [...s.parts.slice(0, 12).map(p => ({ kind: 'part', id: p.id })), ...s.movers.slice(0, 6).map(m => ({ kind: 'mover', id: m.id }))];
  let painted = 0;
  for (const t of targets) {
    const sa = a.paintSlots(t), sb = b.paintSlots(t);
    assert.deepEqual([...sb].sort(), [...sa].sort(), `${t.id}: the same colors to paint`);
    if (!sa.length) continue;
    const colors = { [sa[0]]: '#ff00ff' };
    await a.edit(t, { params: { colors } }); await b.edit(t, { params: { colors } });
    assert.equal(differences(shown(a), shown(b)), 0, `${t.id}: painted the same`);
    await a.edit(t, { params: { colors: null } }); await b.edit(t, { params: { colors: null } });
    assert.equal(differences(shown(a), shown(b)), 0, `${t.id}: paint taken away`);
    painted++;
  }
  assert.ok(painted >= 10);
});

test('people of 0.35 can be painted like the people before them', async () => {
  const look = { top: 3, skin: 1, hair: 2 };
  const out = [];
  for (const part of ['person-basic@1', 'person-basic@2', 'child@1', 'child@2']) {
    const e = makeEngine();
    await e.loadScene({ ...empty(12, 12), movers: [{ id: 'm1', part, at: [6, 6], params: look }] });
    const t = { kind: 'mover', id: 'm1' };
    const slots = [...e.paintSlots(t)].sort(); // two parts can show the same area, so order by name
    await e.edit(t, { params: { colors: { [slots[0]]: '#ff00ff', [slots[1]]: '#00ff00' } } });
    let obj = null;
    e.scene.traverse(o => { if (o.userData && o.userData.moverId === 'm1') obj = o; });
    out.push({ slots, colors: shown(e, obj).by });
  }
  for (const [x, y] of [[0, 1], [2, 3]]) {
    assert.deepEqual(out[y].slots, out[x].slots);
    assert.equal(differences({ by: out[x].colors }, { by: out[y].colors }), 0);
    assert.ok(![...out[y].slots].includes('#ffffff'), 'no white slot that would tint the whole person');
  }
});

test('a material the part changes in place is never put into corner colors', () => {
  const palette = createPalette(THREE);
  const red = palette.mat('#c03030'), blue = palette.mat('#3050c0'), green = palette.mat('#30a050');
  const mod = {
    meta: { listens: [] },
    tick(obj, dt, now) { obj.userData.flash.color.setRGB(now % 2 < 1 ? 1 : 0.2, 0.2, 0.2); }, // against the palette's rule
  };
  const root = new THREE.Group();
  for (const m of [red, blue, green, green]) root.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(Math.random(), 0, 0), m));
  root.userData.flash = red;
  const r = mergeStill(THREE, root, { mod, palette });
  assert.equal(r.after, 2, 'blue and green joined, the changing red left alone');
  let redLeft = 0;
  root.traverse(o => { if (o.isMesh && o.material === red) redLeft++; });
  assert.equal(redLeft, 1);
});

test('the near-future block set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('future-block'));
  const set = JSON.parse(readFileSync(join(root, 'sets/future-block/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty());
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('future-block', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 14);
    assert.equal(res.missed, 0);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, 0);
  }
});
