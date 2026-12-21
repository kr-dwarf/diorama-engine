// 0.34: still pieces joined inside the group that moves them (sails, limbs, wheels), a long run that stays level,
// and a third set, the market square.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeEngine, root, readScene } from '../headless.mjs';

const empty = (w = 40, d = 40) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });
function drawn(e) {
  e.drawStats();
  e.scene.updateMatrixWorld(true);
  let meshes = 0, tris = 0;
  const byColor = new Map();
  e.scene.traverseVisible(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    meshes++;
    const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += t;
    const C = o.material.vertexColors && g.attributes.color;
    if (!C || !o.material.color) {
      const c = o.material.color ? o.material.color.getHexString() : '-';
      byColor.set(c, (byColor.get(c) || 0) + t);
    } else {
      // 0.36: pieces of several colors joined with their colors in the corners
      for (let k = 0; k < t; k++) {
        const v = g.index ? g.index.getX(k * 3) : k * 3;
        const c = o.material.color.clone().multiply(o.material.color.clone().setRGB(C.getX(v), C.getY(v), C.getZ(v))).getHexString();
        byColor.set(c, (byColor.get(c) || 0) + 1);
      }
    }
  });
  return { meshes, tris, byColor };
}

test('pieces that move only with their group are joined inside it: fewer meshes than 0.33, the same picture', async () => {
  // 0.33 drew medieval-village with 568 of 1362 meshes and seaside-town with 604 of 980
  for (const [name, most] of [['medieval-village', 0.4], ['seaside-town', 0.56]]) {
    const a = makeEngine({ merge: false }); await a.loadScene(readScene(name)); a.step(30);
    const b = makeEngine(); await b.loadScene(readScene(name)); b.step(30);
    const A = drawn(a), B = drawn(b);
    assert.ok(B.meshes < A.meshes * most, `${name}: ${A.meshes} -> ${B.meshes} meshes`);
    assert.equal(B.tris, A.tris, `${name}: same triangles`);
    for (const [c, t] of A.byColor) assert.ok(Math.abs((B.byColor.get(c) || 0) - t) < 0.5, `${name}: color ${c} keeps its triangles`);
  }
});

test('a joined piece inside a moving group still moves with it', async () => {
  const e = makeEngine();
  await e.loadScene({ ...empty(20, 20), parts: [{ id: 'm', part: 'windmill@1', at: [5, 5] }] });
  e.step(5);
  e.scene.updateMatrixWorld(true);
  const inside = [];
  e.scene.traverse(o => { if (o.isMesh && o.userData.merged && o.parent && !o.parent.userData.partId) inside.push(o); });
  assert.ok(inside.length > 0, 'the sails are joined inside their own group');
  const before = inside.map(o => o.matrixWorld.clone());
  e.step(60);
  e.scene.updateMatrixWorld(true);
  assert.ok(inside.some((o, i) => !o.matrixWorld.equals(before[i])), 'the sails still turn');
});

test('people keep walking once their limbs are joined', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('railway-town'));
  e.step(5);
  const people = [];
  e.scene.traverse(o => { if (o.userData.moverId && /person|child/.test(o.userData.moverId)) people.push(o); });
  assert.ok(people.length > 0);
  const where = people.map(p => p.position.clone());
  e.step(300);
  assert.ok(people.some((p, i) => p.position.distanceTo(where[i]) > 0.1), 'people move');
  for (const p of people) {
    let n = 0;
    p.traverse(o => { if (o.isMesh) n++; });
    assert.ok(n <= 24, `${p.userData.moverId}: ${n} meshes`);
  }
});

test('the market square set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('market-square'));
  const set = JSON.parse(readFileSync(join(root, 'sets/market-square/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8'));
  const names = new Set(Object.keys(frozen.parts || frozen));
  for (const it of set.items) assert.ok(names.has(it.ref), `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty());
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('market-square', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 14);
    assert.equal(res.missed, 0);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, 0);
  }
});

test('a long run stays level: memory and meshes do not pile up, and sets put down and undone leave nothing behind', () => {
  const r = spawnSync(process.execPath, ['--expose-gc', join(root, 'tools/soak.mjs'), '--minutes', '10', '--edit'], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /level: memory and meshes stayed steady/);
});
