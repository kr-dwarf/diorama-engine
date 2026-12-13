// 엔진 본체: 그리기 루프, 장면 불러오기, 신호 방송, 부품 배치, 길과 다니는 것.
// 엔진이 틀을 쥐고, 부품은 계약(meta, build, react, tick)대로만 꽂힌다.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBus } from './bus.js';
import { makeRng, hashString } from './rng.js';
import { normalizeScene, normalizeRoads, roadAxis } from './scene.js';
import { buildNetwork, nearestEdge, roadCells } from '../roads/roads.js';
import { createTraffic } from '../systems/traffic.js';
import { placeMover as seatMover, stepMovers, moverPose } from '../systems/movers.js';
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
  const moversGroup = new THREE.Group();
  moversGroup.name = 'movers';
  world.add(moversGroup);
  let roadDecor = null;

  const registry = new Map(); // ref -> {ok, mod, report}
  const instances = new Map(); // id -> {entry, obj, mod, fw, fd, broken}
  let ground = null, clock = null, season = null, data = null, occupancy = null;
  let traffic = null, net = { nodes: [], edges: [] }, roadGrid = null, moverRng = Math.random;
  const movers = new Map(); // id -> {entry, mod, obj, holder, m(움직임 상태), vis}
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
    if (inst.isMover) { removeMover(inst.entry.id); changed(); return; }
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
      if (roadGrid && roadGrid[z * ground.width + x]) return false;
    }
    return true;
  }
  function onRoad(at, fw, fd) {
    if (!roadGrid) return false;
    for (let x = Math.max(0, at[0]); x < Math.min(ground.width, at[0] + fw); x++) for (let z = Math.max(0, at[1]); z < Math.min(ground.depth, at[1] + fd); z++) if (roadGrid[z * ground.width + x]) return true;
    return false;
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
      for (const s of listens) st[s] = s === 'traffic' ? localTraffic(bus.state.traffic, entry.rotate) : bus.state[s];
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

  // 'traffic' 신호는 부품이 돌아간 만큼 바꿔서 준다. 90도, 270도면 부품 기준 x와 z가 세상의 z와 x다.
  function localTraffic(v, rotate) {
    if (!v) return v;
    return rotate % 180 === 0 ? { x: v.x, z: v.z } : { x: v.z, z: v.x };
  }

  // 신호가 바뀌면 그 신호를 듣는 부품에게만 react를 부른다
  bus.on('*', (value, name) => {
    for (const inst of [...instances.values(), ...movers.values()]) {
      if (!inst.mod || inst.broken || typeof inst.mod.react !== 'function') continue;
      if (!(inst.mod.meta.listens || []).includes(name)) continue;
      const v = name === 'traffic' && inst.entry.rotate !== undefined ? localTraffic(value, inst.entry.rotate) : value;
      safeCall(inst, 'react', () => inst.mod.react(inst.obj, { [name]: v }));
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

  // ── 길 ────────────────────────────────────────────────
  // 장면의 길 목록으로 길 칸 표, 길 그물(교차로와 구간), 길 무늬(가운데 노란 선, 횡단보도)를 만든다.
  function roadsWithAxis() { return data.ground.roads.map(r => ({ ...r, axis: roadAxis(r) })); }
  function rebuildRoads() {
    const list = roadsWithAxis();
    roadGrid = new Uint8Array(ground.width * ground.depth);
    for (const r of list) for (const [x, z] of roadCells(r, ground.width, ground.depth)) roadGrid[z * ground.width + x] = 1;
    net = buildNetwork(list);
    updateSignals();
    buildRoadDecor();
  }

  // 신호등 교차로 찾기: 신호('traffic')를 듣는 부품이 교차로 가장자리에서 2칸 안에 있으면 신호등 교차로
  function updateSignals() {
    const lights = [...instances.values()].filter(i => i.mod && !i.broken && (i.mod.meta.listens || []).includes('traffic'));
    for (const n of net.nodes) {
      n.signal = false;
      if (!n.cross) continue;
      for (const i of lights) {
        const cx = i.entry.at[0] + i.fw / 2, cz = i.entry.at[1] + i.fd / 2;
        if (Math.abs(cx - n.x) <= n.crossWidth.z / 2 + 2 && Math.abs(cz - n.z) <= n.crossWidth.x / 2 + 2) { n.signal = true; break; }
      }
    }
  }
  const lineMat = new THREE.MeshStandardMaterial({ color: palette.colors.roadLine, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const markMat = new THREE.MeshStandardMaterial({ color: palette.colors.roadMark, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function buildRoadDecor() {
    if (roadDecor) { world.remove(roadDecor); roadDecor.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    roadDecor = new THREE.Group();
    roadDecor.name = 'road-marks';
    const yellow = [], white = [];
    // 바닥 위 사각형 하나: 가운데 (cx, cz), 길이 방향 (ux, uz), 반길이 a, 반폭 b
    function quad(out, cx, cz, ux, uz, a, b) {
      const vx = -uz, vz = ux, pts = [];
      for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const gx = cx + ux * a * sa + vx * b * sb, gz = cz + uz * a * sa + vz * b * sb;
        pts.push([gx - ground.width / 2, ground.heightAt(gx, gz) + 0.03, gz - ground.depth / 2]);
      }
      for (const k of [0, 2, 1, 0, 3, 2]) out.push(...pts[k]); // 위를 보게
    }
    const crossBox = (x, z) => net.nodes.some(n => n.cross && Math.abs(x - n.x) < n.crossWidth.z / 2 + 0.9 && Math.abs(z - n.z) < n.crossWidth.x / 2 + 0.9);
    // 가운데 노란 선 (폭 2칸 이상 길만), 0.5칸씩 끊어 땅 높이를 따른다
    for (const e of net.edges) {
      if (e.width < 2 || e.dx + e.dz < 0) continue; // 한 방향만
      for (let t = 0; t < e.len - 1e-6; t += 0.5) {
        const tt = Math.min(e.len, t + 0.5), mid = (t + tt) / 2;
        const x = e.from.x + e.dx * mid, z = e.from.z + e.dz * mid;
        if (crossBox(x, z)) continue;
        quad(yellow, x, z, e.dx, e.dz, (tt - t) / 2, 0.035);
      }
    }
    // 횡단보도: 교차로마다 들어오는 길 앞에 흰 줄무늬
    for (const n of net.nodes) {
      if (!n.cross) continue;
      for (const e of n.edges) {
        if (e.width < 2) continue;
        const half = (e.axis === 'x' ? n.crossWidth.z : n.crossWidth.x) / 2;
        const d0 = half + 0.45;
        if (e.len < d0 + 0.5) continue;
        const cx = n.x + e.dx * d0, cz = n.z + e.dz * d0;
        const bars = Math.max(2, Math.floor(e.width / 0.32));
        for (let i = 0; i < bars; i++) {
          const off = -e.width / 2 + (i + 0.5) * (e.width / bars);
          quad(white, cx - e.dz * off, cz + e.dx * off, e.dx, e.dz, 0.32, 0.07);
        }
      }
    }
    for (const [arr, m] of [[yellow, lineMat], [white, markMat]]) {
      if (!arr.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      roadDecor.add(mesh);
    }
    world.add(roadDecor);
  }

  // 길이 바뀌면 바닥을 다시 칠하고(언덕, 계절 그대로) 그물을 다시 만든다. 다니는 것은 가까운 길로 옮긴다.
  function rebuildGround() {
    const hills = ground.hills, seasonNow = ground.season;
    world.remove(ground.group); ground.dispose();
    ground = createGround(THREE, { ...data.ground, heights: hills.length ? { hills } : 'flat' }, makeRng(hashString(`${data.seed}:ground`)), palette);
    ground.setGridVisible(gridVisible);
    ground.setSeason(seasonNow, true);
    world.add(ground.group);
    rebuildRoads();
    for (const mv of [...movers.values()]) {
      const p = moverPose(mv.m);
      const hit = nearestEdge(net, p.x, p.z);
      if (!hit) { removeMover(mv.entry.id); continue; }
      seatMover(mv.m, hit, moverRng);
    }
  }

  function addRoad(a, b, width = 2) {
    if (!a || !b || !ground) return { ok: false, reason: '바닥을 눌러 주세요' };
    const [r] = normalizeRoads([{ from: [a.gx, a.gz], to: [b.gx, b.gz], width }], ground.width, ground.depth);
    if (!r) return { ok: false, reason: '길을 만들 수 없어요' };
    const cells = roadCells({ ...r, axis: roadAxis(r) }, ground.width, ground.depth);
    if (cells.some(([x, z]) => occupancy[z * ground.width + x])) return { ok: false, reason: '길이 지나갈 자리에 부품이 있어요' };
    if (data.ground.roads.length >= LIMITS.maxRoads) return { ok: false, reason: `길은 ${LIMITS.maxRoads}개까지예요` };
    data.ground.roads = normalizeRoads([...data.ground.roads, r], ground.width, ground.depth);
    rebuildGround();
    changed();
    return { ok: true, road: r };
  }
  function roadAt(g) {
    if (!g) return -1;
    const x = Math.floor(g.gx), z = Math.floor(g.gz);
    return data.ground.roads.findIndex(r => roadCells({ ...r, axis: roadAxis(r) }, ground.width, ground.depth).some(([cx, cz]) => cx === x && cz === z));
  }
  // 길 지우기: 누른 칸만 잘라 낸다 (mode 'cell'). 'segment'면 누른 곳의 앞뒤 교차로 사이만 잘라 낸다.
  // 길 하나가 둘로 나뉠 수 있다. 1칸이 안 되는 조각은 버린다.
  function cutPlan(g, mode = 'cell') {
    if (!g) return null;
    const x = Math.floor(g.gx), z = Math.floor(g.gz);
    const roads = roadsWithAxis();
    const hits = roads.filter(r => roadCells(r, ground.width, ground.depth).some(([cx, cz]) => cx === x && cz === z));
    if (!hits.length) return null;
    // 교차로 안을 누르면 '교차로 사이'여도 그 칸만 지운다
    if (mode === 'segment' && net.nodes.some(n => n.cross && Math.abs(n.x - g.gx) < n.crossWidth.z / 2 && Math.abs(n.z - g.gz) < n.crossWidth.x / 2)) mode = 'cell';
    const targets = mode === 'segment' ? [hits[0]] : hits;
    const out = [], removed = [];
    for (const r of roads) {
      if (!targets.includes(r)) { out.push({ from: [...r.from], to: [...r.to], width: r.width }); continue; }
      const i = r.axis === 'x' ? 0 : 1;
      const lo = Math.min(r.from[i], r.to[i]), hi = Math.max(r.from[i], r.to[i]);
      const at = i === 0 ? x : z;
      let cutLo = Math.max(lo, at), cutHi = Math.min(hi, at + 1);
      if (mode === 'segment') {
        const along = i === 0 ? g.gx : g.gz;
        const crosses = net.nodes.filter(n => n.cross && (i === 0 ? Math.abs(n.z - r.from[1]) < 1e-6 : Math.abs(n.x - r.from[0]) < 1e-6));
        cutLo = lo; cutHi = hi;
        for (const n of crosses) {
          const c = i === 0 ? n.x : n.z;
          const halfW = (i === 0 ? n.crossWidth.z : n.crossWidth.x) / 2;
          if (c + halfW <= along) cutLo = Math.max(cutLo, c + halfW);
          else if (c - halfW >= along) cutHi = Math.min(cutHi, c - halfW);
        }
        // 교차로 한가운데를 눌렀으면 그 칸만 지운다
        const inBox = crosses.some(n => Math.abs((i === 0 ? n.x : n.z) - along) < (i === 0 ? n.crossWidth.z : n.crossWidth.x) / 2);
        if (inBox || cutHi - cutLo < 1e-6) { cutLo = Math.max(lo, at); cutHi = Math.min(hi, at + 1); }
      }
      // 지워질 칸 영역 (미리 보기용)
      const across0 = (i === 0 ? r.from[1] : r.from[0]) - r.width / 2;
      const a0 = Math.floor(cutLo), a1 = Math.ceil(cutHi);
      removed.push(i === 0 ? [a0, across0, a1, across0 + r.width] : [across0, a0, across0 + r.width, a1]);
      for (const [a, b] of [[lo, cutLo], [cutHi, hi]]) {
        if (b - a < 1 - 1e-6) continue;
        out.push(i === 0 ? { from: [a, r.from[1]], to: [b, r.from[1]], width: r.width } : { from: [r.from[0], a], to: [r.from[0], b], width: r.width });
      }
    }
    return { targets, out, removed };
  }
  function cutRoads(g, mode = 'cell') {
    const plan = cutPlan(g, mode);
    if (!plan) return 0;
    data.ground.roads = normalizeRoads(plan.out, ground.width, ground.depth);
    rebuildGround();
    changed();
    return plan.targets.length;
  }

  // 지우기 미리 보기 (마우스): 누르면 지워질 것을 빨갛게 보여 준다
  const eraseMat = new THREE.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: 0.4, depthWrite: false });
  const erasePool = [];
  function eraseRect(k, x0, z0, x1, z1, y, rotY = 0, cx, cz) {
    while (erasePool.length <= k) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), eraseMat);
      m.renderOrder = 3; m.visible = false; world.add(m); erasePool.push(m);
    }
    const m = erasePool[k];
    m.scale.set(x1 - x0, 1, z1 - z0);
    m.rotation.y = rotY;
    m.position.copy(ground.gridToWorld(cx !== undefined ? cx : (x0 + x1) / 2, cz !== undefined ? cz : (z0 + z1) / 2)).setY(y);
    m.visible = true;
  }
  function hideErase() { erasePool.forEach(m => { m.visible = false; }); }
  function showErasePreview(clientX, clientY, roadMode = 'cell') {
    hideErase();
    if (!ground) return null;
    const id = pickPart(clientX, clientY);
    if (id && instances.has(id)) {
      const inst = instances.get(id);
      const [ax, az] = inst.entry.at;
      eraseRect(0, ax, az, ax + inst.fw, az + inst.fd, ground.topHeight(inst.entry.at, inst.fw, inst.fd) + 0.06);
      return 'part';
    }
    const mid = pickMover(clientX, clientY);
    if (mid) {
      const mv = movers.get(mid);
      const [w, l] = mv.mod.meta.footprint;
      eraseRect(0, 0, 0, w + 0.2, l + 0.2, ground.heightAt(mv.vis.x, mv.vis.z) + 0.06, mv.vis.h, mv.vis.x, mv.vis.z);
      return 'mover';
    }
    const plan = cutPlan(pick(clientX, clientY), roadMode);
    if (plan) {
      plan.removed.forEach(([x0, z0, x1, z1], k) => eraseRect(k, x0, z0, x1, z1, ground.topHeight([Math.floor(x0), Math.floor(z0)], Math.ceil(x1 - x0), Math.ceil(z1 - z0)) + 0.06));
      return 'road';
    }
    return null;
  }
  function removeRoadAt(g, mode = 'cell') { return cutRoads(g, mode) > 0; }

  // 길 미리 보기: 첫 점과 지금 점으로 만들어질 길을 반투명하게
  const roadPreviewMat = new THREE.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.35, depthWrite: false });
  const roadPreview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), roadPreviewMat);
  roadPreview.visible = false;
  roadPreview.renderOrder = 2;
  world.add(roadPreview);
  function showRoadPreview(a, g, width = 2) {
    if (!a || !g) { roadPreview.visible = false; return; }
    const [r] = normalizeRoads([{ from: [a.gx, a.gz], to: [g.gx, g.gz], width }], ground.width, ground.depth);
    if (!r) { roadPreview.visible = false; return; }
    const cells = roadCells({ ...r, axis: roadAxis(r) }, ground.width, ground.depth);
    const xs = cells.map(c => c[0]), zs = cells.map(c => c[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...zs), z1 = Math.max(...zs) + 1;
    const blocked = cells.some(([x, z]) => occupancy[z * ground.width + x]);
    roadPreview.scale.set(x1 - x0, 1, z1 - z0);
    roadPreview.position.copy(ground.gridToWorld((x0 + x1) / 2, (z0 + z1) / 2)).setY(ground.topHeight([x0, z0], x1 - x0, z1 - z0) + 0.05);
    roadPreviewMat.color.set(blocked ? 0xe03131 : 0x2f9e44);
    roadPreview.visible = true;
  }

  // ── 다니는 것 ─────────────────────────────────────────
  function addMover(entry, mod) {
    if (!mod || mod.meta.kind !== 'mover') return { ok: false, reason: '다니는 부품이 아니에요' };
    const hit = nearestEdge(net, entry.at[0], entry.at[1]);
    if (!hit || hit.dist > 3) return { ok: false, reason: '길 위에 놓아 주세요' };
    let obj = null;
    try { obj = mod.build(makeCtx(entry.id), paramsFor(mod, entry.params)); } catch (e) { obj = null; }
    if (!obj || !obj.isObject3D) return { ok: false, reason: '부품을 만들지 못했어요' };
    const holder = new THREE.Group();
    holder.name = `mover:${entry.id}`;
    holder.userData.moverId = entry.id;
    holder.add(obj);
    moversGroup.add(holder);
    const speed = Number.isFinite(entry.speed) ? entry.speed : mod.meta.speed;
    const m = { vmax: speed, len: mod.meta.footprint[1], v: 0 };
    seatMover(m, hit, moverRng);
    const mv = { entry, mod, obj, holder, m, vis: null, isMover: true, broken: null };
    movers.set(entry.id, mv);
    poseMover(mv, 1);
    const listens = mod.meta.listens || [];
    if (typeof mod.react === 'function' && listens.length) {
      const st = {};
      for (const s of listens) st[s] = bus.state[s];
      safeCall(mv, 'react', () => mod.react(obj, st));
    }
    return { ok: true };
  }
  function removeMover(id) {
    const mv = movers.get(id);
    if (!mv) return false;
    moversGroup.remove(mv.holder);
    mv.holder.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    movers.delete(id);
    return true;
  }
  // 보이는 위치는 계산 위치를 부드럽게 따라간다 (모퉁이, 유턴에서 툭 튀지 않게)
  function poseMover(mv, k) {
    const p = moverPose(mv.m);
    if (!mv.vis || k >= 1) mv.vis = { x: p.x, z: p.z, h: p.heading };
    else {
      mv.vis.x += (p.x - mv.vis.x) * k;
      mv.vis.z += (p.z - mv.vis.z) * k;
      let dh = p.heading - mv.vis.h;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      mv.vis.h += dh * k;
    }
    mv.holder.position.copy(ground.gridToWorld(mv.vis.x, mv.vis.z)).setY(ground.heightAt(mv.vis.x, mv.vis.z));
    mv.holder.rotation.y = mv.vis.h;
  }
  function moveAll(dt) {
    if (!movers.size || !traffic) return;
    const st = traffic.state;
    const list = [...movers.values()];
    stepMovers(list.map(mv => mv.m), dt, axis => st[axis], moverRng);
    const k = 1 - Math.exp(-dt * 10);
    for (const mv of list) poseMover(mv, k);
  }
  async function placeMoverAt(ref, g, params = {}) {
    if (!g) return { ok: false, reason: '길을 눌러 주세요' };
    if (movers.size >= LIMITS.maxMovers) return { ok: false, reason: `다니는 것은 ${LIMITS.maxMovers}대까지예요` };
    const r = await ensurePart(ref);
    if (!r.ok) return { ok: false, reason: '부품이 검사를 통과하지 못했어요' };
    const entry = { id: newId(ref), part: ref, at: [g.gx, g.gz], params };
    const res = addMover(entry, r.mod);
    if (res.ok) changed();
    return res;
  }
  function pickMover(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(moversGroup, true)[0];
    if (hit) { let o = hit.object; while (o && !o.userData.moverId) o = o.parent; if (o) return o.userData.moverId; }
    const g = pick(clientX, clientY);
    if (!g) return null;
    let best = null, bd = 1.2;
    for (const mv of movers.values()) { const dd = Math.hypot(mv.vis.x - g.gx, mv.vis.z - g.gz); if (dd < bd) { bd = dd; best = mv.entry.id; } }
    return best;
  }

  async function loadScene(raw) {
    const next = normalizeScene(raw);
    for (const id of [...instances.keys()]) removeInstance(id);
    for (const id of [...movers.keys()]) removeMover(id);
    if (ground) { world.remove(ground.group); ground.dispose(); }
    data = next;
    ground = createGround(THREE, data.ground, makeRng(hashString(`${data.seed}:ground`)), palette);
    ground.setGridVisible(gridVisible);
    world.add(ground.group);
    occupancy = new Array(ground.width * ground.depth).fill(null);
    moverRng = makeRng(hashString(`${data.seed}:movers`));
    rebuildRoads();
    traffic = createTraffic(bus, data.systems.traffic);
    traffic.publish();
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
    updateSignals();
    const mrefs = [...new Set(data.movers.map(m => m.part))];
    const mloaded = await Promise.all(mrefs.map(ensurePart));
    const mByRef = new Map(mrefs.map((r, i) => [r, mloaded[i]]));
    for (const entry of data.movers) {
      const r = mByRef.get(entry.part);
      const res = r.ok ? addMover(entry, r.mod) : { ok: false };
      if (!res.ok) skipped++;
    }
    data.movers = data.movers.filter(m => movers.has(m.id));
    changed();
    return { skipped, reports: [...refs.map(r => byRef.get(r).report), ...mrefs.filter(r => !byRef.has(r)).map(r => mByRef.get(r).report)] };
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
    const pre = await ensurePart(ref);
    if (pre.ok && pre.mod.meta.kind === 'mover') return placeMoverAt(ref, g, params);
    const { at, fw, fd, r } = await anchorFor(ref, g, rotate);
    if (!cellsFree(at, fw, fd)) return { ok: false, reason: onRoad(at, fw, fd) ? '길 위에는 놓을 수 없어요' : '자리가 겹치거나 바닥 밖이에요' };
    const entry = { id: newId(ref), part: ref, at, rotate, params };
    const res = addInstance(entry, r.ok ? r.mod : null, r.report);
    if (res.ok) { data.parts.push(entry); updateSignals(); changed(); }
    return res;
  }

  async function showPreview(ref, g, rotate = 0) {
    if (!g) { preview.visible = false; return; }
    const pre = await ensurePart(ref);
    if (pre.ok && pre.mod.meta.kind === 'mover') {
      const hit = nearestEdge(net, g.gx, g.gz);
      const okHere = hit && hit.dist <= 3;
      preview.scale.set(1, 1, 1);
      const p = okHere ? hit.edge : null;
      const x = okHere ? p.from.x + p.dx * hit.t - p.dz * p.width / 4 : g.gx, z = okHere ? p.from.z + p.dz * hit.t + p.dx * p.width / 4 : g.gz;
      preview.position.copy(ground.gridToWorld(x, z)).setY(ground.heightAt(x, z) + 0.05);
      previewMat.color.set(okHere ? 0x2f9e44 : 0xe03131);
      preview.visible = true;
      return;
    }
    const { at, fw, fd } = await anchorFor(ref, g, rotate);
    const free = cellsFree(at, fw, fd);
    preview.scale.set(fw, 1, fd);
    preview.position.copy(ground.gridToWorld(at[0] + fw / 2, at[1] + fd / 2)).setY(ground.topHeight(at, fw, fd) + 0.03);
    previewMat.color.set(free ? 0x2f9e44 : 0xe03131);
    preview.visible = true;
  }

  // 지우기: 부품, 그다음 다니는 것, 그다음 길 순서로 찾는다
  function removeAt(clientX, clientY, roadMode = 'cell') {
    const id = pickPart(clientX, clientY);
    if (id) {
      removeInstance(id);
      data.parts = data.parts.filter(p => p.id !== id);
      updateSignals();
      changed();
      return 'part';
    }
    const mid = pickMover(clientX, clientY);
    if (mid) { removeMover(mid); changed(); return 'mover'; }
    if (removeRoadAt(pick(clientX, clientY), roadMode)) return 'road';
    return false;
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
    buildRoadDecor();
    changed();
  }

  function serialize() {
    const hills = ground.hills;
    return {
      engine: '0.4',
      seed: data.seed,
      ground: { width: ground.width, depth: ground.depth, cell: 1, heights: hills.length ? { hills } : 'flat', tiles: data.ground.tiles, roads: data.ground.roads.map(r => ({ from: [...r.from], to: [...r.to], width: r.width })) },
      systems: { clock: clock.toJSON(), season: season.toJSON(), weather: weather.toJSON(), traffic: traffic.toJSON() },
      parts: data.parts.map(p => ({ id: p.id, part: p.part, at: p.at, rotate: p.rotate, params: p.params })),
      movers: [...movers.values()].map(mv => {
        const p = moverPose(mv.m);
        const o = { id: mv.entry.id, part: mv.entry.part, at: [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100], params: mv.entry.params };
        if (Number.isFinite(mv.entry.speed)) o.speed = mv.entry.speed;
        return o;
      }),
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
      if (traffic) traffic.tick(dt);
      moveAll(dt);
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
    get moverCount() { return movers.size; },
    get roads() { return data ? data.ground.roads.map(r => ({ ...r })) : []; },
    get network() { return net; },
    get traffic() { return traffic ? traffic.state : null; },
    moversState() { return [...movers.values()].map(mv => ({ id: mv.entry.id, part: mv.entry.part, edge: mv.m.edge.id, t: mv.m.t, v: mv.m.v, pos: moverPose(mv.m) })); },
    stepTraffic(dt) { if (traffic) traffic.tick(dt); moveAll(dt); },
    addRoad, removeRoadAt, showRoadPreview, hideRoadPreview() { roadPreview.visible = false; },
    showErasePreview, hideErasePreview: () => hideErase(),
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
