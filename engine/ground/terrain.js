// Terrain generator: mountains, a sea and painted water.
// Everything here is a pure function of the terrain settings, so the same settings always give the same land.
//
// terrain = {
//   seed: 0..2^31-1,
//   mountains: [{ at: [x, z], peaks: 1-8, height: 0.5-12, spread: 2-40, seed }],   up to 16
//   sea: { side: 'none' | 'north' | 'south' | 'east' | 'west' | 'around', size: 1-40 },
//   water: [[x, z], ...],   cells of painted water (ponds, rivers), up to 4000
// }
// north is the z = 0 edge, south the z = depth edge, west x = 0, east x = width. 'around' makes an island.
import { makeRng } from '../core/rng.js';

export const SEA_SIDES = ['none', 'north', 'south', 'east', 'west', 'around'];
export const SEA_LEVEL = -0.12; // water surface height
export const SEA_DEPTH = 0.8;   // how deep the seabed goes
export const BEACH = 1.2;       // cells of sand along the shore
export const ROCK_AT = 5.5;     // ground higher than this is bare rock
export const SNOW_AT = 8.5;     // and higher than this has snow
export const MAX_MOUNTAINS = 16;
export const MAX_WATER = 4000;

const smooth = u => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };

// Each mountain becomes a list of round hills: its main peaks spread around its center, and smaller shoulders around each peak.
export function mountainHills(terrain, width, depth) {
  const out = [];
  for (const m of (terrain && terrain.mountains) || []) {
    const rng = makeRng((m.seed ^ 0x5eed) >>> 0);
    const spread = m.spread, height = m.height;
    const [cx, cz] = m.at;
    for (let i = 0; i < m.peaks; i++) {
      const a = rng() * Math.PI * 2, r = i === 0 ? 0 : spread * (0.25 + 0.4 * rng());
      const px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r;
      const ph = height * (i === 0 ? 1 : 0.55 + 0.4 * rng());
      out.push({ at: [px, pz], radius: spread * (0.45 + 0.25 * rng()), height: ph });
      for (let k = 0; k < 3; k++) {
        const b = rng() * Math.PI * 2, s = spread * (0.2 + 0.3 * rng());
        out.push({ at: [px + Math.cos(b) * s, pz + Math.sin(b) * s], radius: spread * (0.2 + 0.15 * rng()), height: ph * (0.12 + 0.18 * rng()) });
      }
    }
  }
  return out;
}

// Signed distance to the shore: below 0 is sea, above 0 is land. null when there is no sea.
export function shoreField(terrain, width, depth) {
  const sea = terrain && terrain.sea;
  if (!sea || !sea.side || sea.side === 'none') return null;
  const rng = makeRng((terrain.seed ^ 0xc0a57) >>> 0);
  const p = [rng(), rng(), rng()];
  const size = sea.size;
  // A wavy shoreline: three sine waves with phases from the seed, at most about a third of the sea size.
  const waveOf = t => size * (0.2 * Math.sin(2 * Math.PI * (1.0 * t + p[0])) + 0.12 * Math.sin(2 * Math.PI * (2.3 * t + p[1])) + 0.07 * Math.sin(2 * Math.PI * (4.7 * t + p[2])));
  // The shore is asked about the same few thousand points along it again and again; each answer is kept (0.66)
  const memo = new Map();
  const wave = t => { let v = memo.get(t); if (v === undefined) { v = waveOf(t); if (memo.size < 65536) memo.set(t, v); } return v; };
  switch (sea.side) {
    case 'north': return (x, z) => z - (size + wave(x / width));
    case 'south': return (x, z) => (depth - z) - (size + wave(x / width));
    case 'west': return (x, z) => x - (size + wave(z / depth));
    case 'east': return (x, z) => (width - x) - (size + wave(z / depth));
    case 'around': return (x, z) => {
      const a = Math.atan2(z - depth / 2, x - width / 2) / (2 * Math.PI) + 0.5;
      // Integer frequencies so the shore closes up all the way round
      const w = size * (0.2 * Math.sin(2 * Math.PI * (2 * a + p[0])) + 0.12 * Math.sin(2 * Math.PI * (3 * a + p[1])) + 0.07 * Math.sin(2 * Math.PI * (5 * a + p[2])));
      return Math.min(x, z, width - x, depth - z) - (size + w);
    };
    default: return null;
  }
}

// Signed distance to painted water cells: below 0 inside the water, above 0 on land (capped at 3 cells).
// Sampled every half cell and read back with bilinear blending, so it stays cheap for big grounds.
export function waterField(terrain, width, depth) {
  const cells = terrain && terrain.water;
  if (!cells || !cells.length) return null;
  let wet = new Uint8Array(width * depth);
  for (const [x, z] of cells) wet[z * width + x] = 1;
  const isWet = (x, z) => x >= 0 && z >= 0 && x < width && z < depth && wet[z * width + x] === 1;
  // distance from point (px, pz) to the square of cell (x, z)
  const toCell = (px, pz, x, z) => Math.hypot(Math.max(x - px, 0, px - (x + 1)), Math.max(z - pz, 0, pz - (z + 1)));
  const R = 3, sw = width * 2 + 1, sd = depth * 2 + 1;
  // Cells with a wet cell within R (0.66): a dry cell far from all water is R away, with nothing to look for
  const near = new Uint8Array(width * depth);
  for (const [x, z] of cells) for (let b = Math.max(0, z - R); b <= Math.min(depth - 1, z + R); b++) near.fill(1, b * width + Math.max(0, x - R), b * width + Math.min(width - 1, x + R) + 1);
  // Every sample starts R away; only the samples in near cells are worked out (0.68: a 2000 x 2000 ground has
  // sixteen million samples, nearly all far from water). Sample (i, j) lies in cell (i / 2, j / 2), the last row and
  // column of samples in the last cell.
  // 0.89: the samples are kept in tiles of 64 x 64, and only tiles near water are kept at all; a tile that is not
  // kept reads R everywhere. A 2000 x 2000 ground with a few ponds needs a few MB instead of 64 MB.
  const T = 64, tw = Math.ceil(sw / T), tiles = new Map();
  const put = (i, j, v) => {
    const k = (j >> 6) * tw + (i >> 6);
    let t = tiles.get(k);
    if (!t) tiles.set(k, t = new Float32Array(T * T).fill(R));
    t[(j & 63) * T + (i & 63)] = v;
  };
  const at = (i, j) => { const t = tiles.get((j >> 6) * tw + (i >> 6)); return t ? t[(j & 63) * T + (i & 63)] : R; };
  for (let cz = 0; cz < depth; cz++) for (let cx = 0; cx < width; cx++) {
    if (!near[cz * width + cx]) continue;
    const jEnd = cz === depth - 1 ? 2 * cz + 2 : 2 * cz + 1, iEnd = cx === width - 1 ? 2 * cx + 2 : 2 * cx + 1;
    for (let j = 2 * cz; j <= jEnd; j++) for (let i = 2 * cx; i <= iEnd; i++) sample(i, j, cx, cz);
  }
  function sample(i, j, cx, cz) {
    const px = i / 2, pz = j / 2;
    const inside = isWet(cx, cz); // on a wet/dry border the distance is 0 either way
    let best = R;
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
      // Inside: the nearest dry cell (outside the ground counts as dry). Outside: the nearest wet cell.
      if (inside === isWet(x, z)) continue;
      best = Math.min(best, toCell(px, pz, x, z));
    }
    put(i, j, inside ? -best : best);
  }
  wet = null;
  return (x, z) => {
    const fx = Math.min(sw - 1.001, Math.max(0, x * 2)), fz = Math.min(sd - 1.001, Math.max(0, z * 2));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = at(i + 1, j + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  };
}

// Height of the ground from the land height (hills and mountains) and the shore distance.
// Land eases down to 0 over the 2.5 cells before the shore; the seabed slopes to SEA_DEPTH over 1.5 cells.
export function shapeHeight(land, s) {
  if (s === null) return land;
  if (s >= 0) return land * smooth(s / 2.5);
  return -SEA_DEPTH * smooth(-s / 1.5);
}

export function normalizeTerrain(t, width, depth) {
  if (!t || typeof t !== 'object') return null;
  const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
  const r2 = v => Math.round(v * 100) / 100;
  const seed = Math.round(num(t.seed, 0, 2 ** 31 - 1, 1));
  // A single mountain object (an early 0.5 draft) still reads as one mountain.
  let list = Array.isArray(t.mountains) ? t.mountains : t.mountains && typeof t.mountains === 'object' ? [{ seed, ...t.mountains }] : [];
  const mountains = [];
  for (const m of list) {
    if (!m || typeof m !== 'object' || mountains.length >= MAX_MOUNTAINS) continue;
    const peaks = Math.round(num(m.peaks, 0, 8, 1));
    if (!peaks) continue;
    const ms = Math.round(num(m.seed, 0, 2 ** 31 - 1, seed + mountains.length));
    let at = Array.isArray(m.at) ? m.at : null;
    if (!at) { const rng = makeRng((ms ^ 0x5eed) >>> 0); at = [width * (0.3 + 0.4 * rng()), depth * (0.3 + 0.4 * rng())]; }
    mountains.push({
      at: [r2(num(at[0], 0, width, width / 2)), r2(num(at[1], 0, depth, depth / 2))],
      peaks, height: r2(num(m.height, 0.5, 12, 4)), spread: r2(num(m.spread, 2, 40, 8)), seed: ms,
    });
  }
  const s = t.sea && typeof t.sea === 'object' ? t.sea : {};
  const side = SEA_SIDES.includes(s.side) ? s.side : 'none';
  const maxSea = Math.max(1, Math.floor(Math.min(width, depth) / 2) - 2);
  const sea = { side, size: r2(num(s.size, 1, Math.min(40, maxSea), Math.min(4, maxSea))) };
  const seen = new Set(), water = [];
  for (const c of Array.isArray(t.water) ? t.water : []) {
    if (!Array.isArray(c) || water.length >= MAX_WATER) continue;
    const x = Math.floor(Number(c[0])), z = Math.floor(Number(c[1]));
    if (!(x >= 0 && z >= 0 && x < width && z < depth) || seen.has(z * width + x)) continue;
    seen.add(z * width + x); water.push([x, z]);
  }
  water.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  if (!mountains.length && side === 'none' && !water.length) return null;
  return { seed, mountains, sea, water };
}
