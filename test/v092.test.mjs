// 0.92: from his try of 0.91 on a computer. The sections under the tools show only with Look and the tool's box takes
// the panel; a wider panel on a wide screen; Season and weather and Ground and examples start folded on a computer.
// The plain wheel zooms straight to the middle of the view (Ctrl+wheel still toward the pointer), the point the view
// turns around is eased back over the ground, the view stops sooner when let go, and zoom slows down near its limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, makeEngine } from './headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');
const load = p => import(pathToFileURL(resolve(root, p)).href);
const THREE = await load('vendor/three.module.min.js');
const { OrbitControls } = await load('vendor/addons/controls/OrbitControls.js');
const { CAMERA_FEEL, feelControls, createCameraSteps, wheelZoomStep, zoomRoom } = await load('engine/core/camera.js');

// The desktop block (min-width: 641px) that 0.92 added
const desktop092 = () => {
  const css = read('app/app.css');
  const at = css.indexOf('/* 0.92:');
  assert.ok(at > 0, 'the 0.92 block is in app.css');
  return css.slice(at, css.indexOf('@media (min-width: 1200px)', at));
};

test('on a computer the sections under the tools show only with Look', () => {
  const block = desktop092();
  assert.match(block, /@media \(min-width: 641px\)/);
  for (const sec of ['env', 'world', 'mine', 'video']) {
    assert.ok(block.includes(`#panel:not([data-mode="look"]) .more > details[data-sec="${sec}"]`), sec);
  }
  assert.match(block, /\{ display: none; \}/);
  // Part check results and the scene file are not hidden
  assert.ok(!block.includes('data-sec="reports"') && !block.includes('data-sec="json"'));
  // The sections it hides are the ones in the page
  const html = read('index.html');
  for (const sec of ['env', 'world', 'mine', 'video']) assert.match(html, new RegExp(`<details[^>]*data-sec="${sec}"`), sec);
  // The panel starts in Look and the tool buttons write the tool into it
  assert.match(html, /<aside id="panel" data-mode="look"/);
  assert.match(read('app/app.js'), /\$\('panel'\)\.dataset\.mode = tool;/);
});

test('the tool box is no longer held to 55% of the screen, and the part cards fill the panel with Place', () => {
  const css = read('app/app.css');
  assert.doesNotMatch(css, /max-height: 55vh/);
  const block = desktop092();
  assert.match(block, /#panel\[data-mode="place"\] > #opts \{ display: flex; flex-direction: column; \}/);
  assert.match(block, /#panel\[data-mode="place"\] #picker:not\(\[hidden\]\) \{ flex: 1 1 auto; min-height: 0; \}/);
  assert.match(block, /#picker > \.cards \{ flex: 1 1 auto; min-height: 150px; max-height: none; \}/);
  // The picker is only made a flex box while it shows, so [hidden] still hides it
  assert.doesNotMatch(block, /#picker \{/);
});

test('a wide screen gets a 440 px panel; the phone rules are as they were', () => {
  const css = read('app/app.css');
  assert.match(css, /@media \(min-width: 1200px\) \{\n  #panel \{ width: 440px; \}\n\}/);
  assert.match(css, /#panel \{ position: fixed; right: 16px; top: 16px; width: 360px;/);
  assert.match(css, /@media \(max-width: 640px\) \{\n  #panel \{ left: 0; right: 0; top: auto; bottom: 0; width: auto; max-height: 72%;/);
  assert.match(css, /\.cards \{ display: grid; grid-template-columns: repeat\(auto-fill, minmax\(88px, 1fr\)\); gap: 6px; max-height: 296px;/);
  // 440 px less the panel's and the box's padding and borders holds four 88 px cards and three 6 px gaps; 360 px three
  const inner = w => w - 28 - 2 - 24 - 2;
  const fit = w => Math.floor((inner(w) + 6) / (88 + 6));
  assert.equal(fit(440), 4);
  assert.equal(fit(360), 3);
});

test('Season and weather and Ground and examples start folded on a computer, and a choice made by hand is kept', () => {
  const js = read('app/app.js');
  assert.match(js, /const FOLDED_ON_COMPUTER = \['env', 'world'\];/);
  assert.match(js, /matchMedia\('\(min-width: 641px\)'\)/);
  const at = js.indexOf("document.querySelectorAll('details[data-sec]').forEach");
  const body = js.slice(at, js.indexOf('});', at));
  // The saved choice comes first; only without one does a computer fold them
  assert.ok(body.indexOf("typeof uiState[d.dataset.sec] === 'boolean'") < body.indexOf('FOLDED_ON_COMPUTER.includes'));
  assert.match(body, /uiState\[d\.dataset\.sec\] = d\.open;/);
  // The page still has them open for a phone
  const html = read('index.html');
  assert.match(html, /<details class="sec" data-sec="env" open>/);
  assert.match(html, /<details class="sec" data-sec="world" open>/);
});

test('turning is slower and a drag stops sooner', () => {
  assert.equal(CAMERA_FEEL.rotate, 0.6);
  assert.equal(CAMERA_FEEL.damping, 0.25);
  assert.ok(CAMERA_FEEL.turn < 0.004);
  // What is left of a drag falls under 1% in under half the frames it took in 0.91
  const frames = d => Math.ceil(Math.log(0.01) / Math.log(1 - d));
  assert.ok(frames(CAMERA_FEEL.damping) * 2 <= frames(0.12) + 1, `${frames(CAMERA_FEEL.damping)} against ${frames(0.12)}`);
});

test('a wheel step is as big as before, and zoom has room until near its limits', () => {
  const notch = wheelZoomStep({ deltaY: 100, deltaMode: 0 }, 1.1);
  // OrbitControls zoomed a 100 px notch by 0.95 ^ 1.1
  assert.ok(Math.abs(Math.exp(notch) - 1 / Math.pow(0.95, 1.1)) < 1e-12);
  assert.ok(wheelZoomStep({ deltaY: -100 }) < 0, 'rolling up comes closer');
  assert.ok(Math.abs(wheelZoomStep({ deltaY: 3, deltaMode: 1 }) - wheelZoomStep({ deltaY: 48 })) < 1e-12, 'lines');
  assert.equal(wheelZoomStep({ deltaY: 0 }), 0);
  assert.equal(zoomRoom(50, -0.1, 3, 100), 1);
  assert.equal(zoomRoom(50, 0.1, 3, 100), 1);
  assert.ok(zoomRoom(3.6, -0.1, 3, 100) < 0.5, 'slows near the nearest');
  assert.ok(zoomRoom(90, 0.1, 3, 100) < 0.5, 'slows near the farthest');
  assert.equal(zoomRoom(3, -0.1, 3, 100), 0);
  assert.equal(zoomRoom(3, 0.1, 3, 100), 1, 'going back out is not slowed');
});

test('zooming all the way in slows down step by step and comes to rest at the limit', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 3, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
  const d = () => e.camera.position.distanceTo(e.controls.target);
  const steps = [];
  let was = d();
  for (let i = 0; i < 60; i++) {
    e.nudgeCamera({ zoom: 1 }, { now: true });
    steps.push(Math.log(was / d()));
    was = d();
  }
  assert.ok(d() >= e.controls.minDistance - 1e-9, 'never past the limit');
  assert.ok(d() < e.controls.minDistance * 1.05, `comes to rest near it (${d()})`);
  assert.ok(Math.abs(steps[0] - 0.2) < 1e-9, 'far from the limit a step is a full step');
  const last = steps.slice(-10);
  for (let i = 1; i < last.length; i++) assert.ok(last[i] <= last[i - 1] + 1e-12, 'each step near the limit is smaller');
  // A whole-view nudge goes on working as before
  e.nudgeCamera({ zoom: -1 }, { now: true });
  assert.ok(d() > e.controls.minDistance * 1.05);
});

// A canvas that keeps its listeners and runs them the way a browser does: capture first, then the rest, in order
function fakeCanvas() {
  const ls = [];
  return {
    clientWidth: 800, clientHeight: 600, style: {}, ownerDocument: globalThis.document,
    addEventListener(type, fn, opts) { ls.push({ type, fn, capture: !!(opts && (opts === true || opts.capture)) }); },
    removeEventListener(type, fn) { const i = ls.findIndex(l => l.type === type && l.fn === fn); if (i >= 0) ls.splice(i, 1); },
    setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    getRootNode() { return globalThis.document; },
    fire(type, ev) {
      let stop = false;
      Object.assign(ev, { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() { stop = true; } });
      for (const l of [...ls.filter(l => l.type === type && l.capture), ...ls.filter(l => l.type === type && !l.capture)]) {
        if (stop) break;
        l.fn.call(this, ev);
      }
      return ev;
    },
  };
}
function rig() {
  const canvas = fakeCanvas();
  const camera = new THREE.PerspectiveCamera(35, 800 / 600, 0.5, 2000);
  camera.position.set(30, 8, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  feelControls(controls, false);
  controls.minDistance = 3; controls.maxDistance = 120;
  controls.update();
  const steps = createCameraSteps(THREE, camera, controls, canvas);
  const settle = () => { for (let i = 0; i < 120; i++) { steps.ease(1 / 60); controls.update(); } };
  return { canvas, camera, controls, steps, settle };
}
const dir = (camera, target) => camera.position.clone().sub(target).normalize();
const wheel = (extra = {}) => ({ deltaX: 0, deltaY: 100, deltaMode: 0, clientX: 700, clientY: 120, ctrlKey: false, ...extra });

test('the plain wheel zooms straight along the line to the middle of the view, even off to one side and low', () => {
  const { canvas, camera, controls, settle } = rig();
  const look = controls.target.clone(), d0 = camera.position.distanceTo(look), from = dir(camera, look);
  let starts = 0;
  controls.addEventListener('start', () => { starts++; });
  for (let i = 0; i < 4; i++) {
    const ev = canvas.fire('wheel', wheel({ deltaY: -100 }));
    assert.equal(ev.defaultPrevented, true, 'the page does not scroll');
  }
  assert.equal(starts, 4, 'the start of a zoom is still told (it stops Follow and the hints)');
  settle();
  assert.ok(controls.target.distanceTo(look) < 1e-9, 'the point in the middle stays');
  assert.ok(dir(camera, controls.target).angleTo(from) < 1e-6, 'the camera keeps its direction');
  const want = d0 * Math.exp(4 * wheelZoomStep(wheel({ deltaY: -100 })));
  // (the eased step lets go of the last 1/10000 of a step, as the zoom buttons always have)
  assert.ok(Math.abs(camera.position.distanceTo(look) / want - 1) < 2e-4, `${camera.position.distanceTo(look)} against ${want}`);
  // and back out the same way
  for (let i = 0; i < 4; i++) canvas.fire('wheel', wheel());
  settle();
  assert.ok(Math.abs(camera.position.distanceTo(look) / d0 - 1) < 4e-4);
  assert.ok(dir(camera, controls.target).angleTo(from) < 1e-6);
});

test('Ctrl+wheel is left to OrbitControls and zooms toward the pointer', () => {
  const { canvas, camera, controls, steps, settle } = rig();
  const look = controls.target.clone(), from = dir(camera, look);
  const ev = canvas.fire('wheel', wheel({ deltaY: -40, ctrlKey: true }));
  assert.equal(ev.defaultPrevented, true, 'OrbitControls took it');
  assert.equal(steps.moving, false, 'no eased zoom of our own');
  settle();
  const moved = controls.target.distanceTo(look) > 1e-3 || dir(camera, controls.target).angleTo(from) > 1e-4;
  assert.ok(moved, 'the view went toward the pointer, not straight in');
});

test('a sideways touchpad swipe still turns the view and does not zoom', () => {
  const { canvas, camera, controls, settle } = rig();
  const d0 = camera.position.distanceTo(controls.target);
  const a0 = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  canvas.fire('wheel', wheel({ deltaX: 100, deltaY: 2 }));
  settle();
  const a1 = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  let turned = a1 - a0; turned = Math.atan2(Math.sin(turned), Math.cos(turned));
  assert.ok(Math.abs(Math.abs(turned) - 100 * CAMERA_FEEL.turn) < 1e-6, `turned ${turned}`);
  assert.ok(Math.abs(camera.position.distanceTo(controls.target) - d0) < 1e-6);
});

test('with the camera off (video) the wheel does nothing', () => {
  const { canvas, controls, steps } = rig();
  controls.enabled = false;
  const ev = canvas.fire('wheel', wheel());
  assert.equal(ev.defaultPrevented, false);
  assert.equal(steps.moving, false);
});

test('the point the view turns around is eased back over the ground, never far past the edge', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 3, ground: { width: 24, depth: 12 }, parts: [], movers: [] });
  const t = e.controls.target, cam = e.camera.position;
  // A little past the right edge (12): one frame takes it part of the way back, the camera moves with it
  t.set(13, 0, 0);
  const c0 = cam.clone();
  e.keepViewOnGround(1 / 60);
  assert.ok(t.x < 13 && t.x > 12, `one frame: ${t.x}`);
  assert.ok(Math.abs((cam.x - c0.x) - (t.x - 13)) < 1e-9 && Math.abs(cam.z - c0.z) < 1e-9, 'the view slides, it does not swing');
  for (let i = 0; i < 60; i++) e.keepViewOnGround(1 / 60);
  assert.ok(Math.abs(t.x - 12) < 1e-3, `a second later it is back: ${t.x}`);
  // Far past an edge it is held at most two cells out (24 / 12 = 2), then eased back
  t.set(0, 0, -40);
  e.keepViewOnGround(1 / 60);
  assert.ok(t.z >= -6 - 2 - 1e-9 && t.z < -6, `held near the edge: ${t.z}`);
  // Under the ground it comes up at once
  t.set(0, -1, 0);
  e.keepViewOnGround(1 / 60);
  assert.equal(t.y, 0);
  // Without a time it goes all the way back at once, as before
  t.set(40, 0, 3);
  e.keepViewOnGround();
  assert.deepEqual(t.toArray(), [12, 0, 3]);
});

test('the camera hint and the docs name Ctrl+wheel', () => {
  const i18n = read('app/i18n.js');
  assert.match(i18n, /'cam\.hint': '[^']*Ctrl\+wheel: zoom toward the pointer/);
  assert.match(i18n, /'cam\.hint': '[^']*Ctrl\+휠: 마우스 쪽으로 확대/);
  assert.match(read('index.html'), /data-i18n="cam\.hint">[^<]*Ctrl\+wheel/);
  assert.match(read('README.md'), /\*\*Ctrl\+wheel\*\* zooms toward the pointer/);
  assert.match(read('README.ko.md'), /\*\*Ctrl\+휠\*\*로 마우스가 가리키는 곳 쪽으로 확대/);
  assert.match(read('docs/try-it.md'), /A straight zoom \(0\.92\)/);
  assert.match(read('docs/try-it.ko.md'), /곧은 확대 \(0\.92\)/);
});
