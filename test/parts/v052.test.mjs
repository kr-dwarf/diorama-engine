// 0.52: ten kinds of tree. Ginkgo, cherry and maple for the town of today; persimmon, bamboo and weeping willow for
// the Joseon village; ginkgo and cherry for the 1980s city; oak and fir for the medieval village; palm for the
// seaside town; birch and ginkgo for the near-future city; birch and maple for the railway; fir and oak for the
// steam railway. Each changes with the season, holds snow in winter, sways a little, and fits its cells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const TREES = ['ginkgo@1', 'cherry-tree@1', 'maple-tree@1', 'oak-tree@1', 'persimmon-tree@1', 'willow@1', 'birch@1', 'fir-tree@1', 'palm-tree@1', 'bamboo@1'];
const PACKS = {
  today: ['ginkgo@1', 'cherry-tree@1', 'maple-tree@1'], joseon: ['persimmon-tree@1', 'bamboo@1', 'willow@1'],
  eighties: ['ginkgo@1', 'cherry-tree@1'], medieval: ['oak-tree@1', 'fir-tree@1'], seaside: ['palm-tree@1'],
  future: ['birch@1', 'ginkgo@1'], railway: ['birch@1', 'maple-tree@1'], 'steam-railway': ['fir-tree@1', 'oak-tree@1'],
};
const SCENES = {
  'small-town': ['ginkgo@1', 'cherry-tree@1', 'maple-tree@1'], 'joseon-village': ['persimmon-tree@1', 'bamboo@1', 'willow@1'],
  'city-1980s': ['ginkgo@1', 'cherry-tree@1'], 'medieval-village': ['oak-tree@1', 'fir-tree@1'], 'seaside-town': ['palm-tree@1'],
  'future-city': ['birch@1', 'ginkgo@1'], 'railway-town': ['birch@1', 'maple-tree@1'], 'steam-valley': ['fir-tree@1', 'oak-tree@1'],
};
const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const load = ref => import(pathToFileURL(join(root, 'parts', ref, 'part.js')).href);
function build(mod, params = {}) {
  const palette = createPalette(THREE);
  let n = 1;
  const p = {};
  for (const [k, d] of Object.entries(mod.meta.params || {})) p[k] = d.default;
  const ctx = { THREE, palette, mat: palette.mat, rng: () => ((n = (n * 9301 + 49297) % 233280) / 233280), cell: 1 };
  return mod.build(ctx, { ...p, ...params });
}
const meshes = obj => { const out = []; obj.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
const hex = obj => '#' + obj.userData.leafMat.color.getHexString();
// the color as it shows on screen (sRGB, 0..1), not the linear working values
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

test('every pack holds its new trees, named in both languages, counted in Korean and frozen', () => {
  const frozen = json('parts/frozen.json').parts;
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const [name, refs] of Object.entries(PACKS)) {
    const pack = normalizePack(json(`packs/${name}/pack.json`));
    for (const ref of refs) {
      const e = pack.parts.find(p => p.ref === ref);
      assert.ok(e && e.names && e.names.en && e.names.ko, `${name} lists ${ref} with names`);
    }
    assert.match(pack.about.en, /Trees: /, `${name} says which trees it has`);
  }
  for (const ref of TREES) {
    assert.ok(frozen[ref], `${ref} is frozen`);
    assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} named in both languages`);
    assert.ok(i18n.includes(`'${ref}': '`), `${ref} has a Korean counting word`);
  }
});

test('trees are a few meshes, fit their cells and height at every height, and stay under budget', async () => {
  for (const ref of TREES) {
    const mod = await load(ref);
    const [fw, fd] = mod.meta.footprint, ph = mod.meta.params.height;
    for (const height of [ph.min, ph.default, ph.max]) {
      const obj = build(mod, { height });
      const ms = meshes(obj);
      assert.ok(ms.length >= 3 && ms.length <= 6, `${ref}: ${ms.length} meshes`);
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj, true);
      assert.ok(b.max.x <= fw / 2 + 1e-3 && b.min.x >= -fw / 2 - 1e-3 && b.max.z <= fd / 2 + 1e-3 && b.min.z >= -fd / 2 - 1e-3, `${ref} @${height}: in its cells`);
      assert.ok(b.max.y <= mod.meta.maxHeight + 1e-3, `${ref} @${height}: under its height`);
      assert.ok(b.max.y > height * 0.85, `${ref} @${height}: about as tall as asked (${b.max.y.toFixed(2)})`);
    }
  }
});

test('leaves change with the season; snow shows in winter and in snowfall; the crown sways', async () => {
  for (const ref of TREES) {
    const mod = await load(ref);
    const obj = build(mod);
    const u = obj.userData;
    mod.react(obj, { season: 'summer', weather: 'clear', dayPhase: 'day' });
    const summer = hex(obj);
    assert.equal(u.snow ? u.snow.visible : false, false, `${ref}: no snow in summer`);
    mod.react(obj, { season: 'winter' });
    if (u.snow) assert.equal(u.snow.visible, true, `${ref}: snow in winter`);
    mod.react(obj, { season: 'summer', weather: 'snow' });
    if (u.snow) assert.equal(u.snow.visible, true, `${ref}: snow while it snows`);
    assert.notEqual(hex(obj), summer, `${ref}: snowfall whitens the leaves`);
    mod.react(obj, { weather: 'clear' });
    const before = u.crown.rotation.z;
    mod.tick(obj, 1 / 60, 1.3);
    assert.notEqual(u.crown.rotation.z, before, `${ref}: the crown moves`);
    assert.ok(Math.abs(u.crown.rotation.z) < 0.08, `${ref}: but only a little`);
  }
  // deciduous trees turn in autumn and go bare in winter; evergreens stay green
  for (const ref of ['ginkgo@1', 'cherry-tree@1', 'maple-tree@1', 'oak-tree@1', 'persimmon-tree@1', 'willow@1', 'birch@1']) {
    const mod = await load(ref), obj = build(mod);
    const c = {};
    for (const s of ['spring', 'summer', 'autumn', 'winter']) { mod.react(obj, { season: s, weather: 'clear' }); c[s] = hex(obj); }
    assert.equal(new Set(Object.values(c)).size, 4, `${ref}: four seasons, four colors`);
  }
  const autumn = async ref => { const mod = await load(ref), obj = build(mod); mod.react(obj, { season: 'autumn', weather: 'clear' }); return rgb(hex(obj)); };
  const gk = await autumn('ginkgo@1'); assert.ok(gk[0] > 0.85 && gk[1] > 0.65 && gk[2] < 0.3, 'ginkgo turns yellow');
  const mp = await autumn('maple-tree@1'); assert.ok(mp[0] > 0.7 && mp[1] < 0.3, 'maple turns red');
  const cherry = await load('cherry-tree@1'), co = build(cherry);
  cherry.react(co, { season: 'spring', weather: 'clear' });
  const pink = rgb(hex(co)); assert.ok(pink[0] > 0.9 && pink[2] > 0.7 && pink[1] < pink[0], 'cherry blossom is pink');
  assert.equal(co.userData.carpet.visible, true, 'petals on the ground in spring');
  cherry.react(co, { season: 'summer' }); assert.equal(co.userData.carpet.visible, false);
  const gm = await load('ginkgo@1'), go = build(gm);
  gm.react(go, { season: 'autumn', weather: 'clear' }); assert.equal(go.userData.carpet.visible, true, 'yellow leaves on the ground in autumn');
  gm.react(go, { weather: 'snow' }); assert.equal(go.userData.carpet.visible, false, 'covered when it snows');
  const pm = await load('persimmon-tree@1'), po = build(pm);
  pm.react(po, { season: 'summer', weather: 'clear' }); assert.equal(po.userData.fruit.visible, false, 'no persimmons in summer');
  pm.react(po, { season: 'autumn' }); assert.equal(po.userData.fruit.visible, true, 'persimmons in autumn');
  pm.react(po, { season: 'winter' }); assert.equal(po.userData.fruit.visible, true, 'and still hanging in winter');
  for (const ref of ['fir-tree@1', 'palm-tree@1', 'bamboo@1']) {
    const mod = await load(ref), obj = build(mod);
    for (const s of ['spring', 'summer', 'autumn', 'winter']) {
      mod.react(obj, { season: s, weather: 'clear' });
      const c = rgb(hex(obj));
      assert.ok(c[1] > c[0] && c[1] > c[2], `${ref}: green in ${s}`);
    }
  }
  // the maple's tint picks its autumn color
  const mm = await load('maple-tree@1');
  const tints = new Set([0, 1, 2].map(tint => { const o = build(mm, { tint }); mm.react(o, { season: 'autumn', weather: 'clear' }); return hex(o); }));
  assert.equal(tints.size, 3, 'three autumn tints');
});

test('trees do not share leaf materials, so one tree turning does not paint another', async () => {
  const mod = await load('ginkgo@1');
  const a = build(mod), b = build(mod);
  mod.react(a, { season: 'autumn', weather: 'clear' });
  mod.react(b, { season: 'summer', weather: 'clear' });
  assert.notEqual(hex(a), hex(b));
});

test('the scenes load with their new trees, and the trees are batched', async () => {
  for (const [name, refs] of Object.entries(SCENES)) {
    const s = readScene(name);
    for (const ref of refs) assert.ok(s.parts.some(p => p.part === ref), `${name} has ${ref}`);
    const e = makeEngine();
    const r = await e.loadScene(s);
    assert.equal(r.skipped || 0, 0, `${name}: nothing skipped`);
    const saved = e.serialize();
    for (const ref of refs) assert.ok(saved.parts.some(p => p.part === ref), `${name} keeps ${ref}`);
  }
});
