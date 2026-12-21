// 0.35: people and children drawn with fewer meshes (person-basic@2, child@2: the same picture as @1 in 7 meshes
// instead of 14 and 15), the example scenes and new people use them, and a fourth set, the 1980s alley.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { poseHeld } = await import(pathToFileURL(join(root, 'engine/systems/held.js')).href);
const part = ref => import(pathToFileURL(join(root, 'parts', ref, 'part.js')).href);
const pal = createPalette(THREE);
const ctx = () => ({ THREE, palette: pal, mat: pal.mat, rng: () => 0.5, cell: 1 });
const empty = (w = 40, d = 40) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });

// Every visible triangle in world space with its colour (from the vertex or the material), sorted
function picture(obj) {
  obj.updateMatrixWorld(true);
  const out = [], v = new THREE.Vector3();
  let meshes = 0;
  obj.traverseVisible(o => {
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const P = g.attributes.position, C = g.attributes.color;
    for (let t = 0; t < P.count; t += 3) {
      const pts = [];
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, t + k).applyMatrix4(o.matrixWorld); pts.push(v.toArray().map(x => x.toFixed(4)).join(',')); }
      const c = C ? [C.getX(t), C.getY(t), C.getZ(t)] : [o.material.color.r, o.material.color.g, o.material.color.b];
      out.push(pts.sort().join('|') + '#' + c.map(x => x.toFixed(3)).join(','));
    }
  });
  return { tris: out.sort(), meshes };
}
const STATES = [{ action: 'walk', phase: 0.9 }, { action: 'sit' }, { action: 'post', carry: 'letter' }, { action: 'walk', phase: 2, carry: 'bag' }, { action: 'stand' }];

test('person-basic@2 and child@2 draw the same picture as @1 in 7 meshes', async () => {
  for (const name of ['person-basic', 'child']) {
    const a = await part(`${name}@1`), b = await part(`${name}@2`);
    assert.deepEqual(b.meta.params, a.meta.params, `${name}: the same settings`);
    assert.equal(b.meta.age, a.meta.age);
    for (let s = 0; s < 12; s++) {
      const p = { skin: s % 5, hair: s % 6, style: s % 3, top: (s * 3) % 8, bottom: s % 5, hat: (s >> 1) % 3 };
      for (const st of STATES) {
        const A = a.build(ctx(), p), B = b.build(ctx(), p);
        a.pose(A, st); b.pose(B, st);
        const pa = picture(A), pb = picture(B);
        assert.deepEqual(pb.tris, pa.tris, `${name} ${JSON.stringify(p)} ${st.action}: same triangles and colours`);
        assert.ok(pb.meshes <= 8 && pb.meshes < pa.meshes, `${name}: ${pa.meshes} -> ${pb.meshes} meshes`);
      }
    }
  }
});

test('things in the hand still go in the right hand of the new people', async () => {
  for (const ref of ['person-basic@2', 'child@2']) {
    const mod = await part(ref);
    const obj = mod.build(ctx(), {});
    const mv = { obj, mod, m: { id: 'p1' } };
    mod.pose(obj, { action: 'walk', phase: 1 });
    poseHeld(mv, { action: 'walk', phase: 1, carry: 'fish', umbrella: true });
    assert.ok(mv.held.hand === obj.userData.arms[1], `${ref}: the fish goes in the hand`);
    assert.ok(mv.held.things.fish.visible && mv.held.things.umbrella.visible);
  }
});

test('the example scenes use the new people, and draw fewer meshes', async () => {
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const name of ['city-1980s', 'harbor', 'future-city', 'medieval-village', 'railway-town', 'steam-valley', 'seaside-town']) {
    const s = readScene(name);
    const text = JSON.stringify(s);
    assert.ok(!text.includes('person-basic@1') && !text.includes('child@1'), `${name}: no @1 people left`);
    assert.ok(s.movers.some(m => m.part === 'person-basic@2'), `${name}: has people`);
    assert.equal(s.pins['person-basic@2'], frozen['person-basic@2'], `${name}: pinned to the frozen person`);
  }
  // 0.34 drew railway-town with 589 meshes and harbor with 528
  for (const [name, before] of [['railway-town', 589], ['harbor', 528]]) {
    const e = makeEngine();
    await e.loadScene(readScene(name));
    let n = 0;
    e.scene.traverse(o => { if (o.isMesh) n++; });
    assert.ok(n < before - 40, `${name}: ${before} -> ${n} meshes`);
  }
});

test('old scenes with @1 people still load and walk', async () => {
  const e = makeEngine();
  const s = empty(12, 12);
  s.parts.push({ id: 'h1', part: 'house-basic@1', at: [2, 2] });
  s.movers.push({ id: 'p1', part: 'person-basic@1', at: [6, 6], params: {} }, { id: 'p2', part: 'person-basic@2', at: [7, 6], params: {} });
  await e.loadScene(s);
  e.step(5);
  assert.equal(e.peopleState().length, 2);
});

test('the 1980s alley set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('alley-1980s'));
  const set = JSON.parse(readFileSync(join(root, 'sets/alley-1980s/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty());
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('alley-1980s', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 13);
    assert.equal(res.missed, 0);
    assert.equal((await e.undo()).ok, true);
    const after = e.serialize();
    assert.equal(after.parts.length, 0);
    assert.equal((after.roads || []).length, 0);
  }
});
