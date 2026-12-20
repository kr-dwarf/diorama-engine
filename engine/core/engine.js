// Engine core: render loop, scene loading, signal broadcast, part placement, roads and movers
// (buses on roads, ships on water, planes in the air, people on foot, trains on rails).
// The engine owns the frame; parts plug in only through the contract (meta, build, react, tick, pose).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBus } from './bus.js';
import { VERSION } from '../version.js';
import { freeObject } from './free.js';
import { createIdle, wakeOnCalls } from './idle.js';
import { CAMERA_FEEL, feelControls, createCameraSteps } from './camera.js';
import { makeRng, hashString, streamFor } from './rng.js';
import { createStepper, STEP } from './sim.js';
import { createJournal, isReplay } from './journal.js';
import { normalizeScene, normalizeRoads, normalizeRails, roadAxis, SCENE_VERSION, compactScene } from './scene.js';
import { normalizeTerrain, MAX_MOUNTAINS, MAX_WATER } from '../ground/terrain.js';
import { buildNetwork, nearestEdge, roadCells } from '../roads/roads.js';
import { buildRoadMarks, roadEndCaps, buildRoadCaps } from '../roads/marks.js';
import { roadSpans, roadHeight, roadWaterRuns, hillRise, inTunnel, tunnelCell, spanAt, overSpan, crossingOnSpan, deckAt, bridgeSupports, ROAD_BRIDGE_MAX, TUNNEL_AUTO } from '../roads/spans.js';
import { createRoadStructures } from '../roads/structures.js';
import { splitByChunks } from './chunks.js';
import { roadCut, railCut, doubleRailPlan } from '../roads/plans.js';
import { createEditPreviews } from './previews.js';
import { createTraffic } from '../systems/traffic.js';
import { placeMover as seatMover, stepMovers, moverPose, driverStyle } from '../systems/movers.js';
import { waterGrid, isWaterAt, nearestWater, seatShip, stepShips, shipRouteTo, shipPose, seatPlane, stepPlanes, planePose, runwayOf, planeState } from '../systems/vessels.js';
import { createPalette } from '../palette/palette.js';
import { createGround } from '../ground/ground.js';
import { createClock } from '../systems/clock.js';
import { createSky } from '../systems/sky.js';
import { createSeason } from '../systems/season.js';
import { createWeather } from '../systems/weather.js';
import { planDetails, createDetails } from '../systems/details.js';
import { isDelivery, stepDeliveries, isEmergency, createEvents, stepEvents, startFire, takeIll } from '../systems/events.js';
import { HAPPENING_KIND, createHappenings, stepHappenings, loseChild, breakDown } from '../systems/happenings.js';
import { createFireLook } from '../systems/firelook.js';
import { doesOf, jobsOf, isBus, buildPlaces, makeWalk, WALK_KIND, createPerson, stepPerson, personPose, stepBuses, dropRiders, nearestWalkable, pedestrianHold, releasePerson, dayOf, stepTogether, stepTrainRiders, stepFerryCalls, stepFlights, pierLandings, isFerry, createSocial, socialNow, relationsOf, birthdayOf, YEAR_DAYS, sitLift, createMarch, stepMarch, busLines, routesOf } from '../systems/people.js';
import { createPartyLook } from '../systems/partylook.js';
import { createRouteLook } from '../systems/routelook.js';
import { LIMITS } from './scene.js';
import { poseHeld } from '../systems/held.js';
import { loadPart, loadPartSource, loadPartBundled, MY_PART } from '../validator/validate.js';
import { isBig, moverLimits, byZone, aroundZone } from './zones.js';
import { createBatcher, batchable, shapeOf, roughShape, BATCH_FROM, BIG_BATCH_FROM, EXACT_FROM } from './batch.js';
import { mergeStill } from './merge.js';
import { createAreas, AREA_EXACT_FROM } from './areas.js';
import { normalizeSet, setPoint, setSize } from './set.js';
import { cleanColors, withColors, applyColors, paintSlots as slotsOf } from './paint.js';
import { buildRailNetwork, railCellsOf, levelCrossings, railOverRoad, seatTrain, stepTrains, carPoses, carsOf, trainLength, trainHead, trainPoints, crossingClosed, crossingHold, stationStops, railSignals, signalStates, railWaterRuns, railBridges, trackHeight, joinNearEnds, BRIDGE_MAX } from '../rails/rails.js';
import { createRailDecor } from '../rails/decor.js';

// Mouse and touch feel of the camera (0.29)
export { CAMERA_FEEL };

export function createEngine(canvas, opts = {}) {
  // opts.renderer lets tests run the engine without WebGL (see test/headless.mjs).
  const renderer = opts.renderer || new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
  // Light mode (0.29) draws fewer pixels, a smaller shadow map and every other frame, for weak laptops
  let light = !!opts.light;
  // Resting when nothing moves (0.41, see idle.js); tickers is how many parts move by themselves, counted again after a change
  const idle = createIdle({ on: opts.idle !== false });
  let tickers = -1;
  const wake = () => { idle.poke(); tickers = -1; };
  // Timing (0.33): when switched on, the engine adds up how long each part of its work takes, so the
  // slowest part can be found (tools/profile.mjs, or engine.setProfile(true) and engine.profile()).
  let prof = null;
  const lap = (key, t0) => { const t = performance.now(); prof[key] = (prof[key] || 0) + (t - t0); return t; };
  const fullRatio = () => Math.min(2, window.devicePixelRatio || 1);
  // Sharpness (0.69): how many pixels a screen point gets. A laptop with a sharp screen draws up to four times the
  // pixels of a plain one; when its pictures come slowly (under about 45 a second for a few seconds), the engine
  // steps this down by a quarter at a time towards one, before light mode is needed. It starts full again with
  // each scene opened and each switch of light mode.
  let sharp = fullRatio(), sharpWait = 0;
  let quality = 0, qualityWait = 0; // quality steps (0.89), see autoQuality
  renderer.setPixelRatio(light ? 1 : sharp);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 2000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  feelControls(controls, light);
  // Camera steps from buttons and keys (0.26) and a touchpad's sideways swipe (camera.js)
  const camSteps = createCameraSteps(THREE, camera, controls, canvas);
  const { nudge: nudgeCamera, ease: easeCamera } = camSteps;
  const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));

  const bus = createBus();
  bus.state.inside = false; // 0.85: the insides of buildings are hidden until setInside(true)
  bus.state.festival = false; // 0.87: on while a festival is on
  const palette = createPalette(THREE);
  const sky = createSky(THREE, scene);
  if (light) sky.setShadowMapSize(1024);
  const world = new THREE.Group();
  scene.add(world);
  const weather = createWeather(THREE, world, bus);
  if (light) weather.setShare(0.5);
  const partsGroup = new THREE.Group();
  partsGroup.name = 'parts';
  world.add(partsGroup);
  // Still pieces drawn by area (0.89): see areas.js
  const areaGroup = new THREE.Group();
  areaGroup.name = 'areas';
  world.add(areaGroup);
  const areas = createAreas(THREE, { group: areaGroup });
  let areasWanted = opts.areas !== false;
  const SMALL_SHADOW_H = 0.5;
  const areasOn = () => areasWanted && !!ground && !isBig(ground.width, ground.depth);
  const moversGroup = new THREE.Group();
  moversGroup.name = 'movers';
  world.add(moversGroup);
  let roadDecor = null;

  const registry = new Map(); // ref -> {ok, mod, report}
  const instances = new Map(); // id -> {entry, obj, mod, fw, fd, broken, batch}
  // Repeated parts drawn together (batch.js). keyCounts counts copies of each part with the same settings.
  const keyCounts = new Map();
  let loadCounts = null; // while a scene loads: how many copies of each kind it brings
  const batchOff = new Set();
  const exactOff = new Set(); // keys whose copies were found to come out different (0.37)
  let batcher = null; // made once the parts group and helpers below exist
  let ground = null, clock = null, season = null, data = null, occupancy = null;
  let traffic = null, net = { nodes: [], edges: [] }, roadGrid = null, sharedRng = makeRng(1);
  // Rails (0.31): cells, network, level crossings (with the ones closed now) and station stops
  let shadowDirty = true, shadowTick = 0; // see shadowsDue (0.31)
  let railNet = { nodes: [], edges: [] }, railGrid = null, crossings = [], closedNow = new Set(), railStops = [], railStopsDirty = true;
  let runways = [], runwaysDirty = true;
  // Signals and bridges (0.32): signal posts before junctions (green or red now), bridge spans, the track height
  let signals = [], signalsNow = [], signalClock = 0, bridges = [], trackY = (x, z) => ground.heightAt(x, z);
  const railDecor = createRailDecor(THREE);
  // Road bridges and tunnels (0.59): their spans, the road surface over them, and their drawing
  let spans = [], roadY = (x, z) => ground.heightAt(x, z), hadHidden = false, roadsRepaint = false, roadCaps = { cells: new Set(), list: [] };
  const roadStructures = createRoadStructures(THREE, palette);
  // Fixed-step world time and the edit log for replays (see sim.js and journal.js)
  const stepper = createStepper();
  const journal = createJournal();
  const hashes = new Map(); // ref -> sha256 of its part file, once loaded
  const movers = new Map(); // id -> {entry, mod, obj, holder, travel, m (motion state), vis}
  let wgrid = null; // water cells for ships, rebuilt whenever the ground changes
  let skyFloor = 0; // highest ground, planes fly above it
  let gridVisible = true;
  const listeners = new Set();
  // Auto details (puddles, snow banks, piers, flower beds, washing lines): only for looks, planned again after each change
  const details = createDetails(THREE, palette);
  world.add(details.group);
  let detailsOn = opts.details !== false, detailsDirty = true;
  // Small events (0.76): fires and someone taken ill, answered by fire engines and ambulances; never saved
  let events = createEvents();
  let happenings = createHappenings();
  let march = createMarch();
  const fireLook = createFireLook(THREE);
  world.add(fireLook.group);
  // Festivals, friends and birthdays (0.87): friends made on the way, a festival opened by hand, and party balloons;
  // none of it is saved
  let social = createSocial(), festivalUntil = null, festKey = -1, festPlaces = 0;
  const partyLook = createPartyLook(THREE);
  world.add(partyLook.group);
  // Who goes where (0.88): lines from homes to work, school and shops, and the bus lines
  const routeLook = createRouteLook(THREE);
  world.add(routeLook.group);
  let routesOn = false, routeFocus = null;
  bus.on('season', v => details.react({ season: v }));
  bus.on('weather', v => details.react({ weather: v }));
  bus.on('dayPhase', v => { details.react({ phase: v }); roadStructures.react(v); });
  // People: the walk grid and the places people go are worked out again after each change, before the next step
  let peopleWorld = null, peopleDirty = true, peopleVer = 0;
  const changed = () => { wake(); detailsDirty = true; peopleDirty = true; railStopsDirty = true; runwaysDirty = true; shadowDirty = true; listeners.forEach(fn => fn()); };

  // Toolbox handed to parts: THREE, the palette, and a random source fixed per part.
  function makeCtx(key) {
    return { THREE, palette, mat: palette.mat, rng: makeRng(hashString(`${data ? data.seed : 0}:${key}`)), cell: 1 };
  }

  function partUrl(ref) {
    return new URL(`parts/${ref}/part.js`, document.baseURI).href;
  }

  // Parts made in the page (my-<name>@<version>, 0.14). sources: code the person added or agreed to run.
  // held: code that came with the loaded scene and has not been agreed to; it is kept for saving but never run.
  const sources = new Map();
  const held = new Map();
  // Code of released parts that came in one file with an example (0.89, useBundle). Each is used once, by ensurePart.
  const bundled = new Map();
  const notRun = (ref, detail) => ({ ok: false, report: { ref, ok: false, checks: [{ id: 'trust', label: 'Code from the scene', ok: false, detail }] } });
  async function ensurePart(ref) {
    if (!registry.has(ref)) {
      if (!/^[a-z0-9-]+@\d+$/.test(ref)) {
        registry.set(ref, { ok: false, report: { ref, ok: false, checks: [{ id: 'ref', label: 'Part name', ok: false, detail: 'not in name@version form' }] } });
      } else if (MY_PART.test(ref)) {
        if (held.has(ref)) registry.set(ref, notRun(ref, 'not run: this code came with the scene and has not been agreed to'));
        else if (sources.has(ref)) registry.set(ref, loadPartSource(THREE, ref, sources.get(ref), makeCtx).then(r => { if (r.report && r.report.sha256) hashes.set(ref, r.report.sha256); return r; }));
        else registry.set(ref, notRun(ref, 'no code for this part in this browser or in the scene'));
      } else {
        // A load the network spoiled is not kept (0.51): the next ensurePart reads the file again
        const inBundle = bundled.get(ref);
        bundled.delete(ref);
        const first = inBundle ? loadPartBundled(THREE, ref, inBundle, partUrl(ref), makeCtx).catch(() => null) : Promise.resolve(null);
        const job = first.then(b => b || loadPart(THREE, ref, partUrl(ref), makeCtx)).then(r => {
          if (r.report && r.report.sha256) hashes.set(ref, r.report.sha256);
          if (!r.ok && r.report && r.report.retry && registry.get(ref) === job) registry.delete(ref);
          return r;
        });
        registry.set(ref, job);
      }
    }
    return await registry.get(ref);
  }

  // A scene can pin each part to the exact file it was made with (its SHA-256). If the file has changed since,
  // the part is not used in that scene: it shows as a gray box, and its report says why.
  function pinned(ref, r) {
    const want = data && data.pins ? data.pins[ref] : null;
    const have = hashes.get(ref);
    if (!want || !have || !r.ok || want === have) return r;
    const checks = [...r.report.checks, { id: 'pin', label: 'Pinned version', ok: false, detail: `scene expects ${want.slice(0, 12)}..., file is ${have.slice(0, 12)}...` }];
    return { ok: false, mod: null, report: { ...r.report, ok: false, checks } };
  }

  function safeCall(inst, what, fn) {
    if (inst.broken) return;
    try { fn(); } catch (e) {
      console.warn(`[part ${inst.entry.id}] ${what} error:`, e);
      breakInstance(inst, `${what}: ${e.message || e}`);
      return;
    }
    if (what === 'react') repaint(inst);
  }
  // Painted colors (0.30): params.colors, put back after build and after each react
  const colorsOf = entry => cleanColors(entry && entry.params && entry.params.colors);
  function repaint(inst) {
    const c = colorsOf(inst.entry);
    if (c && inst.obj) { applyColors(inst.obj, c, palette); if (inst.areaKey) areas.dirty(inst); }
  }

  function grayBox(fw, fd) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.9, 0.6, fd * 0.9), palette.mat('broken'));
    m.position.y = 0.3;
    m.castShadow = true;
    return m;
  }

  function breakInstance(inst, why) {
    inst.broken = why;
    if (inst.areaKey) areas.remove(inst);
    if (inst.isMover) { removeMover(inst.entry.id); changed(); return; }
    if (inst.obj) { partsGroup.remove(inst.holder); }
    inst.holder = placeHolder(inst, grayBox(inst.fw, inst.fd));
    changed();
  }

  // Cell occupancy table
  function footprintOf(mod, rotate) {
    const [w, d] = mod ? mod.meta.footprint : [1, 1];
    return rotate % 180 === 0 ? [w, d] : [d, w];
  }
  // Shore parts (0.26, meta.shore): the front row of cells (+z in the part's own frame) stands over the water and the
  // rest on land, like a pier. wetFor gives a test for "this cell is in the front row", or null for other parts.
  const isShore = mod => !!(mod && mod.meta && mod.meta.shore === true);
  function wetFor(mod, rotate, at, fw, fd) {
    if (!isShore(mod)) return null;
    const r = (rotate || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), cx = at[0] + fw / 2, cz = at[1] + fd / 2, ld = mod.meta.footprint[1];
    return (x, z) => { const dx = x + 0.5 - cx, dz = z + 0.5 - cz; return -dx * s + dz * c > ld / 2 - 1 + 1e-6; };
  }
  // The land and water under a part are right: water only where wet says (nowhere for other parts)
  function landFits(at, fw, fd, wet) {
    for (let x = Math.max(0, at[0]); x < Math.min(ground.width, at[0] + fw); x++) for (let z = Math.max(0, at[1]); z < Math.min(ground.depth, at[1] + fd); z++) {
      if (ground.isWater(x, z) !== !!(wet && wet(x, z))) return false;
    }
    return true;
  }
  function cellsFree(at, fw, fd, ignoreId, wet) {
    if (at[0] < 0 || at[1] < 0 || at[0] + fw > ground.width || at[1] + fd > ground.depth) return false;
    for (let x = at[0]; x < at[0] + fw; x++) for (let z = at[1]; z < at[1] + fd; z++) {
      const o = occupancy[z * ground.width + x];
      if (o && (ignoreId instanceof Set ? !ignoreId.has(o) : o !== ignoreId)) return false;
      if (roadGrid && roadGrid[z * ground.width + x]) return false;
      if (railGrid && railGrid[z * ground.width + x]) return false;
      if (ground.isWater(x, z) !== !!(wet && wet(x, z))) return false;
    }
    return true;
  }
  // Why a part cannot go here
  function whyNot(at, fw, fd, wet) {
    if (wet && !landFits(at, fw, fd, wet)) return { ok: false, code: 'needShore', reason: 'place it at the water\'s edge, its front over the water' };
    if (onSea(at, fw, fd) && !wet) return { ok: false, code: 'onWater', reason: 'parts cannot go in the sea' };
    if (onRail(at, fw, fd)) return { ok: false, code: 'onRail', reason: 'parts cannot go on the rails' };
    return onRoad(at, fw, fd) ? { ok: false, code: 'onRoad', reason: 'parts cannot go on a road' } : { ok: false, code: 'occupied', reason: 'cells taken or off the ground' };
  }
  // Where people stand on a shore part's cells: the deck, not the sea floor
  function footHeight(gx, gz) {
    const x = Math.floor(gx), z = Math.floor(gz);
    if (x >= 0 && z >= 0 && x < ground.width && z < ground.depth) {
      const inst = instances.get(occupancy[z * ground.width + x]);
      if (inst && inst.shore && inst.holder) return inst.holder.position.y;
    }
    // On a road bridge (0.73), on its deck
    if (spans.length) { const s = spanAt(spans, gx, gz, 0.1); if (s && s.kind === 'bridge') return roadY(gx, gz); }
    return ground.heightAt(gx, gz);
  }
  function onSea(at, fw, fd) {
    for (let x = Math.max(0, at[0]); x < Math.min(ground.width, at[0] + fw); x++) for (let z = Math.max(0, at[1]); z < Math.min(ground.depth, at[1] + fd); z++) if (ground.isWater(x, z)) return true;
    return false;
  }
  function onRoad(at, fw, fd) {
    if (!roadGrid) return false;
    for (let x = Math.max(0, at[0]); x < Math.min(ground.width, at[0] + fw); x++) for (let z = Math.max(0, at[1]); z < Math.min(ground.depth, at[1] + fd); z++) if (roadGrid[z * ground.width + x]) return true;
    return false;
  }
  function onRail(at, fw, fd) {
    if (!railGrid) return false;
    for (let x = Math.max(0, at[0]); x < Math.min(ground.width, at[0] + fw); x++) for (let z = Math.max(0, at[1]); z < Math.min(ground.depth, at[1] + fd); z++) if (railGrid[z * ground.width + x]) return true;
    return false;
  }
  function mark(at, fw, fd, id) {
    for (let x = at[0]; x < at[0] + fw; x++) for (let z = at[1]; z < at[1] + fd; z++) occupancy[z * ground.width + x] = id;
  }

  // Seating on hills: a part stands at the ground height under the center of its cells (so trunks are not buried in slopes).
  // If a wide base (like a house) floats on the downhill side, the engine fills a soil footing under it.
  // The base shape is measured once at build time from vertices touching the ground (y <= 0.1, transparent materials skipped).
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
  // A copy drawn together with others (0.69) is an empty holder in the scene, kept for where it stands; on a big ground
  // there are thousands. Its place only changes here, so its matrices are worked out here once, not before every
  // picture, and one with nothing in it (no foundation) is left out of the picture's walk through the scene.
  function seat(inst) {
    seatAt(inst);
    const h = inst.holder, still = !!inst.batch;
    h.matrixAutoUpdate = h.matrixWorldAutoUpdate = true;
    if (still) { h.updateMatrixWorld(true); h.matrixAutoUpdate = h.matrixWorldAutoUpdate = false; }
    h.visible = !still || h.children.length > 0;
  }
  function seatAt(inst) {
    const h = inst.holder;
    if (inst.areaKey) areas.dirty(inst);
    if (inst.batch && batcher) batcher.markDirty();
    const cx = inst.entry.at[0] + inst.fw / 2, cz = inst.entry.at[1] + inst.fd / 2;
    let y = ground.heightAt(cx, cz);
    // A shore part (0.26) stands at the height of its land cells, never below the water, and needs no foundation
    const wet = inst.shore ? wetFor(inst.mod, inst.entry.rotate, inst.entry.at, inst.fw, inst.fd) : null;
    if (wet) {
      let land = -Infinity, sea = -Infinity;
      for (let x = inst.entry.at[0]; x < inst.entry.at[0] + inst.fw; x++) for (let z = inst.entry.at[1]; z < inst.entry.at[1] + inst.fd; z++) {
        if (wet(x, z)) sea = Math.max(sea, ground.waterLevelAt(x + 0.5, z + 0.5));
        else land = Math.max(land, ground.heightAt(x + 0.5, z + 0.5));
      }
      y = Math.max(Number.isFinite(land) ? land : y, Number.isFinite(sea) ? sea + 0.06 : y);
    }
    h.position.y = y;
    if (h.userData.skirt) { h.remove(h.userData.skirt); h.userData.skirt.geometry.dispose(); h.userData.skirt = null; }
    if (wet) return;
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

  function placeHolder(inst, obj, base) {
    const holder = new THREE.Group();
    holder.name = `part:${inst.entry.id}`;
    holder.userData.partId = inst.entry.id;
    const c = ground.gridToWorld(inst.entry.at[0] + inst.fw / 2, inst.entry.at[1] + inst.fd / 2);
    holder.position.copy(c);
    holder.rotation.y = -THREE.MathUtils.degToRad(inst.entry.rotate);
    inst.base = obj ? measureBase(obj) : base;
    if (obj) holder.add(obj);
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
    const wet = wetFor(mod, entry.rotate, entry.at, fw, fd);
    if (!cellsFree(entry.at, fw, fd, undefined, wet)) return { ok: false, code: wet ? 'needShore' : 'occupied', reason: 'cells taken or off the ground' };
    const inst = { entry, mod, fw, fd, obj: null, holder: null, broken: null, shore: !!wet };
    mark(entry.at, fw, fd, entry.id);
    instances.set(entry.id, inst);
    if (!mod) {
      inst.broken = report ? 'failed checks' : 'part missing';
      inst.holder = placeHolder(inst, grayBox(fw, fd));
      return { ok: true, broken: true };
    }
    let key = batchKey(entry, mod);
    // A joining part draws by the sides it joins, so copies are alike only with the same sides (0.37)
    if (joinGroupOf(mod)) { const j = joinSides(inst); inst.joinKey = j.key; inst.joinLocal = j.local; key += joinText(j.local); }
    keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
    inst.key = key;
    if (placeCopy(inst)) return { ok: true };
    return buildAlone(inst);
  }

  // Joining parts (0.23): a 1×1 part with meta.joins (a group name) is told which of its four sides touch a part
  // of the same group, so walls and fences in a row meet as one and turn at corners. The sides are worked out from
  // the cells, never stored: a scene, the journal and undo stay as they were. ctx.joins is in the part's own frame
  // ({ px, nx, pz, nz }: toward +x, -x, +z, -z after its turn), so a part only ever draws in its own axes.
  const joinGroupOf = mod => (mod && mod.meta && typeof mod.meta.joins === 'string' ? mod.meta.joins : null);
  const WORLD_SIDES = [['+x', 1, 0], ['-x', -1, 0], ['+z', 0, 1], ['-z', 0, -1]];
  function joinSides(inst) {
    const grp = joinGroupOf(inst.mod);
    const world = [];
    for (const [name, dx, dz] of WORLD_SIDES) {
      const x = inst.entry.at[0] + dx, z = inst.entry.at[1] + dz;
      if (!grp || x < 0 || z < 0 || x >= ground.width || z >= ground.depth) continue;
      const other = instances.get(occupancy[z * ground.width + x]);
      if (other && other !== inst && joinGroupOf(other.mod) === grp) world.push(name);
    }
    // 0.59: a part with meta.joinsDiagonal is also told of a same-group part on a corner (pxpz, pxnz, nxpz, nxnz),
    // when neither cell between the two is of the group (otherwise they meet through that cell already)
    const diag = !!(grp && inst.mod.meta.joinsDiagonal === true);
    const same = (x, z) => {
      if (x < 0 || z < 0 || x >= ground.width || z >= ground.depth) return false;
      const other = instances.get(occupancy[z * ground.width + x]);
      return !!other && other !== inst && joinGroupOf(other.mod) === grp;
    };
    if (diag) {
      const [ax, az] = inst.entry.at;
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (same(ax + dx, az + dz) && !same(ax + dx, az) && !same(ax, az + dz)) world.push(`${dx > 0 ? '+' : '-'}x${dz > 0 ? '+' : '-'}z`);
      }
    }
    // World side to the part's frame: the holder turns by -rotate, so local = R(rotate) · world
    const th = THREE.MathUtils.degToRad(inst.entry.rotate || 0), c = Math.round(Math.cos(th)), sn = Math.round(Math.sin(th));
    const local = { px: false, nx: false, pz: false, nz: false };
    if (diag) Object.assign(local, { pxpz: false, pxnz: false, nxpz: false, nxnz: false });
    for (const name of world) {
      const side = WORLD_SIDES.find(w => w[0] === name);
      const dx = side ? side[1] : (name[0] === '+' ? 1 : -1), dz = side ? side[2] : (name[2] === '+' ? 1 : -1);
      const lx = dx * c + dz * sn, lz = -dx * sn + dz * c;
      if (lx && lz) local[`${lx > 0 ? 'p' : 'n'}x${lz > 0 ? 'p' : 'n'}z`] = true;
      else local[lx > 0 ? 'px' : lx < 0 ? 'nx' : lz > 0 ? 'pz' : 'nz'] = true;
    }
    return { world, local, key: world.join(',') };
  }
  const joinText = j => `|j:${j.px ? 1 : 0}${j.nx ? 1 : 0}${j.pz ? 1 : 0}${j.nz ? 1 : 0}` + ('pxpz' in j ? `${j.pxpz ? 1 : 0}${j.pxnz ? 1 : 0}${j.nxpz ? 1 : 0}${j.nxnz ? 1 : 0}` : '');
  // After any change, draw again the joining parts whose sides changed (only those).
  function rejoin() {
    let n = 0;
    for (const inst of [...instances.values()]) {
      if (!joinGroupOf(inst.mod) || inst.broken === 'part missing') continue;
      const j = joinSides(inst);
      if (j.key === inst.joinKey) continue;
      if (inst.batch) { batcher.remove(inst.batch, inst.entry.id); inst.batch = null; }
      if (inst.holder) { partsGroup.remove(inst.holder); freeObject(inst.holder, palette); }
      inst.obj = null; inst.holder = null; inst.broken = null;
      // Its kind changes with its sides (0.37)
      if (inst.key) { const c = (keyCounts.get(inst.key) || 1) - 1; if (c > 0) keyCounts.set(inst.key, c); else keyCounts.delete(inst.key); }
      inst.key = batchKey(inst.entry, inst.mod) + joinText(j.local);
      keyCounts.set(inst.key, (keyCounts.get(inst.key) || 0) + 1);
      inst.joinKey = j.key; inst.joinLocal = j.local;
      if (!placeCopy(inst)) {
        buildAlone(inst);
        // The kind turned out to differ copy by copy: those moved so far go back to the look-alikes
        if (exactOff.has(inst.key) && batcher.has(inst.key)) gather(inst.key, o => o.key === inst.key);
      }
      n++;
    }
    if (n && sel && sel.kind === 'part') showSelection();
    return n;
  }

  // Draw one copy as its own meshes (the usual way)
  // inst.prebuilt: the copy's own build, already made by placeCopy (0.37), so it is not built twice
  function buildAlone(inst) {
    const { entry, mod, fw, fd } = inst;
    let obj = inst.prebuilt || null;
    inst.prebuilt = null;
    const ctx = makeCtx(entry.id);
    if (joinGroupOf(mod)) { const j = joinSides(inst); ctx.joins = j.local; inst.joinKey = j.key; inst.joinLocal = j.local; }
    if (!obj) {
      try {
        obj = mod.build(ctx, paramsFor(mod, entry.params));
      } catch (e) {
        inst.broken = `build: ${e.message || e}`;
      }
    }
    if (!obj || !obj.isObject3D) {
      inst.broken = inst.broken || 'build did not return a 3D object';
      inst.holder = placeHolder(inst, grayBox(fw, fd));
      return { ok: true, broken: true };
    }
    inst.obj = obj;
    smallShadows(obj, mod);
    repaint(inst);
    inst.holder = placeHolder(inst, obj);
    // Send the current state once
    const listens = mod.meta.listens || [];
    let st = null;
    if (typeof mod.react === 'function' && listens.length) {
      st = {};
      for (const s of listens) st[s] = s === 'traffic' ? localTraffic(bus.state.traffic, entry.rotate) : bus.state[s];
      safeCall(inst, 'react', () => mod.react(obj, st));
    }
    // Still pieces that share a material are joined into one mesh (0.33)
    if (opts.merge !== false && !inst.broken) {
      const r = mergeStill(THREE, obj, { mod, state: st || {}, repaint: () => repaint(inst), palette });
      inst.meshes = r.after;
    }
    if (areasOn() && !inst.broken) areas.add(inst);
    return { ok: true };
  }

  function batchKey(entry, mod) {
    const c = colorsOf(entry);
    return `${entry.part}|${JSON.stringify(paramsFor(mod, entry.params))}${c ? '|colors:' + JSON.stringify(c) : ''}`;
  }
  // Draw a copy together with others if it can be (returns true), or leave it to buildAlone.
  // Exact copies (0.37): the copy is built once and its shape taken; copies of the same kind and shape are drawn
  // from one variant built like them, so the picture does not change. A kind whose first copies all come out
  // different (it uses its random numbers, like a tree) stops being tried and goes back to look-alike variants
  // from BATCH_FROM copies on, as before (BIG_BATCH_FROM on a big ground, 0.65).
  function placeCopy(inst) {
    const { entry, mod, key } = inst;
    inst.prebuilt = null;
    if (opts.batch === false || key.includes('|colors:') || !batchable(mod)) return false; // painted copies are drawn one by one
    const joins = inst.joinLocal || null;
    if (opts.exact === false || exactOff.has(key)) {
      if (joins) return false; // look-alike variants never know a joining part's sides
      if (!batcher.has(key)) {
        if (batchOff.has(key)) return false;
        const n = Math.max(keyCounts.get(key) || 0, loadCounts ? loadCounts.get(key) || 0 : 0);
        if (n < batchFrom()) return false;
        try { batcher.create(key, mod); } catch (e) { batchOff.add(key); return false; }
        gather(key, o => o.key === key);
      }
      return joinBatch(inst, key);
    }
    // A kind whose build never asked for a random number comes out the same for every copy with the same key, so
    // once its batch is there a new copy joins it without being built (parts made in the page are always built)
    const known = pure.get(key);
    if (known && batcher.has(`${key}#${known}`)) { inst.shape = known; return joinBatch(inst, `${key}#${known}`); }
    // While a scene loads, a kind that uses its random numbers and comes 32 times or more is drawn from look-alikes
    // first, as before 0.37, so the scene opens fast; each copy then moves to its own exact shape a few at a time
    // over the next pictures (0.38). The first copy is built to learn whether the kind uses random numbers.
    if (loadCounts && !joins && randomKinds.has(key) && (loadCounts.get(key) || 0) >= batchFrom() && !batchOff.has(key)) {
      if (!batcher.has(key)) {
        try { batcher.create(key, mod); } catch (e) { batchOff.add(key); return false; }
        // the first copy, built alone to learn the kind, joins the look-alikes too and is refined with the rest
        for (const o of instances.values()) if (o.key === key && !o.batch && o.obj && !exactOff.has(key)) refining.push(o.entry.id);
        gather(key, o => o.key === key);
      }
      if (!exactOff.has(key)) refining.push(entry.id);
      return joinBatch(inst, key);
    }
    // Build the copy once and take its shape; buildAlone uses this build if it stays alone
    let obj = null, used = false;
    try {
      const ctx = makeCtx(entry.id);
      const rng = ctx.rng;
      ctx.rng = () => { used = true; return rng(); };
      if (joins) ctx.joins = { ...joins };
      obj = mod.build(ctx, paramsFor(mod, entry.params));
    } catch (e) { return false; } // buildAlone builds it again and reports the error
    if (!obj || !obj.isObject3D) return false;
    const shape = shapeOf(obj, palette.isShared);
    inst.shape = shape;
    if (!used && !entry.part.startsWith('my-')) pure.set(key, shape);
    if (used) randomKinds.add(key);
    const bkey = `${key}#${shape}`;
    const drop = () => freeObject(obj, palette);
    if (batcher.has(bkey)) { drop(); return joinBatch(inst, bkey); }
    inst.prebuilt = obj;
    if (batchOff.has(bkey)) return false;
    const other = [...instances.values()].find(o => o !== inst && o.key === key && o.shape === shape && !o.batch && !o.broken && o.obj);
    if (!other) {
      // Four copies, four shapes and none alike: this kind uses its random numbers
      const seen = shapesSeen.get(key) || new Set();
      seen.add(shape);
      shapesSeen.set(key, seen);
      if (seen.size >= 4 && !batcher.keys().some(k => k.startsWith(key + '#'))) { exactOff.add(key); shapesSeen.delete(key); }
      return false;
    }
    // Drawn by area (0.89): on a ground that joins still pieces by area, a few exact copies are cheaper joined with
    // their neighbours than drawn as a batch of their own (a batch costs a draw call for each of its pieces), so
    // copies are drawn together only from AREA_EXACT_FROM on
    if (areasOn() && [...instances.values()].filter(o => o !== inst && o.key === key && o.shape === shape && !o.batch && !o.broken && o.obj).length + 1 < AREA_EXACT_FROM) return false;
    try { batcher.create(bkey, mod, { seed: other.entry.id, shape, joins }); } catch (e) { batchOff.add(bkey); return false; }
    gather(bkey, o => o.key === key && o.shape === shape);
    inst.prebuilt = null;
    drop();
    return joinBatch(inst, bkey);
  }
  // 0.90: a wide ground (from 128 x 64 cells, like the 128 x 96 theme city) draws a kind from look-alikes from
  // BIG_BATCH_FROM copies too, as a big ground does; it has many kinds of tree that each come 12 to 31 times.
  const WIDE_GROUND = 128 * 64;
  const batchFrom = () => (ground && (ground.lazyChunks || ground.width * ground.depth >= WIDE_GROUND) ? BIG_BATCH_FROM : BATCH_FROM);
  const shapesSeen = new Map();
  const pure = new Map(); // key -> the one shape of a kind that built without random numbers
  const randomKinds = new Set(); // keys whose build asked for random numbers
  const refining = []; // ids drawn from look-alikes at load that still move to their own shape (0.38)
  // Move copies drawn from look-alikes at load to their exact shape, until budgetMs has passed
  function refine(budgetMs) {
    if (!refining.length) return 0;
    const until = performance.now() + budgetMs;
    let n = 0;
    while (refining.length && (n === 0 || performance.now() < until)) {
      const inst = instances.get(refining.shift());
      if (!inst || inst.batch !== inst.key || exactOff.has(inst.key)) continue;
      batcher.remove(inst.batch, inst.entry.id);
      inst.batch = null;
      if (inst.holder) { partsGroup.remove(inst.holder); freeObject(inst.holder, palette); inst.holder = null; }
      if (!placeCopy(inst)) {
        buildAlone(inst);
        // The kind turned out to differ copy by copy: those moved so far go back to the look-alikes
        if (exactOff.has(inst.key) && batcher.has(inst.key)) gather(inst.key, o => o.key === inst.key);
      }
      n++;
    }
    if (n && sel && sel.kind === 'part') showSelection();
    return n;
  }
  // Copies already drawn one by one that belong to a new batch join it
  function gather(bkey, fits) {
    for (const other of instances.values()) {
      if (other.batch || other.broken || !other.obj || !fits(other)) continue;
      partsGroup.remove(other.holder);
      freeObject(other.holder, palette);
      other.obj = null;
      joinBatch(other, bkey);
    }
  }
  function joinBatch(inst, bkey) {
    if (!batcher.has(bkey)) return false;
    if (inst.areaKey) areas.remove(inst);
    const v = batcher.variant(bkey, inst.entry.id);
    if (v.base === null) v.base = measureBase(v.obj);
    inst.batch = bkey;
    inst.obj = null;
    inst.holder = placeHolder(inst, null, v.base);
    batcher.add(bkey, inst.entry.id, inst.holder);
    return true;
  }
  // A variant broke: draw every copy of that kind one by one again (each then fails or works on its own)
  function leaveBatch(key) {
    batchOff.add(key);
    const list = [...instances.values()].filter(i => i.batch === key);
    batcher.dispose(key);
    for (const inst of list) {
      partsGroup.remove(inst.holder);
      freeObject(inst.holder, palette);
      inst.batch = null;
      buildAlone(inst);
    }
    changed();
  }

  // whole: the whole scene is going (a new scene loads), so the cells are not cleared one by one
  function removeInstance(id, whole = false) {
    const inst = instances.get(id);
    if (!inst) return false;
    if (inst.areaKey) areas.remove(inst);
    if (inst.key) { const n = (keyCounts.get(inst.key) || 1) - 1; if (n > 0) keyCounts.set(inst.key, n); else keyCounts.delete(inst.key); }
    if (inst.batch) batcher.remove(inst.batch, id);
    partsGroup.remove(inst.holder);
    freeObject(inst.holder, palette);
    if (!whole) unmark(inst, id);
    instances.delete(id);
    return true;
  }
  // Only the part's own cells are cleared (0.68): reading every cell took 4 million steps a part on a 2000 x 2000 ground.
  function unmark(inst, id) {
    const at = inst.entry && inst.entry.at;
    if (!Array.isArray(at) || !Number.isFinite(inst.fw) || !Number.isFinite(inst.fd)) {
      for (let i = 0; i < occupancy.length; i++) if (occupancy[i] === id) occupancy[i] = null;
      return;
    }
    const w = ground.width, d = ground.depth;
    for (let x = Math.max(0, at[0]); x < Math.min(w, at[0] + inst.fw); x++)
      for (let z = Math.max(0, at[1]); z < Math.min(d, at[1] + inst.fd); z++) if (occupancy[z * w + x] === id) occupancy[z * w + x] = null;
  }

  // 'traffic' is turned into the part's own frame: at 90 and 270 degrees the part's x and z are the world's z and x.
  function localTraffic(v, rotate) {
    if (!v) return v;
    return rotate % 180 === 0 ? { x: v.x, z: v.z } : { x: v.z, z: v.x };
  }

  // On a signal change, call react only on parts listening to that signal
  bus.on('*', (value, name) => {
    for (const inst of [...instances.values(), ...movers.values()]) {
      if (!inst.mod || inst.broken || inst.batch || typeof inst.mod.react !== 'function') continue;
      if (!(inst.mod.meta.listens || []).includes(name)) continue;
      const v = name === 'traffic' && inst.entry.rotate !== undefined ? localTraffic(value, inst.entry.rotate) : value;
      safeCall(inst, 'react', () => inst.mod.react(inst.obj, { [name]: v }));
    }
  });

  batcher = createBatcher({
    group: partsGroup,
    free: o => freeObject(o, palette),
    makeVariant: (key, i, exact) => {
      const b = exact ? instances.get(exact.seed) : [...instances.values()].find(x => x.key === key);
      const mod = b.mod;
      // An exact batch's one variant is built like its first copy, so it looks just like the copies
      const ctx = makeCtx(exact ? exact.seed : `${b.entry.part}#${i}`);
      if (exact && exact.joins) ctx.joins = { ...exact.joins };
      const obj = mod.build(ctx, paramsFor(mod, b.entry.params));
      if (obj && obj.isObject3D) smallShadows(obj, mod);
      if (opts.merge !== false && obj && obj.isObject3D) {
        const st = {};
        for (const s of mod.meta.listens || []) st[s] = bus.state[s];
        mergeStill(THREE, obj, { mod, state: st, palette });
      }
      return obj;
    },
    variantOf: id => hashString(id),
    state: name => bus.state[name],
    onFail: key => { console.warn(`[batch ${key}] a variant failed; drawing copies one by one`); queueMicrotask(() => leaveBatch(key)); },
  });
  bus.on('*', (value, name) => { if (name !== 'traffic') batcher.react(name, value); });

  // The engine listens to season and weather too: ground color, sky, rain
  bus.on('season', v => { if (ground) ground.setSeason(v); });
  bus.on('weather', v => { sky.setWeather(v, weather.intensity); });

  // On a big ground (0.66) the camera's near plane follows how far it is from what it looks at, so it can come
  // down to a street without cutting off what is in front of it and still see the whole land from high up.
  // Grounds up to 400 x 400 keep the fixed near plane fitCamera gives them.
  function nearForDistance() {
    if (!ground || !isBig(ground.width, ground.depth)) return;
    const span = Math.max(ground.width, ground.depth);
    const n = Math.min(Math.max(0.5, span * 0.02), Math.max(0.5, camera.position.distanceTo(controls.target) * 0.02));
    if (Math.abs(n - camera.near) > n * 0.1) { camera.near = n; camera.updateProjectionMatrix(); }
  }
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

  // Placement preview
  const previewMat = new THREE.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.35, depthWrite: false });
  const preview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), previewMat);
  preview.position.y = 0.03;
  preview.visible = false;
  preview.renderOrder = 2;
  world.add(preview);

  // ── Roads ─────────────────────────────────────────────
  // From the scene roads, build the road-cell table, the network (nodes and edges) and the markings (center line, crosswalks).
  function roadsWithAxis() { return data.ground.roads.map(r => ({ ...r, axis: roadAxis(r) })); }
  function rebuildRoads() {
    const list = roadsWithAxis();
    roadGrid = new Uint8Array(ground.width * ground.depth);
    for (const r of list) for (const [x, z] of roadCells(r, ground.width, ground.depth)) roadGrid[z * ground.width + x] = 1;
    net = buildNetwork(list);
    updateSignals();
    buildRoadDecor();
    rebuildRails(list);
  }
  // Rails: their cells, network, the crossings with roads, and the track drawing
  function rebuildRails(roadList = roadsWithAxis()) {
    const rails = data.ground.rails || (data.ground.rails = []);
    railGrid = new Uint8Array(ground.width * ground.depth);
    for (const r of rails) for (const [x, z] of railCellsOf(r, ground.width, ground.depth)) railGrid[z * ground.width + x] = 1;
    railNet = buildRailNetwork(rails);
    crossings = levelCrossings(rails, roadList);
    closedNow = new Set();
    railStopsDirty = true;
    signals = railSignals(railNet);
    signalsNow = signals.map(() => true);
    bridges = railBridges(rails, ground.width, ground.depth, ground);
    trackY = trackHeight(bridges, (x, z) => ground.heightAt(x, z));
    if (rails.length) splitByChunks(THREE, railDecor.build(world, rails, crossings, ground, (x, z) => !!(roadGrid && x >= 0 && z >= 0 && x < ground.width && z < ground.depth && roadGrid[z * ground.width + x]), { trackY, bridges, signals }), ground.width, ground.depth);
    else railDecor.dispose(world);
  }
  // Runways (0.57): parts with meta.runway, where planes that land come down
  function runwaysNow() {
    if (!runwaysDirty) return runways;
    runwaysDirty = false;
    runways = [...instances.values()].filter(i => i.mod && !i.broken && i.mod.meta.runway === true).sort((a, b) => (a.entry.id < b.entry.id ? -1 : 1)).map(i => runwayOf(i.entry.at, i.fw, i.fd));
    return runways;
  }
  function stopsNow() {
    if (!railStopsDirty) return railStops;
    railStopsDirty = false;
    railStops = stationStops([...instances.values()].filter(i => i.mod && !i.broken && i.mod.meta.railStop === true).map(i => ({ id: i.entry.id, at: i.entry.at, fw: i.fw, fd: i.fd })), railNet);
    return railStops;
  }

  // Signalized crossings: a crossing is signalized when a part listening to 'traffic' sits within 2 cells of its edge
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
    // Bridges and tunnels follow the roads and the ground's shape, so they are worked out again here (0.59).
    // No road is painted over the hill above a tunnel.
    spans = roadSpans(roadsWithAxis(), ground);
    roadY = roadHeight(spans, (x, z) => ground.heightAt(x, z));
    const tunnels = spans.some(s => s.kind === 'tunnel');
    // Round road ends (0.59): the cells under each cap are left unpainted, like the hill over a tunnel
    const caps = roadEndCaps(net, roadsWithAxis(), ground.width, ground.depth, { hidden: (x, z) => tunnels && inTunnel(spans, x, z), water: (x, z) => ground.isWater(x, z) });
    const hide = tunnels || caps.cells.size > 0, gw = ground.width;
    if (hide || hadHidden || roadsRepaint) ground.setRoads(data.ground.roads, hide ? (x, z) => caps.cells.has(z * gw + x) || (tunnels && tunnelCell(spans, x, z)) : null);
    hadHidden = hide; roadsRepaint = false;
    if (roadDecor) { world.remove(roadDecor); freeObject(roadDecor, palette); }
    roadDecor = buildRoadMarks(THREE, net, ground, lineMat, markMat, spans.length ? { heightAt: roadY, hidden: (x, z) => inTunnel(spans, x, z) } : {});
    roadCaps = caps;
    const capMesh = buildRoadCaps(THREE, caps, ground, ground.roadCapMaterial(), roadY);
    if (capMesh) roadDecor.add(capMesh);
    // 0.63: on a ground of more than one square, cut into one mesh per square, so off-screen squares are left out
    splitByChunks(THREE, roadDecor, ground.width, ground.depth);
    world.add(roadDecor);
    splitByChunks(THREE, roadStructures.build(world, spans, ground, bus.state.dayPhase), ground.width, ground.depth);
  }

  // When roads change: repaint the ground (hills and season kept), rebuild the network, move movers to the nearest road.
  function rebuildGround() {
    // The ground keeps its shape and only repaints the road cells (0.41); it was built again before.
    // The repaint happens in buildRoadDecor, which knows the cells under round road ends and tunnels (0.59).
    roadsRepaint = true;
    rebuildRoads();
    refreshWater();
    let n = 0;
    for (const mv of [...movers.values()]) {
      const p = poseOf(mv);
      if (mv.travel === 'water') {
        // Ships stay where they are while there is water under them, otherwise go to water close by
        if (isWaterAt(wgrid, p.x, p.z)) { mv.m.route = []; continue; }
        if (!seatShip(mv.m, wgrid, p.x, p.z, mv.m.rng)) removeMover(mv.entry.id);
        continue;
      }
      if (mv.travel === 'air') { mv.m.alt = planeAlt(n++); continue; }
      if (mv.travel === 'rail') { const dir = mv.m.edge ? [mv.m.edge.dx, mv.m.edge.dz] : null; if (!seatTrain(mv.m, railNet, p.x, p.z, dir) || nearestGap(mv.m, p) > 3) removeMover(mv.entry.id); continue; }
      const hit = nearestEdge(net, p.x, p.z);
      if (!hit) { removeMover(mv.entry.id); continue; }
      seatMover(mv.m, hit, mv.m.rng);
    }
    for (const mv of movers.values()) { mv.p0 = mv.p1 = poseOf(mv); if (mv.travel === 'rail') mv.c0 = mv.c1 = carPoses(mv.m, mv.cars.lengths); }
  }
  const nearestGap = (m, p) => { const h = trainHead(m); return Math.hypot(h.x - p.x, h.z - p.z) - m.len; };

  // Rails (0.31): laid from one point to another like a road, one cell wide. They cannot go into water, over parts,
  // or along a road; they may cross a road at a right angle (a level crossing).
  function addRail(a, b) {
    if (!a || !b || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const [r] = normalizeRails([{ from: [a.gx, a.gz], to: [b.gx, b.gz] }], ground.width, ground.depth);
    if (!r) return { ok: false, code: 'badRail', reason: 'cannot lay rails there' };
    const cells = railCellsOf(r, ground.width, ground.depth);
    if (!railFitsWater(r)) return { ok: false, code: 'railOnWater', reason: `rails cross water only on a bridge: both ends on land, at most ${BRIDGE_MAX} cells of water` };
    if (cells.some(([x, z]) => occupancy[z * ground.width + x])) return { ok: false, code: 'railBlocked', reason: 'a part is in the way of the rails' };
    if (railOverRoad(r, roadsWithAxis(), ground.width, ground.depth)) return { ok: false, code: 'railAlongRoad', reason: 'rails can cross a road but not run along it' };
    const rails = data.ground.rails || [];
    if (rails.length >= LIMITS.maxRails) return { ok: false, code: 'maxRails', reason: `at most ${LIMITS.maxRails} rails` };
    // 0.55: an end one cell short of another rail, or one cell past a corner, joins it (when that cell is free)
    const join = joinNearEnds(r, rails);
    const fits = q => !!q && railFitsWater(q) && !railCellsOf(q, ground.width, ground.depth).some(([x, z]) => occupancy[z * ground.width + x])
      && !railOverRoad(q, roadsWithAxis(), ground.width, ground.depth);
    const [jr] = normalizeRails([join.rail], ground.width, ground.depth);
    let next = [...rails, r], made = r;
    if (jr && fits(jr) && join.changed.every(c => fits(normalizeRails([c.rail], ground.width, ground.depth)[0]))) {
      next = rails.map((q, k) => { const c = join.changed.find(x => x.index === k); return c ? c.rail : q; });
      next.push(jr);
      made = jr;
    }
    data.ground.rails = normalizeRails(next, ground.width, ground.depth);
    rebuildGround();
    changed();
    return { ok: true, rail: made };
  }
  const railFitsWater = r => !!railWaterRuns(r, ground.width, ground.depth, ground.isWater);
  // Double track (0.32): the rail drawn (if it is not there yet), a second rail beside it and a crossover at each
  // end. The second rail goes on the right of the way it was drawn, or on the left when the right has no room.
  function doublePlan(a, b) {
    if (!a || !b || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    return doubleRailPlan(a, b, { w: ground.width, d: ground.depth, roads: roadsWithAxis(), railGrid, occupancy, fitsWater: railFitsWater });
  }
  function addDoubleRail(a, b) {
    const p = doublePlan(a, b);
    if (!p.ok) return p;
    const rails = data.ground.rails || [];
    if (rails.length + p.parts.length > LIMITS.maxRails) return { ok: false, code: 'maxRails', reason: `at most ${LIMITS.maxRails} rails` };
    data.ground.rails = normalizeRails([...rails, ...p.parts], ground.width, ground.depth);
    rebuildGround();
    changed();
    return { ok: true, rails: p.parts.map(q => ({ from: [...q.from], to: [...q.to] })) };
  }
  // Erasing rails: the tapped cell only, or ('segment') the whole straight rail
  function railCutPlan(g, mode = 'cell') {
    if (!g || !data.ground.rails || !data.ground.rails.length) return null;
    return railCut(data.ground.rails, ground.width, ground.depth, g, mode);
  }
  function removeRailAt(g, mode = 'cell') {
    const plan = railCutPlan(g, mode);
    if (!plan) return false;
    data.ground.rails = normalizeRails(plan.out, ground.width, ground.depth);
    rebuildGround();
    changed();
    return true;
  }

  // 0.59: a road may cross water on a bridge (both ends on land, at most ROAD_BRIDGE_MAX cells of water at a time),
  // and goes through a hill in a tunnel when opts.tunnel is true, or by itself when the hill rises TUNNEL_AUTO or more
  // above the road's ends (opts.tunnel false keeps it over the hill). Roads may not meet on a bridge or in a tunnel.
  const ROAD_GAP_JOIN = 1.5;
  function addRoad(a, b, width = 2, opts = {}) {
    if (!a || !b || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const [r] = normalizeRoads([{ from: [a.gx, a.gz], to: [b.gx, b.gz], width }], ground.width, ground.depth);
    if (!r) return { ok: false, code: 'badRoad', reason: 'cannot make that road' };
    closeGaps(r);
    const ra = { ...r, axis: roadAxis(r) };
    const cells = roadCells(ra, ground.width, ground.depth);
    const runs = roadWaterRuns(ra, ground.width, ground.depth, ground.isWater);
    if (!runs) return { ok: false, code: 'onWater', reason: `a road can cross at most ${ROAD_BRIDGE_MAX} cells of water, from land to land` };
    if ((opts.tunnel === true || (opts.tunnel !== false && hillRise(ra, (x, z) => ground.heightAt(x, z)) >= TUNNEL_AUTO))) r.tunnel = true;
    if (cells.some(([x, z]) => occupancy[z * ground.width + x])) return { ok: false, code: 'roadBlocked', reason: 'a part is in the way of the road' };
    if ((data.ground.rails || []).some(rl => railOverRoad(rl, [{ ...r, axis: roadAxis(r) }], ground.width, ground.depth))) return { ok: false, code: 'roadAlongRail', reason: 'a road can cross the rails but not run along them' };
    if (data.ground.roads.length >= LIMITS.maxRoads) return { ok: false, code: 'maxRoads', reason: `at most ${LIMITS.maxRoads} roads` };
    const next = normalizeRoads([...data.ground.roads, r], ground.width, ground.depth);
    const list = next.map(q => ({ ...q, axis: roadAxis(q) }));
    const sp = roadSpans(list, ground);
    if (sp.length && (crossingOnSpan(buildNetwork(list), sp) || levelCrossings(data.ground.rails || [], list).some(c => overSpan(sp, c.x, c.z, 0.6)))) return { ok: false, code: 'spanCrossing', reason: 'roads and rails cannot cross on a bridge or inside a tunnel' };
    data.ground.roads = next;
    rebuildGround();
    changed();
    const mine = sp.filter(s => s.axis === ra.axis && Math.abs(s.c - (ra.axis === 'x' ? r.from[1] : r.from[0])) < 1e-6);
    return { ok: true, road: r, ...(mine.length ? { bridges: mine.filter(s => s.kind === 'bridge').length, tunnels: mine.filter(s => s.kind === 'tunnel').length } : {}) };
  }
  // 0.59: a road drawn to stop just short of another road is stretched to meet it, so the two join. Otherwise a
  // bridge drawn as its own piece stays cut off and the cars on it turn round at both ends for ever.
  // - same line, same width, a gap of up to ROAD_GAP_JOIN cells: the ends meet and the two become one road;
  // - a road across its way, its near edge up to ROAD_GAP_JOIN cells ahead: the end reaches that road's middle (a T).
  // Nothing is stretched over a part.
  function closeGaps(r) {
    const ax = roadAxis(r), i = ax === 'x' ? 0 : 1, j = 1 - i;
    const out = { from: [...r.from], to: [...r.to] };
    for (const o of data.ground.roads) {
      const oa = roadAxis(o);
      if (oa === ax) {
        if (o.width !== r.width || o.from[j] !== r.from[j]) continue;
        const before = out.from[i] - o.to[i], after = o.from[i] - out.to[i];
        if (before > 0 && before <= ROAD_GAP_JOIN) out.from[i] = o.to[i];
        if (after > 0 && after <= ROAD_GAP_JOIN) out.to[i] = o.from[i];
      } else {
        const c = o.from[i], lo = Math.min(o.from[j], o.to[j]), hi = Math.max(o.from[j], o.to[j]);
        if (r.from[j] < lo || r.from[j] > hi) continue;
        const reach = o.width / 2 + ROAD_GAP_JOIN;
        const before = out.from[i] - c, after = c - out.to[i];
        if (before > 0 && before <= reach) out.from[i] = c;
        if (after > 0 && after <= reach) out.to[i] = c;
      }
    }
    if (out.from[i] === r.from[i] && out.to[i] === r.to[i]) return;
    const cells = roadCells({ ...r, ...out, axis: ax }, ground.width, ground.depth);
    if (cells.some(([x, z]) => occupancy[z * ground.width + x] || ground.isWater(x, z) && !roadCells({ ...r, axis: ax }, ground.width, ground.depth).some(([a, b]) => a === x && b === z))) return;
    r.from = out.from; r.to = out.to;
  }
  function joinLoadedRoads() {
    let moved = false;
    for (const r of data.ground.roads) {
      const was = JSON.stringify([r.from, r.to]);
      closeGaps(r);
      if (JSON.stringify([r.from, r.to]) !== was) moved = true;
    }
    return moved;
  }
  function roadAt(g) {
    if (!g) return -1;
    const x = Math.floor(g.gx), z = Math.floor(g.gz);
    return data.ground.roads.findIndex(r => roadCells({ ...r, axis: roadAxis(r) }, ground.width, ground.depth).some(([cx, cz]) => cx === x && cz === z));
  }
  // Erasing roads: cut only the tapped cell (mode 'cell'), or with 'segment' the stretch between the crossings on either side.
  // A road may split in two. Pieces shorter than one cell are dropped.
  function cutPlan(g, mode = 'cell') {
    return g ? roadCut(roadsWithAxis(), net, ground.width, ground.depth, g, mode) : null;
  }
  function cutRoads(g, mode = 'cell') {
    const plan = cutPlan(g, mode);
    if (!plan) return 0;
    data.ground.roads = normalizeRoads(plan.out, ground.width, ground.depth);
    rebuildGround();
    changed();
    return plan.targets.length;
  }

  function removeRoadAt(g, mode = 'cell') { return cutRoads(g, mode) > 0; }


  // Erase and road previews (previews.js)
  const previews = createEditPreviews(THREE, world, {
    ground: () => ground, occupancy: () => occupancy, instances, movers, pick, pickPart, pickMover,
    cutPlan, railCutPlan, doublePlan, railFitsWater, roadsWithAxis,
  });
  const { showErasePreview, hideErase, showRoadPreview, hideRoadPreview } = previews;

  // ── Movers ────────────────────────────────────────────
  const travelOf = mod => (mod && ['water', 'air', 'foot', 'rail'].includes(mod.meta.travel) ? mod.meta.travel : 'road');
  const countOf = travel => [...movers.values()].filter(mv => (mv.travel === 'foot') === (travel === 'foot')).length;
  // Crosswalk cells: the white stripes in front of each approach to a crossing (as drawn in buildRoadDecor).
  // Walking routes (0.73): each cell also says which road it crosses (1: a road along x, 2: along z) and, with 4 added,
  // that the crossing has lights, so people wait for the red light for that road before they step out; 8 is the crossing box.
  function crosswalkCells() {
    const w = ground.width, set = new Uint8Array(w * ground.depth);
    for (const n of net.nodes) {
      if (!n.cross) continue;
      // The crossing box itself (8): people do not walk through the middle of a crossing
      for (let z = Math.floor(n.z - n.crossWidth.x / 2); z < Math.ceil(n.z + n.crossWidth.x / 2); z++) for (let x = Math.floor(n.x - n.crossWidth.z / 2); x < Math.ceil(n.x + n.crossWidth.z / 2); x++) if (x >= 0 && z >= 0 && x < w && z < ground.depth) set[z * w + x] = 8;
    }
    for (const n of net.nodes) {
      if (!n.cross) continue;
      for (const e of n.edges) {
        if (e.width < 2) continue;
        const half = (e.axis === 'x' ? n.crossWidth.z : n.crossWidth.x) / 2, d0 = half + 0.45;
        if (e.len < d0 + 0.5) continue;
        for (let off = -e.width / 2 + 0.25; off < e.width / 2; off += 0.5) {
          const x = Math.floor(n.x + e.dx * d0 - e.dz * off), z = Math.floor(n.z + e.dz * d0 + e.dx * off);
          if (x >= 0 && z >= 0 && x < w && z < ground.depth) set[z * w + x] = (e.axis === 'x' ? 1 : 2) + (n.signal ? 4 : 0);
        }
      }
    }
    return set;
  }
  // Walking routes (0.73). What each cell is to a person on foot (WALK_KIND) and what a step into it costs:
  // a pavement (ground right beside a road) costs a little less than open ground, so people keep to the side of the
  // road; a crosswalk costs little and the road anywhere else a lot, so they cross at the crosswalks; the track costs
  // a lot too, except across a level crossing (beside the road) and at a station, where they cross the line. Open
  // platforms (rail-station, halt-platform) can be walked across. On a road bridge the outer row of the deck is a
  // footway along the side wall, so people walk over the bridge beside the traffic; over a tunnel they walk on the hill.
  const FOOTWAY = WALK_KIND.indexOf('footway');
  const OPEN_PLATFORMS = new Set(['rail-station', 'halt-platform']), STATION_PARTS = new Set(['rail-station', 'halt-platform', 'old-station']);
  const WALK_COST = { ground: 1, pave: 0.75, crosswalk: 2, road: 10, box: 30, rail: 14, trackCrossing: 2, footway: 1, platform: 1, gate: 1 };
  function walkCells() {
    const w = ground.width, d = ground.depth, n = w * d, cw = crosswalkCells();
    const K = Object.fromEntries(WALK_KIND.map((v, i) => [v, i]));
    const kind = new Uint8Array(n), cost = new Float32Array(n), foot = new Map();
    const costOf = Float32Array.from(WALK_KIND, v => (v === 'none' ? 0 : WALK_COST[v]));
    // Roads people walk beside (not those in a tunnel: over a tunnel is the hill), and the cells next to a road (1)
    // or next to a station (2), marked from the road and station cells only
    const road = new Uint8Array(n), by = new Uint8Array(n);
    const mark = (k, bit) => {
      const x = k % w, z = (k - x) / w;
      for (let b = Math.max(0, z - 1); b <= Math.min(d - 1, z + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) by[b * w + a] |= bit;
    };
    if (roadGrid) for (let k = 0; k < n; k++) if (roadGrid[k] && !(spans.length && inTunnel(spans, (k % w) + 0.5, Math.floor(k / w) + 0.5, 0.45))) { road[k] = 1; mark(k, 1); }
    for (const inst of instances.values()) {
      if (!inst.mod || inst.broken || !STATION_PARTS.has(inst.mod.meta.name)) continue;
      const [ax, az] = inst.entry.at;
      for (let z = az; z < az + inst.fd; z++) for (let x = ax; x < ax + inst.fw; x++) if (x >= 0 && z >= 0 && x < w && z < d && occupancy[z * w + x] === inst.entry.id) mark(z * w + x, 2);
    }
    for (let z = 0, k = 0; z < d; z++) for (let x = 0; x < w; x++, k++) {
      let what = K.ground;
      const s = road[k] && spans.length ? spanAt(spans, x + 0.5, z + 0.5) : null;
      if (s && s.kind === 'bridge') {
        // The outer row of the deck is a footway; people walk along it just inside the side wall
        const c = s.axis === 'x' ? z + 0.5 : x + 0.5, off = c - s.c;
        if (Math.abs(off) > s.half - 0.5 - 1e-6) {
          what = K.footway;
          const cc = s.c + Math.sign(off) * (s.half - 0.07);
          foot.set(k, s.axis === 'x' ? [x + 0.5, cc] : [cc, z + 0.5]);
        } else what = ground.isWater(x, z) ? K.none : K.road;
      } else if (ground.isWater(x, z)) what = K.none;
      else if (occupancy[k]) {
        const inst = instances.get(occupancy[k]), ok = inst && inst.mod && !inst.broken;
        what = ok && inst.mod.meta.walkThrough === true ? K.gate : ok && OPEN_PLATFORMS.has(inst.mod.meta.name) ? K.platform : K.none;
      } else if (road[k]) what = cw[k] === 8 ? K.box : cw[k] ? K.crosswalk : K.road;
      else if (railGrid && railGrid[k] && !(roadGrid && roadGrid[k])) what = by[k] ? K.trackCrossing : K.rail;
      else if (by[k] & 1) what = K.pave;
      kind[k] = what;
      cost[k] = costOf[what];
    }
    return { kind, cost, foot, cross: cw };
  }
  // Walk grid (water and parts block, except gates: meta.walkThrough, 0.24, and open platforms, 0.73) and the places people can go
  function ensurePeopleWorld() {
    if (!peopleDirty && peopleWorld) return peopleWorld;
    peopleDirty = false;
    const w = ground.width, cells = walkCells();
    const walk = makeWalk(w, ground.depth, cells.cost);
    walk.kind = cells.kind; walk.foot = cells.foot; walk.cross = cells.cross;
    const list = [...instances.values()].filter(i => i.mod && !i.broken).map(i => ({ id: i.entry.id, name: i.mod.meta.name, version: i.mod.meta.version, does: doesOf(i.mod.meta), jobs: jobsOf(i.mod.meta), at: i.entry.at, fw: i.fw, fd: i.fd, rotate: i.entry.rotate }));
    const places = buildPlaces(list, walk);
    // Riding (0.74): where a boat stops off the end of each pier
    pierLandings(places, (x, z) => x >= 0 && z >= 0 && x < w && z < ground.depth && ground.isWater(x, z));
    // Spots taken by people already there carry over
    if (peopleWorld) for (const [id, pl] of places) { const old = peopleWorld.places.get(id); if (old) for (const act of Object.keys(pl.users)) if (old.users[act] && old.users[act].length === pl.users[act].length) pl.users[act] = old.users[act].map(u => (Array.isArray(u) ? [...u] : u)); }
    peopleVer++;
    peopleWorld = { walk, places, ver: peopleVer };
    return peopleWorld;
  }
  const personList = () => [...movers.values()].filter(mv => mv.travel === 'foot');
  function bridgeCells() {
    const bs = spans.filter(s => s.kind === 'bridge');
    if (!bs.length) return null;
    const w = ground.width, out = new Uint8Array(w * ground.depth);
    for (const s of bs) {
      const sup = bridgeSupports(s);
      for (let a = Math.floor(s.a0); a < Math.ceil(s.a1); a++) {
        const low = deckAt(s, a + 0.5) - s.water < 1.1, held = sup.some(p => Math.floor(p.a) === a);
        if (!low && !held) continue;
        const reach = held ? s.half + 0.8 : s.half;
        for (let c = Math.floor(s.c - reach); c < Math.ceil(s.c + reach); c++) {
          const [x, z] = s.axis === 'x' ? [a, c] : [c, a];
          if (x >= 0 && z >= 0 && x < w && z < ground.depth) out[z * w + x] = 1;
        }
      }
    }
    return out;
  }
  function refreshWater() {
    // Boats keep out from under rail bridges (0.32)
    // and from under road bridges (0.59) where the deck is low or a pier or tower stands
    const under = bridgeCells();
    wgrid = waterGrid(ground.width, ground.depth, (x, z) => ground.isWater(x, z) && !(railGrid && railGrid[z * ground.width + x]) && !(under && under[z * ground.width + x]));
    let top = 0;
    // The corner heights as drawn, the same as heightAt there and read straight from the ground (0.68)
    for (let z = 0; z <= ground.depth; z += 2) for (let x = 0; x <= ground.width; x += 2) top = Math.max(top, ground.cornerAt(x, z));
    skyFloor = top;
  }
  // Cruising height for the n-th plane: above the highest ground, planes stacked 1.2 cells apart
  const planeAlt = n => skyFloor + 3.5 + (n % 5) * 1.2;
  // loading (0.68): the mover comes from a scene being opened, where it was saved, not from a tap
  function addMover(entry, mod, loading = false) {
    if (!mod || mod.meta.kind !== 'mover') return { ok: false, code: 'notMover', reason: 'not a mover part' };
    const travel = travelOf(mod);
    const m = { vmax: Number.isFinite(entry.speed) ? entry.speed : mod.meta.speed, len: mod.meta.footprint[1], v: 0, id: entry.id };
    m.style = driverStyle((hashString(`${entry.id}:driver`) % 1000) / 1000);
    // Each mover draws its turns and routes from its own stream, so other movers never change its choices
    m.rng = streamFor(data.seed, `mover:${entry.id}`);
    if (travel === 'foot') {
      const most = moverLimits(ground.width, ground.depth).people;
      if (countOf('foot') >= most) return { ok: false, code: 'maxPeople', limit: most, reason: `at most ${most} people` };
      const pw = ensurePeopleWorld();
      const c = nearestWalkable(pw.walk, entry.at[0], entry.at[1]);
      if (!pw.walk.ok(c[0], c[1]) || Math.hypot(c[0] + 0.5 - entry.at[0], c[1] + 0.5 - entry.at[1]) > 3) return { ok: false, code: 'needGround', reason: 'place a person on open ground' };
      const near = Math.hypot(c[0] + 0.5 - entry.at[0], c[1] + 0.5 - entry.at[1]) < 0.75;
      // A person saved off the open ground (at a counter, in a doorway, on a bench) opens where they stood and
      // steps out to the nearest open cell when they next walk (0.68); one placed there by a tap moves to that cell
      const at = near || loading ? entry.at : [c[0] + 0.5, c[1] + 0.5];
      Object.assign(m, createPerson(entry.id, at, entry.home, m.vmax, streamFor(data.seed, `person:${entry.id}`), { child: mod.meta.age === 'child', job: mod.meta.job, part: mod.meta.name }));
      if (!near && loading) m.exitAt = c;
    } else if (travel === 'road') {
      const hit = nearestEdge(net, entry.at[0], entry.at[1]);
      if (!hit || hit.dist > 3) return { ok: false, code: 'needRoad', reason: 'place it on a road' };
      seatMover(m, hit, m.rng);
      if (mod.meta.convoy === true) m.convoy = true;
    } else if (travel === 'water') {
      if (!wgrid || !seatShip(m, wgrid, entry.at[0], entry.at[1], m.rng)) return { ok: false, code: 'needWater', reason: 'place it on the water' };
    } else if (travel === 'rail') {
      if (!railNet.edges.length) return { ok: false, code: 'needRail', reason: 'lay rails first, then place the train on them' };
    } else {
      const n = [...movers.values()].filter(o => o.travel === 'air').length;
      seatPlane(m, entry.at[0], entry.at[1], planeAlt(n), ground.width, ground.depth, m.rng);
      if (mod.meta.lands === true) m.lands = true;
    }
    let obj = null;
    try { obj = mod.build(makeCtx(entry.id), paramsFor(mod, entry.params)); } catch (e) { obj = null; }
    if (!obj || !obj.isObject3D) return { ok: false, code: 'buildFailed', reason: 'could not build the part' };
    if (travel === 'foot' && !opts.peopleShadows) obj.traverse(o => { if (o.isMesh) o.castShadow = false; });
    let cars = null;
    if (travel === 'rail') {
      // A train: its cars (from the part), its whole length, and its place on the track
      const cs = carsOf(obj, mod.meta.footprint[1]);
      cars = { list: cs.list, lengths: cs.list.map(c => c.length), whole: cs.whole };
      m.len = trainLength(cars.lengths);
      m.patience = (hashString(`${entry.id}:wait`) % 30) / 10;
      const hit = railNet.edges.length ? (() => { let b = Infinity; for (const e of railNet.edges) { const tt = Math.max(0, Math.min(e.len, (entry.at[0] - e.from.x) * e.dx + (entry.at[1] - e.from.z) * e.dz)); b = Math.min(b, Math.hypot(e.from.x + e.dx * tt - entry.at[0], e.from.z + e.dz * tt - entry.at[1])); } return b; })() : Infinity;
      if (hit > 3 || !seatTrain(m, railNet, entry.at[0], entry.at[1], entry.dir || null)) { freeObject(obj, palette); return { ok: false, code: 'needRail', reason: 'place the train on the rails' }; }
    }
    const holder = new THREE.Group();
    holder.name = `mover:${entry.id}`;
    holder.userData.moverId = entry.id;
    holder.rotation.order = 'YXZ';
    holder.add(obj);
    moversGroup.add(holder);
    const mv = { entry, mod, obj, holder, travel, m, vis: null, isMover: true, broken: null, phase: (hashString(entry.id) % 628) / 100, cars };
    if (cars) mv.c0 = mv.c1 = carPoses(m, cars.lengths);
    movers.set(entry.id, mv);
    repaint(mv);
    mv.p0 = mv.p1 = poseOf(mv);
    poseMover(mv, 1, 0);
    const listens = mod.meta.listens || [];
    if (typeof mod.react === 'function' && listens.length) {
      const st = {};
      for (const s of listens) st[s] = bus.state[s];
      safeCall(mv, 'react', () => mod.react(obj, st));
    }
    // Still pieces of movers join too (0.33): a train car by car, as each car moves by itself, and people with every
    // pose tried, so arms, legs and things in hand keep moving.
    if (opts.merge !== false) {
      const st = {};
      for (const s of listens) st[s] = bus.state[s];
      const scopes = cars ? cars.list.map(c => c.obj) : [obj];
      for (const scope of scopes) mergeStill(THREE, obj, { mod, state: st, repaint: () => repaint(mv), scope, palette });
    }
    return { ok: true };
  }
  function removeMover(id) {
    const mv = movers.get(id);
    if (!mv) return false;
    // A bus leaves its riders where it was; a person leaves their seat and their bus
    if (mv.m.riders && mv.m.riders.length && peopleWorld) { const p = poseOf(mv); dropRiders(mv.m, peopleCtx(0), p.x, p.z); }
    if (mv.travel === 'foot') {
      if (peopleWorld) releasePerson(mv.m, peopleWorld.places);
      for (const o of movers.values()) if (o.m.riders) o.m.riders = o.m.riders.filter(r => r !== id);
    }
    moversGroup.remove(mv.holder);
    freeObject(mv.holder, palette);
    movers.delete(id);
    return true;
  }
  function poseOf(mv) {
    if (mv.travel === 'foot') return personPose(mv.m);
    // Towed (0.88): a bus on the tow truck's hook rides close behind it, nose to its back
    if (mv.m.towedBy) {
      const tw = movers.get(mv.m.towedBy);
      if (tw && tw.travel === 'road') {
        // Along the way the tow truck came, so the bus follows it round corners
        const q = moverPose(tw.m), back = (tw.m.len || 2.6) / 2 + (mv.m.len || 3.5) / 2 + 0.15;
        const trail = tw.trail || [];
        let px = q.x, pz = q.z, left = back;
        for (let i = trail.length - 1; i >= 0 && left > 0; i--) {
          const d = Math.hypot(trail[i].x - px, trail[i].z - pz);
          if (d >= left) { const f = left / d; px += (trail[i].x - px) * f; pz += (trail[i].z - pz) * f; left = 0; break; }
          left -= d; px = trail[i].x; pz = trail[i].z;
        }
        if (left > 0) { px -= Math.sin(q.heading) * left; pz -= Math.cos(q.heading) * left; }
        // Facing the point on the trail a little ahead of it
        let ax = q.x, az = q.z, ahead = back - 0.8;
        { let cx = q.x, cz = q.z, l = ahead; for (let i = trail.length - 1; i >= 0 && l > 0; i--) { const d = Math.hypot(trail[i].x - cx, trail[i].z - cz); if (d >= l) { const f = l / d; ax = cx + (trail[i].x - cx) * f; az = cz + (trail[i].z - cz) * f; l = 0; break; } l -= d; cx = ax = trail[i].x; cz = az = trail[i].z; } }
        const h = Math.hypot(ax - px, az - pz) > 1e-3 ? Math.atan2(ax - px, az - pz) : q.heading;
        return { ...q, x: px, z: pz, heading: h };
      }
    }
    // Broken down (0.88): pulled over, half onto the kerb, out of the way of the traffic
    if (mv.m.broken && mv.travel === 'road' && mv.m.edge) {
      const q = moverPose(mv.m), e = mv.m.edge;
      const cx = e.from.x + e.dx * mv.m.t, cz = e.from.z + e.dz * mv.m.t, d = Math.hypot(q.x - cx, q.z - cz);
      if (d > 1e-6) return { ...q, x: q.x + (q.x - cx) / d * 0.45, z: q.z + (q.z - cz) / d * 0.45 };
      return q;
    }
    if (mv.travel === 'rail') return trainHead(mv.m);
    return mv.travel === 'water' ? shipPose(mv.m) : mv.travel === 'air' ? planePose(mv.m) : moverPose(mv.m);
  }
  // Road movers follow their lane and the curve through turns exactly; the body dips when braking,
  // lifts a little when pulling away and leans out of turns. Ships float on the water and rock a little;
  // planes bank into turns.
  function poseMover(mv, k, t, dt = 0, p = poseOf(mv)) {
    const hd = mv.holder;
    if (mv.travel === 'road') {
      const prevH = mv.vis ? mv.vis.h : p.heading;
      let dh = p.heading - prevH;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      // Light smoothing of the heading only, so a U-turn's last bit never snaps
      const h = k >= 1 || !mv.vis ? p.heading : prevH + dh * Math.min(1, k * 2.5);
      const turnRate = dt > 0 ? dh / dt : 0;
      const lat = Math.max(-3, Math.min(3, mv.m.v * turnRate));
      let pitch = Math.max(-0.05, Math.min(0.05, -(mv.m.a || 0) * 0.012));
      // On a bridge ramp or in a tunnel the body follows the slope (0.59: nose up going up)
      if (spans.length && spanAt(spans, p.x, p.z, 0.3)) {
        const fx = Math.sin(p.heading) * 0.4, fz = Math.cos(p.heading) * 0.4;
        pitch -= Math.atan2(roadY(p.x + fx, p.z + fz) - roadY(p.x - fx, p.z - fz), 0.8);
      }
      const roll = Math.max(-0.06, Math.min(0.06, lat * 0.02));
      if (!mv.vis || k >= 1) mv.vis = { x: p.x, z: p.z, h, pitch, roll };
      else {
        mv.vis.x = p.x; mv.vis.z = p.z; mv.vis.h = h;
        mv.vis.pitch += (pitch - mv.vis.pitch) * k;
        mv.vis.roll += (roll - mv.vis.roll) * k;
      }
      hd.position.copy(ground.gridToWorld(mv.vis.x, mv.vis.z));
      hd.position.y = roadY(mv.vis.x, mv.vis.z);
      // Out of sight inside a tunnel (0.59)
      hd.visible = !(spans.length && inTunnel(spans, mv.vis.x, mv.vis.z, 0.45));
      hd.rotation.y = mv.vis.h;
      hd.rotation.x = mv.vis.pitch;
      hd.rotation.z = mv.vis.roll;
      return;
    }
    if (mv.travel === 'rail') {
      // The holder stays at the world origin; each car is put on the track by itself, part way between steps
      hd.position.set(0, 0, 0); hd.rotation.set(0, 0, 0);
      const f = Number.isFinite(mv.alpha) ? mv.alpha : 1;
      const c1 = mv.c1 || carPoses(mv.m, mv.cars.lengths), c0 = mv.c0 || c1;
      const off = ground.gridToWorld(0, 0);
      c1.forEach((q1, i) => {
        const q = between(c0[i], q1, f), car = mv.cars.list[i].obj;
        car.position.set(q.x + off.x, trackY(q.x, q.z), q.z + off.z);
        car.rotation.set(0, q.heading, 0);
      });
      const mid = c1[Math.floor(c1.length / 2)];
      mv.vis = { x: mid.x, z: mid.z, h: mid.heading };
      return;
    }
    mv.vis = { x: p.x, z: p.z, h: p.heading };
    hd.position.copy(ground.gridToWorld(mv.vis.x, mv.vis.z));
    hd.rotation.y = mv.vis.h;
    if (mv.travel === 'foot') {
      hd.visible = p.visible !== false;
      hd.position.y = footHeight(mv.vis.x, mv.vis.z) + (p.y || 0);
      // Seen inside (0.85): while the insides are shown, a person who is in a part with rooms stands or sits at one
      // of its room spots. Only the picture changes; where the person is and what they do stay the same.
      const room = !hd.visible && bus.state.inside ? roomSpot(mv.m) : null;
      if (room) {
        hd.visible = true;
        hd.position.copy(ground.gridToWorld(room.x, room.z));
        hd.position.y = room.y;
        hd.rotation.y = room.heading;
        mv.vis = { x: room.x, z: room.z, h: room.heading };
        if (typeof mv.mod.pose === 'function' && !mv.broken) safeCall(mv, 'pose', () => mv.mod.pose(mv.obj, { action: room.pose, phase: t * 3, carry: null }));
        return;
      }
      if (hd.visible && typeof mv.mod.pose === 'function' && !mv.broken) safeCall(mv, 'pose', () => mv.mod.pose(mv.obj, { action: p.action, phase: p.phase, carry: p.carry }));
      // Fish, flowers and umbrellas, which person parts do not draw themselves (0.27)
      if (hd.visible && !mv.broken) poseHeld(mv, p);
      return;
    }
    if (mv.travel === 'water') {
      const draft = Number.isFinite(mv.mod.meta.draft) ? mv.mod.meta.draft : 0.1;
      hd.position.y = ground.waterLevelAt(mv.vis.x, mv.vis.z) - draft + 0.025 * Math.sin(t * 1.7 + mv.phase);
      hd.rotation.x = 0.03 * Math.sin(t * 1.3 + mv.phase * 2);
      hd.rotation.z = 0.045 * Math.sin(t * 1.1 + mv.phase);
    } else {
      hd.position.y = p.y;
      hd.rotation.x = p.pitch;
      hd.rotation.z = p.bank;
    }
  }
  // Room spots (0.85): who is inside each part with meta.rooms, worked out once per step, in a fixed order, so each
  // person keeps the same spot while they stay in. More people than spots: the rest stay out of sight.
  let roomsAt = null, roomsKey = -1;
  function roomSpot(m) {
    if (!peopleWorld || !m.goal || m.state !== 'inside') return null;
    if (roomsKey !== moverTime || !roomsAt) {
      roomsKey = moverTime;
      roomsAt = new Map();
      for (const q of personList().map(mv => mv.m).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
        if (q.state !== 'inside' || !q.goal) continue;
        const inst = instances.get(q.goal.place);
        const rooms = inst && !inst.broken && inst.mod && inst.mod.meta.rooms;
        if (!Array.isArray(rooms) || !rooms.length) continue;
        const list = roomsAt.get(q.goal.place) || [];
        if (list.length < rooms.length) list.push(q.id);
        roomsAt.set(q.goal.place, list);
      }
    }
    const list = roomsAt.get(m.goal.place);
    const i = list ? list.indexOf(m.id) : -1;
    if (i < 0) return null;
    const inst = instances.get(m.goal.place), r = inst.mod.meta.rooms[i];
    const ang = (inst.entry.rotate || 0) * Math.PI / 180, c = Math.cos(ang), s = Math.sin(ang);
    const cx = inst.entry.at[0] + inst.fw / 2, cz = inst.entry.at[1] + inst.fd / 2;
    return { x: cx + r.x * c - r.z * s, z: cz + r.x * s + r.z * c, y: inst.holder.position.y + sitLift(m.child, r.pose, r.y), heading: -ang + (r.face || 0), pose: r.pose };
  }
  let moverTime = 0;
  // Zones (0.66): only a ground bigger than 400 x 400 cells steps and draws its movers zone by zone
  const zoned = () => !!ground && isBig(ground.width, ground.depth);
  // What people need to know this step: the time, the weather, the walk grid and places, roads and buses
  function peopleCtx(dt) {
    const pw = ensurePeopleWorld();
    const people = personList().map(mv => mv.m);
    const w = ground.width;
    return {
      // lead: how many clock hours a short walk takes at this clock speed, so people head home in time
      dt, hour: clock ? clock.time : 12, lead: clock && clock.playing ? Math.min(2.5, (clock.speed * 15) / 3600) : 0, weather: weather.type, intensity: weather.intensity,
      // The season (0.75): daylight and what people like to do
      season: season ? season.current : 'summer',
      // The day (0.70): people keep weekdays and weekends
      day: clock ? clock.day : 0, weekend: clock ? clock.weekend : false,
      // The roads, for buses on their lines (0.88)
      edges: net ? net.edges : [],
      // rate: the clock's speed while it runs, so stays last their time of day (0.70); 0 when it is stopped
      rate: clock && clock.playing ? clock.speed : 0,
      // now: seconds on the screen, so two who met do not stop again straight away (0.71)
      now: moverTime,
      places: pw.places, walk: pw.walk, ver: pw.ver, people, byId: new Map(people.map(p => [p.id, p])),
      // A bridge's footway is not the road (0.73): no waiting at the curb, and cars do not stop for people on it
      roadAt: (x, z) => !!(x >= 0 && z >= 0 && x < w && z < ground.depth && ((roadGrid && roadGrid[z * w + x]) || (railGrid && railGrid[z * w + x])) && pw.walk.kind[z * w + x] !== FOOTWAY),
      // Walking routes (0.73): the traffic lights, and the level crossings closed now
      light: traffic ? axis => traffic.state[axis] : null,
      closedNear: closedNow.size ? (x, z) => [...closedNow].some(c => Math.abs(c.x - x) < 1.6 && Math.abs(c.z - z) < 1.6) : null,
      vehicles: [], buses: [...movers.values()].filter(mv => mv.travel === 'road' && isBus(mv.mod.meta)).length,
      // Riding (0.74): trains, ferries and planes that land carry people too
      trains: [...movers.values()].filter(mv => mv.travel === 'rail').length, boats: [...movers.values()].filter(mv => mv.travel === 'water' && isFerry(mv.mod.meta)).length,
      planes: [...movers.values()].filter(mv => mv.travel === 'air' && mv.m.lands).length,
      // Festivals and friends (0.87)
      social, festival: festivalOn(),
    };
  }
  // Festivals (0.87): how many places hold one (a bandstand), counted again when the parts change
  function festivalPlaceCount() {
    const key = instances.size * 7919 + (peopleWorld ? peopleWorld.ver : 0);
    if (key !== festKey) { festKey = key; festPlaces = [...instances.values()].filter(i => i.mod && !i.broken && doesOf(i.mod.meta).includes('festival')).length; }
    return festPlaces;
  }
  const wetNow = () => (weather.type === 'rain' || weather.type === 'snow' || weather.type === 'fog') && weather.intensity >= 0.25;
  // On at weekend evenings from 17:00 to 21:30 when it is dry, or until 22:00 on the day one was opened by hand
  function festivalOn() {
    if (!clock || !festivalPlaceCount() || wetNow()) return false;
    const h = clock.time, d = clock.day;
    if (festivalUntil && d === festivalUntil.day && h < festivalUntil.hour) return true;
    return !!clock.weekend && h >= 17 && h < 21.5;
  }
  // Birthday parties (0.87): balloons above a house while its person has friends over
  function socialCtx() { return { day: clock ? clock.day : 0, hour: clock ? clock.time : 12, weekend: clock ? clock.weekend : false, season: season ? season.current : 'summer', lead: 0, social }; }
  // The lines of who goes where (0.88), worked out again every couple of seconds while shown
  const ROUTE_MAX = 600;
  function routeData() {
    if (!ground || !data) return { arcs: [], loops: [], people: [] };
    const pw = ensurePeopleWorld(), places = pw.places, arcs = [], seen = new Set(), people = [];
    const top = id => { const pl = places.get(id), v = ground.gridToWorld(pl.cx, pl.cz); return { x: v.x, y: ground.heightAt(pl.cx, pl.cz) + 0.9, z: v.z }; };
    for (const mv of personList().sort((a, b) => (a.entry.id < b.entry.id ? -1 : 1))) {
      const r = routesOf(mv.m, places);
      people.push({ id: mv.entry.id, ...r });
      if (!r.home) continue;
      for (const kind of ['work', 'school', 'shop']) {
        if (!r[kind] || r[kind] === r.home) continue;
        const own = routeFocus === mv.entry.id, k = `${kind}|${r.home}|${r[kind]}`;
        if (seen.has(k) && !own) continue;
        seen.add(k);
        if (arcs.length < ROUTE_MAX || own) arcs.push({ kind, a: top(r.home), b: top(r[kind]), own, who: mv.entry.id, from: r.home, to: r[kind] });
      }
    }
    const busIds = [...movers.values()].filter(mv => mv.travel === 'road' && isBus(mv.mod.meta)).map(mv => mv.entry.id).sort();
    const loops = busLines(peopleCtx(0), busIds).map(l => l.stops.filter(id => places.has(id)).map(top));
    return { arcs, loops, people };
  }
  function showRoutes() {
    routeLook.group.visible = routesOn;
    if (!routesOn) return;
    const d = routeData();
    routeLook.show(d.arcs.map(({ kind, a, b, own }) => ({ kind, a, b, own })), d.loops, routeFocus);
    shadowDirty = true; idle.poke();
  }
  function showParties(now) {
    const h = clock ? clock.time : 12;
    const list = [];
    if (peopleWorld && h >= 17.5 && h < 21) {
      for (const pt of socialNow(personList().map(mv => mv.m), socialCtx()).parties) {
        const inst = instances.get(pt.place);
        if (!inst || !ground) continue;
        const x = inst.entry.at[0] + inst.fw / 2, z = inst.entry.at[1] + inst.fd / 2;
        list.push({ id: pt.place, x, y: ground.heightAt(x, z) + (inst.mod && inst.mod.meta ? inst.mod.meta.maxHeight : 1) * 0.8, z });
      }
    }
    partyLook.sync(list);
    partyLook.tick(now);
    // A party that has just begun is news (0.88)
    const hosts = new Set(list.map(p => p.id));
    for (const p of list) if (!partiesSeen.has(p.id)) notice({ kind: 'birthday', id: p.id, x: p.x, z: p.z });
    partiesSeen = hosts;
  }
  // News (0.88): a fire, someone taken ill, a lost child, a bus broken down, a festival, a birthday party, a moving
  // truck at a house. Each goes out once on the bus as 'notice' ({ kind, id, x, z, day, hour }); the last 30 are kept.
  let notices = [], partiesSeen = new Set(), firesSeen = new Set(), illSeen = new Set(), noticeN = 0;
  function notice(n) {
    const out = { n: ++noticeN, kind: n.kind, id: n.id || null, x: n.x, z: n.z, day: clock ? clock.day : 0, hour: clock ? clock.time : 12 };
    notices.push(out);
    if (notices.length > 30) notices.shift();
    bus.emit('notice', out);
  }
  function noticeStep() {
    for (const n of happenings.news.splice(0)) notice(n);
    if (events.fires.size || firesSeen.size) {
      for (const [id, f] of events.fires) if (!firesSeen.has(id) && !f.out) notice({ kind: 'fire', id, x: f.cx, z: f.cz });
      firesSeen = new Set(events.fires.keys());
    }
    if (events.ill.size || illSeen.size) {
      for (const id of events.ill.keys()) if (!illSeen.has(id)) { const mv = movers.get(id); if (mv) notice({ kind: 'ill', id, x: mv.m.x, z: mv.m.z }); }
      illSeen = new Set(events.ill.keys());
    }
  }
  // One fixed step of every mover. The pose before and after the step is kept so the screen
  // can draw movers part way between them (frame rates above or below the step rate stay smooth).
  // Events need a crew of that kind in the scene (0.76): no fire engine, no fires; no ambulance, nobody falls ill
  // Gas stations, where a tow truck leaves a bus mended (0.88)
  function garagesNow() {
    const out = [];
    for (const inst of instances.values()) if (/^gas-station@/.test(inst.entry.part)) out.push({ id: inst.entry.id, cx: inst.entry.at[0] + inst.fw / 2, cz: inst.entry.at[1] + inst.fd / 2 });
    return out.sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  const hasHappening = kind => [...movers.values()].some(mv => HAPPENING_KIND(mv.mod.meta) === kind);
  const hasCrew = kind => [...movers.values()].some(mv => mv.travel === 'road' && isEmergency(mv.mod.meta) && mv.mod.meta.emergency === kind);
  function stepAllMovers(dt) {
    if (!movers.size) return;
    moverTime += dt;
    const list = [...movers.values()];
    for (const mv of list) mv.p0 = mv.p1 || poseOf(mv);
    const by = tr => list.filter(mv => mv.travel === tr && !mv.m.towedBy && !mv.m.broken).map(mv => mv.m);
    const people = list.filter(mv => mv.travel === 'foot');
    // A bus unhooked from the tow truck (0.88) goes back onto the road where it was left
    for (const mv of list) if (mv.travel === 'road' && mv.m.reseat) {
      mv.m.reseat = false;
      const p = poseOf(mv), hit = net && nearestEdge(net, p.x, p.z);
      if (hit) seatMover(mv.m, hit, mv.m.rng);
    }
    // A broken-down bus (0.88) has pulled over to the kerb and a towed one rides the hook: neither is driven, and
    // traffic passes them
    const roads = list.filter(mv => mv.travel === 'road' && !mv.m.towedBy && !mv.m.broken);
    const trains = list.filter(mv => mv.travel === 'rail');
    let pt = prof ? performance.now() : 0;
    const pctx = people.length || list.some(mv => mv.m.riders && mv.m.riders.length) ? peopleCtx(dt) : null;
    // Level crossings: closed while a train is on them or coming (cars wait); a car still on one holds the trains
    let closed = [];
    if (crossings.length) {
      const tm = trains.map(mv => mv.m);
      closedNow = new Set(crossings.filter(c => crossingClosed(c, tm)));
      closed = [...closedNow];
    }
    if (pctx) {
      // Buses stop where people wait or riders get off; every vehicle stops for a person on the road
      stepBuses(roads.filter(mv => isBus(mv.mod.meta)).map(mv => ({ id: mv.entry.id, m: mv.m, x: mv.p0.x, z: mv.p0.z })), pctx.people, dt, pctx);
      // Small events (0.76): vans and carts take goods round the shops in the day
      const vans = roads.filter(mv => isDelivery(mv.mod.meta));
      if (vans.length) stepDeliveries(vans.map(mv => ({ id: mv.entry.id, m: mv.m, x: mv.p0.x, z: mv.p0.z })), pctx, dt, net ? net.edges : []);
      // Fires and the ambulance (0.76): only where a fire engine or an ambulance can answer
      const crews = roads.filter(mv => isEmergency(mv.mod.meta));
      if (crews.length || events.fires.size || events.ill.size) stepEvents(events, crews.map(mv => ({ id: mv.entry.id, m: mv.m, kind: mv.mod.meta.emergency, x: mv.p0.x, z: mv.p0.z })), pctx, dt, net ? net.edges : [], data.seed | 0);
      for (const mv of crews) mv.obj.userData.call = !!mv.m.call;
      // More happenings (0.88): a lost child and the police car, a bus broken down and the tow truck, the moving
      // truck and the fuel truck
      const hcrews = roads.filter(mv => HAPPENING_KIND(mv.mod.meta));
      if (hcrews.length || happenings.lost.size || happenings.broken.size) {
        const buses = list.filter(mv => mv.travel === 'road' && isBus(mv.mod.meta)).map(mv => ({ id: mv.entry.id, m: mv.m, x: mv.p0.x, z: mv.p0.z }));
        const planes = list.filter(mv => mv.travel === 'air' && mv.m.lands).map(mv => ({ id: mv.entry.id, m: mv.m, x: mv.m.x, z: mv.m.z }));
        stepHappenings(happenings, hcrews.map(mv => ({ id: mv.entry.id, m: mv.m, kind: HAPPENING_KIND(mv.mod.meta), x: mv.p0.x, z: mv.p0.z })), pctx, dt, net ? net.edges : [], data.seed | 0, { buses, planes, garages: garagesNow() });
        for (const mv of hcrews) { mv.obj.userData.call = !!mv.m.call; mv.obj.userData.unload = !!mv.m.unloading; }
      }
      const peds = pctx.people.filter(p => p.visible && p.state === 'walk' && pctx.roadAt(Math.floor(p.x), Math.floor(p.z)));
      for (const mv of roads) {
        const h = peds.length ? pedestrianHold(mv.m, peds) : Infinity;
        mv.m.holdAt = Math.min(h, Number.isFinite(mv.m.busHold) ? mv.m.busHold : Infinity, Number.isFinite(mv.m.dropHold) ? mv.m.dropHold : Infinity, Number.isFinite(mv.m.callHold) ? mv.m.callHold : Infinity);
      }
    } else for (const mv of roads) { mv.m.holdAt = Infinity; mv.m.busHold = null; mv.m.dropHold = null; mv.m.callHold = null; }
    if (closed.length) for (const mv of roads) mv.m.holdAt = Math.min(mv.m.holdAt, crossingHold(mv.m, closed));
    if (prof) pt = lap('movers.setup', pt);
    if (trains.length) {
      for (const mv of trains) mv.c0 = mv.c1 || carPoses(mv.m, mv.cars.lengths);
      const blocked = crossings.length ? crossings.filter(c => roads.some(mv => { const p = mv.p0; return Math.abs(p.x - c.x) < (c.railAxis === 'x' ? c.roadHalf : 0.75) && Math.abs(p.z - c.z) < (c.railAxis === 'z' ? c.roadHalf : 0.75); })) : [];
      stepTrains(trains.map(mv => mv.m), dt, { stops: stopsNow(), blocked });
      // Riding (0.74): at each station a train stops at, riders get off and people on the platform get on
      if (pctx) stepTrainRiders(trains.map(mv => { const h = trainHead(mv.m); return { id: mv.entry.id, m: mv.m, x: h.x, z: h.z }; }), pctx);
      for (const mv of trains) mv.c1 = carPoses(mv.m, mv.cars.lengths);
      // Signal lamps, a few times a second
      signalClock -= dt;
      if (signals.length && signalClock <= 0) { signalClock = 0.25; signalsNow = signalStates(signals, trains.map(mv => mv.m)); }
    }
    if (prof) pt = lap('movers.trains', pt);
    if (traffic) {
      const st = traffic.state, light = axis => st[axis];
      // A big ground (0.66) steps its cars zone by zone: each zone's cars see only the cars in it and next to it
      if (zoned()) {
        const zones = byZone(roads, mv => [mv.p0.x, mv.p0.z]);
        for (const b of [...zones.values()].sort((a, c) => a.zx - c.zx || a.zz - c.zz)) stepMovers(b.items.map(mv => mv.m), dt, light, sharedRng, aroundZone(zones, b.zx, b.zz).map(mv => mv.m));
      } else stepMovers(by('road'), dt, light, sharedRng);
    }
    if (prof) pt = lap('movers.cars', pt);
    if (wgrid) {
      // Riding (0.74): a ferry or steamer calls at a pier where someone waits, or where a rider gets off
      if (pctx) {
        const ferries = list.filter(mv => mv.travel === 'water' && isFerry(mv.mod.meta)).map(mv => ({ id: mv.entry.id, m: mv.m }));
        if (ferries.length) stepFerryCalls(ferries, pctx, dt, (x, z, tx, tz) => shipRouteTo(wgrid, x, z, tx, tz));
      }
      stepShips(by('water'), dt, wgrid, sharedRng);
    }
    stepPlanes(by('air'), dt, ground.width, ground.depth, sharedRng, (x, z) => ground.heightAt(x, z), runwaysNow());
    // Riding (0.74): a plane waiting on the runway lets its passengers off and takes the people waiting at the terminal
    if (pctx) {
      const flights = list.filter(mv => mv.travel === 'air' && mv.m.lands).map(mv => ({ id: mv.entry.id, m: mv.m, x: mv.m.x, z: mv.m.z }));
      if (flights.length) stepFlights(flights, pctx);
    }
    if (prof) pt = lap('movers.boatsPlanes', pt);
    if (pctx && people.length) {
      pctx.vehicles = roads.map(mv => { const p = poseOf(mv); return { x: p.x, z: p.z, heading: p.heading, v: mv.m.v }; });
      // Trains: a point every cell along each, so people wait at the track while one goes by
      for (const mv of trains) for (const [i, q] of trainPoints(mv.m).entries()) if (i % 2 === 0) pctx.vehicles.push({ x: q.x, z: q.z, heading: Math.atan2(q.dx, q.dz), v: mv.m.v });
      if (zoned()) {
        // Each person looks out only for the vehicles in their zone and the zones next to it (0.66)
        const vz = byZone(pctx.vehicles, v => [v.x, v.z]), pz = byZone(people, mv => [mv.m.x, mv.m.z]);
        for (const b of pz.values()) {
          const here = vz.get(b.zx * 65536 + b.zz), near = aroundZone(vz, b.zx, b.zz);
          const zctx = { ...pctx, vehicles: here ? here.items.concat(near) : near };
          for (const mv of b.items) stepPerson(mv.m, dt, zctx);
        }
      } else for (const mv of people) stepPerson(mv.m, dt, pctx);
      // People together (0.71): those who know each other wave as they pass, and often stop to talk
      stepTogether(pctx.people, pctx);
      // Soldiers march in file (0.88)
      if (march.on || pctx.people.some(p => p.job === 'soldier')) stepMarch(march, pctx.people, pctx);
    }
    if (prof) pt = lap('movers.people', pt);
    for (const mv of list) mv.p1 = poseOf(mv);
    // The way a tow truck has come, while it tows (0.88)
    for (const mv of roads) {
      if (!(mv.m.call && mv.m.call.kind === 'tow' && (mv.m.call.phase === 'tow' || mv.m.call.phase === 'leave' || mv.m.call.phase === 'hook'))) { mv.trail = null; continue; }
      if (!mv.trail) { const bm = movers.get(mv.m.call.id); mv.trail = bm ? [{ x: bm.p1.x, z: bm.p1.z }] : []; }
      const tr = mv.trail, q = mv.p1, last = tr[tr.length - 1];
      if (!last || Math.hypot(q.x - last.x, q.z - last.z) > 0.1) { tr.push({ x: q.x, z: q.z }); if (tr.length > 120) tr.shift(); }
    }
  }
  const lerpAngle = (a, b, f) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * f; };
  function between(p0, p1, f) {
    if (!p0 || f >= 1) return p1;
    const out = { ...p1 };
    for (const key of ['x', 'z', 'y', 'pitch', 'bank']) if (Number.isFinite(p0[key]) && Number.isFinite(p1[key])) out[key] = p0[key] + (p1[key] - p0[key]) * f;
    out.heading = lerpAngle(p0.heading, p1.heading, f);
    return out;
  }
  // Draws movers `alpha` of the way from their pose before the last step to their pose after it.
  function drawMovers(alpha, dt) {
    if (crossings.length || signals.length) railDecor.update(closedNow, dt, moverTime, signalsNow);
    if (!movers.size) return;
    const k = 1 - Math.exp(-dt * 10);
    const t = moverTime - (1 - alpha) * STEP;
    const far = zoned() && ground.lazyChunks;
    for (const mv of movers.values()) {
      mv.alpha = alpha;
      // On a big ground a car, boat or person in a square the camera cannot see is not drawn (0.66); trains and
      // planes, which reach across squares or fly over them, always are
      if (far && (mv.travel === 'road' || mv.travel === 'foot' || mv.travel === 'water')) {
        const q = mv.p1 || mv.p0;
        if (q && !ground.shownAt(q.x, q.z)) { hideAway(mv); continue; }
        // 0.69: nor is one too far away to cover a pixel and a half (three in light mode), seen whole from high up
        if (q && viewFocal > 0) {
          const dd = Math.hypot(q.x - ground.width / 2 - camera.position.x, camera.position.y, q.z - ground.depth / 2 - camera.position.z);
          if ((mv.travel === 'foot' ? 0.5 : 1) * viewFocal < viewMinPx * dd) { hideAway(mv); continue; }
        }
        if (mv.away) { mv.away = false; mv.holder.visible = true; mv.holder.matrixWorldAutoUpdate = true; mv.vis = null; }
      }
      poseMover(mv, k, t, dt, between(mv.p0, mv.p1 || poseOf(mv), alpha));
    }
  }
  // A mover not drawn is also left out of the matrix work before each picture (0.69)
  function hideAway(mv) { mv.holder.visible = false; mv.holder.matrixWorldAutoUpdate = false; mv.away = true; }
  function moveAll(dt) { stepAllMovers(dt); drawMovers(1, dt); }
  async function placeMoverAt(ref, g, params = {}, id) {
    if (!g) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const r = await ensurePart(ref);
    if (!r.ok) return { ok: false, code: 'failedChecks', reason: 'the part did not pass its checks' };
    const most = moverLimits(ground.width, ground.depth).movers;
    if (travelOf(r.mod) !== 'foot' && countOf('road') >= most) return { ok: false, code: 'maxMovers', limit: most, reason: `at most ${most} movers` };
    const entry = { id: freshId(ref, id), part: ref, at: [g.gx, g.gz], params: withColors(params) };
    const res = addMover(entry, r.mod);
    if (res.ok) { res.id = entry.id; changed(); }
    return res;
  }
  function pickMover(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObject(moversGroup, true)) {
      let o = hit.object;
      while (o && !o.userData.moverId) o = o.parent;
      if (o && o.visible) return o.userData.moverId;
    }
    const g = pick(clientX, clientY);
    if (!g) return null;
    let best = null, bd = 1.2;
    for (const mv of movers.values()) { if (!mv.holder.visible) continue; const dd = Math.hypot(mv.vis.x - g.gx, mv.vis.z - g.gz); if (dd < bd) { bd = dd; best = mv.entry.id; } }
    return best;
  }

  async function loadScene(raw) {
    fullSharp();
    holding++;
    try { return await loadSceneNow(raw); } finally { holding--; }
  }
  async function loadSceneNow(raw) {
    const next = normalizeScene(raw);
    const base = JSON.parse(JSON.stringify(next));
    // Custom code from the scene: run only if it is the very code the person already added or agreed to
    for (const ref of held.keys()) registry.delete(ref);
    held.clear();
    for (const [ref, src] of Object.entries(next.custom)) {
      if (sources.get(ref) === src) continue;
      held.set(ref, src);
      registry.delete(ref);
    }
    select(null);
    many = []; manyFrames.children.forEach(f => { f.visible = false; }); manyGhosts.visible = false;
    undoStack = []; redoStack = [];
    for (const id of [...instances.keys()]) removeInstance(id, true);
    refining.length = 0;
    batcher.setView(null); trimInfo.alone = trimInfo.details = 0; lastView.fill(NaN);
    for (const id of [...movers.keys()]) removeMover(id);
    if (ground) { world.remove(ground.group); ground.dispose(); }
    data = next;
    ground = createGround(THREE, data.ground, makeRng(hashString(`${data.seed}:ground`)), palette);
    ground.setGridVisible(gridVisible);
    world.add(ground.group);
    occupancy = new Array(ground.width * ground.depth).fill(null);
    peopleWorld = null;
    peopleDirty = true;
    events = createEvents();
    happenings = createHappenings();
    march = createMarch();
    fireLook.clear();
    areas.clear();
    social = createSocial(); festivalUntil = null; festKey = -1;
    partyLook.clear();
    routeLook.clear(); routeFocus = null;
    notices = []; partiesSeen = new Set(); firesSeen = new Set(); illSeen = new Set();
    if (bus.state.festival) bus.emit('festival', false);
    sharedRng = streamFor(data.seed, 'movers');
    weather.setRng(streamFor(data.seed, 'weather'));
    rebuildRoads();
    refreshWater();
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
    const loaded = (await Promise.all(refs.map(ensurePart))).map((r, i) => pinned(refs[i], r));
    const byRef = new Map(refs.map((r, i) => [r, loaded[i]]));
    let skipped = 0;
    loadCounts = new Map();
    for (const entry of data.parts) {
      const r = byRef.get(entry.part);
      if (r.ok) { const k = batchKey(entry, r.mod); loadCounts.set(k, (loadCounts.get(k) || 0) + 1); }
    }
    try {
      for (const entry of data.parts) {
        const r = byRef.get(entry.part);
        const res = addInstance(entry, r.ok ? r.mod : null, r.report);
        if (!res.ok) skipped++;
      }
    } finally { loadCounts = null; }
    data.parts = data.parts.filter(p => instances.has(p.id));
    // 0.62: a scene saved before 0.59 can hold road pieces that stop just short of each other (a bridge drawn on its
    // own, say). They are joined here the way addRoad joins them, once the parts are in place, so nothing is
    // stretched over a part. Scenes whose roads already meet load exactly as saved.
    if (joinLoadedRoads()) {
      rebuildRoads();
      base.ground.roads = JSON.parse(JSON.stringify(data.ground.roads));
    }
    rejoin();
    updateSignals();
    const mrefs = [...new Set(data.movers.map(m => m.part))];
    const mloaded = (await Promise.all(mrefs.map(ensurePart))).map((r, i) => pinned(mrefs[i], r));
    const mByRef = new Map(mrefs.map((r, i) => [r, mloaded[i]]));
    for (const entry of data.movers) {
      const r = mByRef.get(entry.part);
      const res = r.ok ? addMover(entry, r.mod, true) : { ok: false };
      if (!res.ok) skipped++;
    }
    data.movers = data.movers.filter(m => movers.has(m.id));
    // World time starts at step 0 once everything is in place; the journal starts from the scene as loaded.
    stepper.reset();
    moverTime = 0;
    journal.start(base);
    detailsDirty = true;
    historyChanged();
    changed();
    return { skipped, reports: [...refs.map(r => byRef.get(r).report), ...mrefs.filter(r => !byRef.has(r)).map(r => mByRef.get(r).report)] };
  }

  // Screen coordinates -> grid coordinates
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    if (!ground) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    // 0.63: the ground's squares on show, or its heights where a square is not built yet
    const hit = ground.raycast(ray);
    if (!hit) return null;
    return ground.worldToGrid(hit);
  }
  function pickPart(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(partsGroup, true)[0];
    if (hit) {
      if (hit.object.userData.batch && hit.instanceId !== undefined) {
        const id = (hit.object.userData.ids || [])[hit.instanceId];
        if (id && instances.has(id)) return id;
      }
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

  // New ids are the part's name and the next free number (house-basic-3), so the same edits give the same ids.
  // A mover's id seeds its own random stream and its driving temperament.
  function newId(ref) {
    const base = ref.split('@')[0];
    let n = 1, id;
    do { id = `${base}-${n++}`; } while (instances.has(id) || movers.has(id) || (data && data.parts.some(p => p.id === id)));
    return id;
  }

  // A replay passes the id the part had when it was first placed, so it gets the same id (and the same randomness) again.
  function freshId(ref, id) {
    return typeof id === 'string' && /^[a-z0-9-]+$/.test(id) && !instances.has(id) && !movers.has(id) ? id : newId(ref);
  }

  async function place(ref, g, params = {}, rotate = 0, id) {
    const pre = await ensurePart(ref);
    if (pre.ok && pre.mod.meta.kind === 'mover') return placeMoverAt(ref, g, params, id);
    const { at, fw, fd, r } = await anchorFor(ref, g, rotate);
    const wet = wetFor(r.ok ? r.mod : null, rotate, at, fw, fd);
    if (!cellsFree(at, fw, fd, undefined, wet)) return whyNot(at, fw, fd, wet);
    const entry = { id: freshId(ref, id), part: ref, at, rotate, params: withColors(params) };
    const res = addInstance(entry, r.ok ? r.mod : null, r.report);
    if (res.ok) { res.id = entry.id; data.parts.push(entry); rejoin(); updateSignals(); changed(); }
    return res;
  }

  // ignoreId: the part being moved, so its own cells count as free
  async function showPreview(ref, g, rotate = 0, ignoreId) {
    if (!g) { preview.visible = false; return; }
    const pre = await ensurePart(ref);
    if (pre.ok && pre.mod.meta.kind === 'mover' && travelOf(pre.mod) !== 'road') {
      const tr = travelOf(pre.mod);
      let okHere = tr === 'air' || (tr === 'water' && wgrid && !!nearestWater(wgrid, g.gx, g.gz, 1));
      if (tr === 'foot') {
        const pw = ensurePeopleWorld(), c = nearestWalkable(pw.walk, g.gx, g.gz);
        okHere = pw.walk.ok(c[0], c[1]) && Math.hypot(c[0] + 0.5 - g.gx, c[1] + 0.5 - g.gz) <= 3;
      }
      if (tr === 'rail') okHere = !!(railGrid && railGrid[Math.min(ground.depth - 1, Math.max(0, Math.floor(g.gz))) * ground.width + Math.min(ground.width - 1, Math.max(0, Math.floor(g.gx)))]);
      preview.scale.set(1, 1, 1);
      preview.position.copy(ground.gridToWorld(g.gx, g.gz)).setY(Math.max(ground.heightAt(g.gx, g.gz), 0) + 0.05);
      previewMat.color.set(okHere ? 0x2f9e44 : 0xe03131);
      preview.visible = true;
      return;
    }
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
    const free = cellsFree(at, fw, fd, ignoreId, wetFor(pre.ok ? pre.mod : null, rotate, at, fw, fd));
    preview.scale.set(fw, 1, fd);
    preview.position.copy(ground.gridToWorld(at[0] + fw / 2, at[1] + fd / 2)).setY(ground.topHeight(at, fw, fd) + 0.03);
    previewMat.color.set(free ? 0x2f9e44 : 0xe03131);
    preview.visible = true;
  }

  // Erase: look for a part first, then a mover, then a road
  // The tap is turned into what it hit (a part id, a mover id or a road cell); that is what the journal keeps.
  function removeAt(clientX, clientY, roadMode = 'cell') {
    const id = pickPart(clientX, clientY);
    if (id) return api.remove({ kind: 'part', id }) ? 'part' : false;
    const mid = pickMover(clientX, clientY);
    if (mid) return api.remove({ kind: 'mover', id: mid }) ? 'mover' : false;
    const g = pick(clientX, clientY);
    if (g && api.removeRoadAt(g, roadMode)) return 'road';
    if (g && api.removeRailAt(g, roadMode)) return 'rail';
    return false;
  }
  function removeThing(target) {
    const t = target || {};
    if (sel && sel.id === t.id) select(null);
    if (many.length && many.includes(t.id)) { many = many.filter(id => id !== t.id); showMany(); }
    if (t.kind === 'part' && instances.has(t.id)) {
      removeInstance(t.id);
      data.parts = data.parts.filter(p => p.id !== t.id);
      rejoin();
      updateSignals();
      changed();
      return true;
    }
    if (t.kind === 'mover' && movers.has(t.id)) { removeMover(t.id); changed(); return true; }
    return false;
  }

  // Editing what is already placed (0.17): change a part's settings or turn it, or change a mover's settings.
  // A part is built again in the same spot; when it turns, the middle of its cells stays put. A mover keeps
  // going where it was and only its look changes. Moving a part (0.18): give `to` (a grid point, the part is
  // centered on it, as when placing) or `at` (its corner cell); the part keeps its id, settings and turn.
  function thingAt(clientX, clientY) {
    const id = pickPart(clientX, clientY);
    if (id && instances.has(id)) return { kind: 'part', id };
    const mid = pickMover(clientX, clientY);
    return mid ? { kind: 'mover', id: mid } : null;
  }
  function describe(target) {
    const t = target || {};
    const one = t.kind === 'part' ? instances.get(t.id) : t.kind === 'mover' ? movers.get(t.id) : null;
    if (!one) return null;
    const meta = one.mod ? one.mod.meta : null;
    return {
      kind: t.kind, id: t.id, part: one.entry.part,
      settings: meta ? JSON.parse(JSON.stringify(meta.params || {})) : {},
      params: meta ? { ...paramsFor(one.mod, one.entry.params || {}), ...(colorsOf(one.entry) ? { colors: colorsOf(one.entry) } : {}) } : { ...(one.entry.params || {}) },
      rotate: t.kind === 'part' ? one.entry.rotate : null,
      footprint: meta ? [...meta.footprint] : [one.fw || 1, one.fd || 1],
      broken: one.broken || null,
      joins: t.kind === 'part' && joinGroupOf(one.mod) ? { group: joinGroupOf(one.mod), sides: joinSides(one).world } : null,
      colors: colorsOf(one.entry),
    };
  }
  // The colors a placed thing can be painted (0.30): its own palette colors, biggest surfaces first, as "#rrggbb".
  // A copy drawn in a batch has no meshes of its own, so one is built for a moment to look.
  function paintSlots(target) {
    const t = target || {};
    const one = t.kind === 'part' ? instances.get(t.id) : t.kind === 'mover' ? movers.get(t.id) : null;
    if (!one || !one.mod || one.broken) return [];
    const skip = [palette.colors.snow];
    if (one.obj) return slotsOf(one.obj, palette, skip);
    let obj = null;
    try { obj = one.mod.build(makeCtx(one.entry.id), paramsFor(one.mod, one.entry.params || {})); } catch { obj = null; }
    if (!obj || !obj.isObject3D) return [];
    const out = slotsOf(obj, palette, skip);
    freeObject(obj, palette);
    return out;
  }
  async function editThing(target, change = {}) {
    const t = target || {};
    const ch = change || {};
    if (t.kind === 'mover') {
      const mv = movers.get(t.id);
      if (!mv) return { ok: false, code: 'notFound', reason: 'nothing there to change' };
      if (!ch.params || typeof ch.params !== 'object') return { ok: true, same: true };
      // exact (0.82): undo and redo put the settings back as they were, so none are merged in or filled with defaults
      const params = withColors(ch.exact ? { ...ch.params } : { ...(mv.entry.params || {}), ...ch.params });
      let obj = null;
      try { obj = mv.mod.build(makeCtx(mv.entry.id), paramsFor(mv.mod, params)); } catch { obj = null; }
      if (!obj || !obj.isObject3D) return { ok: false, code: 'buildFailed', reason: 'could not build the part' };
      mv.holder.remove(mv.obj);
      freeObject(mv.obj, palette);
      mv.holder.add(obj);
      mv.obj = obj;
      mv.entry.params = params;
      repaint(mv);
      const listens = mv.mod.meta.listens || [];
      if (typeof mv.mod.react === 'function' && listens.length) {
        const st = {};
        for (const k of listens) st[k] = bus.state[k];
        safeCall(mv, 'react', () => mv.mod.react(obj, st));
      }
      changed();
      return { ok: true };
    }
    const inst = t.kind === 'part' ? instances.get(t.id) : null;
    if (!inst) return { ok: false, code: 'notFound', reason: 'nothing there to change' };
    const old = inst.entry;
    const rotate = ch.rotate === undefined || ch.rotate === null ? old.rotate : ((Math.round(Number(ch.rotate) / 90) * 90) % 360 + 360) % 360;
    if (!Number.isFinite(rotate)) return { ok: false, code: 'badRotate', reason: 'turn by 0, 90, 180 or 270 degrees' };
    const params = withColors(ch.params && typeof ch.params === 'object' ? (ch.exact ? { ...ch.params } : { ...(old.params || {}), ...ch.params }) : { ...(old.params || {}) });
    const [fw, fd] = footprintOf(inst.mod, rotate);
    const cx = old.at[0] + inst.fw / 2, cz = old.at[1] + inst.fd / 2;
    let at;
    if (ch.to && Number.isFinite(ch.to.gx) && Number.isFinite(ch.to.gz)) at = [Math.round(ch.to.gx - fw / 2), Math.round(ch.to.gz - fd / 2)];
    else if (Array.isArray(ch.at) && ch.at.length === 2 && ch.at.every(Number.isFinite)) at = [Math.round(ch.at[0]), Math.round(ch.at[1])];
    else at = rotate === old.rotate ? [...old.at] : [Math.round(cx - fw / 2), Math.round(cz - fd / 2)];
    const wetE = wetFor(inst.mod, rotate, at, fw, fd);
    if (!cellsFree(at, fw, fd, old.id, wetE)) return whyNot(at, fw, fd, wetE);
    const moved = at[0] !== old.at[0] || at[1] !== old.at[1];
    if (!(ch.params && typeof ch.params === 'object') && rotate === old.rotate && !moved) return { ok: true, same: true, at: [...at], moved };
    const r = await ensurePart(old.part);
    if (!instances.has(old.id)) return { ok: false, code: 'notFound', reason: 'nothing there to change' };
    const entry = { id: old.id, part: old.part, at, rotate, params };
    removeInstance(old.id);
    let res = addInstance(entry, r.ok ? r.mod : null, r.report);
    if (!res.ok) { addInstance(old, r.ok ? r.mod : null, r.report); return res; }
    data.parts = data.parts.map(p => (p.id === old.id ? entry : p));
    rejoin();
    if (sel && sel.kind === 'part' && sel.id === old.id) showSelection();
    updateSignals();
    changed();
    return { ok: true, at: [...at], moved };
  }

  // The outline around the thing being edited
  const selMat = new THREE.LineBasicMaterial({ color: 0xf2b33d, depthTest: false, transparent: true, opacity: 0.95 });
  const selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), selMat);
  selBox.visible = false;
  selBox.renderOrder = 3;
  world.add(selBox);
  let sel = null, selSize = null;
  function showSelection() {
    if (!sel) { selBox.visible = false; return; }
    if (sel.kind === 'part') {
      const inst = instances.get(sel.id);
      if (!inst) { sel = null; selBox.visible = false; return; }
      const h = Math.max(0.4, inst.mod ? inst.mod.meta.maxHeight || 1 : 1);
      selBox.scale.set(inst.fw + 0.1, h + 0.1, inst.fd + 0.1);
      selBox.position.copy(inst.holder.position).setY(inst.holder.position.y + h / 2);
      selBox.rotation.set(0, 0, 0);
    } else {
      const mv = movers.get(sel.id);
      if (!mv) { sel = null; selBox.visible = false; return; }
      if (!selSize) {
        const b = new THREE.Box3().setFromObject(mv.obj);
        selSize = b.isEmpty() ? new THREE.Vector3(1, 1, 1) : b.getSize(new THREE.Vector3());
      }
      selBox.scale.set(selSize.x + 0.1, selSize.y + 0.1, selSize.z + 0.1);
      selBox.position.copy(mv.holder.position).setY(mv.holder.position.y + selSize.y / 2);
      selBox.rotation.set(0, mv.holder.rotation.y, 0);
    }
    selBox.visible = mv0(sel);
  }
  const mv0 = s0 => (s0.kind === 'mover' ? movers.get(s0.id).holder.visible : true);
  function select(target) {
    const t = target || null;
    sel = t && ((t.kind === 'part' && instances.has(t.id)) || (t.kind === 'mover' && movers.has(t.id))) ? { kind: t.kind, id: t.id } : null;
    selSize = null;
    showSelection();
    return !!sel;
  }

  // Several parts picked at once (0.80): the parts whose middle is inside a box drawn on the screen.
  // Each gets a frame like the one-part frame. Moving, copying and removing them is one undo step.
  let many = [];
  const manyFrames = new THREE.Group();
  manyFrames.renderOrder = 3;
  world.add(manyFrames);
  const MANY_FRAMES = 400;
  function showMany() {
    many = many.filter(id => instances.has(id));
    const n = Math.min(many.length, MANY_FRAMES);
    while (manyFrames.children.length < n) { const f = new THREE.LineSegments(selBox.geometry, selMat); f.renderOrder = 3; manyFrames.add(f); }
    manyFrames.children.forEach((f, i) => {
      f.visible = i < n;
      if (i >= n) return;
      const inst = instances.get(many[i]);
      const h = Math.max(0.4, inst.mod ? inst.mod.meta.maxHeight || 1 : 1);
      f.scale.set(inst.fw + 0.1, h + 0.1, inst.fd + 0.1);
      f.position.copy(inst.holder.position).setY(inst.holder.position.y + h / 2);
    });
  }
  const boxV = new THREE.Vector3();
  function thingsInBox(x1, y1, x2, y2) {
    if (!ground) return [];
    const r = canvas.getBoundingClientRect();
    const l = Math.min(x1, x2), rt = Math.max(x1, x2), t = Math.min(y1, y2), b = Math.max(y1, y2);
    const out = [];
    for (const inst of instances.values()) {
      const e = inst.entry;
      boxV.copy(ground.gridToWorld(e.at[0] + inst.fw / 2, e.at[1] + inst.fd / 2));
      boxV.y = inst.holder.position.y + 0.3;
      boxV.project(camera);
      if (boxV.z > 1 || boxV.z < -1) continue;
      const sx = r.left + (boxV.x + 1) / 2 * r.width, sy = r.top + (1 - boxV.y) / 2 * r.height;
      if (sx >= l && sx <= rt && sy >= t && sy <= b) out.push(e.id);
    }
    return out;
  }
  function selectMany(ids) {
    many = [...new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string' && instances.has(id)))];
    if (many.length) select(null);
    showMany();
    return many.length;
  }
  // Where the picked parts sit: their cells' box and its middle
  function manyBounds(list) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const inst of list) {
      const a = inst.entry.at;
      x0 = Math.min(x0, a[0]); z0 = Math.min(z0, a[1]); x1 = Math.max(x1, a[0] + inst.fw); z1 = Math.max(z1, a[1] + inst.fd);
    }
    return { x0, z0, x1, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
  }
  const manyList = ids => (Array.isArray(ids) ? ids : many).map(id => instances.get(id)).filter(Boolean);
  // A copy of several parts: each with its settings, turn and place from the group's middle
  function copyMany(ids) {
    const list = manyList(ids);
    if (!list.length) return null;
    const b = manyBounds(list);
    return { kind: 'many', items: list.map(inst => {
      const d = describe({ kind: 'part', id: inst.entry.id });
      return { part: d.part, params: { ...d.params }, rotate: d.rotate || 0, fw: inst.fw, fd: inst.fd,
        off: [inst.entry.at[0] + inst.fw / 2 - b.cx, inst.entry.at[1] + inst.fd / 2 - b.cz] };
    }), w: b.x1 - b.x0, d: b.z1 - b.z0, cx: b.cx, cz: b.cz };
  }
  // The grid point the group's middle lands on: whole cells away from where it was, so every part stays on its cells
  const snapTo = (g, cx, cz) => ({ gx: Math.round(g.gx - cx) + cx, gz: Math.round(g.gz - cz) + cz });
  async function pasteMany(copy, g) {
    if (!copy || copy.kind !== 'many' || !Array.isArray(copy.items) || !copy.items.length) return { ok: false, code: 'nothingCopied', reason: 'nothing copied yet' };
    if (!g || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const at = snapTo(g, copy.cx || 0, copy.cz || 0);
    let placed = 0, skipped = 0;
    const ids = [];
    await asOneStep(async () => {
      for (const it of copy.items) {
        const res = await api.place(it.part, { gx: at.gx + it.off[0], gz: at.gz + it.off[1] }, { ...(it.params || {}) }, it.rotate || 0);
        if (res && res.ok) { placed++; ids.push(res.id); } else skipped++;
      }
    });
    if (!placed) return { ok: false, code: 'nothingFits', reason: 'none of the copies fit there', skipped };
    return { ok: true, placed, skipped, ids };
  }
  // Moves the picked parts together. If any of them cannot go, none move.
  async function moveMany(ids, g) {
    const list = manyList(ids);
    if (!list.length) return { ok: false, code: 'nothingPicked', reason: 'nothing picked' };
    if (!g || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const b = manyBounds(list);
    const dx = Math.round(g.gx - b.cx), dz = Math.round(g.gz - b.cz);
    if (!dx && !dz) return { ok: true, moved: 0, same: true };
    const own = new Set(list.map(inst => inst.entry.id));
    for (const inst of list) {
      const a = [inst.entry.at[0] + dx, inst.entry.at[1] + dz];
      if (!cellsFree(a, inst.fw, inst.fd, own, wetFor(inst.mod, inst.entry.rotate || 0, a, inst.fw, inst.fd))) return { ok: false, code: 'manyBlocked', reason: 'not all of them fit there' };
    }
    // the ones in front go first, so none steps onto one of the others
    list.sort((p, q) => (q.entry.at[0] * dx + q.entry.at[1] * dz) - (p.entry.at[0] * dx + p.entry.at[1] * dz));
    const steps = [];
    let failed = null;
    if (!openStep(steps)) return { ok: false, code: 'busy', reason: 'try again in a moment' };
    try {
      for (const inst of list) {
        const r = await api.edit({ kind: 'part', id: inst.entry.id }, { at: [inst.entry.at[0] + dx, inst.entry.at[1] + dz] });
        if (!r || !r.ok) { failed = r || { ok: false, code: 'failed' }; break; }
      }
    } finally { shutStep(steps, !failed); }
    if (failed) {
      // put back the ones already moved
      stepping = true;
      try { await runGroup([...steps].reverse(), UNDO); } finally { stepping = false; }
      showMany();
      return { ok: false, code: 'manyBlocked', reason: 'not all of them fit there' };
    }
    showMany();
    return { ok: true, moved: list.length, by: [dx, dz] };
  }
  async function removeMany(ids) {
    const list = manyList(ids).map(inst => inst.entry.id);
    let removed = 0;
    await asOneStep(async () => { for (const id of list) if (api.remove({ kind: 'part', id })) removed++; });
    showMany();
    return removed ? { ok: true, removed } : { ok: false, code: 'nothingPicked', reason: 'nothing picked' };
  }
  // Green or red frames on the ground where the group would go (moving, or pasting a copy)
  const manyGhosts = new THREE.Group();
  manyGhosts.visible = false;
  world.add(manyGhosts);
  const manyGhostMats = [new THREE.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.35, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: 0.35, depthWrite: false })];
  function showManyPreview(what, g) {
    const copy = what && what.kind === 'many' ? what : copyMany(what);
    if (!copy || !g || !ground) { manyGhosts.visible = false; return; }
    const own = what && what.kind === 'many' ? null : new Set(manyList(what).map(inst => inst.entry.id));
    const at = snapTo(g, copy.cx, copy.cz);
    const items = copy.items.slice(0, MANY_FRAMES);
    while (manyGhosts.children.length < items.length) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), manyGhostMats[0]); m.renderOrder = 2; manyGhosts.add(m); }
    manyGhosts.children.forEach((m, i) => {
      const it = items[i];
      m.visible = !!it;
      if (!it) return;
      const a = [Math.round(at.gx + it.off[0] - it.fw / 2), Math.round(at.gz + it.off[1] - it.fd / 2)];
      const inside = a[0] >= 0 && a[1] >= 0 && a[0] + it.fw <= ground.width && a[1] + it.fd <= ground.depth;
      const free = inside && cellsFree(a, it.fw, it.fd, own || undefined);
      m.material = manyGhostMats[free ? 0 : 1];
      m.scale.set(it.fw, 1, it.fd);
      m.position.copy(ground.gridToWorld(a[0] + it.fw / 2, a[1] + it.fd / 2)).setY((inside ? ground.topHeight(a, it.fw, it.fd) : 0) + 0.03);
    });
    manyGhosts.visible = true;
  }
  function hideManyPreview() { manyGhosts.visible = false; }

  // Raise (dir 1) or lower (dir -1) a hill. A nearby hill grows or shrinks instead of a new one.
  function shapeHill(g, dir) {
    if (!g || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    if (ground.isWater(Math.floor(g.gx), Math.floor(g.gz))) return { ok: false, code: 'onWater', reason: 'hills cannot go in the water' };
    const hills = ground.hills;
    let near = -1, best = Infinity;
    hills.forEach((h, i) => { const dd = Math.hypot(h.at[0] - g.gx, h.at[1] - g.gz); if (dd < best) { best = dd; near = i; } });
    if (near >= 0 && best > Math.max(1.5, hills[near].radius * 0.4)) near = -1;
    if (dir > 0) {
      if (near >= 0) {
        const h = hills[near];
        if (h.height >= LIMITS.maxHillHeight) return { ok: false, code: 'hillMax', reason: 'this hill cannot go higher' };
        h.height = Math.min(LIMITS.maxHillHeight, Math.round((h.height + 1) * 100) / 100);
        h.radius = Math.min(LIMITS.maxHillRadius, Math.round((h.radius + 0.4) * 100) / 100);
      } else {
        if (hills.length >= LIMITS.maxHills) return { ok: false, code: 'maxHills', reason: `at most ${LIMITS.maxHills} hills` };
        hills.push({ at: [Math.round(g.gx * 100) / 100, Math.round(g.gz * 100) / 100], radius: 3.5, height: 1.2 });
      }
    } else {
      if (near < 0) return { ok: false, code: 'noHill', reason: 'no hill here to lower' };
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

  // Generated terrain: mountains, a sea and painted water (see engine/ground/terrain.js).
  // Parts that end up in the water are removed, and so are roads that would cross it. Movers move to the nearest road left.
  function setTerrain(spec) {
    if (!ground) return { ok: false, code: 'noGround', reason: 'no ground yet' };
    const t = normalizeTerrain(spec, ground.width, ground.depth);
    data.ground.terrain = t;
    ground.setTerrain(t);
    let removedParts = 0, removedRoads = 0;
    const moversBefore = movers.size;
    for (const p of [...data.parts]) {
      const inst = instances.get(p.id);
      if (inst && !landFits(p.at, inst.fw, inst.fd, wetFor(inst.mod, p.rotate, p.at, inst.fw, inst.fd))) { removeInstance(p.id); removedParts++; }
    }
    data.parts = data.parts.filter(p => instances.has(p.id));
    if (removedParts) rejoin();
    const keep = data.ground.roads.filter(r => !!roadWaterRuns({ ...r, axis: roadAxis(r) }, ground.width, ground.depth, ground.isWater));
    removedRoads = data.ground.roads.length - keep.length;
    data.ground.roads = keep;
    data.ground.rails = (data.ground.rails || []).filter(r => railFitsWater(r));
    rebuildGround();
    for (const inst of instances.values()) seat(inst);
    updateSignals();
    changed();
    return { ok: true, terrain: t, removedParts, removedRoads, removedMovers: moversBefore - movers.size };
  }
  function terrainNow() {
    const t = data.ground.terrain;
    return t ? { ...t, mountains: t.mountains.map(m => ({ ...m, at: [...m.at] })), sea: { ...t.sea }, water: t.water.map(c => [...c]) }
      : { seed: data.seed, mountains: [], sea: { side: 'none', size: 4 }, water: [] };
  }
  // Adds one mountain centered on the tapped point, with its own seed so later changes never reshape it.
  function addMountain(g, opts = {}) {
    if (!g || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    if (ground.isWater(Math.floor(g.gx), Math.floor(g.gz))) return { ok: false, code: 'onWater', reason: 'mountains cannot start in the water' };
    const t = terrainNow();
    if (t.mountains.length >= MAX_MOUNTAINS) return { ok: false, code: 'maxMountains', reason: `at most ${MAX_MOUNTAINS} mountains` };
    const at = [Math.round(g.gx * 2) / 2, Math.round(g.gz * 2) / 2];
    const seed = opts.seed ?? hashString(`${data.seed}:mountain:${t.mountains.length}:${at[0]}:${at[1]}`) % 2147483647;
    t.mountains.push({ at, peaks: opts.peaks ?? 3, height: opts.height ?? 6, spread: opts.spread ?? 6, seed });
    return { ...setTerrain(t), mountains: data.ground.terrain ? data.ground.terrain.mountains.length : 0 };
  }
  // Removes the mountain whose center is nearest the tap, if the tap is within its spread.
  function removeMountainAt(g) {
    if (!g || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const t = terrainNow();
    let near = -1, best = Infinity;
    t.mountains.forEach((m, i) => { const dd = Math.hypot(m.at[0] - g.gx, m.at[1] - g.gz); if (dd <= Math.max(2, m.spread) && dd < best) { best = dd; near = i; } });
    if (near < 0) return { ok: false, code: 'noMountain', reason: 'no mountain here' };
    t.mountains.splice(near, 1);
    return { ...setTerrain(t), mountains: t.mountains.length };
  }
  function clearMountains() { const t = terrainNow(); t.mountains = []; return setTerrain(t); }
  function setSea(sea) { const t = terrainNow(); t.sea = { ...t.sea, ...sea }; return setTerrain(t); }
  // Paints (on) or dries (off) a brush of water cells around the tapped cell: 1 = that cell, 2 = 2×2, 3 = 3×3 centered.
  // Cells under parts or roads are left dry.
  function paintWater(g, on = true, brush = 1) {
    if (!g || !ground) return { ok: false, code: 'noGround', reason: 'tap the ground' };
    const cx = Math.floor(g.gx), cz = Math.floor(g.gz), b = Math.max(1, Math.min(3, Math.round(brush)));
    const o = b === 3 ? -1 : 0, cells = [];
    for (let z = cz + o; z < cz + o + b; z++) for (let x = cx + o; x < cx + o + b; x++) if (x >= 0 && z >= 0 && x < ground.width && z < ground.depth) cells.push([x, z]);
    const t = terrainNow();
    const has = new Set(t.water.map(([x, z]) => z * ground.width + x));
    if (on) {
      let blocked = 0, added = 0;
      for (const [x, z] of cells) {
        const k = z * ground.width + x;
        if (has.has(k)) continue;
        if (occupancy[k] || (roadGrid && roadGrid[k]) || (railGrid && railGrid[k])) { blocked++; continue; }
        if (t.water.length >= MAX_WATER) return { ok: false, code: 'maxWater', reason: `at most ${MAX_WATER} water cells` };
        t.water.push([x, z]); has.add(k); added++;
      }
      if (!added) return blocked ? { ok: false, code: 'waterBlocked', reason: 'a part or road is in the way' } : { ok: true, added: 0, removedParts: 0, removedRoads: 0, removedMovers: 0 };
      return { ...setTerrain(t), added, blocked };
    }
    const drop = new Set(cells.map(([x, z]) => z * ground.width + x));
    const before = t.water.length;
    t.water = t.water.filter(([x, z]) => !drop.has(z * ground.width + x));
    if (t.water.length === before) return { ok: false, code: 'noWater', reason: 'no painted water here' };
    return { ...setTerrain(t), removed: before - t.water.length };
  }

  // Pins for every part the scene uses: the hash it was pinned to, or the file's hash if it was not pinned yet.
  function pinsNow() {
    const pins = {};
    const refs = [...new Set([...data.parts.map(p => p.part), ...[...movers.values()].map(mv => mv.entry.part)])].sort();
    for (const ref of refs) { const h = (data.pins && data.pins[ref]) || hashes.get(ref); if (h) pins[ref] = h; }
    return Object.keys(pins).length ? { pins } : {};
  }

  // The code of every custom part in use, so the saved scene carries it (code held from the scene stays as it came)
  function customNow() {
    const used = new Set([...data.parts.map(p => p.part), ...[...movers.values()].map(m => m.entry.part)].filter(r => MY_PART.test(r)));
    const out = {};
    for (const ref of [...used].sort()) { const src = held.get(ref) ?? sources.get(ref); if (src) out[ref] = src; }
    return Object.keys(out).length ? { custom: out } : {};
  }
  const refInUse = ref => data && (data.parts.some(p => p.part === ref) || [...movers.values()].some(m => m.entry.part === ref));
  // Add a part from code. The same name with other code is refused while the scene uses it: give it a new version.
  async function addSource(ref, src) {
    if (!MY_PART.test(ref)) return { ok: false, report: { ref, ok: false, checks: [{ id: 'ref', label: 'Part name', ok: false, detail: 'a part made here is named my-<name>@<version>' }] } };
    if (sources.get(ref) === src && !held.has(ref) && registry.has(ref)) return await registry.get(ref);
    if (held.get(ref) === src) return (await trustSource([ref]))[0] ? await registry.get(ref) : notRun(ref, 'not run');
    const clash = held.has(ref) ? held.get(ref) !== src : refInUse(ref) && sources.has(ref) && sources.get(ref) !== src;
    if (clash) return { ok: false, inUse: true, report: { ref, ok: false, checks: [{ id: 'ref', label: 'Part name', ok: false, detail: 'this scene uses another version of this code: raise the version number' }] } };
    const r = await loadPartSource(THREE, ref, src, makeCtx);
    if (!r.ok) return r;
    sources.set(ref, src);
    held.delete(ref);
    hashes.set(ref, r.report.sha256);
    registry.set(ref, Promise.resolve(r));
    return r;
  }
  // Agree to run code that came with the scene, then load the scene again so its parts appear
  async function trustSource(refs) {
    const list = (refs || [...held.keys()]).filter(r => held.has(r));
    const results = [];
    for (const ref of list) {
      const src = held.get(ref);
      held.delete(ref);
      registry.delete(ref);
      sources.set(ref, src);
      results.push(await ensurePart(ref));
    }
    if (list.length && data) await loadScene(serialize());
    return results.map(r => r.report);
  }
  function removeSource(ref) {
    if (!sources.has(ref) || refInUse(ref)) return false;
    sources.delete(ref);
    registry.delete(ref);
    hashes.delete(ref);
    return true;
  }
  function checkSource(ref, src) { return loadPartSource(THREE, ref, src, makeCtx); }

  // compact: true gives format 0.9 (0.65), with runs of like parts written once; for files and links
  function serialize(opts = {}) {
    if (opts.compact) return compactScene(serialize());
    const hills = ground.hills;
    return {
      engine: SCENE_VERSION,
      seed: data.seed,
      ground: { width: ground.width, depth: ground.depth, cell: 1, heights: hills.length ? { hills } : 'flat', ...(data.ground.terrain ? { terrain: data.ground.terrain } : {}), tiles: data.ground.tiles, roads: data.ground.roads.map(r => ({ from: [...r.from], to: [...r.to], width: r.width, ...(r.tunnel ? { tunnel: true } : {}) })), ...((data.ground.rails || []).length ? { rails: data.ground.rails.map(r => ({ from: [...r.from], to: [...r.to] })) } : {}) },
      systems: { clock: clock.toJSON(), season: season.toJSON(), weather: weather.toJSON(), traffic: traffic.toJSON() },
      ...pinsNow(),
      ...customNow(),
      parts: data.parts.map(p => ({ id: p.id, part: p.part, at: p.at, rotate: p.rotate, params: p.params })),
      movers: [...movers.values()].map(mv => {
        const p = poseOf(mv);
        const o = { id: mv.entry.id, part: mv.entry.part, at: [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100], params: mv.entry.params };
        if (Number.isFinite(mv.entry.speed)) o.speed = mv.entry.speed;
        if (mv.travel === 'foot' && mv.m.home) o.home = mv.m.home;
        return o;
      }),
    };
  }

  // Resize
  let capturing = null; // set while the video recorder runs (see beginCapture)
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || capturing) return; // while recording, the picture keeps the video's size
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    idle.poke();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // The world moves in fixed steps (sim.js). The sky, water shimmer, rain and snow follow the screen's own time.
  let holding = 0; // while a scene loads or a replay plays, the screen does not move the world
  function simStep(dt, count) {
    let t = prof ? performance.now() : 0;
    if (prof) prof.steps = (prof.steps || 0) + 1;
    clock.tick(dt);
    if (traffic) traffic.tick(dt);
    if (prof) t = lap('clock', t);
    stepAllMovers(dt);
    if (prof) t = lap('movers', t);
    const now = (count + 1) * dt;
    batcher.tick(dt, now);
    if (events.fires.size || fireLook.count) showFires(now);
    // Festivals and parties (0.87): parts that listen to 'festival' light up, and balloons go up over a party
    const fest = festivalOn();
    if (fest !== !!bus.state.festival) {
      bus.emit('festival', fest); shadowDirty = true;
      if (fest && peopleWorld) { const pl = [...peopleWorld.places.values()].find(q => q.spots.festival); if (pl) notice({ kind: 'festival', id: pl.id, x: pl.cx, z: pl.cz }); }
    }
    noticeStep();
    if (count % 30 === 0 || partyLook.count) showParties(now);
    if (routesOn && count % 120 === 0) showRoutes();
    if (prof) t = lap('batchTick', t);
    for (const inst of [...instances.values(), ...movers.values()]) {
      if (inst.mod && !inst.broken && !inst.batch && typeof inst.mod.tick === 'function') {
        safeCall(inst, 'tick', () => inst.mod.tick(inst.obj, dt, now));
      }
    }
    if (prof) lap('partTicks', t);
  }
  // Flames and smoke over each house on fire (0.76)
  function showFires(now) {
    const list = [];
    for (const f of events.fires.values()) {
      const inst = instances.get(f.place);
      if (!inst || !ground) continue;
      const size = Math.max(0.8, Math.min(1.6, Math.min(inst.fw || 1, inst.fd || 1) * 0.7));
      const top = (inst.mod && inst.mod.meta ? inst.mod.meta.maxHeight : 1) * 0.75;
      list.push({ id: f.place, x: f.cx, y: ground.heightAt(f.cx, f.cz) + top, z: f.cz, size, out: f.out, fade: f.out ? Math.max(0, 1 - f.outT / 20) : 1 });
    }
    fireLook.sync(list);
    fireLook.tick(now);
  }
  const MAX_RUN = 60 * 60 * 10; // ten minutes of world time in one call
  function runSteps(n) {
    if (!clock) return 0;
    refine(Infinity); // steps run without pictures, so every copy takes its own shape first
    const k = Math.max(0, Math.min(MAX_RUN, Math.floor(n)));
    if (k) { stepper.run(k, simStep); let t = prof ? performance.now() : 0; drawMovers(1, STEP); if (prof) lap('drawMovers', t); }
    refreshDetails();
    return k;
  }

  function detailsWorld() {
    const w = ground.width;
    return {
      seed: data.seed | 0, w, d: ground.depth,
      kindAt: (x, z) => ground.kindAt(x, z),
      isWater: (x, z) => ground.isWater(x, z),
      isRoad: (x, z) => !!(roadGrid && roadGrid[z * w + x]),
      isTaken: (x, z) => !!occupancy[z * w + x],
      houses: [...instances.values()].filter(i => i.mod && !i.broken && /^house/.test(i.mod.meta.name)).map(i => ({ id: i.entry.id, at: [...i.entry.at], fw: i.fw, fd: i.fd })),
    };
  }
  function refreshDetails() {
    if (!detailsDirty || !ground || !data || !occupancy) return;
    detailsDirty = false;
    details.group.visible = detailsOn;
    if (!detailsOn) { details.clear(); return; }
    details.build(planDetails(detailsWorld()), { heightAt: ground.heightAt, waterLevelAt: ground.waterLevelAt, w: ground.width, d: ground.depth });
    details.react({ intensity: weather.intensity });
  }

  // The point the camera turns around stays over the ground, so a drag or a zoom at the edge never loses the board (0.29)
  // 0.92: each frame it is eased back (GROUND_PULL a second) instead of snapped back in one go, which made a zoom or a
  // drag near the edge jerk sideways and read as a bend. It may go a little past the edge (a twelfth of the ground,
  // at least two cells) while it comes back, never farther. Called without dt it goes all the way back at once.
  const shift = new THREE.Vector3();
  const GROUND_PULL = 8;
  function keepTargetOnGround(dt) {
    if (!ground) return;
    const t = controls.target, w2 = ground.width / 2, d2 = ground.depth / 2;
    const k = Number.isFinite(dt) && dt >= 0 ? 1 - Math.exp(-dt * GROUND_PULL) : 1;
    const pad = Math.max(2, Math.max(ground.width, ground.depth) / 12);
    const back = (v, h) => { const c = clampTo(v, -h - pad, h + pad); return c + (clampTo(c, -h, h) - c) * k - v; };
    shift.set(back(t.x, w2), 0, back(t.z, d2));
    if (Math.abs(shift.x) < 1e-6) shift.x = 0;
    if (Math.abs(shift.z) < 1e-6) shift.z = 0;
    if (t.y < 0) shift.y = -t.y;
    if (!shift.x && !shift.y && !shift.z) return;
    t.add(shift);
    camera.position.add(shift);
  }
  function setLight(on) {
    light = !!on;
    sharp = fullRatio(); sharpWait = 0; sharpTry = null; sharpDone = false; frameN = 0;
    renderer.setPixelRatio(light ? 1 : sharp);
    sky.setShadowMapSize(light || quality >= 1 ? 1024 : 2048);
    weather.setShare(light ? 0.5 : 1);
    shadowDirty = true;
    lastView.fill(NaN);
    controls.dampingFactor = light ? CAMERA_FEEL.damping * 2 : CAMERA_FEEL.damping;
    resize();
    return light;
  }

  // Render loop
  let last = performance.now(), elapsed = 0, odd = false;
  // Shadows (0.31): drawing the shadow map is a second pass over the whole world, the biggest cost on a
  // laptop's built-in graphics. Light mode redraws it every other picture; a still world (no vehicles,
  // people or trains, and the clock stopped) redraws it every fourth. An edit redraws it at once.
  // A shadow map that is not redrawn keeps its own matrix, so old shadows stay in the right place.
  renderer.shadowMap.autoUpdate = false;
  function shadowsDue() {
    let every = light ? 2 : 1;
    if (!movers.size && !(clock && clock.playing)) every *= 4;
    const due = shadowDirty || capturing || ++shadowTick >= every;
    if (due) { shadowTick = 0; shadowDirty = false; }
    return due;
  }
  // What the camera can see (0.39). A part whose whole size would cover less than a pixel and a half on the
  // screen (three pixels in light mode) is not drawn, and neither is one outside the view that could not throw a
  // shadow into it. A copy drawn together with others that would cover less than 8 pixels (14 in light mode) is
  // drawn from a rough copy of its shape with far fewer triangles. Nothing changes up close.
  // createEngine(canvas, { trim: false }) or setTrim(false) draws everything, as before 0.39.
  let trimOn = opts.trim !== false, trimTick = 0;
  // From the last look (0.69): the focal length in pixels and the smallest size drawn, for movers (drawMovers)
  let viewFocal = 0, viewMinPx = 1.5;
  const lastView = new Float32Array(17).fill(NaN);
  const trimBall = new THREE.Sphere(), trimFrustum = new THREE.Frustum(), trimM = new THREE.Matrix4();
  const trimBox = new THREE.Box3(), trimCorner = new THREE.Vector3();
  const trimInfo = { minPx: 0, alone: 0, details: 0 };
  function aloneReach(h) {
    if (h.userData.reach !== undefined) return h.userData.reach;
    h.updateMatrixWorld(true);
    trimBox.setFromObject(h);
    let r = 0;
    if (!trimBox.isEmpty()) for (let k = 0; k < 8; k++) {
      trimCorner.set(k & 1 ? trimBox.max.x : trimBox.min.x, k & 2 ? trimBox.max.y : trimBox.min.y, k & 4 ? trimBox.max.z : trimBox.min.z);
      r = Math.max(r, trimCorner.distanceTo(h.position));
    }
    return (h.userData.reach = r);
  }
  // A part far enough away to cover under 8 pixels (14 in light mode) throws no shadow (0.40); its meshes get their
  // own setting back when it comes closer
  function farShadow(h, far) {
    if (!!h.userData.farShade === far) return;
    h.userData.farShade = far;
    h.traverse(o => {
      if (!o.isMesh) return;
      if (far) { o.userData.castShadow0 = o.castShadow; o.castShadow = false; }
      else if (o.userData.castShadow0 !== undefined) { o.castShadow = o.userData.castShadow0; delete o.userData.castShadow0; }
    });
    shadowDirty = true;
  }
  // A part drawn on its own that is far away (under farPx pixels across) is drawn from a rough copy of each of its
  // pieces, made the way the copies drawn together get theirs (0.64). The rough copy is made the first time and kept;
  // a piece with no rough copy worth having (too few triangles, a picture on it) keeps its shape.
  function farShape(h, far) {
    if (!!h.userData.farShape === far) return;
    h.userData.farShape = far;
    const cell = aloneReach(h) / 5;
    h.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry) return;
      if (far) {
        if (o.userData.roughGeo === undefined) o.userData.roughGeo = roughShape(o.geometry, cell, o.material);
        if (!o.userData.roughGeo || o.userData.fullGeo) return;
        o.userData.fullGeo = o.geometry; o.geometry = o.userData.roughGeo;
      } else if (o.userData.fullGeo) { o.geometry = o.userData.fullGeo; delete o.userData.fullGeo; }
    });
  }
  // Thin road lines and marks, sleepers and rails (0.64): shown only where one cell covers FINE_PX pixels or more
  const FINE_PX = 2, fineAt = new THREE.Vector3();
  function fineMeshes(f) {
    for (const grp of [roadDecor, railDecor.group]) if (grp) for (const o of grp.children) if (o.isMesh && o.userData.fine) f(o);
  }
  function trimView() {
    if (!trimOn || !ground) {
      viewFocal = 0;
      batcher.setView(null);
      for (const inst of instances.values()) if (inst.holder && !inst.batch) { inst.holder.visible = true; farShadow(inst.holder, false); farShape(inst.holder, false); }
      for (const g of details.group.children) g.visible = true;
      fineMeshes(o => { o.visible = true; });
      trimInfo.alone = trimInfo.details = trimInfo.rough = trimInfo.fine = 0;
      if (ground) trimInfo.chunks = ground.setView(null);
      return trimInfo;
    }
    camera.updateMatrixWorld();
    trimM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    trimFrustum.setFromProjectionMatrix(trimM);
    const px = (canvas.clientHeight || 600) * (renderer.getPixelRatio ? renderer.getPixelRatio() : 1);
    const focal = px / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const minPx = light ? 3 : 1.5, farPx = light ? 14 : 8, midPx = light ? 48 : 32;
    viewFocal = focal; viewMinPx = minPx;
    sky.setShadowFocus(controls.target.x, controls.target.z, camera.position.distanceTo(controls.target));
    const sb = sky.shadowBox, cam = camera.position;
    const keep = (x, y, z, r) => {
      const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z), size = r * focal;
      if (size < minPx * d) return 0;
      trimBall.center.set(x, y, z); trimBall.radius = r;
      // Outside the view: kept only where the sun's shadow square reaches, so its shadow can still fall into view
      if (!trimFrustum.intersectsSphere(trimBall) && !(sb.half > 0 && Math.abs(x - sb.x) <= sb.half + r && Math.abs(z - sb.z) <= sb.half + r)) return 0;
      // Under farPx: a rough copy and no shadow; under midPx: in full, with its shadow from the rough copy (0.40)
      return size < farPx * d ? 1 : size < midPx * d ? 2 : 3;
    };
    // A whole square of copies (0.41): false only when keep() would answer 0 for every copy in the ball of radius R
    // around (x, y, z), each copy reaching r; so asking a square first gives the same answers, sooner
    keep.region = (x, y, z, R, r) => {
      const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z) - (R - r);
      if (d > 0 && r * focal < minPx * d - 1e-6) return false;
      trimBall.center.set(x, y, z); trimBall.radius = R;
      if (trimFrustum.intersectsSphere(trimBall)) return true;
      return sb.half > 0 && Math.abs(x - sb.x) <= sb.half + R + 1e-6 && Math.abs(z - sb.z) <= sb.half + R + 1e-6;
    };
    batcher.setView(keep);
    let hidden = 0, rough = 0;
    for (const inst of instances.values()) {
      if (!inst.holder || inst.batch) continue;
      const h = inst.holder, k = keep(h.position.x, h.position.y, h.position.z, aloneReach(h));
      h.visible = k > 0;
      if (!k) hidden++;
      farShadow(h, k === 1);
      farShape(h, k === 1);
      if (k === 1) rough++;
    }
    // Flower heads and washing on the line are tiny: drawn only while the camera is close to where it looks
    const near = camera.position.distanceTo(controls.target);
    let dh = 0;
    for (const g of details.group.children) {
      const r = g.name === 'flowers' ? 0.25 : g.name === 'washing-lines' ? 0.6 : Infinity;
      g.visible = r * focal >= minPx * near;
      if (!g.visible) dh++;
    }
    trimInfo.minPx = minPx; trimInfo.farPx = farPx; trimInfo.midPx = midPx; trimInfo.alone = hidden; trimInfo.details = dh;
    // Ground squares (0.63): only those the camera can see are drawn, and on a big ground only those are built.
    // 0.64: each square is told how many pixels one cell covers there, so a far hilly one is drawn coarse
    // (half as many pixels counted in light mode, so it turns coarse sooner).
    const lod = light ? 0.5 : 1;
    trimInfo.chunks = ground.setView(box => {
      if (!trimFrustum.intersectsBox(box)) return false;
      const dd = box.distanceToPoint(cam);
      return dd < 1e-3 ? true : focal / dd * lod;
    });
    let fine = 0;
    fineMeshes(o => {
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      fineAt.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const dd = Math.max(1e-3, fineAt.distanceTo(cam) - g.boundingSphere.radius);
      o.visible = focal / dd * lod >= FINE_PX;
      if (!o.visible) fine++;
    });
    trimInfo.rough = rough; trimInfo.fine = fine;
    return trimInfo;
  }
  // Run when the camera moved, and every half second or so for parts that came or went
  function trimIfMoved() {
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    let moved = lastView[16] !== camera.fov;
    for (let k = 0; k < 16 && !moved; k++) if (Math.abs(e[k] - lastView[k]) > 1e-4) moved = true;
    if (!moved && ++trimTick < 30) return;
    trimTick = 0;
    lastView.set(e); lastView[16] = camera.fov;
    trimView();
  }
  function setTrim(on) { trimOn = !!on; lastView.fill(NaN); trimView(); return trimOn; }
  // Meshes the picture would draw from where the camera is (not counting the shadow pass), the copies in them and
  // their triangles, worked out the way the renderer leaves out what is off screen (0.39).
  const costBall = new THREE.Sphere();
  // Fewer shadows (0.89): a small low part (a bench, a planter, a sign: no higher than SMALL_SHADOW_H and on one or two
  // cells) and a person cast no shadow, so the shadow picture is drawn from far fewer meshes. Everything still
  // receives shadows. opts.smallShadows / opts.peopleShadows keep them as before.
  function smallShadows(obj, mod) {
    if (opts.smallShadows) return;
    const m = mod && mod.meta, fp = (m && m.footprint) || [1, 1];
    if (!m || m.kind === 'mover' || !(m.maxHeight <= SMALL_SHADOW_H) || fp[0] * fp[1] > 2) return;
    obj.traverse(o => { if (o.isMesh) o.castShadow = false; });
  }
  // Areas (0.89): rebuilt where something changed; a rebuilt square casts new shadows
  function syncAreas(all = true) {
    const before = areas.count();
    areas.sync(all);
    if (areas.count() !== before) shadowDirty = true;
  }
  function viewCost() {
    syncAreas();
    camera.updateMatrixWorld();
    trimM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    trimFrustum.setFromProjectionMatrix(trimM);
    batcher.sync();
    let calls = 0, copies = 0, triangles = 0;
    if (clock) sky.update(clock.time, 0); // puts the sun where the next picture has it
    const shade = sky.shadowFrustum(), sh = { calls: 0, copies: 0, triangles: 0 };
    scene.updateMatrixWorld(true);
    const seen = (o, f) => {
      if (!o.frustumCulled) return true;
      if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); costBall.copy(o.boundingSphere); }
      else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); costBall.copy(o.geometry.boundingSphere); }
      costBall.applyMatrix4(o.matrixWorld);
      return f.intersectsSphere(costBall);
    };
    scene.traverseVisible(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const n = o.isInstancedMesh ? o.count : 1;
      if (!n) return;
      const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (shade && o.castShadow && o.layers.test(shade.layers) && seen(o, shade.frustum)) { sh.calls++; sh.copies += n; sh.triangles += t * n; }
      if (!o.layers.test(camera.layers) || !seen(o, trimFrustum)) return;
      calls++; copies += n; triangles += t * n;
    });
    sh.triangles = Math.round(sh.triangles);
    return { calls, copies, triangles: Math.round(triangles), shadow: sh };
  }

  // How long the last pictures took, for the page to suggest light mode (0.29)
  const frameTimes = new Float32Array(60);
  let frameN = 0;
  const frameMs = () => { const n = Math.min(frameN, frameTimes.length); if (n < 10) return 0; const a = [...frameTimes.slice(0, n)].sort((x, y) => x - y); return a[n >> 1]; };
  // Sharpness (0.69, above): looked at every two seconds of drawing, from the middle time of the last 60 pictures,
  // so one slow moment (a scene opening, a big edit) does not count; never while recording or in light mode.
  // A step down is kept only if the pictures then come faster. When they do not (the browser itself holds them to
  // 30 a second to save the battery, or the time goes elsewhere), the sharpness goes back and stays for this scene.
  const SLOW_MS = 22;
  let sharpTry = null, sharpDone = false;
  function autoSharp(dt) {
    if (light || capturing || holding || refining.length || sharpDone || fullRatio() <= 1) { sharpWait = 0; return; }
    if ((sharpWait += Math.max(0, dt)) < 2 || frameN < frameTimes.length) return;
    sharpWait = 0;
    const ms = frameMs();
    if (sharpTry) {
      const t = sharpTry;
      sharpTry = null;
      if (ms > t.ms * 0.85) { setSharp(t.from); sharpDone = true; return; }
    }
    if (ms <= SLOW_MS || sharp <= 1) return;
    sharpTry = { from: sharp, ms };
    setSharp(Math.max(1, Math.ceil(sharp * 4 - 1) / 4));
  }
  // Quality steps (0.89): when the pictures stay slow after the sharpness has come down as far as it goes, shadows
  // are drawn smaller (step 1), then not at all (step 2). Looked at every three seconds; never while recording.
  // The page is told ('quality' on the bus) so it can say so; setQuality(0) brings everything back.
  function autoQuality(dt) {
    if (opts.autoQuality === false || capturing || holding || refining.length || quality >= 2) { qualityWait = 0; return; }
    if (!(light || sharpDone || sharp <= 1)) return;
    if ((qualityWait += Math.max(0, dt)) < 3 || frameN < frameTimes.length) return;
    qualityWait = 0;
    if (frameMs() <= SLOW_MS) return;
    setQuality(quality + 1);
  }
  function setQuality(q) {
    quality = Math.max(0, Math.min(2, q | 0));
    sky.setShadowMapSize(light || quality >= 1 ? 1024 : 2048);
    if (renderer.shadowMap.enabled !== (quality < 2)) renderer.shadowMap.enabled = quality < 2;
    shadowDirty = true; frameN = 0;
    bus.emit('quality', quality);
    return quality;
  }
  function setSharp(v) {
    sharp = v; frameN = 0;
    renderer.setPixelRatio(sharp);
    resize();
    lastView.fill(NaN);
  }
  function fullSharp() {
    sharpWait = 0; sharpTry = null; sharpDone = false;
    if (!light && !capturing) setSharp(fullRatio()); else { sharp = fullRatio(); frameN = 0; }
  }
  function frame(now) {
    // Light mode draws every other frame; the world still moves by the full time that passed
    if (light && !capturing) { odd = !odd; if (odd) { requestAnimationFrame(frame); return; } }
    const dt = Math.min(0.1, (now - last) / 1000);
    frameTimes[frameN++ % frameTimes.length] = (now - last);
    last = now;
    if (capturing) { requestAnimationFrame(frame); return; }
    elapsed += dt;
    autoSharp(dt);
    autoQuality(dt);
    if (clock) {
      const alpha = holding ? 1 : stepper.advance(dt, simStep);
      let t = prof ? performance.now() : 0;
      sky.update(clock.time, dt);
      if (prof) t = lap('sky', t);
      ground.update(dt);
      if (prof) t = lap('ground', t);
      weather.update(dt, elapsed);
      if (prof) t = lap('weather', t);
      drawMovers(alpha, dt);
      if (prof) t = lap('drawMovers', t);
      refreshDetails();
      if (sel && sel.kind === 'mover') showSelection();
    }
    easeCamera(dt);
    controls.update();
    keepTargetOnGround(dt);
    nearForDistance();
    sky.setShadowFocus(controls.target.x, controls.target.z, camera.position.distanceTo(controls.target));
    let tr = prof ? performance.now() : 0;
    if (refining.length) { refine(4); if (prof) tr = lap('refine', tr); }
    trimIfMoved();
    if (prof) tr = lap('trim', tr);
    syncAreas(false);
    batcher.sync();
    if (prof) tr = lap('batchSync', tr);
    camera.updateMatrixWorld();
    if (!idle.due(dt, worldMotion(), camera)) { requestAnimationFrame(frame); return; }
    renderer.shadowMap.needsUpdate = shadowsDue();
    renderer.render(scene, camera);
    if (prof) { lap('render', tr); prof.frames = (prof.frames || 0) + 1; }
    requestAnimationFrame(frame);
  }
  // How much the world moves by itself this frame (0.41): 'busy', 'ambient' or 'still' (see idle.js)
  function worldMotion() {
    if (holding || (clock && clock.playing) || movers.size || refining.length) return 'busy';
    if (camSteps.moving) return 'busy';
    if (ground && ground.changing) return 'busy';
    if (weather.falling || sky.settling) return 'busy';
    if (tickers < 0) {
      tickers = batcher.ticking();
      for (const inst of instances.values()) if (inst.mod && !inst.broken && !inst.batch && typeof inst.mod.tick === 'function') tickers++;
    }
    return tickers ? 'ambient' : 'still';
  }
  requestAnimationFrame(frame);

  // Edits that change the world go through these wrappers, which write them to the journal
  // with the step they happened at. Replays call the same wrappers, so a replayed journal matches the original.
  const okRes = r => r !== false && !(r && r.ok === false);
  const G = g => (g ? [g.gx, g.gz] : null);
  const P = a => (Array.isArray(a) ? { gx: Number(a[0]), gz: Number(a[1]) } : null);
  const rec = (op, args) => journal.record(stepper.count, op, args);
  function logged(op, fn, argsOf) {
    return (...a) => {
      const res = fn(...a);
      if (okRes(res)) rec(op, argsOf(a, res));
      return res;
    };
  }
  const clockApi = {
    get time() { return clock ? clock.time : 12; },
    get playing() { return clock ? clock.playing : false; },
    get speed() { return clock ? clock.speed : 1; },
    get day() { return clock ? clock.day : 0; },
    get weekday() { return clock ? clock.weekday : 'mon'; },
    get weekend() { return clock ? clock.weekend : false; },
    setDay(n) { if (!clock) return; clock.setDay(n); rec('day', { d: clock.day }); },
    set(t) { if (!clock) return; clock.set(Number(t)); rec('time', { t: clock.time }); },
    play(on) { if (!clock) return; const want = on === undefined ? !clock.playing : !!on; clock.play(want); rec('play', { on: want }); },
    setSpeed(v) { if (!clock) return; clock.setSpeed(v); rec('speed', { v }); },
    publish(force) { if (clock) clock.publish(force); },
    toJSON() { return clock ? clock.toJSON() : null; },
  };
  // Undo and redo (0.19): placing, erasing, changing and moving parts and movers, one step at a time.
  // Each step is undone by doing its opposite through the same wrappers as everything else, so the
  // journal simply gets ordinary place/remove/edit entries and replays stay the same.
  // Land (0.20): hills, roads, mountains, the sea and painted water are undone too. Such a step keeps the
  // land before and after (hills, terrain, roads) and whatever the change took away (parts in new water,
  // vehicles left without a road); undo sets the old land back with setLand and puts those things back.
  const UNDO_MAX = 100;
  let undoStack = [], redoStack = [], stepping = false, historyBusy = Promise.resolve();
  const historyListeners = new Set();
  const historyChanged = () => historyListeners.forEach(fn => { try { fn(); } catch { /* a listener's fault stays its own */ } });
  // While a row is being placed, its steps gather here and are kept as one step, so one undo takes the row away
  let gathering = null;
  function remember(step) {
    if (stepping) return;
    if (gathering) { gathering.push(step); return; }
    undoStack.push(step);
    if (undoStack.length > UNDO_MAX) undoStack.shift();
    redoStack = [];
    historyChanged();
  }
  // One undo step for several changes (0.80): a drag that paints water, a group of parts moved or copied.
  function openStep(list) {
    if (stepping || gathering) return false;
    gathering = list;
    return true;
  }
  function shutStep(list, keep = true) {
    if (gathering === list) gathering = null;
    if (!keep || !list.length) return;
    remember(list.length === 1 ? list[0] : { op: 'group', steps: list });
  }
  async function asOneStep(fn) {
    const list = [];
    if (!openStep(list)) return fn();
    try { return await fn(); } finally { shutStep(list); }
  }
  let strokeSteps = null;
  const beginStroke = () => { if (strokeSteps) return true; const l = []; if (!openStep(l)) return false; strokeSteps = l; return true; };
  const endStroke = () => { const l = strokeSteps; strokeSteps = null; if (l) shutStep(l); return !!(l && l.length); };
  function forgetHistory() {
    if (!undoStack.length && !redoStack.length) return;
    undoStack = []; redoStack = [];
    historyChanged();
  }
  const clone = v => JSON.parse(JSON.stringify(v));
  // What it takes to put a thing back exactly as it is now
  function snapshotOf(target) {
    const t = target || {};
    if (t.kind === 'part') {
      const inst = instances.get(t.id);
      if (!inst) return null;
      const e = inst.entry;
      // the settings as written (0.82), not filled with defaults, so undo gives back the same file
      return { kind: 'part', id: e.id, ref: e.part, g: { gx: e.at[0] + inst.fw / 2, gz: e.at[1] + inst.fd / 2 }, at: [...e.at], rotate: e.rotate || 0, params: clone(e.params || {}) };
    }
    if (t.kind === 'mover') {
      const mv = movers.get(t.id);
      if (!mv) return null;
      const p = poseOf(mv);
      return { kind: 'mover', id: mv.entry.id, ref: mv.entry.part, g: { gx: p.x, gz: p.z }, rotate: 0, params: clone(mv.entry.params || {}) };
    }
    return null;
  }
  const putBack = s => api.place(s.ref, s.g, s.params, s.rotate, s.id);
  const takeAway = s => api.remove({ kind: s.kind, id: s.id });
  const editTo = (s, v) => api.edit({ kind: s.kind, id: s.id }, s.kind === 'part' ? { params: v.params, rotate: v.rotate, at: v.at, exact: true } : { params: v.params, exact: true });
  const landNow = () => ({ hills: ground.hills, terrain: data.ground.terrain ? clone(data.ground.terrain) : null, roads: data.ground.roads.map(r => ({ from: [...r.from], to: [...r.to], width: r.width, ...(r.tunnel ? { tunnel: true } : {}) })), rails: (data.ground.rails || []).map(r => ({ from: [...r.from], to: [...r.to] })) });
  // Every part and vehicle as it is, cheaply: what a land change may take away
  function thingsNow() {
    const out = new Map();
    for (const inst of instances.values()) {
      const e = inst.entry;
      out.set(e.id, { kind: 'part', id: e.id, ref: e.part, g: { gx: e.at[0] + inst.fw / 2, gz: e.at[1] + inst.fd / 2 }, rotate: e.rotate || 0, params: clone(e.params || {}) });
    }
    for (const mv of movers.values()) {
      const p = poseOf(mv);
      out.set(mv.entry.id, { kind: 'mover', id: mv.entry.id, ref: mv.entry.part, g: { gx: p.x, gz: p.z }, rotate: 0, params: clone(mv.entry.params || {}) });
    }
    return out;
  }
  // Sets the hills, the terrain and the roads at once; parts in water, roads into water and vehicles with
  // no road left go, as with any terrain change.
  function setLand(state) {
    if (!ground) return { ok: false, code: 'noGround', reason: 'no ground yet' };
    if (!state || typeof state !== 'object') return { ok: false, code: 'badLand', reason: 'not a land state' };
    data.ground.roads = normalizeRoads(Array.isArray(state.roads) ? state.roads : [], ground.width, ground.depth);
    // Rails (0.31): a land state from before rails keeps the rails there are
    if (Array.isArray(state.rails)) data.ground.rails = normalizeRails(state.rails, ground.width, ground.depth);
    ground.setHills(Array.isArray(state.hills) ? state.hills : []);
    const hills = ground.hills;
    data.ground.heights = hills.length ? { hills } : 'flat';
    const res = setTerrain(state.terrain || null);
    return { ...res, ok: true };
  }
  // Wraps a land change so it can be undone
  const landStep = fn => (...a) => {
    if (!ground || !data || stepping) return fn(...a);
    const before = landNow(), had = thingsNow();
    const res = fn(...a);
    if (okRes(res) && ground) {
      const after = landNow();
      if (JSON.stringify(after) !== JSON.stringify(before)) {
        const lost = [...had.values()].filter(t => !(t.kind === 'part' ? instances.has(t.id) : movers.has(t.id)));
        remember({ op: 'land', before, after, lost });
      }
    }
    return res;
  };
  async function landBack(s) {
    const r = api.setLand(s.before);
    if (!okRes(r)) return r;
    // things the change took away come back; parts first, so vehicles find their roads
    for (const t of [...s.lost].sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'part' ? -1 : 1))) await putBack(t);
    return { ok: true };
  }
  // A group (a row) is undone last step first and redone first step first; a step that can no longer be done is
  // skipped, and the group counts as done if any of it was.
  async function runGroup(steps, how) {
    let any = false;
    for (const st of steps) {
      let r;
      try { r = await how[st.op](st); } catch { r = false; }
      if (okRes(r)) { any = true; if (st.op === 'place' && r && typeof r.id === 'string') st.thing.id = r.id; }
    }
    return any ? { ok: true } : { ok: false, code: 'failed', reason: 'none of it could be done' };
  }
  // Undoing a remove puts the part back at its old place in the list too (0.82), so the saved file is the same as before
  async function backInPlace(t) {
    const r = await putBack(t);
    if (okRes(r) && t.kind === 'part' && Number.isInteger(t.index)) {
      const i = data.parts.findIndex(p => p.id === t.id);
      if (i >= 0 && i !== t.index) { const [e] = data.parts.splice(i, 1); data.parts.splice(Math.min(t.index, data.parts.length), 0, e); }
    }
    return r;
  }
  const UNDO = { place: s => takeAway(s.thing), remove: s => backInPlace(s.thing), edit: s => editTo(s.thing, s.before), land: landBack,
    row: s => runGroup([...s.steps].reverse(), UNDO), set: s => runGroup([...s.steps].reverse(), UNDO), group: s => runGroup([...s.steps].reverse(), UNDO) };
  const REDO = { place: s => putBack(s.thing), remove: s => takeAway(s.thing), edit: s => editTo(s.thing, s.after), land: s => api.setLand(s.after),
    row: s => runGroup(s.steps, REDO), set: s => runGroup(s.steps, REDO), group: s => runGroup(s.steps, REDO) };
  function stepOver(from, to, how) {
    const run = async () => {
      const step = from().pop();
      if (!step) return { ok: false, code: 'nothing', reason: 'nothing to undo' };
      stepping = true;
      let res;
      try { res = await how[step.op](step); } catch (e) { res = { ok: false, code: 'failed', reason: String(e && e.message || e) }; } finally { stepping = false; }
      // A step that can no longer be done is dropped rather than tried again
      if (okRes(res)) {
        if (step.op === 'place' && res && typeof res.id === 'string') step.thing.id = res.id;
        to().push(step);
      }
      historyChanged();
      return okRes(res) ? { ok: true, op: step.op, ...(step.thing ? { kind: step.thing.kind, id: step.thing.id } : {}) } : { ...(res && typeof res === 'object' ? res : {}), ok: false, op: step.op };
    };
    const p = historyBusy.then(run, run);
    historyBusy = p.catch(() => {});
    return p;
  }
  const undo = () => stepOver(() => undoStack, () => redoStack, UNDO);
  const redo = () => stepOver(() => redoStack, () => undoStack, REDO);
  const historyApi = {
    undo, redo,
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },
    // what the next undo or redo would do: 'place', 'remove', 'edit' or 'land'
    get nextUndo() { return undoStack.length ? undoStack[undoStack.length - 1].op : null; },
    get nextRedo() { return redoStack.length ? redoStack[redoStack.length - 1].op : null; },
    get size() { return { undo: undoStack.length, redo: redoStack.length }; },
    clear: forgetHistory,
    onChange(fn) { historyListeners.add(fn); return () => historyListeners.delete(fn); },
  };

  // Copy and paste (0.21): copyOf gives what it takes to make one more of a placed thing (its part, settings
  // and turn); paste places that copy, centered on a grid point, through the ordinary place call, so a pasted
  // copy is undone, logged and replayed like any other placing.
  function copyOf(target) {
    const d = describe(target);
    if (!d) return null;
    return { kind: d.kind, part: d.part, params: { ...d.params }, rotate: d.kind === 'part' ? d.rotate || 0 : 0 };
  }
  function paste(copy, g) {
    if (!copy || typeof copy.part !== 'string') return Promise.resolve({ ok: false, code: 'nothingCopied', reason: 'nothing copied yet' });
    return api.place(copy.part, g, copy.params && typeof copy.params === 'object' ? { ...copy.params } : {}, copy.kind === 'mover' ? 0 : copy.rotate || 0);
  }

  // Rows (0.22): one part again and again along a line, from a to b. Copies sit side by side along the line's
  // longer direction (gap cells between them); a spot that is taken, on a road or in the sea is skipped.
  // Vehicles and people are not placed in rows.
  const ROW_MAX = 200;
  async function rowPlan(ref, a, b, rotate = 0, gap = 0) {
    if (!ground || !a || !b) return { ok: false, code: 'noGround', reason: 'no ground yet' };
    const r = await ensurePart(ref);
    if (!r.ok) return { ok: false, code: 'badPart', reason: 'the part did not pass its checks' };
    if (r.mod.meta.kind === 'mover') return { ok: false, code: 'rowNotForMovers', reason: 'vehicles and people are not placed in rows' };
    const [fw, fd] = footprintOf(r.mod, rotate);
    const g = Math.max(0, Math.min(20, Math.round(Number(gap) || 0)));
    const dx = b.gx - a.gx, dz = b.gz - a.gz;
    const alongX = Math.abs(dx) >= Math.abs(dz);
    const len = Math.abs(alongX ? dx : dz), pitch = (alongX ? fw : fd) + g;
    const n = Math.min(ROW_MAX, Math.floor(len / pitch + 1e-9) + 1);
    const spots = [];
    for (let i = 0; i < n; i++) {
      const t = len > 0 ? (i * pitch) / len : 0;
      const c = { gx: a.gx + dx * t, gz: a.gz + dz * t };
      const at = [Math.round(c.gx - fw / 2), Math.round(c.gz - fd / 2)];
      if (spots.some(s => s.at[0] === at[0] && s.at[1] === at[1])) continue;
      spots.push({ g: c, at, fw, fd, free: cellsFree(at, fw, fd, undefined, wetFor(r.mod, rotate, at, fw, fd)) && !spots.some(s => s.free && at[0] < s.at[0] + s.fw && s.at[0] < at[0] + fw && at[1] < s.at[1] + s.fd && s.at[1] < at[1] + fd) });
    }
    return { ok: true, spots, more: Math.floor(len / pitch + 1e-9) + 1 > ROW_MAX };
  }
  async function placeRow(ref, a, b, params = {}, rotate = 0, opts = {}) {
    const plan = await rowPlan(ref, a, b, rotate, opts && opts.gap);
    if (!plan.ok) return plan;
    const ids = [];
    let skipped = 0;
    const group = [];
    const outer = gathering;
    gathering = stepping ? null : group;
    try {
      for (const s of plan.spots) {
        if (!s.free) { skipped++; continue; }
        const res = await api.place(ref, { gx: s.at[0] + s.fw / 2, gz: s.at[1] + s.fd / 2 }, { ...(params || {}) }, rotate);
        if (res && res.ok) ids.push(res.id); else skipped++;
      }
    } finally { gathering = outer; }
    if (group.length) remember({ op: 'row', steps: group });
    if (!ids.length) return { ok: false, code: 'nothingFits', reason: 'no spot along the line was free', skipped };
    return { ok: true, placed: ids.length, skipped, ids, ...(plan.more ? { cut: ROW_MAX } : {}) };
  }
  // Ghost boxes along the line, green where a copy fits and red where it is skipped
  const rowGhostMats = [new THREE.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.35, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: 0.35, depthWrite: false })];
  const rowGhosts = new THREE.Group();
  rowGhosts.visible = false;
  rowGhosts.renderOrder = 2;
  world.add(rowGhosts);
  let rowAsk = 0;
  async function showRowPreview(ref, a, b, rotate = 0, gap = 0) {
    const ask = ++rowAsk;
    const plan = a && b ? await rowPlan(ref, a, b, rotate, gap) : null;
    if (ask !== rowAsk) return plan;
    preview.visible = false;
    if (!plan || !plan.ok) { rowGhosts.visible = false; return plan; }
    while (rowGhosts.children.length < plan.spots.length) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rowGhostMats[0]); m.renderOrder = 2; rowGhosts.add(m); }
    rowGhosts.children.forEach((m, i) => {
      const s = plan.spots[i];
      m.visible = !!s;
      if (!s) return;
      m.material = rowGhostMats[s.free ? 0 : 1];
      m.scale.set(s.fw, 1, s.fd);
      m.position.copy(ground.gridToWorld(s.at[0] + s.fw / 2, s.at[1] + s.fd / 2)).setY(ground.topHeight(s.at, s.fw, s.fd) + 0.03);
    });
    rowGhosts.visible = true;
    return plan;
  }
  function hideRowPreview() { rowAsk++; rowGhosts.visible = false; }

  // Architecture sets (0.33, set.js): a set file names parts and roads laid out together. It goes down only on empty
  // land (no parts, roads, rails or water under it), so nothing already there is moved or taken away, and the whole
  // set is one undo step. Its parts and roads are placed and logged one by one, so a saved scene needs no set file.
  const sets = new Map();
  function setUrl(name) { return new URL(`sets/${name}/set.json`, document.baseURI).href; }
  async function loadSet(which) {
    if (which && typeof which === 'object') {
      try { return { ok: true, set: normalizeSet(which) }; } catch (e) { return { ok: false, code: 'badSet', reason: String(e.message || e) }; }
    }
    if (typeof which !== 'string' || !/^[a-z0-9-]{1,32}$/.test(which)) return { ok: false, code: 'badSet', reason: 'a set name is lowercase letters, digits and -' };
    if (!sets.has(which)) {
      sets.set(which, (async () => {
        try {
          const res = await fetch(setUrl(which));
          if (!res.ok) return { ok: false, code: 'noSet', reason: `no set called ${which}` };
          return { ok: true, set: normalizeSet(await res.json()) };
        } catch (e) { return { ok: false, code: 'badSet', reason: String(e.message || e) }; }
      })());
    }
    const r = await sets.get(which);
    if (!r.ok) sets.delete(which);
    return r;
  }
  async function setPlan(which, g, rotate = 0) {
    if (!ground || !g) return { ok: false, code: 'noGround', reason: 'no ground yet' };
    const got = await loadSet(which);
    if (!got.ok) return got;
    const set = got.set;
    const turn = ((Math.round((Number(rotate) || 0) / 90) % 4) + 4) % 4 * 90;
    const [W, D] = setSize(set, turn);
    const at = [Math.round(g.gx - W / 2), Math.round(g.gz - D / 2)];
    const items = [], taken = new Set();
    const claim = (x, z) => { const k = `${x},${z}`; if (taken.has(k) || x < at[0] || z < at[1] || x >= at[0] + W || z >= at[1] + D) return false; taken.add(k); return true; };
    for (const it of set.items) {
      const r = await ensurePart(it.ref);
      if (!r.ok) return { ok: false, code: 'badPart', reason: `${it.ref} did not pass its checks`, ref: it.ref };
      if (r.mod.meta.kind === 'mover') return { ok: false, code: 'setHasMover', reason: 'a set holds standing parts and roads, not vehicles or people', ref: it.ref };
      const [lw, ld] = footprintOf(r.mod, it.rotate);
      const [cx, cz] = setPoint(set, turn, at, it.at[0] + lw / 2, it.at[1] + ld / 2);
      const rot = (it.rotate + turn) % 360;
      const [fw, fd] = footprintOf(r.mod, rot);
      const pa = [Math.round(cx - fw / 2), Math.round(cz - fd / 2)];
      for (let x = pa[0]; x < pa[0] + fw; x++) for (let z = pa[1]; z < pa[1] + fd; z++) {
        if (!claim(x, z)) return { ok: false, code: 'badSet', reason: `${it.ref} goes outside the set or over another part`, ref: it.ref };
      }
      items.push({ ref: it.ref, g: { gx: pa[0] + fw / 2, gz: pa[1] + fd / 2 }, at: pa, fw, fd, rotate: rot, params: it.params });
    }
    const roads = set.roads.map(rd => ({ a: (([gx, gz]) => ({ gx, gz }))(setPoint(set, turn, at, rd.from[0], rd.from[1])), b: (([gx, gz]) => ({ gx, gz }))(setPoint(set, turn, at, rd.to[0], rd.to[1])), width: rd.width }));
    for (const rd of roads) {
      const [r] = normalizeRoads([{ from: [rd.a.gx, rd.a.gz], to: [rd.b.gx, rd.b.gz], width: rd.width }], Math.max(ground.width, at[0] + W), Math.max(ground.depth, at[1] + D));
      if (!r) return { ok: false, code: 'badSet', reason: 'a road of the set cannot be made' };
      for (const [x, z] of roadCells({ ...r, axis: roadAxis(r) }, Math.max(ground.width, at[0] + W), Math.max(ground.depth, at[1] + D))) {
        if (items.some(p => x >= p.at[0] && x < p.at[0] + p.fw && z >= p.at[1] && z < p.at[1] + p.fd)) return { ok: false, code: 'badSet', reason: 'a road of the set runs under one of its parts' };
      }
    }
    const inside = at[0] >= 0 && at[1] >= 0 && at[0] + W <= ground.width && at[1] + D <= ground.depth;
    const free = inside && cellsFree(at, W, D);
    let why = null;
    if (!inside) why = { code: 'setOffGround', reason: 'the set does not fit on the ground here' };
    else if (!free) {
      const w = whyNot(at, W, D, null);
      why = w.code === 'occupied' ? { code: 'setNotEmpty', reason: 'a set goes on empty land: something is already there' } : w;
    }
    return { ok: true, set, name: set.name, rotate: turn, at, size: [W, D], items, roads, free, ...(why ? { why } : {}) };
  }
  async function placeSet(which, g, rotate = 0) {
    const plan = await setPlan(which, g, rotate);
    if (!plan.ok) return plan;
    if (!plan.free) return { ok: false, ...plan.why };
    const ids = [];
    let roadsMade = 0, missed = 0;
    const group = [];
    const outer = gathering;
    gathering = stepping ? null : group;
    try {
      // roads first, so the parts beside them see the road when they are built
      for (const rd of plan.roads) { const r = api.addRoad(rd.a, rd.b, rd.width); if (r && r.ok) roadsMade++; else missed++; }
      for (const it of plan.items) {
        const res = await api.place(it.ref, it.g, { ...it.params }, it.rotate);
        if (res && res.ok) ids.push(res.id); else missed++;
      }
    } finally { gathering = outer; }
    if (group.length) remember({ op: 'set', steps: group });
    if (!ids.length && !roadsMade) return { ok: false, code: 'nothingFits', reason: 'none of the set could be placed' };
    return { ok: true, name: plan.name, placed: ids.length, roads: roadsMade, missed, ids, at: plan.at, size: plan.size, rotate: plan.rotate };
  }
  // A ghost box over the set's ground, green where it fits and red where it does not
  let setAsk = 0;
  async function showSetPreview(which, g, rotate = 0) {
    const ask = ++setAsk;
    const plan = g ? await setPlan(which, g, rotate) : null;
    if (ask !== setAsk) return plan;
    preview.visible = false;
    if (!plan || !plan.ok) { rowGhosts.visible = false; return plan; }
    const marks = [{ at: plan.at, fw: plan.size[0], fd: plan.size[1], ok: plan.free }];
    while (rowGhosts.children.length < marks.length) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rowGhostMats[0]); m.renderOrder = 2; rowGhosts.add(m); }
    rowGhosts.children.forEach((m, i) => {
      const s = marks[i];
      m.visible = !!s;
      if (!s) return;
      const cx = Math.min(Math.max(s.at[0], 0), ground.width - 1), cz = Math.min(Math.max(s.at[1], 0), ground.depth - 1);
      m.material = rowGhostMats[s.ok ? 0 : 1];
      m.scale.set(s.fw, 1, s.fd);
      m.position.copy(ground.gridToWorld(s.at[0] + s.fw / 2, s.at[1] + s.fd / 2)).setY(ground.topHeight([cx, cz], Math.min(s.fw, ground.width - cx), Math.min(s.fd, ground.depth - cz)) + 0.03);
    });
    rowGhosts.visible = true;
    return plan;
  }
  function hideSetPreview() { setAsk++; rowGhosts.visible = false; }

  const api = {
    async place(ref, g, params = {}, rotate = 0, id) {
      const res = await place(ref, g, params, rotate, id);
      if (res && res.ok) {
        rec('place', { ref, at: G(g), params, rotate, id: res.id });
        const kind = instances.has(res.id) ? 'part' : 'mover';
        const thing = snapshotOf({ kind, id: res.id });
        if (thing) { if (kind === 'mover') thing.g = { gx: g.gx, gz: g.gz }; remember({ op: 'place', thing }); }
      }
      return res;
    },
    remove(target) {
      const thing = snapshotOf(target);
      if (thing && thing.kind === 'part') thing.index = data.parts.findIndex(p => p.id === thing.id);
      const res = removeThing(target);
      if (okRes(res)) { rec('remove', { kind: target.kind, id: target.id }); if (thing) remember({ op: 'remove', thing }); }
      return res;
    },
    async edit(target, change = {}) {
      const before = snapshotOf(target);
      const res = await editThing(target, change);
      if (res && res.ok && !res.same) {
        const after = snapshotOf(target);
        if (before && after) remember({ op: 'edit', thing: { kind: before.kind, id: before.id }, before, after });
        const c = change || {};
        rec('edit', { kind: target.kind, id: target.id, ...(c.params ? { params: c.params } : {}), ...(c.params && c.exact ? { exact: true } : {}), ...(c.rotate !== undefined && c.rotate !== null ? { rotate: c.rotate } : {}), ...(res.moved ? { at: res.at } : {}) });
      }
      return res;
    },
    addRoad: logged('road', landStep(addRoad), ([a, b, width = 2, o]) => ({ a: G(a), b: G(b), width, ...(o && typeof o.tunnel === 'boolean' ? { tunnel: o.tunnel } : {}) })),
    removeRoadAt: logged('cutRoad', landStep(removeRoadAt), ([g, mode = 'cell']) => ({ g: G(g), mode })),
    addRail: logged('rail', landStep(addRail), ([a, b]) => ({ a: G(a), b: G(b) })),
    addDoubleRail: logged('rail2', landStep(addDoubleRail), ([a, b]) => ({ a: G(a), b: G(b) })),
    removeRailAt: logged('cutRail', landStep(removeRailAt), ([g, mode = 'cell']) => ({ g: G(g), mode })),
    shapeHill: logged('hill', landStep(shapeHill), ([g, dir]) => ({ g: G(g), dir })),
    flatten: logged('flatten', landStep(() => { if (ground) setHills([]); }), () => ({})),
    setTerrain: logged('terrain', landStep(setTerrain), ([spec]) => ({ spec })),
    addMountain: logged('mountain', landStep(addMountain), ([g, opts = {}]) => ({ g: G(g), opts })),
    removeMountainAt: logged('unmountain', landStep(removeMountainAt), ([g]) => ({ g: G(g) })),
    clearMountains: logged('clearMountains', landStep(clearMountains), () => ({})),
    setSea: logged('sea', landStep(setSea), ([sea]) => ({ sea })),
    setLand: logged('land', landStep(setLand), ([state]) => ({ state: state ? JSON.parse(JSON.stringify(state)) : null })),
    paintWater: logged('water', landStep(paintWater), ([g, on = true, brush = 1]) => ({ g: G(g), on, brush })),
    setSeason: logged('season', name => { if (season) { season.set(name); changed(); } }, ([name]) => ({ name })),
    setWeather: logged('weather', type => { weather.set(type); changed(); }, ([type]) => ({ type })),
    setWeatherIntensity: logged('weatherPower', v => { weather.setIntensity(v); sky.setWeather(weather.type, weather.intensity); changed(); }, ([v]) => ({ v })),
  };
  const REPLAY_OPS = {
    place: a => api.place(a.ref, P(a.at), a.params || {}, a.rotate || 0, a.id),
    remove: a => api.remove(a),
    edit: a => api.edit({ kind: a.kind, id: a.id }, { params: a.params, rotate: a.rotate, at: a.at, ...(a.exact ? { exact: true } : {}) }),
    road: a => api.addRoad(P(a.a), P(a.b), a.width, typeof a.tunnel === 'boolean' ? { tunnel: a.tunnel } : {}),
    cutRoad: a => api.removeRoadAt(P(a.g), a.mode),
    rail: a => api.addRail(P(a.a), P(a.b)),
    rail2: a => api.addDoubleRail(P(a.a), P(a.b)),
    cutRail: a => api.removeRailAt(P(a.g), a.mode),
    hill: a => api.shapeHill(P(a.g), a.dir),
    flatten: () => api.flatten(),
    terrain: a => api.setTerrain(a.spec),
    mountain: a => api.addMountain(P(a.g), a.opts || {}),
    unmountain: a => api.removeMountainAt(P(a.g)),
    clearMountains: () => api.clearMountains(),
    sea: a => api.setSea(a.sea || {}),
    water: a => api.paintWater(P(a.g), a.on, a.brush),
    land: a => api.setLand(a.state),
    season: a => api.setSeason(a.name),
    weather: a => api.setWeather(a.type),
    weatherPower: a => api.setWeatherIntensity(a.v),
    time: a => clockApi.set(a.t),
    day: a => clockApi.setDay(a.d),
    play: a => clockApi.play(a.on),
    speed: a => clockApi.setSpeed(a.v),
  };
  // Plays a replay file: loads its scene, then applies each edit at the step it was made, without waiting
  // for the screen. Afterwards the world keeps running live from where the replay ended.
  // replaySession(log) does the same a piece at a time (the video recorder uses it for timelapses).
  async function replaySession(log) {
    if (!isReplay(log)) return { ok: false, code: 'notReplay', reason: 'not a replay file' };
    holding++;
    let loaded;
    try { loaded = await loadSceneNow(log.base); } finally { holding--; }
    const evs = log.events
      .filter(e => e && REPLAY_OPS[e.op] && Number.isInteger(e.step) && e.step >= 0 && e.step <= MAX_RUN)
      .sort((a, b) => a.step - b.step);
    const refs = [...new Set(evs.filter(e => e.op === 'place' && e.args && typeof e.args.ref === 'string').map(e => e.args.ref))];
    holding++;
    try { await Promise.all(refs.map(ensurePart)); } finally { holding--; }
    let k = 0, failed = 0;
    const steps = Number.isInteger(log.steps) ? Math.min(MAX_RUN, log.steps) : evs.length ? evs[evs.length - 1].step : 0;
    return {
      ok: true, loaded, steps, total: evs.length, lastStep: evs.length ? evs[evs.length - 1].step : 0, ignored: log.events.length - evs.length,
      get applied() { return k - failed; }, get failed() { return failed; }, get waiting() { return evs.length - k; },
      // Runs the world to step n (never back), applying each edit at its own step on the way
      async advanceTo(n, run = runSteps) {
        const stop = Math.max(0, Math.min(MAX_RUN, Math.floor(n)));
        while (k < evs.length && evs[k].step <= stop) {
          const e = evs[k++];
          if (e.step > stepper.count) run(e.step - stepper.count);
          const r = await REPLAY_OPS[e.op](e.args || {});
          if (!okRes(r)) failed++;
        }
        if (stop > stepper.count) run(stop - stepper.count);
      },
    };
  }
  async function replay(log, opts = {}) {
    if (!isReplay(log)) return { ok: false, code: 'notReplay', reason: 'not a replay file' };
    holding++;
    try {
      const ses = await replaySession(log);
      const upTo = Number.isInteger(opts.toStep) ? Math.max(0, Math.min(MAX_RUN, opts.toStep)) : Math.max(ses.steps, ses.lastStep);
      await ses.advanceTo(upTo);
      return { ok: true, applied: ses.applied, failed: ses.failed, ignored: ses.ignored, waiting: ses.waiting, skipped: ses.loaded.skipped, steps: stepper.count };
    } finally { holding--; }
  }

  // Camera in grid cells (pos and look are [x, y, z]), for share links and video scripts
  const toWorldV = (a, v) => v.set(a[0] - ground.width / 2, a[1], a[2] - ground.depth / 2);
  function view() {
    if (!ground) return null;
    const c = camera.position, t = controls.target, w2 = ground.width / 2, d2 = ground.depth / 2;
    const r = x => Math.round(x * 1000) / 1000;
    return { pos: [r(c.x + w2), r(c.y), r(c.z + d2)], look: [r(t.x + w2), r(t.y), r(t.z + d2)], fov: camera.fov };
  }
  function setView(v) {
    if (!ground || !v || !Array.isArray(v.pos) || !Array.isArray(v.look)) return false;
    toWorldV(v.pos, camera.position);
    toWorldV(v.look, controls.target);
    if (Number.isFinite(v.fov)) camera.fov = Math.max(15, Math.min(90, v.fov));
    camera.updateProjectionMatrix();
    controls.update();
    return true;
  }
  // Where a mover, a person or a part is now, in cells: { x, y, z, heading, visible }
  function track(id) {
    if (!ground) return null;
    const mv = movers.get(id);
    if (mv) {
      const p = (mv.holder || mv.obj).position;
      const pose = poseOf(mv);
      return { x: p.x + ground.width / 2, y: p.y, z: p.z + ground.depth / 2, heading: pose.heading || 0, visible: mv.travel === 'foot' ? !!mv.m.visible : true };
    }
    const inst = instances.get(id);
    if (inst) {
      const x = inst.entry.at[0] + inst.fw / 2, z = inst.entry.at[1] + inst.fd / 2;
      return { x, y: ground.heightAt(x, z), z, heading: ((inst.entry.rotate || 0) * Math.PI) / 180, visible: true };
    }
    return null;
  }

  // Video: the recorder takes over the screen, runs the world itself one frame at a time and reads each picture.
  // While it records, the screen's own loop neither moves the world nor draws.
  function beginCapture({ width = 1280, height = 720 } = {}) {
    if (capturing) throw new Error('already recording');
    if (!ground || !clock) throw new Error('no scene');
    const w = Math.max(16, Math.min(4096, width | 0)), h = Math.max(16, Math.min(4096, height | 0));
    const keep = {
      ratio: renderer.getPixelRatio ? renderer.getPixelRatio() : 1,
      pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov, target: controls.target.clone(), enabled: controls.enabled,
      trim: trimOn,
    };
    holding++;
    capturing = { elapsed: 0, far: 0 };
    // 0.55: a video draws every part in full. What the screen leaves out or draws rough was worked out for the
    // screen's own view, which the video camera leaves at once, so parts went missing or switched shape between
    // frames (the video looked broken and jumpy).
    if (trimOn) setTrim(false);
    controls.enabled = false;
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const raw = new Uint8Array(w * h * 4), out = new Uint8Array(w * h * 4), row = w * 4;
    const look = new THREE.Vector3();
    let ended = false;
    return {
      width: w, height: h,
      world: {
        w: ground.width, d: ground.depth,
        heightAt: (x, z) => ground.heightAt(x, z),
        track,
        movers: [...movers.values()].map(mv => ({ id: mv.entry.id, travel: mv.travel })),
      },
      // Runs the world to an absolute step count (never back)
      runTo(n) { const k = Math.max(0, Math.min(MAX_RUN, Math.floor(n) - stepper.count)); if (k) stepper.run(k, simStep); },
      runSteps: n => { const k = Math.max(0, Math.min(MAX_RUN, Math.floor(n))); if (k) stepper.run(k, simStep); return k; },
      // Draws one frame from cam ({ pos, look, fov } in cells); returns the RGBA pixels top row first, or null without WebGL
      draw(cam, dt, alpha = 1) {
        capturing.elapsed += dt;
        sky.update(clock.time, dt);
        ground.update(dt);
        weather.update(dt, capturing.elapsed);
        drawMovers(alpha, dt);
        refreshDetails();
        if (cam) {
          toWorldV(cam.pos, camera.position);
          camera.fov = cam.fov || 35;
          camera.updateProjectionMatrix();
          camera.lookAt(toWorldV(cam.look, look));
          // The shadow square only grows during a video (0.55), so shadows do not jump each time it would shrink
          capturing.far = Math.max(capturing.far, camera.position.distanceTo(look));
          sky.setShadowFocus(look.x, look.z, capturing.far);
        }
        batcher.sync();
        renderer.shadowMap.needsUpdate = true; // every video frame gets fresh shadows
        renderer.render(scene, camera);
        const gl = renderer.getContext ? renderer.getContext() : null;
        if (!gl) return null;
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
        for (let y = 0; y < h; y++) out.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
        return out;
      },
      end() {
        if (ended) return;
        ended = true;
        renderer.setPixelRatio(keep.ratio);
        camera.position.copy(keep.pos); camera.quaternion.copy(keep.quat); camera.fov = keep.fov;
        controls.target.copy(keep.target); controls.enabled = keep.enabled;
        capturing = null;
        holding--;
        if (keep.trim) setTrim(true);
        resize();
        controls.update();
      },
    };
  }

  return wakeOnCalls(wake, {
    THREE, renderer, scene, camera, controls, bus, version: VERSION,
    // Resting when nothing moves (0.41): setIdle(false) draws every frame; redraw() asks for the next picture
    setIdle(on) { idle.set(on); return idle.on; }, get idle() { return idle.stats(); }, redraw() { idle.poke(); },
    get clock() { return clock ? clockApi : null; },
    get season() { return season ? season.current : 'summer'; },
    get weather() { return weather.toJSON(); },
    setSeason: api.setSeason, setWeather: api.setWeather, setWeatherIntensity: api.setWeatherIntensity,
    // See inside (0.85): lifts the roofs of parts that listen to 'inside' and shows the people in their rooms.
    // Only the picture changes, so it is not part of a replay or a scene file.
    setInside(on) { bus.emit('inside', !!on); shadowDirty = true; idle.poke(); return !!on; },
    // Festivals (0.87): open one now, until 22:00 today (only where a bandstand or other festival place stands)
    startFestival() {
      if (!clock || !festivalPlaceCount()) return null;
      festivalUntil = { day: clock.day, hour: 22 };
      if (clock.time >= 22) festivalUntil = null;
      idle.poke();
      return festivalUntil ? { ...festivalUntil } : null;
    },
    stopFestival() { festivalUntil = null; idle.poke(); return true; },
    festivalState() {
      const sn = peopleWorld ? socialNow(personList().map(mv => mv.m), socialCtx()) : { festival: [], parties: [], visits: [] };
      return { on: festivalOn(), places: festivalPlaceCount(), opened: festivalUntil ? { ...festivalUntil } : null, people: sn.festival };
    },
    // Friends made on the way, birthday parties and visits (0.87)
    socialState() {
      const sn = peopleWorld ? socialNow(personList().map(mv => mv.m), socialCtx()) : { festival: [], parties: [], visits: [] };
      return { made: [...social.made].sort(), log: social.log.map(e => ({ ...e })), passes: social.passes.size, parties: sn.parties, visits: sn.visits };
    },
    // One person, for the person card (0.87): who they are, who they know and their day
    personInfo(id) {
      const mv = movers.get(id);
      if (!mv || mv.travel !== 'foot' || !ground) return null;
      const p = mv.m, c = peopleCtx(0);
      const partOf = pid => { const i = pid && instances.get(pid); return i ? { id: pid, part: i.entry.part } : null; };
      const rel = relationsOf(p, c);
      const day = clock ? clock.day : 0, b = birthdayOf(p);
      return {
        id, part: mv.entry.part, child: !!p.child, job: p.job || null,
        home: partOf(p.home), work: partOf(p.lastWork), visiting: p.state === 'inside' && p.goal && p.goal.act === 'home' && p.goal.place !== p.home ? partOf(p.goal.place) : null,
        state: p.state, act: p.goal ? p.goal.act : null, place: p.goal ? partOf(p.goal.place) : null, visible: !!p.visible,
        family: rel.family, workmates: rel.work, friends: rel.friends,
        birthday: { day: b, inDays: ((b - (day % YEAR_DAYS)) + YEAR_DAYS) % YEAR_DAYS, every: YEAR_DAYS },
        today: dayOf(p, c), weekend: !!c.weekend,
        // On a bus line (0.88)
        busLine: p.state === 'ride' && p.rideMode === 'bus' && movers.get(p.bus) ? movers.get(p.bus).m.line || null : null,
      };
    },
    // Turn the view to a cell (0.88): the same angle and distance, moved so the cell is in the middle
    lookAtCell(gx, gz) {
      if (!ground) return false;
      const v = view(), w = ground.gridToWorld(gx, gz), y = ground.heightAt(gx, gz);
      const dx = w.x - v.look[0], dy = y - v.look[1], dz = w.z - v.look[2];
      setView({ pos: [v.pos[0] + dx, v.pos[1] + dy, v.pos[2] + dz], look: [w.x, y, w.z], fov: v.fov });
      return true;
    },
    // The person under a screen point, or the nearest one within a cell of where it meets the ground (0.87)
    personAt(clientX, clientY) {
      const mid = pickMover(clientX, clientY);
      if (mid && movers.get(mid) && movers.get(mid).travel === 'foot') return mid;
      const g = pick(clientX, clientY);
      if (!g) return null;
      let best = null, bd = 0.9;
      for (const mv of personList()) {
        if (!mv.m.visible) continue;
        const d = Math.hypot(mv.m.x - g.gx, mv.m.z - g.gz);
        if (d < bd) { bd = d; best = mv.entry.id; }
      }
      return best;
    },
    get inside() { return !!bus.state.inside; },
    shapeHill: api.shapeHill, setTerrain: api.setTerrain, addMountain: api.addMountain, removeMountainAt: api.removeMountainAt,
    clearMountains: api.clearMountains, setSea: api.setSea, paintWater: api.paintWater, flatten: api.flatten, setLand: api.setLand,
    get terrain() { return data ? data.ground.terrain : null; },
    get ground() { return ground; },
    get count() { return instances.size; },
    get moverCount() { return countOf('road'); },
    get peopleCount() { return countOf('foot'); },
    // People: where each is, what they are doing, what they hold, their home and (when riding) their bus
    peopleState() {
      return personList().map(mv => { const p = mv.m; return { id: p.id, part: mv.entry.part, child: !!p.child, job: p.job || null, home: p.home, state: p.state, action: p.action, carry: p.carry, umbrella: !!p.umbrella, visible: p.visible, x: p.x, z: p.z, bus: p.bus, goal: p.goal ? { ...p.goal } : null, trips: p.trips, lunch: !!p.lunch, talk: p.state === 'talk' && p.talk ? p.talk.with : null, with: p.with || null, wave: p.waveT > 0, talks: p.talks || 0, meets: p.meets || 0, line: p.goal && p.goal.act === 'queue' ? p.goal.i : null, office: p.office || 0, patrols: p.patrols || 0, changes: p.changes || 0, lost: p.lost || 0, broughtHome: p.broughtHome || 0, chat: p.nb || null, talking: !!(p.talkNow || p.serveT > 0), lines: p.lines || 0, inLine: p.inLine || 0, gaveUp: p.gaveUp || 0, bought: p.bought || 0, chats: p.chats || 0, crosswalks: p.crosswalks || 0, midRoad: p.midRoad || 0, bridges: p.bridges || 0, trackCrossings: p.trackCrossings || 0, onTrack: p.onTrack || 0, platforms: p.platforms || 0, lightWaits: p.lightWaits || 0, waitingLight: p.lightWait > 0, riding: p.state === 'ride' ? (p.rideMode || 'bus') : null, rides: { ...(p.rides || {}) }, rodeThere: p.rodeThere || 0, hurry: p.state === 'walk' && !!p.hurry, replans: p.replans || 0, rainedOff: p.rainedOff || 0, sick: p.state === 'sick', care: p.state === 'inside' && !!p.care, ill: p.ill || 0, cared: p.cared || 0, recovered: p.recovered || 0, evacuated: p.evacuated || 0, away: p.away || null, kerb: p.state === 'walk' && !!p.kerb, day: dayOf(p, { day: clock ? clock.day : 0, weekend: clock ? clock.weekend : false, season: season ? season.current : 'summer' }) }; });
    },
    // Buses and their riders
    // Riding (0.74): who is on each train, ferry and plane, and how often a ferry has called at a pier
    ridersState() { return [...movers.values()].filter(mv => mv.m.riders && (mv.travel !== 'road' || isBus(mv.mod.meta))).map(mv => ({ id: mv.entry.id, travel: mv.travel, riders: [...mv.m.riders], calls: mv.m.calls || 0, callAt: mv.m.callAt || null })); },
    // Small events (0.76): what each delivery vehicle is doing, and how many deliveries each shop has had
    deliveriesState() { return [...movers.values()].filter(mv => mv.travel === 'road' && isDelivery(mv.mod.meta)).map(mv => ({ id: mv.entry.id, part: mv.entry.part, to: mv.m.dropTo || null, at: mv.m.dropT > 0 ? mv.m.lastDrop : null, drops: mv.m.drops || 0 })); },
    // Fires and the ambulance (0.76)
    eventsState() {
      return {
        fires: [...events.fires.values()].map(f => ({ place: f.place, burning: !f.out, out: f.out, putOut: !!f.putOut, crew: f.crew, spray: Math.round(f.spray * 10) / 10 })),
        ill: [...events.ill.values()].map(s => ({ person: s.person, crew: s.crew })),
        counts: { ...events.counts },
      };
    },
    crewsState() { return [...movers.values()].filter(mv => mv.travel === 'road' && isEmergency(mv.mod.meta)).map(mv => ({ id: mv.entry.id, part: mv.entry.part, kind: mv.mod.meta.emergency, call: mv.m.call ? { kind: mv.m.call.kind, id: mv.m.call.id, phase: mv.m.call.phase } : null, lights: !!mv.obj.userData.call, riders: [...(mv.m.riders || [])], calls: mv.m.calls || 0 })); },
    // Start a fire at a house (its id, or one picked for you), or have someone out walking taken ill; returns the id or null
    startFire(id = null) { if (!ground || !data || !hasCrew('fire')) return null; const c = peopleCtx(0); return startFire(events, c, net ? net.edges : [], id, hashString(`${data.seed}|fire-now|${events.counts.fires}`)); },
    takeIll(id = null) { if (!ground || !data || !hasCrew('medical')) return null; const c = peopleCtx(0); return takeIll(events, c, net ? net.edges : [], id, hashString(`${data.seed}|ill-now|${events.counts.ill}`)); },
    // More happenings (0.88)
    // Bus lines (0.88): each line's stops in order, the hub, and its buses
    busLines() {
      if (!ground || !data) return [];
      const buses = [...movers.values()].filter(mv => mv.travel === 'road' && isBus(mv.mod.meta)).map(mv => mv.entry.id).sort();
      return busLines(peopleCtx(0), buses).map(l => ({ id: l.id, hub: l.hub, stops: [...l.stops], buses: [...l.buses] }));
    },
    // Who goes where (0.88): lines over the board from homes to work, school and shops, and the bus lines
    setRoutes(on) { routesOn = !!on; if (!routesOn) routeLook.clear(); showRoutes(); bus.emit('routes', routesOn); return routesOn; },
    get routes() { return routesOn; },
    focusRoutes(id = null) { routeFocus = id || null; if (routesOn) showRoutes(); return routeFocus; },
    routesState() { const d = routeData(); return { on: routesOn, focus: routeFocus, arcs: d.arcs.map(a => ({ kind: a.kind, who: a.who, from: a.from, to: a.to, own: a.own })), loops: d.loops.length, people: d.people, drawn: routeLook.count() }; },
    // Still pieces drawn by area (0.89): on by default on grounds that are not big
    setAreas(on) { areasWanted = !!on; areas.setOn(areasOn()); shadowDirty = true; idle.poke(); return areasWanted; },
    areasState() { syncAreas(); return { on: areasOn(), squares: areas.squares(), meshes: areas.count(), pieces: areas.pieces() }; },
    // News (0.88): the last 30 things that happened, newest last
    notices() { return notices.map(n => ({ ...n })); },
    marchState() { return { on: march.on, leader: march.leader, files: [...march.files], marched: [...march.marched], legs: march.legs, done: march.done }; },
    happeningsState() {
      const crews = [...movers.values()].filter(mv => HAPPENING_KIND(mv.mod.meta)).map(mv => ({ id: mv.entry.id, part: mv.entry.part, kind: HAPPENING_KIND(mv.mod.meta), call: mv.m.call ? { kind: mv.m.call.kind, id: mv.m.call.id, phase: mv.m.call.phase } : null, lights: !!mv.obj.userData.call, unloading: !!mv.m.unloading, riders: [...(mv.m.riders || [])], calls: mv.m.calls || 0, moves: mv.m.moves || 0, fuelFor: mv.m.fuelFor || null }));
      const broken = [...movers.values()].filter(mv => mv.m.broken || mv.m.towedBy).map(mv => ({ id: mv.entry.id, towedBy: mv.m.towedBy || null, mended: mv.m.mended || 0 }));
      return { lost: [...happenings.lost.values()].map(x => ({ ...x })), broken, crews, counts: { ...happenings.counts } };
    },
    loseChild(id = null) { if (!ground || !data || !hasHappening('police')) return null; const c = peopleCtx(0); return loseChild(happenings, c, net ? net.edges : [], id, hashString(`${data.seed}|lost-now|${happenings.counts.lost}`)); },
    breakDown(id = null) {
      if (!ground || !data || !hasHappening('tow')) return null;
      const c = peopleCtx(0);
      const buses = [...movers.values()].filter(mv => mv.travel === 'road' && isBus(mv.mod.meta)).map(mv => { const p = poseOf(mv); return { id: mv.entry.id, m: mv.m, x: p.x, z: p.z }; });
      return breakDown(happenings, buses, c, id, hashString(`${data.seed}|break-now|${happenings.counts.breakdowns}`));
    },
    shopDeliveries() { if (!ground || !data) return {}; return Object.fromEntries([...ensurePeopleWorld().places.values()].filter(pl => pl.spots.shop).map(pl => [pl.id, pl.deliveries || 0])); },
    busState() { return [...movers.values()].filter(mv => mv.travel === 'road' && isBus(mv.mod.meta)).map(mv => ({ id: mv.entry.id, riders: [...(mv.m.riders || [])], stop: mv.m.busStop || null, dwell: mv.m.dwell > 0, line: mv.m.line || null, next: mv.m.lineAt || 0 })); },
    // Places people can go: part id, what can be done there and how many are using it
    // What a cell is to a person on foot (0.73): 'ground', 'pave', 'crosswalk', 'road', 'box', 'rail', 'trackCrossing', 'footway', 'platform', 'gate' or 'none'
    walkAt(x, z) { if (!ground || !data) return null; const pw = ensurePeopleWorld(); const k = Math.floor(z) * ground.width + Math.floor(x); return x < 0 || z < 0 || x >= ground.width || z >= ground.depth ? null : { kind: WALK_KIND[pw.walk.kind[k]], cost: pw.walk.cost[k], cross: pw.walk.cross[k] }; },
    placesState() { if (!ground || !data) return []; return [...ensurePeopleWorld().places.values()].map(pl => ({ id: pl.id, does: [...pl.does], jobs: [...pl.jobs], spots: Object.fromEntries(Object.entries(pl.spots).map(([a, l]) => [a, l.map(sp => ({ x: sp.x, z: sp.z, access: [...sp.access] }))])), using: Object.fromEntries(Object.entries(pl.users).map(([a, us]) => [a, us.reduce((n, u) => n + (Array.isArray(u) ? u.length : u ? 1 : 0), 0)])), board: pl.board || null, landing: pl.landing ? [...pl.landing] : null })); },
    walkable(x, z) { return ground ? ensurePeopleWorld().walk.at(Math.floor(x), Math.floor(z)) : 0; },
    get roads() { return data ? data.ground.roads.map(r => ({ ...r })) : []; },
    // Rails (0.31): the rail lines, the level crossings (closed: a train near) and the trains on them
    get rails() { return data ? (data.ground.rails || []).map(r => ({ from: [...r.from], to: [...r.to] })) : []; },
    get railNetwork() { return railNet; },
    signalsState() { return signals.map((sg, i) => ({ x: sg.x, z: sg.z, green: !!signalsNow[i] })); },
    get bridges() { return bridges.map(b => ({ ...b })); },
    trackHeightAt(x, z) { return trackY(x, z); },
    // Road bridges and tunnels (0.59): the spans, the road surface at a point, and whether a point is inside a tunnel
    get roadSpans() { return spans.map(sp => ({ ...sp })); },
    roadHeightAt(x, z) { return roadY(x, z); },
    inTunnelAt(x, z) { return inTunnel(spans, x, z, 0.45); },
    get roadStructures() { return roadStructures.group; },
    // Round road ends (0.59): where each one is, and the mesh that draws them
    get roadEnds() { return roadCaps.list.map(c => ({ axis: c.ax, end: c.P, across: c.c, width: c.w, dir: c.u })); },
    get roadEndMesh() { return roadDecor ? roadDecor.getObjectByName('road-ends') || null : null; },
    groundKindAt(x, z) { return ground ? ground.kindAt(x, z) : null; },
    crossingsState() { return crossings.map(c => ({ x: c.x, z: c.z, railAxis: c.railAxis, closed: closedNow.has(c) })); },
    trainsState() { return [...movers.values()].filter(mv => mv.travel === 'rail').map(mv => ({ id: mv.entry.id, part: mv.entry.part, v: mv.m.v, len: mv.m.len, cars: mv.cars.lengths.length, head: trainHead(mv.m), stopped: mv.m.dwell > 0, stops: mv.m.stopsMade || 0, reversed: !!mv.m.flip, cars3: (mv.c1 || []).map(c => ({ x: c.x, z: c.z, heading: c.heading })) })); },
    get stationStops() { return stopsNow().map(s => ({ ...s })); },
    get network() { return net; },
    get traffic() { return traffic ? traffic.state : null; },
    moversState() { return [...movers.values()].filter(mv => mv.travel !== 'foot').map(mv => ({ id: mv.entry.id, part: mv.entry.part, travel: mv.travel, edge: mv.m.edge ? mv.m.edge.id : null, t: mv.m.t, v: mv.m.v, a: mv.m.a || 0, pos: poseOf(mv), ...(mv.travel === 'air' && mv.m.lands ? { phase: planeState(mv.m) } : {}), ...(mv.m.convoy ? { following: !!mv.m.following } : {}), ...(mv.travel === 'road' && mv.holder && !mv.holder.visible ? { hidden: true } : {}) })); },
    get waterGrid() { return wgrid; },
    stepTraffic(dt) { if (traffic) traffic.tick(dt); moveAll(dt); },
    // Fixed-step world time: step(n) runs n steps of STEP seconds; stepCount is how many have run since the scene loaded.
    step(n = 1) { return runSteps(n); },
    get stepCount() { return stepper.count; },
    get stepSeconds() { return STEP; },
    // Replays: replayLog() is the scene as loaded plus every edit since, with its step; replay(log) plays one back.
    replayLog() { return journal.toJSON({ engine: SCENE_VERSION, seed: data ? data.seed : 0, step: STEP, steps: stepper.count, full: journal.full || undefined }); },
    replay, replaySession,
    // Video and sharing: the camera in cells, where things are, and frame-by-frame capture
    view, setView, track, beginCapture, nudgeCamera,
    // Called when the person starts turning or moving the camera themselves (0.26)
    onCameraStart(fn) { controls.addEventListener('start', fn); return () => controls.removeEventListener('start', fn); },
    get recording() { return !!capturing; },
    // Light mode (0.29) and how long recent pictures took (ms, the middle of the last 60)
    setLight, get light() { return light; },
    // Parts in one file (0.89): an example's released parts, read once instead of one file each.
    // { bundle: 1, parts: { 'house@3': '<code>' } }; a part already loaded, a part of the page's own (my-...)
    // or a wrong entry is left out. Gives the number taken.
    useBundle(b) {
      if (!b || b.bundle !== 1 || !b.parts || typeof b.parts !== 'object') return 0;
      bundled.clear();
      let n = 0;
      for (const [ref, src] of Object.entries(b.parts)) {
        if (!/^[a-z0-9-]+@\d+$/.test(ref) || MY_PART.test(ref) || registry.has(ref) || typeof src !== 'string') continue;
        bundled.set(ref, src); n++;
      }
      return n;
    },
    // Quality steps (0.89): 0 everything, 1 smaller shadows, 2 no shadows
    setQuality, get quality() { return quality; },
    // What the page costs now (0.89): pictures a second, draw calls and triangles of the last picture, memory
    perfStats() {
      const ms = frameMs(), info = renderer.info || {}, r = info.render || {}, mem = info.memory || {};
      const heap = typeof performance !== 'undefined' && performance.memory ? performance.memory.usedJSHeapSize : null;
      return { fps: ms > 0 ? Math.round(1000 / ms) : null, frameMs: ms ? Math.round(ms * 10) / 10 : null, calls: r.calls ?? null, triangles: r.triangles ?? null,
        geometries: mem.geometries ?? null, textures: mem.textures ?? null, heapMB: heap ? Math.round(heap / 1048576) : null,
        parts: instances.size, movers: movers.size, areas: areas.count(), quality, shadows: renderer.shadowMap.enabled, shadowMap: sky.shadowMapSize, sharp: Math.round((light ? 1 : sharp) * 100) / 100 };
    }, keepViewOnGround: keepTargetOnGround,
    frameMs,
    // The pixels drawn for each screen point now (0.69): full, or lower after slow pictures (autoSharp)
    sharpness() { return light ? 1 : sharp; },
    get pins() { return data ? pinsNow().pins || {} : {}; },
    addRoad: api.addRoad, removeRoadAt: api.removeRoadAt, addRail: api.addRail, addDoubleRail: api.addDoubleRail, removeRailAt: api.removeRailAt, remove: api.remove, showRoadPreview, hideRoadPreview,
    showErasePreview, hideErasePreview: () => hideErase(),
    loadScene, place: api.place, removeAt, pick, showPreview,
    // Editing what is placed (0.17)
    thingAt, describe, paintSlots, edit: api.edit, select, get selected() { return sel ? { ...sel } : null; },
    // Several at once (0.80)
    thingsInBox, selectMany, get manySelected() { return [...many]; }, copyMany, pasteMany, moveMany, removeMany, showManyPreview, hideManyPreview,
    // Several changes as one undo step: a whole drag (beginStroke, endStroke) or a call (asOneStep)
    beginStroke, endStroke, asOneStep,
    // While a drag paints (water, hills, erase, a box of parts), the left button and one finger do not turn the view (0.80)
    setDragTool(on) {
      if (on) { controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }; controls.touches = { ONE: -1, TWO: THREE.TOUCH.DOLLY_ROTATE }; }
      else { controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; }
      return !!on;
    },
    get dragTool() { return controls.mouseButtons.LEFT === -1; },
    preload(refs) { return Promise.all(refs.map(ensurePart)); },
    // A part's meta once it has loaded and passed its checks, or null
    async partMeta(ref) { const r = await ensurePart(ref); return r.ok ? JSON.parse(JSON.stringify(r.mod.meta)) : null; },
    // One part built alone at noon on a clear summer day, for the picker's pictures (0.16). Not added to the scene.
    // Returns { obj, meta } or null when the part did not load or pass its checks.
    async buildAlone(ref, given = {}) {
      const r = await ensurePart(ref);
      if (!r.ok) return null;
      let obj = null;
      try { obj = r.mod.build(makeCtx(`alone:${ref}`), paramsFor(r.mod, given || {})); } catch { obj = null; }
      if (!obj || !obj.isObject3D) return null;
      const listens = r.mod.meta.listens || [];
      if (typeof r.mod.react === 'function' && listens.length) {
        const noon = { dayPhase: 'day', season: 'summer', weather: 'clear', time: 12, clockPlaying: false, traffic: bus.state.traffic || { x: 'red', z: 'green' } };
        const st = {};
        for (const k of listens) st[k] = noon[k];
        try { r.mod.react(obj, st); } catch { /* a picture without its reaction is still a picture */ }
      }
      return { obj, meta: JSON.parse(JSON.stringify(r.mod.meta)) };
    },
    // Parts made in the page (0.14): check code, add it, agree to run code that came with a scene
    checkSource, addSource, removeSource, trustSource,
    heldSources() { return Object.fromEntries(held); },
    sources() { return Object.fromEntries(sources); },
    hidePreview() { preview.visible = false; },
    setGridVisible(v) { gridVisible = v; if (ground) ground.setGridVisible(v); },
    // Auto details on or off (a view setting, like the grid; not saved in the scene)
    setDetails(on) { detailsOn = !!on; detailsDirty = true; refreshDetails(); },
    get detailsOn() { return detailsOn; },
    detailsState() { refreshDetails(); return details.counts(); },
    detailsPlan() { return ground && data ? planDetails(detailsWorld()) : null; },
    get gridVisible() { return gridVisible; },
    reports() { return Promise.all([...registry.values()]).then(rs => rs.map(r => r.report)); },
    brokenList() { return [...instances.values()].filter(i => i.broken).map(i => ({ id: i.entry.id, why: i.broken })); },
    // What the next picture draws: parts drawn one by one, copies drawn together, and meshes in the whole scene
    drawStats() {
      let t = prof ? performance.now() : 0;
      batcher.sync();
      if (prof) lap('batchSync', t);
      let meshes = 0, alone = 0;
      scene.traverseVisible(o => { if (o.isMesh) meshes++; });
      for (const i of instances.values()) if (!i.batch) alone++;
      const st = batcher.stats();
      return { parts: instances.size, alone, ...st, sceneMeshes: meshes, refining: refining.length, hidden: st.hidden + trimInfo.alone };
    },
    trimView, setTrim, viewCost,
    batchedIds() { return [...instances.values()].filter(i => i.batch).map(i => i.entry.id); },
    serialize, fitCamera,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    history: historyApi, undo, redo, copyOf, paste, placeRow, rowPlan, showRowPreview, hideRowPreview,
    loadSet, setPlan, placeSet, showSetPreview, hideSetPreview,
    // Timing (0.33): setProfile(true) starts adding up, profile() gives milliseconds per section (total, and per
    // step or per picture) and setProfile(false) stops. Off by default; it costs nothing when off.
    setProfile(on) { prof = on ? {} : null; return !!prof; },
    profile() {
      if (!prof) return null;
      const steps = prof.steps || 0, frames = prof.frames || 0, out = { steps, frames, sections: {} };
      for (const [k, v] of Object.entries(prof)) {
        if (k === 'steps' || k === 'frames') continue;
        const perStep = ['clock', 'movers', 'batchTick', 'partTicks'].includes(k) || k.startsWith('movers.');
        const n = perStep ? steps : (frames || steps);
        out.sections[k] = { ms: +v.toFixed(3), each: n ? +(v / n).toFixed(4) : 0 };
      }
      return out;
    },
  });
}
