// Validator: a part file is checked twice before it can enter a scene.
// 1) Static check: read the code without running it and look for forbidden things.
// 2) Sandbox run: build it off-scene and measure size, height, triangles and signal reactions.
import { sha256Hex } from '../core/hash.js';
import { SIZE_AS } from '../core/sizes.js';

// inside (0.85): true while the page shows the insides of buildings (roofs lifted), false otherwise
export const SIGNALS = ['time', 'dayPhase', 'season', 'weather', 'traffic', 'inside', 'festival'];
// What a person can be doing at a room spot (meta.rooms, 0.85)
export const ROOM_POSES = ['stand', 'sit', 'work'];
export const KINDS = ['static', 'mover'];
export const TRAVELS = ['road', 'water', 'air', 'foot', 'rail']; // where a mover goes: buses on roads, ships on water, planes in the air, people on foot, trains on rails (0.31)
// What people can do at a part (meta.does): go home, sit, wait for the bus, shop, post a letter, go to school (0.25), fish (0.26)
// and work (0.53), where people with a job go in their working hours, and visit (0.60), a landmark people come to see
export const ACTIVITIES = ['home', 'sit', 'wait', 'shop', 'post', 'school', 'fish', 'work', 'visit', 'portal'];
// Jobs (0.53, clerk 0.56, pilot and ground 0.57, soldier 0.58, guide 0.60): a person's meta.job, and the jobs a workplace takes (meta.jobs)
export const JOBS = ['police', 'firefighter', 'doctor', 'nurse', 'cook', 'shopkeeper', 'teacher', 'mail', 'cleaner', 'farmer', 'clerk', 'pilot', 'ground', 'soldier', 'guide', 'wizard'];
export const DEFAULT_BUDGET = 4000; // max triangles per part
const ALLOWED_EXPORTS = ['meta', 'build', 'react', 'tick', 'pose'];
// Manifest: a released part's facts in plain JSON next to its code (parts/<name>@<version>/manifest.json),
// so a tool or a pack can read what a part is without running it. Written by tools/freeze-parts.mjs;
// sha256 is the exact part.js it describes. A part without a manifest still loads (it is just not released yet).
export const MANIFEST_VERSION = 1;
export function manifestFromMeta(meta, sha256) {
  const kind = meta.kind === undefined ? 'static' : meta.kind;
  const m = { manifest: MANIFEST_VERSION, ref: `${meta.name}@${meta.version}`, file: 'part.js', sha256, kind, footprint: [...meta.footprint], maxHeight: meta.maxHeight };
  if (kind === 'mover') { m.travel = meta.travel || 'road'; m.speed = meta.speed; if (meta.draft !== undefined) m.draft = meta.draft; }
  if (Array.isArray(meta.does) && meta.does.length) m.does = [...meta.does];
  if (typeof meta.joins === 'string') m.joins = meta.joins;
  if (typeof meta.joins === 'string' && meta.joinsDiagonal === true) m.joinsDiagonal = true;
  if (meta.walkThrough === true) m.walkThrough = true;
  if (meta.age === 'child') m.age = 'child';
  if (typeof meta.job === 'string') m.job = meta.job;
  if (Array.isArray(meta.jobs) && meta.jobs.length) m.jobs = [...meta.jobs];
  if (meta.shore === true) m.shore = true;
  if (Array.isArray(meta.rooms) && meta.rooms.length) m.rooms = JSON.parse(JSON.stringify(meta.rooms));
  m.budget = meta.budget || DEFAULT_BUDGET;
  m.listens = [...(meta.listens || [])];
  m.params = JSON.parse(JSON.stringify(meta.params || {}));
  return m;
}
// Compares a manifest with the part's own meta and file hash. Returns a list of differences.
export function manifestDiff(man, meta, sha256) {
  if (!man || typeof man !== 'object') return ['not a JSON object'];
  const want = manifestFromMeta(meta, sha256);
  const out = [];
  for (const k of Object.keys(want)) {
    if (k === 'sha256' && !sha256) continue;
    if (JSON.stringify(man[k]) !== JSON.stringify(want[k])) out.push(k);
  }
  return out;
}

const FORBIDDEN = [
  ['import (loading other files)', /\bimport\b/],
  ['require', /\brequire\s*\(/],
  ['fetch (network)', /\bfetch\b/],
  ['XMLHttpRequest (network)', /XMLHttpRequest/],
  ['WebSocket (network)', /WebSocket/],
  ['document (page)', /\bdocument\b/],
  ['window (global)', /\bwindow\b/],
  ['globalThis (global)', /\bglobalThis\b/],
  ['self (global)', /\bself\b/],
  ['storage access', /localStorage|sessionStorage|indexedDB/],
  ['eval', /\beval\b/],
  ['Function constructor', /\bFunction\s*\(/],
  ['timers', /\bset(Timeout|Interval)\b|requestAnimationFrame/],
  ['navigator', /\bnavigator\b/],
  ['location', /\blocation\b/],
  ['postMessage', /postMessage/],
  // Ways around the list above (0.14): reaching constructors or the code of built-in objects
  ['constructor or prototype access', /\bconstructor\b|\bprototype\b|__proto__|\b(get|set)PrototypeOf\b/],
  ['Reflect or Proxy', /\bReflect\b|\bProxy\b/],
  ['WebAssembly or workers', /WebAssembly|\bWorker\b/],
  ['other frames or windows', /\bopener\b|\bframes\b/],
  ['cookies', /\bcookie\b/],
  ['with statement', /\bwith\s*\(/],
];
// Parts made in the page (0.14) are named my-<name>@<version>, so they never take a built-in part's name.
export const MY_PART = /^my-[a-z0-9-]+@\d+$/;
export const MY_PART_MAX = 60000; // characters of code

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

export function staticCheck(src) {
  const code = stripComments(src);
  const checks = [];
  const found = FORBIDDEN.filter(([, re]) => re.test(code)).map(([n]) => n);
  checks.push({ id: 'forbidden', label: 'Nothing forbidden', ok: found.length === 0, detail: found.length ? found.join(', ') : 'no network, page, global or timer access' });
  const hasMeta = /export\s+const\s+meta\b/.test(code);
  const hasBuild = /export\s+function\s+build\b/.test(code);
  checks.push({ id: 'exports', label: 'Exports meta and build', ok: hasMeta && hasBuild, detail: hasMeta && hasBuild ? 'present' : `meta ${hasMeta ? 'present' : 'missing'}, build ${hasBuild ? 'present' : 'missing'}` });
  const names = [...code.matchAll(/export\s+(?:async\s+)?(?:const|let|var|function|class)\s+(\w+)/g)].map(m => m[1]);
  const extra = names.filter(n => !ALLOWED_EXPORTS.includes(n));
  const hasDefault = /export\s+default\b|export\s*\{/.test(code);
  checks.push({ id: 'onlyAllowed', label: 'Exports only the allowed names', ok: extra.length === 0 && !hasDefault, detail: extra.length || hasDefault ? `not allowed: ${[...extra, hasDefault ? 'default/{}' : ''].filter(Boolean).join(', ')}` : names.join(', ') });
  return { ok: checks.every(c => c.ok), checks };
}

export function metaCheck(meta) {
  const errs = [];
  if (!meta || typeof meta !== 'object') return { ok: false, checks: [{ id: 'meta', label: 'meta format', ok: false, detail: 'meta is not an object' }] };
  if (typeof meta.name !== 'string' || !/^[a-z0-9-]+$/.test(meta.name)) errs.push('name: lowercase letters, digits and - only');
  if (!Number.isInteger(meta.version) || meta.version < 1) errs.push('version: an integer of 1 or more');
  const fp = meta.footprint;
  if (!Array.isArray(fp) || fp.length !== 2 || !fp.every(n => Number.isInteger(n) && n >= 1 && n <= 16)) errs.push('footprint: [width, depth] in cells (1-16)');
  if (typeof meta.maxHeight !== 'number' || meta.maxHeight <= 0 || meta.maxHeight > 60) errs.push('maxHeight: 0-60');
  if (meta.params && typeof meta.params !== 'object') errs.push('params: an object');
  for (const [k, p] of Object.entries(meta.params || {})) {
    if (p.type !== 'number' || !(p.min <= p.default && p.default <= p.max)) errs.push(`params.${k}: type number with min <= default <= max`);
  }
  const listens = meta.listens || [];
  const bad = listens.filter(s => !SIGNALS.includes(s));
  if (!Array.isArray(listens) || bad.length) errs.push(`unknown signals: ${bad.join(', ')}`);
  const kind = meta.kind === undefined ? 'static' : meta.kind;
  if (!KINDS.includes(kind)) errs.push(`kind: ${KINDS.join(' or ')}`);
  if (kind === 'mover') {
    if (typeof meta.speed !== 'number' || !(meta.speed >= 0.5 && meta.speed <= 6)) errs.push('a mover needs speed 0.5-6 (cells/s)');
    // A train (travel rail, 0.31) is one cell wide and up to 12 cells long; any other mover is at most 2×4
    if (meta.travel === 'rail') { if (Array.isArray(fp) && (fp[0] !== 1 || fp[1] < 2 || fp[1] > 12)) errs.push('a train (travel rail) is 1 cell wide and 2-12 cells long'); }
    else if (Array.isArray(fp) && (fp[0] > 2 || fp[1] > 4)) errs.push('a mover footprint is at most 2×4 cells');
    if (meta.travel !== undefined && !TRAVELS.includes(meta.travel)) errs.push(`travel: ${TRAVELS.join(', ')}`);
    if (meta.draft !== undefined && !(typeof meta.draft === 'number' && meta.draft >= 0 && meta.draft <= 0.5)) errs.push('draft: 0-0.5 (how deep a ship sits in the water)');
    if (meta.travel === 'foot' && Array.isArray(fp) && (fp[0] !== 1 || fp[1] !== 1)) errs.push('a person (travel foot) is 1×1 cell');
  }
  if (meta.does !== undefined && (!Array.isArray(meta.does) || !meta.does.length || meta.does.some(a => !ACTIVITIES.includes(a)) || new Set(meta.does).size !== meta.does.length || kind === 'mover')) errs.push(`does: a list of ${ACTIVITIES.join(', ')} (static parts only)`);
  // joins (0.23): a group name; 1×1 static parts only. The engine tells build which sides meet the same group.
  if (meta.joins !== undefined && (typeof meta.joins !== 'string' || !/^[a-z0-9-]{1,32}$/.test(meta.joins) || kind === 'mover' || !Array.isArray(fp) || fp[0] !== 1 || fp[1] !== 1)) errs.push('joins: a group name (lowercase letters, digits, -) on a 1×1 static part');
  // joinsDiagonal (0.59): a joining part that is also told of the same group on its four corners
  if (meta.joinsDiagonal !== undefined && (meta.joinsDiagonal !== true || meta.joins === undefined)) errs.push('joinsDiagonal: true on a joining part (with joins)');
  // walkThrough (0.24): people may walk through the part's cells, as through a gate. 1×1 static parts only.
  if (meta.walkThrough !== undefined && (meta.walkThrough !== true || kind === 'mover' || !Array.isArray(fp) || fp[0] !== 1 || fp[1] !== 1)) errs.push('walkThrough: true on a 1×1 static part');
  // age (0.25): 'adult' or 'child', people only (travel foot). Children go to school in the morning.
  if (meta.age !== undefined && (!['adult', 'child'].includes(meta.age) || kind !== 'mover' || meta.travel !== 'foot')) errs.push("age: 'adult' or 'child' on a person (travel foot)");
  // job (0.53): what a grown-up person does for work. jobs: which jobs a part that does 'work' takes.
  if (meta.job !== undefined && (!JOBS.includes(meta.job) || kind !== 'mover' || meta.travel !== 'foot' || meta.age === 'child')) errs.push(`job: one of ${JOBS.join(', ')} on a grown-up person (travel foot)`);
  if (meta.jobs !== undefined && (!Array.isArray(meta.jobs) || !meta.jobs.length || meta.jobs.some(j => !JOBS.includes(j)) || new Set(meta.jobs).size !== meta.jobs.length || kind === 'mover' || !(Array.isArray(meta.does) && meta.does.includes('work')))) errs.push(`jobs: a list of ${JOBS.join(', ')} on a part that does 'work'`);
  if (Array.isArray(meta.does) && meta.does.includes('work') && meta.jobs === undefined) errs.push("does 'work': say which jobs with jobs");
  // shore (0.26): the front row of cells stands over the water and the rest on land, like a pier. Static parts at
  // least 2 cells deep; posts may reach 0.8 below the ground into the water.
  if (meta.shore !== undefined && (meta.shore !== true || kind === 'mover' || !Array.isArray(fp) || fp[1] < 2)) errs.push('shore: true on a static part at least 2 cells deep');
  // railStop (0.31): trains stop beside this part, like a station platform. Static parts only.
  if (meta.railStop !== undefined && (meta.railStop !== true || kind === 'mover')) errs.push('railStop: true on a static part');
  // runway (0.57): planes that land come down on this part, along its long side. Static, 2-4 cells wide, 8-16 long.
  if (meta.runway !== undefined && (meta.runway !== true || kind === 'mover' || !Array.isArray(fp) || Math.min(fp[0], fp[1]) < 2 || Math.min(fp[0], fp[1]) > 4 || Math.max(fp[0], fp[1]) < 8)) errs.push('runway: true on a static part 2-4 cells wide and 8-16 long');
  // lands (0.57): a plane (travel air) that lands on runways now and then and takes off again.
  if (meta.lands !== undefined && (meta.lands !== true || kind !== 'mover' || meta.travel !== 'air')) errs.push('lands: true on a plane (travel air)');
  // convoy (0.58): a road vehicle that keeps with the convoy vehicle in front of it, taking the same turns.
  if (meta.convoy !== undefined && (meta.convoy !== true || kind !== 'mover' || (meta.travel !== undefined && meta.travel !== 'road'))) errs.push('convoy: true on a road vehicle (travel road)');
  // emergency (0.76): a fire engine ('fire') or an ambulance ('medical') that answers calls; 0.88 adds a police car
  // ('police', for a lost child) and a tow truck ('tow', for a bus that broke down)
  if (meta.emergency !== undefined && (!['fire', 'medical', 'police', 'tow'].includes(meta.emergency) || kind !== 'mover' || (meta.travel !== undefined && meta.travel !== 'road'))) errs.push("emergency: 'fire', 'medical', 'police' or 'tow' on a road vehicle (travel road)");
  // rooms (0.85): where people who are inside show when the insides are seen: up to 24 spots { x, y, z, pose, face }
  // in the part's own frame, inside its cells and under its height. Static parts only.
  if (meta.rooms !== undefined) {
    const ok = Array.isArray(meta.rooms) && meta.rooms.length >= 1 && meta.rooms.length <= 24 && kind !== 'mover' && Array.isArray(fp) && meta.rooms.every(r => r && typeof r === 'object'
      && [r.x, r.y, r.z].every(Number.isFinite) && Math.abs(r.x) <= fp[0] / 2 && Math.abs(r.z) <= fp[1] / 2 && r.y >= 0 && r.y <= meta.maxHeight
      && ROOM_POSES.includes(r.pose) && (r.face === undefined || Number.isFinite(r.face)));
    if (!ok) errs.push(`rooms: 1-24 spots { x, y, z, pose: ${ROOM_POSES.join('/')}, face } inside the cells, on a static part`);
  }
  // sizeAs (0.84): which row of the size chart the part is measured against; floors with 'building' only
  if (meta.sizeAs !== undefined && !SIZE_AS.includes(meta.sizeAs)) errs.push(`sizeAs: one of ${SIZE_AS.join(', ')}`);
  if (meta.floors !== undefined && (meta.sizeAs !== 'building' || !Number.isInteger(meta.floors) || meta.floors < 1 || meta.floors > 30)) errs.push("floors: 1-30 on a part with sizeAs 'building'");
  return { ok: errs.length === 0, checks: [{ id: 'meta', label: 'meta format', ok: errs.length === 0, detail: errs.length ? errs.join(' / ') : `${meta.name}@${meta.version}, ${kind === 'mover' ? `mover (${meta.travel || 'road'}), ` : ''}${fp[0]}×${fp[1]} cells, height <= ${meta.maxHeight}` }] };
}

function paramVariants(meta) {
  const ps = Object.entries(meta.params || {});
  const pick = key => Object.fromEntries(ps.map(([k, p]) => [k, p[key]]));
  return [['default', pick('default')], ['min', pick('min')], ['max', pick('max')]];
}

export function countTriangles(obj) {
  let n = 0;
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    const per = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    n += per * (o.isInstancedMesh ? o.count : 1);
  });
  return Math.round(n);
}

// Floating pieces: measure a box per mesh and group meshes that touch or overlap.
// Start from meshes touching the ground (y <= 0.05) and follow connections; anything never reached is floating.
// Hidden meshes (like roof snow) count too. A transparent glow on the ground is fine as long as it touches the ground.
export function floatingPieces(THREE, obj, gap = 0.03) {
  const boxes = [];
  obj.updateMatrixWorld(true);
  obj.traverse(o => { if (o.isMesh && o.geometry) boxes.push({ name: o.name || o.geometry.type, box: new THREE.Box3().setFromObject(o, true) }); });
  if (!boxes.length) return [];
  const touch = (a, b) => a.min.x <= b.max.x + gap && b.min.x <= a.max.x + gap && a.min.y <= b.max.y + gap && b.min.y <= a.max.y + gap && a.min.z <= b.max.z + gap && b.min.z <= a.max.z + gap;
  const seen = new Set(), stack = [];
  boxes.forEach((b, i) => { if (b.box.min.y <= 0.05) { seen.add(i); stack.push(i); } });
  while (stack.length) {
    const i = stack.pop();
    boxes.forEach((b, j) => { if (!seen.has(j) && touch(boxes[i].box, b.box)) { seen.add(j); stack.push(j); } });
  }
  return boxes.filter((_, i) => !seen.has(i)).map(b => {
    // the nearest piece below it, so the message can say how far down it must go (0.84)
    let below = 0;
    for (const o of boxes) if (o !== b && o.box.max.y <= b.box.min.y + gap && o.box.min.x <= b.box.max.x && b.box.min.x <= o.box.max.x && o.box.min.z <= b.box.max.z && b.box.min.z <= o.box.max.z) below = Math.max(below, o.box.max.y);
    const at = `x ${((b.box.min.x + b.box.max.x) / 2).toFixed(2)}, z ${((b.box.min.z + b.box.max.z) / 2).toFixed(2)}`;
    return `${b.name} at ${at}, height ${b.box.min.y.toFixed(2)}-${b.box.max.y.toFixed(2)}, ${(b.box.min.y - below).toFixed(2)} above what is under it`;
  });
}

// Which sides a box goes past its cells on, and by how much (0.84)
function outsideSides(box, fw, fd, eps) {
  const out = [];
  if (box.max.x > fw / 2 + eps) out.push(`+x by ${(box.max.x - fw / 2).toFixed(2)}`);
  if (box.min.x < -fw / 2 - eps) out.push(`-x by ${(-fw / 2 - box.min.x).toFixed(2)}`);
  if (box.max.z > fd / 2 + eps) out.push(`+z (front) by ${(box.max.z - fd / 2).toFixed(2)}`);
  if (box.min.z < -fd / 2 - eps) out.push(`-z (back) by ${(-fd / 2 - box.min.z).toFixed(2)}`);
  return out;
}

// opts.timeLimit: ms the whole check may take (500). A released part whose file matches its manifest gets 3000,
// since it passed at 500 when it was frozen and a slower computer opening the page should not lose it (0.25).
export function runtimeCheck(THREE, mod, makeCtx, opts = {}) {
  const limit = Number.isFinite(opts.timeLimit) ? opts.timeLimit : 500;
  const m = mod.meta;
  const budget = Math.min(m.budget || DEFAULT_BUDGET, DEFAULT_BUDGET);
  const [fw, fd] = m.footprint;
  const eps = 1e-3;
  const checks = [];
  let worstTri = 0, worstH = 0, worstW = 0, worstD = 0;
  const t0 = performance.now();
  try {
    // Build 9 times: 3 param sets (default, min, max) × 3 random seeds. A light check (0.51) builds once with the
    // defaults: it is for a released part whose file matches its manifest, so it already passed the full check
    const runs = [];
    for (const [label, params] of paramVariants(m)) for (const seed of ['a', 'b', 'c']) runs.push([label, params, seed]);
    if (opts.light) runs.splice(1);
    for (const [label, params, seed] of runs) {
      const obj = mod.build(makeCtx(`check-${label}-${seed}`), params);
      if (!obj || !obj.isObject3D) throw new Error(`build(${label}) did not return a 3D object`);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj, true); // precise, vertex based
      worstW = Math.max(worstW, box.max.x - box.min.x);
      worstD = Math.max(worstD, box.max.z - box.min.z);
      worstH = Math.max(worstH, box.max.y);
      // Every problem of this build is named at once (0.84), with the side and how far, so it can be fixed in one go
      const issues = [];
      const sides = outsideSides(box, fw, fd, eps);
      if (sides.length) issues.push(`goes outside its cells (${(box.max.x - box.min.x).toFixed(2)}×${(box.max.z - box.min.z).toFixed(2)}, allowed ${fw}×${fd}): ${sides.join(', ')}`);
      if (box.min.y < (m.shore === true ? -0.8 : -0.05)) issues.push(`goes below the ground${m.shore === true ? ' (more than 0.8)' : ''}: lowest point y = ${box.min.y.toFixed(2)}`);
      if (box.max.y > m.maxHeight + eps) issues.push(`height ${box.max.y.toFixed(2)} > ${m.maxHeight}`);
      worstTri = Math.max(worstTri, countTriangles(obj));
      const floating = floatingPieces(THREE, obj);
      if (floating.length) issues.push(`${floating.length} floating piece(s) (not touching the ground or another piece): ${floating.slice(0, 3).join(', ')}`);
      if (issues.length) throw new Error(`${label}: ${issues.join('; ')}`);
      // Send every signal value once
      if (typeof mod.react === 'function') {
        for (const phase of ['dawn', 'day', 'dusk', 'night']) mod.react(obj, { dayPhase: phase, time: 12 });
        for (let t = 0; t < 24; t += 3) mod.react(obj, { time: t, dayPhase: 'day' });
        for (const season of ['spring', 'summer', 'autumn', 'winter']) mod.react(obj, { season });
        for (const weather of ['clear', 'cloudy', 'rain', 'snow', 'fog']) mod.react(obj, { weather });
        for (const x of ['green', 'yellow', 'red']) for (const z of ['green', 'yellow', 'red']) mod.react(obj, { traffic: { x, z } });
        mod.react(obj, { inside: true });
        mod.react(obj, { inside: false });
        mod.react(obj, { festival: true });
        mod.react(obj, { festival: false });
        mod.react(obj, { season: 'winter', weather: 'snow', dayPhase: 'night', time: 23, traffic: { x: 'red', z: 'green' }, inside: true, festival: true });
      }
      if (typeof mod.tick === 'function') for (let i = 0; i < 10; i++) mod.tick(obj, 1 / 60, i / 60);
      // People: every pose, holding each thing, must stay inside the cell and under the height limit
      if (typeof mod.pose === 'function') {
        for (const action of ['walk', 'stand', 'sit', 'wait', 'post']) for (const carry of [null, 'letter', 'bag']) for (const phase of [0, 1.6, 3.1, 4.7]) {
          mod.pose(obj, { action, phase, carry });
          obj.updateMatrixWorld(true);
          const pb = new THREE.Box3().setFromObject(obj, true);
          const ps = outsideSides(pb, fw, fd, eps);
          if (ps.length) throw new Error(`pose ${action}${carry ? ` with ${carry}` : ''}: goes outside its cell: ${ps.join(', ')}`);
          if (pb.max.y > m.maxHeight + eps) throw new Error(`pose ${action}: height ${pb.max.y.toFixed(2)} > ${m.maxHeight}`);
        }
        mod.pose(obj, { action: 'stand', phase: 0, carry: null });
      }
      obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    // A joining part is built once more for each of the 16 mixes of sides, with the same limits
    if (typeof m.joins === 'string' && !opts.light) {
      const dp = Object.fromEntries(Object.entries(m.params || {}).map(([k, p]) => [k, p.default]));
      for (let mask = 0; mask < 16; mask++) {
        const joins = { px: !!(mask & 1), nx: !!(mask & 2), pz: !!(mask & 4), nz: !!(mask & 8) };
        // A part that joins on corners too is tried with the four corners as well (0.59)
        if (m.joinsDiagonal) Object.assign(joins, { pxpz: !!(mask & 1), pxnz: !!(mask & 2), nxpz: !!(mask & 4), nxnz: !!(mask & 8) });
        const obj = mod.build({ ...makeCtx(`check-joins-${mask}`), joins }, dp);
        if (!obj || !obj.isObject3D) throw new Error(`joins ${mask}: build did not return a 3D object`);
        obj.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(obj, true);
        const js = outsideSides(box, fw, fd, eps);
        if (js.length) throw new Error(`joins ${mask} (${Object.keys(joins).filter(k => joins[k]).join(' ') || 'no sides'}): goes outside its cell: ${js.join(', ')}`);
        if (box.max.y > m.maxHeight + eps) throw new Error(`joins ${mask}: height ${box.max.y.toFixed(2)} > ${m.maxHeight}`);
        worstTri = Math.max(worstTri, countTriangles(obj));
        const floating = floatingPieces(THREE, obj);
        if (floating.length) throw new Error(`joins ${mask}: ${floating.length} floating piece(s)`);
        if (typeof mod.react === 'function') mod.react(obj, { season: 'winter', weather: 'snow' });
        obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      }
    }
    checks.push({ id: 'fits', label: 'Fits its cells', ok: true, detail: `largest ${worstW.toFixed(2)}×${worstD.toFixed(2)} (allowed ${fw}×${fd})` });
    checks.push({ id: 'height', label: 'Height limit', ok: true, detail: `tallest ${worstH.toFixed(2)} (allowed ${m.maxHeight})` });
    checks.push({ id: 'floating', label: 'No floating pieces', ok: true, detail: 'every piece touches the ground or another piece' });
    checks.push({ id: 'budget', label: 'Triangle budget', ok: worstTri <= budget, detail: `${worstTri} / ${budget}` });
    checks.push({ id: 'react', label: 'Signal reactions', ok: true, detail: typeof mod.react === 'function' ? '4 day phases, 0-24 h, 4 seasons, 5 weathers, 9 light pairs, inside and festival on and off: no errors' : 'no react (does not react)' });
    checks.push({ id: 'builds', label: 'Repeated builds', ok: true, detail: opts.light ? 'released part matching its manifest: one build with the defaults (the full 9 ran when it was released)' : `3 param sets × 3 seeds, all ${runs.length} passed` });
  } catch (e) {
    checks.push({ id: 'sandbox', label: 'Sandbox run', ok: false, detail: String(e && e.message || e) });
  }
  const ms = performance.now() - t0;
  checks.push({ id: 'time', label: 'Time taken', ok: ms < limit, detail: `${ms.toFixed(1)}ms (limit ${limit}ms)` });
  return { ok: checks.every(c => c.ok), checks, triangles: worstTri };
}

// Read and check a part file; return the module if it passes.
export async function loadPart(THREE, ref, url, makeCtx) {
  const report = { ref, ok: false, checks: [] };
  let src;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      // a server that is busy or down may answer next time; a missing file (404) stays missing
      if (res.status === 0 || res.status === 408 || res.status === 429 || res.status >= 500) report.retry = true;
      throw new Error(`could not read the file (${res.status})`);
    }
    src = await res.text();
  } catch (e) {
    if (!('retry' in report) && !/could not read the file/.test(String(e && e.message))) report.retry = true; // the network failed
    report.checks.push({ id: 'read', label: 'Read file', ok: false, detail: String(e.message || e) });
    return { ok: false, report };
  }
  // The file's hash, and its manifest if it has one. A released part whose file no longer matches
  // its manifest is not run at all.
  report.sha256 = await sha256Hex(src);
  let man = await combinedManifest(url, ref);
  if (!man) try {
    const mres = await fetch(url.replace(/part\.js$/, 'manifest.json'));
    if (mres.ok) {
      // A host that answers a missing file with its own page (HTML) has no manifest for this part:
      // the part then gets the full check, as with a 404.
      const mtext = await mres.text();
      const html = /html/i.test((mres.headers && mres.headers.get && mres.headers.get('content-type')) || '') || /^\s*</.test(mtext);
      man = html ? null : JSON.parse(mtext);
    }
    else if (mres.status === 0 || mres.status === 408 || mres.status === 429 || mres.status >= 500) report.retry = true;
  } catch (e) { man = { broken: true }; if (!(e instanceof SyntaxError)) report.retry = true; }
  if (report.retry) {
    report.checks.push({ id: 'manifest', label: 'Manifest', ok: false, detail: 'could not read the manifest just now; it is tried again next time' });
    return { ok: false, report };
  }
  if (man && man.sha256 && report.sha256 && man.sha256 !== report.sha256) {
    report.checks.push({ id: 'manifest', label: 'Manifest', ok: false, detail: 'part.js changed after its manifest was written' });
    return { ok: false, report };
  }
  return checkAndRun(THREE, ref, src, () => import(url), makeCtx, man, report);
}

// 0.89: a part that came in an example's bundle (bundles/<name>.parts.json), so the example needs one download
// instead of one per part. Only a released part is taken this way: its code must match the SHA-256 in
// parts/manifests.json exactly, and it then gets the same checks as the file. Anything else (no manifest, a changed
// part, a page that does not allow code from a data: address) answers null, and the part file is read as before.
export async function loadPartBundled(THREE, ref, src, url, makeCtx) {
  if (typeof src !== 'string' || !src || src.length > 400000) return null;
  const sha = await sha256Hex(src);
  let man = null;
  try { man = await combinedManifest(url, ref); } catch { man = null; }
  if (!man || !man.sha256 || man.sha256 !== sha) return null;
  const report = { ref, ok: false, checks: [], sha256: sha, bundled: true };
  const r = await checkAndRun(THREE, ref, src, () => import('data:text/javascript;charset=utf-8,' + encodeURIComponent(src)), makeCtx, man, report);
  if (!r.ok && r.report.checks.some(c => c.id === 'load' && !c.ok)) return null;
  return r;
}

// 0.62: parts/manifests.json holds every released part's manifest in one file ({ manifest: 1, parts: { ref: {...} } }),
// written by tools/freeze-parts.mjs. A host that can only serve so many files (the preview) then needs no
// manifest.json per part. It is read once per place (and per fetch, so a test's stand-in fetch gets its own copy).
// Not there, not JSON, or no entry for this part: the part's own manifest.json is read as before.
const combined = new WeakMap();
async function combinedManifest(url, ref) {
  const m = /^(.*\/)([^/]+)\/part\.js$/.exec(url);
  if (!m || m[2] !== ref || typeof fetch !== 'function') return null;
  let byUrl = combined.get(fetch);
  if (!byUrl) combined.set(fetch, byUrl = new Map());
  const at = m[1] + 'manifests.json';
  if (!byUrl.has(at)) {
    byUrl.set(at, (async () => {
      const res = await fetch(at);
      if (!res.ok) return null;
      const text = await res.text();
      if (/^\s*</.test(text)) return null;
      const all = JSON.parse(text);
      return all && all.manifest === MANIFEST_VERSION && all.parts && typeof all.parts === 'object' ? all.parts : null;
    })().catch(() => { byUrl.delete(at); return null; }));
  }
  const parts = await byUrl.get(at);
  const man = parts && Object.prototype.hasOwnProperty.call(parts, ref) ? parts[ref] : null;
  return man && typeof man === 'object' && man.ref === ref ? man : null;
}

// A part given as code (0.14): one an AI wrote and the person pasted into the page.
// The same checks as a part file, then it runs from a data: address. The checks catch common mistakes
// and plain attempts to reach the page or the network. They are not a sandbox: only add code you trust.
export async function loadPartSource(THREE, ref, src, makeCtx) {
  const report = { ref, ok: false, checks: [], source: true };
  if (typeof src !== 'string' || !src.trim()) {
    report.checks.push({ id: 'read', label: 'Read file', ok: false, detail: 'no code' });
    return { ok: false, report };
  }
  if (src.length > MY_PART_MAX) {
    report.checks.push({ id: 'read', label: 'Read file', ok: false, detail: `the code is ${src.length} characters (at most ${MY_PART_MAX})` });
    return { ok: false, report };
  }
  report.sha256 = await sha256Hex(src);
  const url = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(src);
  return checkAndRun(THREE, ref, src, () => import(url), makeCtx, null, report);
}

async function checkAndRun(THREE, ref, src, load, makeCtx, man, report) {
  const s = staticCheck(src);
  report.checks.push(...s.checks);
  if (!s.ok) return { ok: false, report };
  let mod;
  try {
    mod = await load();
  } catch (e) {
    const msg = String(e && e.message || e);
    report.checks.push({ id: 'load', label: 'Load module', ok: false, detail: report.source && /Content Security Policy|CSP|refused/i.test(msg) ? `this page does not allow code from a data: address (${msg})` : msg });
    return { ok: false, report };
  }
  const mc = metaCheck(mod.meta);
  report.checks.push(...mc.checks);
  if (!mc.ok) return { ok: false, report };
  const expected = ref.split('@');
  if (mod.meta.name !== expected[0] || String(mod.meta.version) !== expected[1]) {
    report.checks.push({ id: 'ref', label: 'name@version matches', ok: false, detail: `expected ${ref}, meta is ${mod.meta.name}@${mod.meta.version}` });
    return { ok: false, report };
  }
  if (man) {
    const diff = manifestDiff(man, mod.meta, report.sha256);
    report.checks.push({ id: 'manifest', label: 'Manifest', ok: !diff.length, detail: diff.length ? `does not match part.js: ${diff.join(', ')}` : `matches part.js${report.sha256 ? ` (sha256 ${report.sha256.slice(0, 12)}...)` : ''}` });
    if (diff.length) return { ok: false, report };
  }
  const released = !!(man && man.sha256 && man.sha256 === report.sha256);
  const rc = runtimeCheck(THREE, mod, makeCtx, { timeLimit: man && man.sha256 ? 3000 : 500, light: released });
  report.checks.push(...rc.checks);
  report.triangles = rc.triangles;
  report.ok = report.checks.every(c => c.ok);
  return { ok: report.ok, mod: report.ok ? mod : null, report };
}

// Reads meta.name and meta.version from code without running it, so a pasted part can be named before it is checked.
export function peekRef(src) {
  const code = stripComments(String(src || ''));
  const block = /export\s+const\s+meta\s*=\s*\{([\s\S]*?)\}\s*;/.exec(code);
  const name = /\bname\s*:\s*['"]([a-z0-9-]+)['"]/.exec(block ? block[1] : code);
  const ver = /\bversion\s*:\s*(\d+)/.exec(block ? block[1] : code);
  return name && ver ? `${name[1]}@${ver[1]}` : null;
}
