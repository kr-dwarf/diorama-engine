// 0.54: people of the world. Ten people in traditional dress (hanbok, kimono, qipao, ao dai, sari, boubou, deel,
// Andean poncho, kilt, Alpine tracht), drawn plainly. Skin and hair are their own choices, so any skin and any hair
// go with any dress. A new pack (world) and an example scene (world square); hanbok also joins today and joseon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';
import * as THREE from '../../vendor/three.module.min.js';

const { metaCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { makeRng } = await import(pathToFileURL(resolve(root, 'engine/core/rng.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

const DRESSES = ['hanbok', 'kimono', 'qipao', 'ao-dai', 'sari', 'boubou', 'deel', 'poncho', 'kilt', 'tracht'];
const CUTS = { hanbok: 2, tracht: 2 };
const palette = createPalette(THREE);
const ctx = seed => ({ THREE, palette, mat: palette.mat, rng: makeRng(seed), cell: 1 });
const colorsOf = obj => { const s = new Set(); obj.traverse(o => { if (o.isMesh && o.geometry.attributes.color) { const c = o.geometry.attributes.color; for (let i = 0; i < c.count; i += 6) s.add([c.getX(i), c.getY(i), c.getZ(i)].map(v => v.toFixed(3)).join()); } }); return s; };

test('each dress is a person on foot with free skin, hair and colors', async () => {
  for (const d of DRESSES) {
    const m = (await mod(`${d}@1`)).meta;
    assert.ok(metaCheck(m).ok, d);
    assert.equal(m.kind, 'mover'); assert.equal(m.travel, 'foot');
    assert.deepEqual(m.footprint, [1, 1]);
    for (const p of ['skin', 'hair', 'style', 'tone']) assert.ok(m.params[p], `${d} has ${p}`);
    assert.equal(m.params.skin.max, 4); assert.equal(m.params.hair.max, 5);
    assert.equal(!!m.params.cut, !!CUTS[d], `${d}: cut only where the dress has two cuts`);
    assert.ok(!m.job, `${d} is not a job`);
  }
});

test('any skin and any hair go with any dress, and the dress stays the same', async () => {
  for (const d of DRESSES) {
    const m = await mod(`${d}@1`);
    const base = colorsOf(m.build(ctx(1), { skin: 0, hair: 0, tone: 0 }));
    const skins = new Set();
    for (let skin = 0; skin <= 4; skin++) for (let hair = 0; hair <= 5; hair++) {
      const cols = colorsOf(m.build(ctx(1), { skin, hair, tone: 0 }));
      skins.add([...cols].sort().join('|'));
      const shared = [...base].filter(c => cols.has(c)).length;
      assert.ok(shared >= base.size - 3, `${d}: skin ${skin}, hair ${hair} keeps the dress colors`);
    }
    assert.ok(skins.size >= 20, `${d}: skin and hair make different people (${skins.size})`);
  }
});

test('in every pose, color and cut each person stays in the cell, and long skirts fold to sit', async () => {
  for (const d of DRESSES) {
    const m = await mod(`${d}@1`);
    for (let tone = 0; tone < 4; tone++) for (let cut = 0; cut < (CUTS[d] || 1); cut++) {
      const obj = m.build(ctx(tone + 7), { tone, cut, skin: tone, hair: tone + 1 });
      for (const action of ['walk', 'stand', 'sit', 'wait', 'post']) for (const carry of [null, 'letter', 'bag']) for (const phase of [0, 1.6, 3.1, 4.7]) {
        m.pose(obj, { action, phase, carry });
        obj.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(obj, true);
        assert.ok(b.min.x >= -0.501 && b.max.x <= 0.501 && b.min.z >= -0.501 && b.max.z <= 0.501, `${d} ${action} tone ${tone} cut ${cut} in its cell`);
        assert.ok(b.max.y <= m.meta.maxHeight + 1e-3 && b.min.y >= -1e-3, `${d} ${action} under its height`);
      }
      let skirt = null; obj.traverse(o => { if (o.userData.skirt) skirt = o; });
      if (!skirt) continue;
      m.pose(obj, { action: 'sit', phase: 0, carry: null }); obj.updateMatrixWorld(true);
      const sitting = new THREE.Box3().setFromObject(skirt, true).max.y - new THREE.Box3().setFromObject(skirt, true).min.y;
      m.pose(obj, { action: 'stand', phase: 0, carry: null }); obj.updateMatrixWorld(true);
      const standing = new THREE.Box3().setFromObject(skirt, true).max.y - new THREE.Box3().setFromObject(skirt, true).min.y;
      assert.ok(sitting < standing, `${d} tone ${tone} cut ${cut}: the skirt folds when sitting`);
    }
  }
});

test('the world pack, hanbok in today and joseon, and the world square scene', async () => {
  const frozen = JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const d of DRESSES) assert.ok(frozen[`${d}@1`], `${d} is frozen`);
  const packFile = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8'));
  const pack = n => packFile(n).parts.map(p => typeof p === 'string' ? p : p.ref);
  assert.ok(JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8')).packs.includes('world'));
  for (const d of DRESSES) assert.ok(pack('world').includes(`${d}@1`), `world has ${d}`);
  for (const n of ['today', 'joseon']) assert.ok(pack(n).includes('hanbok@1'), `${n} has hanbok`);
  const w = packFile('world');
  assert.ok(w.about.en.length <= 600 && w.about.ko.length <= 600);
  for (const p of w.parts) if (typeof p !== 'string') assert.ok(p.names.en && p.names.ko, `${p.ref} has names`);
  const s = readScene('world-square');
  const e = makeEngine(); await e.loadScene(s);
  assert.deepEqual(e.brokenList(), []);
  const parts = new Set(e.serialize().movers.map(m => m.part));
  for (const d of DRESSES) assert.ok(parts.has(`${d}@1`), `world square has ${d}`);
  const skins = new Set(s.movers.filter(m => m.part === 'hanbok@1' || m.part === 'kilt@1').map(m => m.params.skin));
  assert.ok(skins.size >= 2, 'the same dress is worn with different skin');
  e.clock.set(10); for (let i = 0; i < 60; i++) e.step(2);
  assert.ok(e.peopleState().length >= 20);
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  assert.ok(html.includes('value="world-square"'));
  assert.ok(readFileSync(resolve(root, 'app/app.js'), 'utf8').includes("'world-square'"));
  assert.equal((readFileSync(resolve(root, 'app/i18n.js'), 'utf8').match(/'example\.world-square'/g) || []).length, 2);
});

test('world people are the same in two runs', async () => {
  const run = async () => { const e = makeEngine(); await e.loadScene(readScene('world-square')); e.clock.set(9); for (let i = 0; i < 300; i++) e.step(1); return JSON.stringify(e.peopleState()); };
  assert.equal(await run(), await run());
});
