// Grounds up to 400 x 400 cells (0.28): they load and run, swaying forests stay cheap to draw, the ground's season
// change does not stall, and the sun's shadows follow the view on a big ground so they stay sharp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const THREE = await import('three');
const { createSky } = await import(pathToFileURL(join(root, 'engine/systems/sky.js')).href);
const { createBatcher } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);

const flat = (w, d) => ({ engine: '0.8', seed: 7, ground: { width: w, depth: d }, parts: [], movers: [] });

test('a 400 x 400 ground with a road, a forest, cars and people loads and runs', async () => {
  const s = flat(400, 400);
  s.ground.roads = [{ from: [2, 200], to: [397, 200], width: 2 }];
  for (let i = 0, k = 0; k < 2000; i++) {
    const x = 1 + (i * 4) % 396, z = 2 + Math.floor((i * 4) / 396) * 4;
    if (z > 396) break;
    if (Math.abs(z - 200) < 4) continue;
    s.parts.push({ id: `t${++k}`, part: 'tree-basic@1', at: [x, z], rotate: 0, params: {} });
  }
  const e = makeEngine();
  await e.loadScene(s);
  assert.equal(e.serialize().ground.width, 400);
  assert.ok((await e.place('car-basic@1', { gx: 300, gz: 201 })).ok);
  assert.ok((await e.place('house-basic@2', { gx: 390, gz: 392 })).ok, 'a house fits in the far corner');
  e.clock.play(true);
  e.step(120);
  const st = e.drawStats();
  assert.ok(st.copies >= 1900, `drawn together: ${st.copies}`);
  assert.ok(st.sceneMeshes < 400, `meshes ${st.sceneMeshes}`);
  // The ground's season change repaints a big ground in a few steps, not every picture
  e.setSeason('winter');
  for (let i = 0; i < 90; i++) e.ground.update(1 / 60);
  assert.equal(e.ground.season, 'winter');
});

test('swaying copies are placed exactly where Matrix4 would put them', () => {
  const group = new THREE.Group();
  const mod = {
    meta: { name: 'sway' },
    build() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshBasicMaterial()); m.position.set(0.3, 1, -0.2); g.add(m); g.userData.m = m; return g; },
    tick(obj, dt, t) { obj.userData.m.rotation.z = Math.sin(t) * 0.2; obj.userData.m.scale.setScalar(1 + 0.1 * Math.cos(t)); },
  };
  const b = createBatcher({ group, makeVariant: () => mod.build(), variantOf: () => 0, state: () => null, onFail() {} });
  b.create('k', mod);
  const holders = [];
  for (let i = 0; i < 40; i++) {
    const h = new THREE.Group();
    h.position.set(i * 1.5, i % 3, -i);
    h.rotation.y = i * 0.7;
    h.scale.set(1, 1 + (i % 4) * 0.1, 1);
    group.add(h); holders.push(h);
    b.add('k', `c${i}`, h);
  }
  b.tick(1 / 60, 1.3);
  b.sync();
  const im = group.children.find(o => o.isInstancedMesh);
  const v = b.variant('k', 'c0');
  v.root.updateMatrixWorld(true);
  const rel = v.obj.userData.m.matrixWorld;
  const want = new THREE.Matrix4(), got = new THREE.Matrix4();
  for (let k = 0; k < im.count; k++) {
    const h = holders[Number(im.userData.ids[k].slice(1))];
    h.updateMatrix();
    want.multiplyMatrices(h.matrix, rel);
    im.getMatrixAt(k, got);
    for (let j = 0; j < 16; j++) assert.ok(Math.abs(want.elements[j] - got.elements[j]) < 1e-5, `copy ${k}, entry ${j}`);
  }
});

test('shadows cover a small ground whole, and follow the view on a big one', () => {
  const small = createSky(THREE, new THREE.Scene());
  small.setSize(100, 80);
  small.setShadowFocus(30, 20, 15);
  assert.deepEqual(small.shadowBox, { x: 0, z: 0, half: 75 }, 'a small ground keeps one shadow box over all of it');

  const big = createSky(THREE, new THREE.Scene());
  big.setSize(400, 400);
  assert.equal(big.shadowBox.half, 300, 'whole ground until the view is known');
  big.setShadowFocus(120, -80, 20);
  const near = big.shadowBox;
  assert.ok(near.half >= 30 && near.half < 60, `close up: ${near.half}`);
  assert.ok(Math.abs(near.x - 120) < 0.1 && Math.abs(near.z + 80) < 0.1, 'centered on what the camera looks at');
  // Snapped to the shadow map's pixels, so small camera moves do not make shadows shimmer
  const texel = (2 * near.half) / 2048;
  assert.ok(Math.abs(near.x / texel - Math.round(near.x / texel)) < 1e-6);
  big.setShadowFocus(120.01, -80, 20.5);
  assert.equal(big.shadowBox.half, near.half, 'the box changes size in steps');
  big.setShadowFocus(0, 0, 900);
  assert.deepEqual(big.shadowBox, { x: 0, z: 0, half: 300 }, 'zoomed out, the whole ground again');
  big.update(12, 1 / 60);
});
