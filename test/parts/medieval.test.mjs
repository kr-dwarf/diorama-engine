// The medieval village pack (0.29) and the view settings that came with it: how the camera feels and light mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const { CAMERA_FEEL } = await import(pathToFileURL(join(root, 'engine/core/engine.js')).href);
const NEW = ['timber-house@1', 'castle-tower@1', 'windmill@1', 'market-stall@1', 'well@1', 'hay-cart@1'];

test('the medieval pack lists its six new parts with names in both languages', () => {
  const idx = JSON.parse(readFileSync(join(root, 'packs/index.json'), 'utf8'));
  assert.ok(idx.packs.includes('medieval'));
  const pack = normalizePack(JSON.parse(readFileSync(join(root, 'packs/medieval/pack.json'), 'utf8')));
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
  }
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const ref of NEW) assert.ok(frozen[ref], `${ref} is frozen`);
});

test('the medieval village opens whole, and people go home and to the market stalls', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('medieval-village'));
  assert.deepEqual(e.brokenList(), []);
  assert.equal(e.count, readScene('medieval-village').parts.length); // 68 parts before 0.49, 74 after
  const places = e.placesState();
  assert.equal(places.filter(p => p.does.includes('shop')).length, 4, 'four stalls');
  assert.equal(places.filter(p => p.does.includes('home')).length, 9, 'nine houses');
  e.clock.play(true);
  const went = new Set();
  for (let i = 0; i < 30; i++) {
    e.step(600);
    for (const p of e.peopleState()) if (p.goal) went.add(p.goal.act);
  }
  assert.ok(went.has('shop') && went.has('home'), [...went].join(','));
});

test('the windmill turns faster in rain than in fog, the flag waves and the stall covers its goods at night', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 3, ground: { width: 12, depth: 10 }, parts: [], movers: [] });
  assert.ok((await e.place('windmill@1', { gx: 3.5, gz: 3 })).ok);
  assert.ok((await e.place('castle-tower@1', { gx: 8, gz: 3 })).ok);
  assert.ok((await e.place('market-stall@1', { gx: 6, gz: 7.5 })).ok);
  const obj = name => { let o = null; e.scene.traverse(x => { if (!o && x.userData && x.userData[name] !== undefined) o = x; }); return o; };
  const mill = obj('hub'), tower = obj('pivot'), stall = obj('cover');
  assert.ok(mill && tower && stall);
  const turned = weather => { e.setWeather(weather); const a = mill.userData.hub.rotation.z; e.step(60); return Math.abs(mill.userData.hub.rotation.z - a); };
  const fog = turned('fog'), rain = turned('rain');
  assert.ok(rain > fog * 3, `rain ${rain} fog ${fog}`);
  const f0 = tower.userData.pivot.rotation.y;
  e.step(20);
  assert.notEqual(tower.userData.pivot.rotation.y, f0);
  e.clock.set(22);
  e.step(2);
  assert.equal(stall.userData.cover.visible, true);
  assert.equal(stall.userData.goods.visible, false);
  e.clock.set(10);
  e.step(2);
  assert.equal(stall.userData.goods.visible, true);
});

test('the camera zooms toward the pointer, slides along the ground and never leaves the board', async () => {
  assert.ok(CAMERA_FEEL.rotate < 1 && CAMERA_FEEL.damping > 0.08);
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 3, ground: { width: 20, depth: 10 }, parts: [], movers: [] });
  assert.equal(e.controls.zoomToCursor, true);
  assert.equal(e.controls.screenSpacePanning, false);
  const cam = e.camera.position.clone();
  e.controls.target.set(40, -2, -30);
  e.keepViewOnGround();
  assert.deepEqual(e.controls.target.toArray(), [10, 0, -5]);
  // The camera moves with the point it looks at, so the view does not swing
  assert.ok(Math.abs(e.camera.position.x - (cam.x - 30)) < 1e-9);
  assert.ok(Math.abs(e.camera.position.y - (cam.y + 2)) < 1e-9);
  assert.ok(Math.abs(e.camera.position.z - (cam.z + 25)) < 1e-9);
});

test('light mode draws fewer pixels and a smaller shadow map, and can be turned back', async () => {
  let ratio = 0;
  const renderer = { setPixelRatio(r) { ratio = r; }, getPixelRatio: () => ratio, shadowMap: {}, setSize() {}, render() {} };
  globalThis.window.devicePixelRatio = 2;
  try {
    const e = makeEngine({ renderer });
    assert.equal(e.light, false);
    assert.equal(ratio, 2);
    const sun = () => { let s = null; e.scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) s = o; }); return s; };
    assert.equal(sun().shadow.mapSize.x, 2048);
    e.setLight(true);
    assert.equal(e.light, true);
    assert.equal(ratio, 1);
    assert.equal(sun().shadow.mapSize.x, 1024);
    e.setLight(false);
    assert.equal(ratio, 2);
    assert.equal(sun().shadow.mapSize.x, 2048);
    const e2 = makeEngine({ renderer, light: true });
    assert.equal(e2.light, true);
    assert.equal(ratio, 1);
    assert.equal(e2.frameMs(), 0, 'no timing before any picture');
  } finally {
    globalThis.window.devicePixelRatio = 1;
  }
});
