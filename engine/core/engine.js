// 엔진 본체: 그리기 루프, 장면 불러오기, 신호 방송, 부품 배치.
// 엔진이 틀을 쥐고, 부품은 계약(meta, build, react, tick)대로만 꽂힌다.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBus } from './bus.js';
import { makeRng, hashString } from './rng.js';
import { normalizeScene } from './scene.js';
import { createPalette } from '../palette/palette.js';
import { createGround } from '../ground/ground.js';
import { createClock } from '../systems/clock.js';
import { createSky } from '../systems/sky.js';
import { createSeason } from '../systems/season.js';
import { createWeather } from '../systems/weather.js';
import { LIMITS } from './scene.js';
import { loadPart } from '../validator/validate.js';

export function createEngine(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 2000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = 1.3;
  controls.minPolarAngle = 0.2;

  const bus = createBus();
  const palette = createPalette(THREE);
  const sky = createSky(THREE, scene);
  const world = new THREE.Group();
  scene.add(world);
  const weather = createWeather(THREE, world, bus);
  const partsGroup = new THREE.Group();
  partsGroup.name = 'parts';
  world.add(partsGroup);

  const registry = new Map(); // ref -> {ok, mod, report}
  const instances = new Map(); // id -> {entry, obj, mod, fw, fd, broken}
  let ground = null, clock = null, season = null, data = null, occupancy = null;
  let gridVisible = true;
  const listeners = new Set();
  const changed = () => listeners.forEach(fn => fn());

  // 부품에게 주는 도구 상자. THREE와 팔레트, 그리고 부품마다 고정된 난수.
  function makeCtx(key) {
    return { THREE, palette, mat: palette.mat, rng: makeRng(hashString(`${data ? data.seed : 0}:${key}`)), cell: 1 };
  }

  function partUrl(ref) {
    return new URL(`parts/${ref}/part.js`, document.baseURI).href;
  }

  async function ensurePart(ref) {
    if (!registry.has(ref)) {
      if (!/^[a-z0-9-]+@\d+$/.test(ref)) {
        registry.set(ref, { ok: false, report: { ref, ok: false, checks: [{ label: '부품 이름', ok: false, detail: '이름@버전 형식이 아님' }] } });
      } else {
        registry.set(ref, loadPart(THREE, ref, partUrl(ref), makeCtx));
      }
    }
    return await registry.get(ref);
  }

  function safeCall(inst, what, fn) {
    if (inst.broken) return;
    try { fn(); } catch (e) {
      console.warn(`[부품 ${inst.entry.id}] ${what} 에러:`, e);
      breakInstance(inst, `${what}: ${e.message || e}`);
    }
  }

  function grayBox(fw, fd) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.9, 0.6, fd * 0.9), palette.mat('broken'));
    m.position.y = 0.3;
    m.castShadow = true;
    return m;
  }

  function breakInstance(inst, why) {
    inst.broken = why;
    if (inst.obj) { partsGroup.remove(inst.holder); }
    inst.holder = placeHolder(inst, grayBox(inst.fw, inst.fd));
    changed();
  }

  // 칸 점유 표
  function footprintOf(mod, rotate) {
    const [w, d] = mod ? mod.meta.footprint : [1, 1];
    return rotate % 180 === 0 ? [w, d] : [d, w];
  }
  function cellsFree(at, fw, fd, ignoreId) {
    if (at[0] < 0 || at[1] < 0 || at[0] + fw > ground.width || at[1] + fd > ground.depth) return false;
    for (let x = at[0]; x < at[0] + fw; x++) for (let z = at[1]; z < at[1] + fd; z++) {
      const o = occupancy[z * ground.width + x];
      if (o && o !== ignoreId) return false;
    }
    return true;
  }
  function mark(at, fw, fd, id) {
    for (let x = at[0]; x < at[0] + fw; x++) for (let z = at[1]; z < at[1] + fd; z++) occupancy[z * ground.width + x] = id;
  }

  // 언덕 위에 앉히기: 부품은 칸 묶음 한가운데의 땅 높이에 선다 (나무 줄기가 비탈에 묻히지 않게).
  // 부품 밑바닥이 넓어서(집처럼) 비탈 아래쪽이 뜨면, 엔진이 그 밑에 흙 받침을 채워 넣는다.
  // 밑바닥 모양은 부품을 처음 만들 때 땅에 닿는 꼭짓점(y ≤ 0.1, 투명 재질 제외)으로 한 번 잰다.
  const UP = new THREE.Vector3(0, 1, 0);
  function measureBase(obj) {
    obj.updateMatrixWorld(true);
    const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    const v = new THREE.Vector3();
    obj.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.transparent) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (v.y > 0.1) continue;
        box.minX = Math.min(box.minX, v.x); box.maxX = Math.max(box.maxX, v.x);
        box.minZ = Math.min(box.minZ, v.z); box.maxZ = Math.max(box.maxZ, v.z);
      }
    });
    return Number.isFinite(box.minX) ? box : null;
  }
  const skirtMat = palette.mat('soil');
  function seat(inst) {
    const h = inst.holder;
    const cx = inst.entry.at[0] + inst.fw / 2, cz = inst.entry.at[1] + inst.fd / 2;
    const y = ground.heightAt(cx, cz);
    h.position.y = y;
    if (h.userData.skirt) { h.remove(h.userData.skirt); h.userData.skirt.geometry.dispose(); h.userData.skirt = null; }
    const b = inst.base;
    if (!b) return;
    let low = y;
    const p = new THREE.Vector3();
    for (const [x, z] of [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ], [(b.minX + b.maxX) / 2, b.minZ], [(b.minX + b.maxX) / 2, b.maxZ], [b.minX, (b.minZ + b.maxZ) / 2], [b.maxX, (b.minZ + b.maxZ) / 2]]) {
      p.set(x, 0, z).applyAxisAngle(UP, h.rotation.y);
      low = Math.min(low, ground.heightAt(cx + p.x, cz + p.z));
    }
    const drop = y - low;
    if (drop < 0.06) return;
    const sh = drop + 0.08;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, sh, b.maxZ - b.minZ), skirtMat);
    skirt.position.set((b.minX + b.maxX) / 2, 0.01 - sh / 2, (b.minZ + b.maxZ) / 2);
    skirt.receiveShadow = true;
    skirt.name = 'foundation';
    h.add(skirt);
    h.userData.skirt = skirt;
  }

  function placeHolder(inst, obj) {
    const holder = new THREE.Group();
    holder.name = `part:${inst.entry.id}`;
    holder.userData.partId = inst.entry.id;
    const c = ground.gridToWorld(inst.entry.at[0] + inst.fw / 2, inst.entry.at[1] + inst.fd / 2);
    holder.position.copy(c);
    holder.rotation.y = -THREE.MathUtils.degToRad(inst.entry.rotate);
    inst.base = measureBase(obj);
    holder.add(obj);
    partsGroup.add(holder);
    inst.holder = holder;
    seat(inst);
    return holder;
  }

  function paramsFor(mod, given) {
    const out = {};
    for (const [k, p] of Object.entries(mod.meta.params || {})) {
      const v = Number(given[k]);
      out[k] = Number.isFinite(v) ? Math.min(p.max, Math.max(p.min, v)) : p.default;
    }
    return out;
  }

  function addInstance(entry, mod, report) {
    const [fw, fd] = footprintOf(mod, entry.rotate);
    if (!cellsFree(entry.at, fw, fd)) return { ok: false, reason: '자리가 겹치거나 바닥 밖이에요' };
    const inst = { entry, mod, fw, fd, obj: null, holder: null, broken: null };
    mark(entry.at, fw, fd, entry.id);
    instances.set(entry.id, inst);
    if (!mod) {
      inst.broken = report ? '검사 통과 못 함' : '부품 없음';
      inst.holder = placeHolder(inst, grayBox(fw, fd));
      return { ok: true, broken: true };
    }
    let obj = null;
    try {
      obj = mod.build(makeCtx(entry.id), paramsFor(mod, entry.params));
    } catch (e) {
      inst.broken = `build: ${e.message || e}`;
    }
    if (!obj || !obj.isObject3D) {
      inst.broken = inst.broken || 'build가 3D 객체를 안 돌려줌';
      inst.holder = placeHolder(inst, grayBox(fw, fd));
      return { ok: true, broken: true };
    }
    inst.obj = obj;
    inst.holder = placeHolder(inst, obj);
    // 처음 상태를 한 번 알려 준다
    const listens = mod.meta.listens || [];
    if (typeof mod.react === 'function' && listens.length) {
      const st = {};
      for (const s of listens) st[s] = bus.state[s];
      safeCall(inst, 'react', () => mod.react(obj, st));
    }
    return { ok: true };
  }

  function removeInstance(id) {
    const inst = instances.get(id);
    if (!inst) return false;
    partsGroup.remove(inst.holder);
    inst.holder.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    for (let i = 0; i < occupancy.length; i++) if (occupancy[i] === id) occupancy[i] = null;
    instances.delete(id);
    return true;
  }

  // 신호가 바뀌면 그 신호를 듣는 부품에게만 react를 부른다
  bus.on('*', (value, name) => {
    for (const inst of instances.values()) {
      if (!inst.mod || inst.broken || typeof inst.mod.react !== 'function') continue;
      if (!(inst.mod.meta.listens || []).includes(name)) continue;
      safeCall(inst, 'react', () => inst.mod.react(inst.obj, { [name]: value }));
    }
  });

  // 계절과 날씨는 엔진도 듣는다: 바닥 색, 하늘, 빗줄기
  bus.on('season', v => { if (ground) ground.setSeason(v); });
  bus.on('weather', v => { sky.setWeather(v, weather.intensity); });

  function fitCamera() {
    const span = Math.max(ground.width, ground.depth);
    camera.position.set(span * 0.95, span * 0.8, span * 1.05);
    controls.target.set(0, 0, 0);
    controls.minDistance = 3;
    controls.maxDistance = span * 3.5;
    camera.near = Math.max(0.5, span * 0.02);
    camera.far = span * 8;
    camera.updateProjectionMatrix();
    controls.update();
  }

  // 놓을 자리 미리 보기
  const previewMat = new THREE.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.35, depthWrite: false });
  const preview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), previewMat);
  preview.position.y = 0.03;
  preview.visible = false;
  preview.renderOrder = 2;
  world.add(preview);

  async function loadScene(raw) {
    const next = normalizeScene(raw);
    for (const id of [...instances.keys()]) removeInstance(id);
    if (ground) { world.remove(ground.group); ground.dispose(); }
    data = next;
    ground = createGround(THREE, data.ground, makeRng(hashString(`${data.seed}:ground`)), palette);
    ground.setGridVisible(gridVisible);
    world.add(ground.group);
    occupancy = new Array(ground.width * ground.depth).fill(null);
    sky.setSize(ground.width, ground.depth);
    clock = createClock(bus, data.systems.clock);
    clock.publish(true);
    season = createSeason(bus, data.systems.season);
    ground.setSeason(season.current, true);
    season.publish();
    weather.setSize(ground.width, ground.depth);
    weather.setIntensity(data.systems.weather.intensity);
    weather.set(data.systems.weather.type);
    weather.publish();
    fitCamera();
    const refs = [...new Set(data.parts.map(p => p.part))];
    const loaded = await Promise.all(refs.map(ensurePart));
    const byRef = new Map(refs.map((r, i) => [r, loaded[i]]));
    let skipped = 0;
    for (const entry of data.parts) {
      const r = byRef.get(entry.part);
      const res = addInstance(entry, r.ok ? r.mod : null, r.report);
      if (!res.ok) skipped++;
    }
    data.parts = data.parts.filter(p => instances.has(p.id));
    changed();
    return { skipped, reports: refs.map(r => byRef.get(r).report) };
  }

  // 화면 좌표 -> 격자 좌표
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    if (!ground) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(ground.top, false)[0];
    if (!hit) return null;
    return ground.worldToGrid(hit.point);
  }
  function pickPart(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(partsGroup, true)[0];
    if (hit) {
      let o = hit.object;
      while (o && !o.userData.partId) o = o.parent;
      if (o) return o.userData.partId;
    }
    const g = pick(clientX, clientY);
    if (!g) return null;
    const x = Math.floor(g.gx), z = Math.floor(g.gz);
    if (x < 0 || z < 0 || x >= ground.width || z >= ground.depth) return null;
    return occupancy[z * ground.width + x];
  }

  async function anchorFor(ref, g, rotate = 0) {
    const r = await ensurePart(ref);
    const [fw, fd] = footprintOf(r.ok ? r.mod : null, rotate);
    return { at: [Math.round(g.gx - fw / 2), Math.round(g.gz - fd / 2)], fw, fd, r };
  }

  let counter = 0;
  function newId(ref) {
    const base = ref.split('@')[0];
    let id;
    do { id = `${base}-${Date.now().toString(36)}${(counter++).toString(36)}`; } while (instances.has(id));
    return id;
  }

  async function place(ref, g, params = {}, rotate = 0) {
    const { at, fw, fd, r } = await anchorFor(ref, g, rotate);
    if (!cellsFree(at, fw, fd)) return { ok: false, reason: '자리가 겹치거나 바닥 밖이에요' };
    const entry = { id: newId(ref), part: ref, at, rotate, params };
    const res = addInstance(entry, r.ok ? r.mod : null, r.report);
    if (res.ok) { data.parts.push(entry); changed(); }
    return res;
  }

  async function showPreview(ref, g, rotate = 0) {
    if (!g) { preview.visible = false; return; }
    const { at, fw, fd } = await anchorFor(ref, g, rotate);
    const free = cellsFree(at, fw, fd);
    preview.scale.set(fw, 1, fd);
    preview.position.copy(ground.gridToWorld(at[0] + fw / 2, at[1] + fd / 2)).setY(ground.topHeight(at, fw, fd) + 0.03);
    previewMat.color.set(free ? 0x2f9e44 : 0xe03131);
    preview.visible = true;
  }

  function removeAt(clientX, clientY) {
    const id = pickPart(clientX, clientY);
    if (!id) return false;
    removeInstance(id);
    data.parts = data.parts.filter(p => p.id !== id);
    changed();
    return true;
  }

  // 언덕 올리기(dir 1)와 내리기(dir -1). 가까운 언덕이 있으면 그걸 키우거나 줄인다.
  function shapeHill(g, dir) {
    if (!g || !ground) return { ok: false, reason: '바닥을 눌러 주세요' };
    const hills = ground.hills;
    let near = -1, best = Infinity;
    hills.forEach((h, i) => { const dd = Math.hypot(h.at[0] - g.gx, h.at[1] - g.gz); if (dd < best) { best = dd; near = i; } });
    if (near >= 0 && best > Math.max(1.5, hills[near].radius * 0.4)) near = -1;
    if (dir > 0) {
      if (near >= 0) {
        const h = hills[near];
        if (h.height >= LIMITS.maxHillHeight) return { ok: false, reason: '이 언덕은 더 못 올려요' };
        h.height = Math.min(LIMITS.maxHillHeight, Math.round((h.height + 1) * 100) / 100);
        h.radius = Math.min(LIMITS.maxHillRadius, Math.round((h.radius + 0.4) * 100) / 100);
      } else {
        if (hills.length >= LIMITS.maxHills) return { ok: false, reason: `언덕은 ${LIMITS.maxHills}개까지예요` };
        hills.push({ at: [Math.round(g.gx * 100) / 100, Math.round(g.gz * 100) / 100], radius: 3.5, height: 1.2 });
      }
    } else {
      if (near < 0) return { ok: false, reason: '여기에는 내릴 언덕이 없어요' };
      hills[near].height = Math.round((hills[near].height - 1) * 100) / 100;
      if (hills[near].height < 0.2) hills.splice(near, 1);
    }
    setHills(hills);
    return { ok: true };
  }
  function setHills(hills) {
    ground.setHills(hills);
    data.ground.heights = hills.length ? { hills: ground.hills } : 'flat';
    for (const inst of instances.values()) seat(inst);
    changed();
  }

  function serialize() {
    const hills = ground.hills;
    return {
      engine: '0.3',
      seed: data.seed,
      ground: { width: ground.width, depth: ground.depth, cell: 1, heights: hills.length ? { hills } : 'flat', tiles: data.ground.tiles },
      systems: { clock: clock.toJSON(), season: season.toJSON(), weather: weather.toJSON() },
      parts: data.parts.map(p => ({ id: p.id, part: p.part, at: p.at, rotate: p.rotate, params: p.params })),
    };
  }

  // 크기 맞추기
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // 그리기 루프
  let last = performance.now(), elapsed = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    elapsed += dt;
    if (clock) {
      clock.tick(dt);
      sky.update(clock.time, dt);
      ground.update(dt);
      weather.update(dt, elapsed);
      for (const inst of instances.values()) {
        if (inst.mod && !inst.broken && typeof inst.mod.tick === 'function') {
          safeCall(inst, 'tick', () => inst.mod.tick(inst.obj, dt, elapsed));
        }
      }
    }
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    THREE, renderer, scene, camera, controls, bus,
    get clock() { return clock; },
    get season() { return season ? season.current : 'summer'; },
    get weather() { return weather.toJSON(); },
    setSeason(name) { if (season) { season.set(name); changed(); } },
    setWeather(type) { weather.set(type); changed(); },
    setWeatherIntensity(v) { weather.setIntensity(v); sky.setWeather(weather.type, weather.intensity); changed(); },
    shapeHill,
    flatten() { if (ground) setHills([]); },
    get ground() { return ground; },
    get count() { return instances.size; },
    loadScene, place, removeAt, pick, showPreview,
    preload(refs) { return Promise.all(refs.map(ensurePart)); },
    hidePreview() { preview.visible = false; },
    setGridVisible(v) { gridVisible = v; if (ground) ground.setGridVisible(v); },
    get gridVisible() { return gridVisible; },
    reports() { return Promise.all([...registry.values()]).then(rs => rs.map(r => r.report)); },
    brokenList() { return [...instances.values()].filter(i => i.broken).map(i => ({ id: i.entry.id, why: i.broken })); },
    serialize, fitCamera,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
