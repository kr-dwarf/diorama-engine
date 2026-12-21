// 0.40: a lighter shadow pass. Copies far away throw no shadow, and copies in the middle distance are drawn in full
// but throw their shadow from a rough copy that only the sun's shadow camera sees. And a ninth set, the shop street.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';
import { bigTown } from '../../tools/profile.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createBatcher } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);
const empty = (w = 24, d = 24) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });
const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

// 40 copies of a ball in a row along x: x < 10 near, < 20 middle, < 30 far, the rest not drawn
function ballRow() {
  const group = new THREE.Group();
  const ball = () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshStandardMaterial());
    m.castShadow = true;
    return m;
  };
  const b = createBatcher({ group, makeVariant: () => ball(), variantOf: () => 0, state: {}, onFail: (k, e) => { throw new Error(e); } });
  b.create('ball', { meta: {} });
  for (let i = 0; i < 40; i++) {
    const h = new THREE.Object3D();
    h.position.set(i, 0, 0);
    b.add('ball', `b${i}`, h);
  }
  b.setView(x => (x < 10 ? 3 : x < 20 ? 2 : x < 30 ? 1 : 0));
  b.sync();
  group.updateMatrixWorld(true);
  return { group, b };
}

test('middle-distance copies are drawn in full and throw their shadow from a rough copy the picture never sees', () => {
  const { group, b } = ballRow();
  const meshes = group.children.filter(o => o.isInstancedMesh && o.visible);
  const near = meshes.find(o => o.count === 10 && o.layers.test(new THREE.Layers()) && o.userData.ids.includes('b0'));
  const mid = meshes.find(o => o.userData.ids.includes('b12') && o.layers.mask === 1);
  const shade = meshes.find(o => o.userData.ids.includes('b12') && o.layers.mask === 2);
  const far = meshes.find(o => o.userData.ids.includes('b25'));
  assert.ok(near && mid && shade && far, 'one mesh for each band, and the shadow twin');
  assert.equal(mid.geometry, near.geometry, 'the picture draws the middle copies in full');
  assert.equal(mid.castShadow, false);
  assert.equal(shade.castShadow, true);
  assert.equal(shade.receiveShadow, false);
  assert.ok(tris(shade.geometry) < tris(mid.geometry), 'the shadow comes from the rough copy');
  assert.equal(far.castShadow, false, 'far copies throw no shadow');
  assert.ok(!meshes.some(o => o.userData.ids.includes('b35')), 'copies turned down are not drawn');
  assert.equal(b.stats().roughShadow, 10);
  assert.equal(b.stats().far, 10);
  // a pick (default layer 0) finds the middle copy in the picture, never its shadow twin
  const ray = new THREE.Raycaster(new THREE.Vector3(12, 5, 0), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(group, true)[0];
  assert.ok(hit, 'the middle copy can be picked');
  assert.equal(hit.object, mid);
  assert.equal(hit.object.userData.ids[hit.instanceId], 'b12');
  b.setFarShadow(true); b.markDirty(); b.sync();
  assert.equal(far.castShadow, true, 'far shadows can be turned back on');
});

test('without a view, nothing is split and no shadow twins are drawn', () => {
  const { group, b } = ballRow();
  b.setView(null); b.sync();
  const shown = group.children.filter(o => o.isInstancedMesh && o.visible);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].count, 40);
  assert.equal(shown[0].castShadow, true);
  assert.equal(b.stats().roughShadow, 0);
});

async function bigOne(opts) {
  const e = makeEngine(opts);
  await e.loadScene(bigTown(200, 2500, 1400));
  e.step(1);
  return e;
}

test('in a big town the shadow pass gets much lighter, and the picture keeps its copies', async () => {
  const e = await bigOne();
  e.fitCamera(); e.nudgeCamera({ zoom: 5 }, { now: true });
  e.setTrim(false);
  const off = e.viewCost();
  e.setTrim(true);
  const on = e.viewCost(), st = e.drawStats();
  assert.ok(off.shadow && on.shadow, 'viewCost counts the shadow pass');
  assert.ok(st.roughShadow > 0, `copies with a rough shadow: ${st.roughShadow}`);
  assert.ok(on.shadow.triangles < off.shadow.triangles * 0.9, `${on.shadow.triangles} of ${off.shadow.triangles}`);
  assert.equal(e.trimView().midPx, 32);
});

test('seen whole, far parts throw no shadow, and turning trimming off brings every shadow back', async () => {
  const e = await bigOne();
  e.fitCamera();
  e.setTrim(false);
  const off = e.viewCost();
  e.setTrim(true);
  const on = e.viewCost();
  assert.ok(on.shadow.triangles < off.shadow.triangles * 0.7, `${on.shadow.triangles} of ${off.shadow.triangles}`);
  e.setTrim(false);
  assert.deepEqual(e.viewCost().shadow, off.shadow, 'shadows of parts drawn alone come back too');
});

test('light mode draws the middle band out further', async () => {
  const e = await bigOne({ light: true });
  e.fitCamera(); e.nudgeCamera({ zoom: 5 }, { now: true });
  assert.equal(e.trimView().midPx, 48);
});

test('the shop street set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('shop-street'));
  assert.ok(idx.sets.length >= 9);
  const set = JSON.parse(readFileSync(join(root, 'sets/shop-street/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty(40, 40));
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('shop-street', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, set.items.length);
    assert.equal(res.missed, 0);
    assert.equal((await e.undo()).ok, true);
    const s = e.serialize();
    assert.equal(s.parts.length, 0);
    assert.equal((s.roads || []).length, 0);
  }
});
