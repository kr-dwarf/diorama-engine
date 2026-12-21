// 0.39: lighter on a weak laptop. Parts too small to see from where the camera is, or off screen with no shadow
// reaching the view, are left out of the picture, and copies drawn together that are far away use a rough copy of
// their shape with fewer triangles. Nothing changes up close or in the example scenes. And an eighth set, the
// station square.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';
import { bigTown } from '../../tools/profile.mjs';
import { costs, VIEWS } from '../../tools/view-cost.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { roughShape } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);
const empty = (w = 24, d = 24) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });

async function bigOne(opts) {
  const e = makeEngine(opts);
  await e.loadScene(bigTown(200, 2500, 1400));
  e.step(1);
  return e;
}

test('close to a street, most of a big town is left out and far fewer triangles are drawn', async () => {
  const e = await bigOne();
  e.fitCamera(); e.nudgeCamera({ zoom: 10, tilt: -15 }, { now: true });
  e.setTrim(false);
  const off = e.viewCost(), st0 = e.drawStats();
  assert.equal(st0.hidden, 0);
  assert.equal(st0.far, 0);
  e.setTrim(true);
  const on = e.viewCost(), st = e.drawStats();
  assert.ok(st.hidden > 1000, `copies left out: ${st.hidden}`);
  assert.ok(on.triangles < off.triangles * 0.8, `${on.triangles} of ${off.triangles}`);
  assert.equal(st.copies, st0.copies, 'nothing is taken out of the world, only out of the picture');
  e.fitCamera();
  e.trimView();
  const whole = e.drawStats();
  assert.ok(whole.far > 100, `far copies drawn rough: ${whole.far}`);
  e.setTrim(false);
  const back = e.drawStats();
  assert.equal(back.hidden, 0);
  assert.equal(back.far, 0);
});

test('a copy that can still be clicked is drawn where its part stands', async () => {
  const e = await bigOne();
  e.fitCamera(); e.nudgeCamera({ zoom: 6 }, { now: true });
  e.trimView(); e.drawStats();
  const parts = new Map(e.serialize().parts.map(p => [p.id, p]));
  const m = new THREE.Matrix4(), at = new THREE.Vector3();
  let seen = 0;
  e.scene.updateMatrixWorld(true);
  e.scene.traverseVisible(o => {
    if (!o.isInstancedMesh || !o.userData.batch) return;
    const ids = o.userData.ids || [];
    assert.ok(ids.length >= o.count, 'one id for every copy drawn');
    for (let k = 0; k < o.count; k += 7) {
      const id = ids[k];
      assert.ok(parts.has(id), `copy ${k} belongs to a part`);
      o.getMatrixAt(k, m); m.premultiply(o.matrixWorld);
      at.setFromMatrixPosition(m);
      const t = e.track(id);
      assert.ok(Math.hypot(at.x + 100 - t.x, at.z + 100 - t.z) < 6, `${id} drawn near where it stands`);
      seen++;
    }
  });
  assert.ok(seen > 50, `copies checked: ${seen}`);
});

test('edits, removing and loading again with parts left out', async () => {
  const e = await bigOne();
  e.fitCamera(); e.nudgeCamera({ zoom: 10 }, { now: true });
  e.trimView();
  const before = e.drawStats();
  const id = e.serialize().parts.find(p => p.part.startsWith('house')).id;
  assert.notEqual(e.remove({ kind: 'part', id }), false);
  e.trimView();
  const after = e.drawStats();
  assert.equal(after.parts, before.parts - 1);
  assert.equal(after.copies, before.copies - 1);
  await e.loadScene(empty());
  const st = e.drawStats();
  assert.equal(st.hidden, 0, 'a new scene starts with nothing left out');
  assert.equal(st.far, 0);
  const off = makeEngine({ trim: false });
  await off.loadScene(bigTown(200, 2500, 1400));
  off.step(1); off.fitCamera(); off.nudgeCamera({ zoom: 10 }, { now: true });
  off.trimView();
  assert.equal(off.drawStats().hidden, 0, 'trim: false draws everything');
});

test('light mode leaves out more', async () => {
  const a = await bigOne(), b = await bigOne({ light: true });
  for (const e of [a, b]) { e.fitCamera(); e.nudgeCamera({ zoom: 5 }, { now: true }); }
  const ia = a.trimView(), ib = b.trimView();
  assert.equal(ia.minPx, 1.5);
  assert.equal(ib.minPx, 3);
  assert.ok(b.viewCost().triangles <= a.viewCost().triangles);
});

test('the rough copy of a shape has fewer triangles, and small shapes are left as they are', () => {
  const ball = new THREE.SphereGeometry(1, 24, 16);
  const mat = new THREE.MeshStandardMaterial();
  const rough = roughShape(ball, 0.4, mat);
  const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  assert.ok(rough, 'a ball gets a rough copy');
  assert.ok(tris(rough) < tris(ball) * 0.6, `${tris(rough)} of ${tris(ball)}`);
  assert.ok(rough.attributes.normal, 'with its light worked out');
  assert.equal(roughShape(new THREE.BoxGeometry(1, 1, 1), 0.4, mat), null, 'a box is already as simple as it gets');
  assert.equal(roughShape(ball, 0.4, [mat, mat]), null);
});

test('the example scenes draw exactly as before from all three looks', async () => {
  // The big land (0.66) is new and made to be big: test/speed/v066.test.mjs looks at it. The theme city (0.86) is wider than
  // the street look, so some of it is out of view and left out there: test/parts/v086.test.mjs looks at it
  // 0.90: the examples that grew are read as they were (test/fixtures/scenes-0.89); the big city is new and big
  for (const f of readdirSync(join(root, 'scenes')).filter(f => f.endsWith('.scene.json') && !['big-land.scene.json', 'theme-city.scene.json', 'big-city.scene.json'].includes(f))) {
    const c = await costs(readScene(f.replace('.scene.json', '')));
    for (const [v] of VIEWS) {
      // 0.40: the picture is the same; the shadow pass may only get lighter
      // 0.79: a few small parts are their true size now (postbox@2 is half as tall), so from the whole ground some are a
      // few pixels across and drawn from their rough copy, as any small far part is (0.64); only those lose triangles
      if (c[v].rough) assert.ok(c[v].on.triangles <= c[v].off.triangles && c[v].off.triangles - c[v].on.triangles < 400 * c[v].rough, `${f} ${v}`);
      else assert.equal(c[v].on.triangles, c[v].off.triangles, `${f} ${v}`);
      assert.equal(c[v].on.copies, c[v].off.copies, `${f} ${v}`);
      if (c[v].on.shadow) assert.ok(c[v].on.shadow.triangles <= c[v].off.shadow.triangles, `${f} ${v} shadow`);
    }
  }
});

test('the station square set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('station-square'));
  assert.ok(idx.sets.length >= 8);
  const set = JSON.parse(readFileSync(join(root, 'sets/station-square/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty(40, 40));
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('station-square', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 14);
    assert.equal(res.missed, 0);
    assert.equal((await e.undo()).ok, true);
    const s = e.serialize();
    assert.equal(s.parts.length, 0);
    assert.equal((s.roads || []).length, 0);
  }
});
