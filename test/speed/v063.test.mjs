// 0.63: the ground in squares. The top of the ground is drawn as squares of 64 x 64 cells; road marks, round road
// ends, bridges and the rail bed are cut the same way, so what the camera does not see is left out of the picture.
// A ground of more than 16 squares builds a square's shape only once the camera sees it. Every example scene is one
// square and looks exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const G = await import(pathToFileURL(resolve(root, 'engine/ground/ground.js')).href);
const { splitByChunks, chunkOf } = await import(pathToFileURL(resolve(root, 'engine/core/chunks.js')).href);
const { bigTown } = await import(pathToFileURL(resolve(root, 'tools/profile.mjs')).href);
const pal = { colors: new Proxy({}, { get: () => '#88aa66' }), mat: () => new THREE.MeshStandardMaterial() };
const rng = () => { let i = 0; return () => ((i++ * 9301 + 49297) % 233280) / 233280; };
const hilly = (w, d) => ({ width: w, depth: d, heights: { hills: [{ at: [w * 0.3, d * 0.4], radius: 20, height: 5 }, { at: [w * 0.7, d * 0.6], radius: 30, height: 3 }, { at: [64, 50], radius: 12, height: 2 }] } });
const corners = gr => {
  const w = gr.width, d = gr.depth, H = new Float32Array((w + 1) * (d + 1));
  for (let z = 0; z <= d; z++) for (let x = 0; x <= w; x++) H[z * (w + 1) + x] = gr.heightAt(x, z);
  return H;
};
const area = geo => {
  const p = geo.attributes.position.array, ix = geo.index.array;
  let a = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const [i, j, k] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3];
    a += Math.abs((p[j] - p[i]) * (p[k + 2] - p[i + 2]) - (p[k] - p[i]) * (p[j + 2] - p[i + 2])) / 2;
  }
  return a;
};

test('every example scene draws its ground as one square with the very shape it had', () => {
  // The big land (0.66) is new and made to be big: test/speed/v066.test.mjs looks at it
  const names = readdirSync(resolve(root, 'scenes')).filter(f => f.endsWith('.scene.json') && !['big-land.scene.json', 'big-city.scene.json'].includes(f)); // 0.90: the big city is test/core/v090's
  assert.ok(names.length >= 18);
  for (const f of names) {
    const s = readScene(f.replace('.scene.json', ''));
    const gr = G.createGround(THREE, s.ground, rng(), pal);
    assert.equal(gr.top.children.length, 1, f);
    assert.equal(gr.chunkInfo().total, 1, f);
    const a = gr.top.children[0].geometry, b = G.topShape(THREE, gr.width, gr.depth, corners(gr));
    assert.deepEqual([...a.attributes.position.array], [...b.attributes.position.array], f);
    assert.deepEqual([...a.index.array], [...b.index.array], f);
    assert.deepEqual([...a.attributes.uv.array], [...b.attributes.uv.array], f);
    gr.dispose();
  }
});

test('squares of a hilly ground cover it whole and meet point for point', () => {
  const gr = G.createGround(THREE, hilly(150, 100), rng(), pal);
  const info = gr.chunkInfo();
  assert.deepEqual([info.across, info.down, info.total, info.lazy], [3, 2, 6, false]);
  let total = 0;
  for (const m of gr.top.children) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const gx = p[i] + 75, gz = p[i + 2] + 50;
      if (Number.isInteger(gx) && Number.isInteger(gz)) assert.ok(Math.abs(p[i + 1] - gr.heightAt(gx, gz)) < 1e-5);
    }
    const [cx, cz] = m.userData.chunk, w = Math.min(64, 150 - cx * 64), d = Math.min(64, 100 - cz * 64);
    assert.ok(Math.abs(area(m.geometry) - w * d) < 1e-3, `square ${cx},${cz}`);
    total += area(m.geometry);
  }
  assert.ok(Math.abs(total - 150 * 100) < 1e-2);
  // Edge points shared by two squares carry the same height on both sides
  const edge = new Map();
  for (const m of gr.top.children) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const gx = p[i] + 75, gz = p[i + 2] + 50; if (gx % 64 === 0 || gz % 64 === 0) { const k = gx + ',' + gz; if (edge.has(k)) assert.equal(edge.get(k), p[i + 1]); else edge.set(k, p[i + 1]); } }
  }
  gr.dispose();
});

test('a big ground builds only the squares the camera sees, and lets the oldest unseen ones go', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 1, ground: { width: 400, depth: 400 }, parts: [], movers: [] });
  e.step(1);
  e.fitCamera();
  const all = e.trimView().chunks;
  assert.deepEqual([all.total, all.lazy, all.shown], [49, true, 49]);
  e.nudgeCamera({ zoom: 12, tilt: -10 }, { now: true });
  const close = e.trimView().chunks;
  assert.ok(close.shown > 0 && close.shown < 30, `shown ${close.shown}`);
  assert.ok(close.built <= Math.max(G.KEEP_BUILT, close.shown), `built ${close.built}`);
  const ground = e.scene.getObjectByName('ground-top');
  assert.equal(ground.children.filter(m => m.visible).length, close.shown);
  e.setTrim(false);
  assert.equal(e.trimView().chunks.shown, 49);
});

test('a click lands on the ground where its square is not built yet, at the same point', () => {
  const gr = G.createGround(THREE, hilly(700, 300), rng(), pal);
  assert.equal(gr.lazyChunks, true);
  assert.equal(gr.chunkInfo().built, 0, 'nothing built before the camera looks');
  const ray = new THREE.Raycaster();
  const spots = [[100.3, 120.7], [210.5, 120.2], [490.1, 180.9], [300, 64.5]];
  const before = spots.map(([x, z]) => {
    ray.set(new THREE.Vector3(x - 350 + 3, 40, z - 150 + 2), new THREE.Vector3(-3, -40, -2).normalize());
    return gr.raycast(ray);
  });
  gr.setView(null);
  assert.equal(gr.chunkInfo().built, gr.chunkInfo().total);
  spots.forEach(([x, z], i) => {
    ray.set(new THREE.Vector3(x - 350 + 3, 40, z - 150 + 2), new THREE.Vector3(-3, -40, -2).normalize());
    const hit = gr.raycast(ray);
    assert.ok(before[i] && hit && before[i].distanceTo(hit) < 0.05, `${before[i] && before[i].toArray()} / ${hit && hit.toArray()}`);
  });
  gr.dispose();
});

test('new hills give the squares on show their new shape and the rest build it when seen', () => {
  const gr = G.createGround(THREE, { width: 700, depth: 300 }, rng(), pal);
  gr.setView(box => box.min.x < -200 && box.min.z < -100);
  const shown = gr.chunkInfo().shown;
  assert.ok(shown > 0);
  gr.setHills([{ at: [40, 30], radius: 20, height: 4 }]);
  const m = gr.top.children.find(c => c.visible && c.userData.chunk[0] === 0 && c.userData.chunk[1] === 0);
  const p = m.geometry.attributes.position.array;
  let peak = 0;
  for (let i = 1; i < p.length; i += 3) peak = Math.max(peak, p[i]);
  assert.ok(peak > 3, `peak ${peak}`);
  assert.equal(gr.chunkInfo().built, shown, 'hidden squares let their old shape go');
  gr.setView(null);
  const far = gr.top.children.find(c => c.userData.chunk[0] === 10 && c.userData.chunk[1] === 4);
  assert.ok(far, 'a far square builds once seen');
  gr.dispose();
});

test('road marks and round road ends are cut per square on a big town, with nothing lost', async () => {
  const e = makeEngine();
  await e.loadScene(bigTown(200, 0, 0));
  e.step(1);
  const cut = [];
  e.scene.traverse(o => { if (o.isMesh && o.userData.chunk && !o.name.startsWith('ground-top')) cut.push(o); });
  assert.ok(cut.length > 8, `pieces ${cut.length}`);
  for (const o of cut) {
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox, [cx, cz] = o.userData.chunk;
    assert.ok(b.min.x >= cx * 64 - 100 - 2 && b.max.x <= (cx + 1) * 64 - 100 + 2, 'stays in its square');
    assert.ok(b.min.z >= cz * 64 - 100 - 2 && b.max.z <= (cz + 1) * 64 - 100 + 2, 'stays in its square');
  }
  // On an example scene nothing is cut
  const s = makeEngine();
  await s.loadScene(readScene('bridges-and-tunnels'));
  let any = 0;
  s.scene.traverse(o => { if (o.userData && o.userData.chunk && !o.name.startsWith('ground-top')) any++; });
  assert.equal(any, 0);
});

test('cutting keeps every triangle, its order and its colors', () => {
  const g = new THREE.Group(), pos = [], col = [];
  for (let i = 0; i < 40; i++) { const x = i * 5 - 100; pos.push(x, 0, 0, x + 1, 0, 0, x, 0, 1); col.push(i, i, i, i, i, i, i, i, i); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const before = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  before.name = 'marks'; before.renderOrder = 3; before.receiveShadow = true;
  g.add(new THREE.Object3D(), before, new THREE.Object3D());
  const made = splitByChunks(THREE, g, 200, 64);
  assert.equal(made, 4);
  assert.equal(g.children.length, 6);
  assert.ok(!g.children[0].isMesh && !g.children[5].isMesh, 'pieces stand where the mesh stood');
  let tris = 0;
  for (const m of g.children.slice(1, 5)) {
    assert.equal(m.name, 'marks'); assert.equal(m.renderOrder, 3); assert.equal(m.receiveShadow, true);
    const p = m.geometry.attributes.position.array, c = m.geometry.attributes.color.array;
    for (let t = 0; t < p.length; t += 9) assert.equal(c[t], (p[t] + 100) / 5);
    tris += p.length / 9;
    assert.deepEqual(chunkOf(p[0] + 0.3, 0.3, 200, 64), m.userData.chunk);
  }
  assert.equal(tris, 40);
  assert.equal(splitByChunks(THREE, g, 64, 64), 0, 'one square: nothing cut');
});
