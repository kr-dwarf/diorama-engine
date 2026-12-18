// Scene file format (0.8): ground size and tile kinds, hills, generated terrain (mountains and sea), roads, rails (0.31),
// clock, season, weather, traffic lights, placed parts, movers and people (with their home), pins (the SHA-256 of each part file used),
// and custom (0.8): the code of parts made in the page (my-<name>@<version>), so a saved or shared scene carries them.
// 0.2 to 0.7 scenes still open; missing fields get defaults (no hills, no terrain, no roads, summer, clear, no pins, no custom parts).
import { normalizeTerrain } from '../ground/terrain.js';
import { withColors } from './paint.js';
import { moverLimits } from './zones.js';
export const SCENE_VERSION = '0.8';
// Format 0.9 (0.65) is 0.8 with smaller part lists (see packParts). The engine writes it for files and links
// (serialize({ compact: true })) and reads 0.2 to 0.9.
export const COMPACT_VERSION = '0.9';
export const CUSTOM_LIMITS = { parts: 16, chars: 60000 };
export const TILE_TYPES = ['grass', 'path', 'soil', 'water', 'sand'];
// maxSize: 2000 from 0.66 (400 before); maxMovers and maxPeople are for grounds up to 400 x 400, see zones.js
export const LIMITS = { minSize: 4, maxSize: 2000, maxHills: 64, maxHillHeight: 12, maxHillRadius: 20, maxRoads: 64, maxRoadWidth: 3, maxRails: 48, maxMovers: 40, maxPeople: 60 };
export const SEASON_NAMES = ['spring', 'summer', 'autumn', 'winter'];
export const WEATHER_NAMES = ['clear', 'cloudy', 'rain', 'snow', 'fog'];

const clampInt = (v, lo, hi, dflt) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

export function parseHM(s) {
  if (typeof s === 'number') return ((s % 24) + 24) % 24;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  if (!m) return 12;
  return Math.min(23, Number(m[1])) + Math.min(59, Number(m[2])) / 60;
}

export function formatHM(t) {
  const total = Math.floor((((t % 24) + 24) % 24) * 60 + 1e-6);
  const h = Math.floor(total / 60), m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function normalizeScene(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const g = s.ground || {};
  const width = clampInt(g.width, LIMITS.minSize, LIMITS.maxSize, 40);
  const depth = clampInt(g.depth, LIMITS.minSize, LIMITS.maxSize, 30);
  const sys = s.systems || {};
  const clock = sys.clock || {};
  const season = sys.season || {};
  const weather = sys.weather || {};
  const wi = Number(weather.intensity);
  const parts = Array.isArray(s.parts) ? unpackParts(s.parts) : [];
  const movers = Array.isArray(s.movers) ? s.movers : [];
  const traffic = sys.traffic || {};
  return {
    engine: SCENE_VERSION,
    seed: clampInt(s.seed, 0, 2 ** 31 - 1, 42),
    pins: normalizePins(s.pins),
    custom: normalizeCustom(s.custom),
    ground: { width, depth, cell: 1, heights: normalizeHeights(g.heights, width, depth), terrain: normalizeTerrain(g.terrain, width, depth), tiles: normalizeTiles(g.tiles, width, depth), roads: normalizeRoads(g.roads, width, depth), rails: normalizeRails(g.rails, width, depth) },
    systems: {
      clock: {
        start: typeof clock.start === 'string' ? clock.start : '13:50',
        speed: clampInt(clock.speed, 1, 86400, 1200),
        // The day count (0.70): kept only when it is not day 0
        ...(Number.isInteger(clock.day) && clock.day > 0 ? { day: Math.min(clock.day, 1e6) } : {}),
      },
      season: { current: SEASON_NAMES.includes(season.current) ? season.current : 'summer' },
      weather: {
        type: WEATHER_NAMES.includes(weather.type) ? weather.type : 'clear',
        intensity: Number.isFinite(wi) ? Math.min(1, Math.max(0, wi)) : 0.6,
      },
      traffic: { green: clampInt(traffic.green, 3, 60, 8) },
    },
    parts: parts
      .filter(p => p && typeof p.part === 'string' && Array.isArray(p.at))
      .map((p, i) => ({
        id: typeof p.id === 'string' ? p.id : `part-${i + 1}`,
        part: p.part,
        at: [clampInt(p.at[0], 0, width - 1, 0), clampInt(p.at[1], 0, depth - 1, 0)],
        rotate: [0, 90, 180, 270].includes(p.rotate) ? p.rotate : 0,
        params: withColors(p.params),
      })),
    movers: movers
      .filter(m => m && typeof m.part === 'string' && Array.isArray(m.at))
      .slice(0, (lim => lim.movers + lim.people)(moverLimits(width, depth)))
      .map((m, i) => {
        const sp = Number(m.speed);
        const out = {
          id: typeof m.id === 'string' ? m.id : `mover-${i + 1}`,
          part: m.part,
          at: [num(m.at[0], 0, width, width / 2), num(m.at[1], 0, depth, depth / 2)].map(r2),
          params: withColors(m.params),
        };
        if (Number.isFinite(sp)) out.speed = Math.round(Math.min(6, Math.max(0.5, sp)) * 10) / 10;
        // A person's home: the id of a house part (format 0.7)
        if (typeof m.home === 'string' && /^[a-z0-9-]+$/.test(m.home)) out.home = m.home;
        return out;
      }),
  };
}

// Smaller part lists (0.65, format 0.9). A big land holds thousands of parts, and most come in runs: a row of trees
// or of houses placed one after another, with the same settings and turn. A run of such parts is written once:
//   { "part": "tree-basic@1", "params": {...}, "rotate": 90, "run": [x1, z1, x2, z2, ...], "ids": 3 }
// "ids" is a number when the ids are the part's name and numbers counting up from it (tree-basic-3, tree-basic-4, ...),
// as the editor makes them; otherwise a list where a number n stands for <name>-n and anything else is the id itself.
// "params" and "rotate" are left out when empty or 0, here and on a part written alone. The order of the parts stays
// the same, so a scene opens exactly as it was saved.
const sameRun = (a, b) => a.part === b.part && (a.rotate || 0) === (b.rotate || 0) && JSON.stringify(a.params || {}) === JSON.stringify(b.params || {});
export function packParts(parts) {
  const out = [];
  for (let i = 0; i < parts.length;) {
    let j = i + 1;
    while (j < parts.length && sameRun(parts[i], parts[j])) j++;
    const p = parts[i], head = { part: p.part };
    if (p.params && Object.keys(p.params).length) head.params = p.params;
    if (p.rotate) head.rotate = p.rotate;
    if (j - i === 1) out.push({ id: p.id, ...head, at: [p.at[0], p.at[1]] });
    else {
      const base = p.part.split('@')[0] + '-';
      const num = id => (typeof id === 'string' && id.startsWith(base) && /^[1-9]\d*$/.test(id.slice(base.length)) ? Number(id.slice(base.length)) : null);
      const run = [], ids = [];
      for (let k = i; k < j; k++) { run.push(parts[k].at[0], parts[k].at[1]); const n = num(parts[k].id); ids.push(n === null ? parts[k].id : n); }
      const counting = typeof ids[0] === 'number' && ids.every((n, k) => n === ids[0] + k);
      out.push({ ...head, run, ids: counting ? ids[0] : ids });
    }
    i = j;
  }
  return out;
}
// A scene as serialize() gives it, in format 0.9
export function compactScene(scene) { return { ...scene, engine: COMPACT_VERSION, parts: packParts(scene.parts || []) }; }
// Opens runs into one entry per part; entries without "run" pass as they are.
export function unpackParts(list) {
  const out = [];
  for (const p of list) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.run)) { out.push(p); continue; }
    if (typeof p.part !== 'string') continue;
    const base = p.part.split('@')[0] + '-', n = Math.floor(p.run.length / 2);
    for (let k = 0; k < n; k++) {
      const x = p.run[k * 2], z = p.run[k * 2 + 1];
      if (typeof x !== 'number' || typeof z !== 'number') continue;
      let id = Number.isInteger(p.ids) ? p.ids + k : Array.isArray(p.ids) ? p.ids[k] : undefined;
      if (typeof id === 'number') id = Number.isInteger(id) && id > 0 ? base + id : undefined;
      const one = { part: p.part, at: [x, z], rotate: p.rotate, params: p.params };
      if (typeof id === 'string') one.id = id;
      out.push(one);
    }
  }
  return out;
}

// The text of a scene file: laid out with two spaces, but each part and mover on one line, so a big land stays a
// file of one line per part (or per run) and people can still read and change it.
export function sceneText(scene) {
  const lines = list => (list && list.length ? '[\n    ' + list.map(x => JSON.stringify(x)).join(',\n    ') + '\n  ]' : '[]');
  const keep = { parts: lines(scene.parts), movers: lines(scene.movers) };
  return JSON.stringify({ ...scene, parts: '\u0000parts', movers: '\u0000movers' }, null, 2)
    .replace('"\\u0000parts"', () => keep.parts).replace('"\\u0000movers"', () => keep.movers);
}

// Custom parts: { "my-name@1": "<code>" }. Only my- names, at most 16, each at most 60,000 characters.
// The engine never runs this code by itself: the page asks the person first (see engine.trustSource).
export function normalizeCustom(c) {
  const out = {};
  if (!c || typeof c !== 'object' || Array.isArray(c)) return out;
  for (const [ref, src] of Object.entries(c)) {
    if (Object.keys(out).length >= CUSTOM_LIMITS.parts) break;
    if (/^my-[a-z0-9-]+@\d+$/.test(ref) && typeof src === 'string' && src.length > 0 && src.length <= CUSTOM_LIMITS.chars) out[ref] = src;
  }
  return out;
}

// Pins: { "name@version": "<64 hex characters>" }. Anything else is dropped.
export function normalizePins(p) {
  const out = {};
  if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
  for (const [ref, h] of Object.entries(p)) {
    if (/^[a-z0-9-]+@\d+$/.test(ref) && typeof h === 'string' && /^[0-9a-f]{64}$/.test(h.toLowerCase())) out[ref] = h.toLowerCase();
  }
  return out;
}

const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
const r2 = v => Math.round(v * 100) / 100;
const half = v => Math.round(v * 2) / 2;

// Roads: straight center lines { from: [x, z], to: [x, z], width } (width 1-3 cells).
// Only along x or along z. A slanted road is straightened along its longer side.
// The center line is snapped so the road covers whole cells (width 3: a cell center like 14.5; width 2: a cell edge like 14).
// Endpoints snap to half cells. Overlapping roads on the same line are merged.
// { tunnel: true } (0.59) lets the road go through the hills it meets (see engine/roads/spans.js); it is kept only when true.
export function normalizeRoads(list, width, depth) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const r of list) {
    if (!r || !Array.isArray(r.from) || !Array.isArray(r.to)) continue;
    const w = clampInt(r.width, 1, LIMITS.maxRoadWidth, 2);
    const fx = num(r.from[0], 0, width, NaN), fz = num(r.from[1], 0, depth, NaN);
    const tx = num(r.to[0], 0, width, NaN), tz = num(r.to[1], 0, depth, NaN);
    if (![fx, fz, tx, tz].every(Number.isFinite)) continue;
    const axis = Math.abs(tx - fx) >= Math.abs(tz - fz) ? 'x' : 'z';
    const road = axis === 'x' ? snapRoad('x', fx, tx, (fz + tz) / 2, w, width, depth) : snapRoad('z', fz, tz, (fx + tx) / 2, w, depth, width);
    if (road && r.tunnel === true) road.tunnel = true;
    if (road) out.push(road);
  }
  return mergeRoads(out).slice(0, LIMITS.maxRoads);
}

// a, b: coordinates along the road; c: coordinate across it; along/across: ground size in each direction
function snapRoad(axis, a, b, c, w, along, across) {
  let lo = half(Math.max(0, Math.min(a, b))), hi = half(Math.min(along, Math.max(a, b)));
  if (hi - lo < 1) { hi = Math.min(along, lo + 1); lo = Math.max(0, hi - 1); }
  const start = Math.min(across - w, Math.max(0, Math.round(c - w / 2)));
  if (start < 0) return null;
  const cc = start + w / 2;
  return axis === 'x' ? { from: [lo, cc], to: [hi, cc], width: w } : { from: [cc, lo], to: [cc, hi], width: w };
}

function mergeRoads(roads) {
  const axisOf = r => (r.from[1] === r.to[1] && r.from[0] !== r.to[0] ? 'x' : 'z');
  const out = [];
  for (const r of roads) {
    const ax = axisOf(r), i = ax === 'x' ? 0 : 1, j = 1 - i;
    const same = out.find(o => axisOf(o) === ax && o.width === r.width && o.from[j] === r.from[j] && o.from[i] <= r.to[i] && r.from[i] <= o.to[i]);
    if (same) { same.from[i] = Math.min(same.from[i], r.from[i]); same.to[i] = Math.max(same.to[i], r.to[i]); if (r.tunnel) same.tunnel = true; }
    else out.push(r.tunnel ? { from: [...r.from], to: [...r.to], width: r.width, tunnel: true } : { from: [...r.from], to: [...r.to], width: r.width });
  }
  return out;
}

// Rails (0.31): straight center lines { from: [x, z], to: [x, z] }, one cell wide, along x or along z only,
// snapped like a width-1 road (the center line runs through cell centers). Overlapping rails on one line merge.
export function normalizeRails(list, width, depth) {
  if (!Array.isArray(list)) return [];
  const one = list.filter(r => r && typeof r === 'object').map(r => ({ from: r.from, to: r.to, width: 1 }));
  return normalizeRoads(one, width, depth).slice(0, LIMITS.maxRails).map(r => ({ from: r.from, to: r.to }));
}

export const roadAxis = r => (Math.abs(r.to[0] - r.from[0]) >= Math.abs(r.to[1] - r.from[1]) ? 'x' : 'z');

// Tile kinds: paint a kind over [x, z, width, depth]. Later entries paint over earlier ones.
function normalizeTiles(tiles, width, depth) {
  const out = [{ area: [0, 0, width, depth], type: 'grass' }];
  if (!Array.isArray(tiles)) return out;
  for (const t of tiles) {
    if (!t || !Array.isArray(t.area) || !TILE_TYPES.includes(t.type)) continue;
    const x = clampInt(t.area[0], 0, width - 1, 0), z = clampInt(t.area[1], 0, depth - 1, 0);
    const w = clampInt(t.area[2], 1, width - x, 1), d = clampInt(t.area[3], 1, depth - z, 1);
    if (x === 0 && z === 0 && w === width && d === depth && t.type === 'grass') continue;
    out.push({ area: [x, z, w, d], type: t.type });
  }
  return out;
}

// Hills: 'flat' or { hills: [{ at: [x, z], radius, height }] }. Height only goes up (0.2-12).
function normalizeHeights(h, width, depth) {
  if (!h || typeof h !== 'object' || !Array.isArray(h.hills)) return 'flat';
  const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
  const hills = h.hills
    .filter(x => x && Array.isArray(x.at))
    .slice(0, LIMITS.maxHills)
    .map(x => ({
      at: [num(x.at[0], 0, width, width / 2), num(x.at[1], 0, depth, depth / 2)].map(v => Math.round(v * 100) / 100),
      radius: Math.round(num(x.radius, 1, LIMITS.maxHillRadius, 4) * 100) / 100,
      height: Math.round(num(x.height, 0.2, LIMITS.maxHillHeight, 2) * 100) / 100,
    }));
  return hills.length ? { hills } : 'flat';
}
