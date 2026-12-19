// Base color per tile kind for each season. Summer uses the palette colors as they are.
import { roadCells } from '../roads/roads.js';
import { roadAxis } from '../core/scene.js';
import { mountainHills, shoreField, waterField, shapeHeight, SEA_LEVEL, SEA_DEPTH, BEACH, ROCK_AT, SNOW_AT } from './terrain.js';
const KINDS = ['grass', 'path', 'soil', 'water', 'road', 'sand', 'rock', 'snow', 'seabed'];
export const MAX_HEIGHT = 12;
// Ground chunks (0.63): the top surface is drawn as squares of CHUNK x CHUNK cells. A ground up to CHUNK cells on a
// side is one square, as before. A ground with more than LAZY_OVER squares builds a square's shape only when the
// camera can see it, and lets the shapes of squares out of view go again once more than KEEP_BUILT are built.
export const CHUNK = 64, LAZY_OVER = 16, KEEP_BUILT = 48;
// Far squares (0.64): a hilly square that the camera sees from far away is drawn from every 2nd, 4th or 8th corner
// height, with a thin wall along its edges that hides the seam with its neighbours. The step goes by how many pixels
// one cell covers there: 6 or more, every corner (as before); 3 to 6, every 2nd; 1.5 to 3, every 4th; under that,
// every 8th. A flat square is already a few big triangles and always stays as it is.
export const LOD_PX = [6, 3, 1.5];
export function lodStep(cellPx) { return cellPx >= LOD_PX[0] ? 1 : cellPx >= LOD_PX[1] ? 2 : cellPx >= LOD_PX[2] ? 4 : 8; }
// Far blocks (0.69): the graphics card pays for every mesh it is asked to draw, and seen whole, a 2000 x 2000 ground
// was about a thousand squares. On a ground of more than BLOCK_OVER squares, a block of BLOCK x BLOCK squares where one
// cell covers under 3 pixels even at its nearest point is drawn as one coarse mesh (every 4th corner; under 1.5 pixels
// every 8th, under 0.75 every 16th), with the same walls along its edges as a far square. Closer than that, each
// square is drawn on its own as before. KEEP_BLOCKS built blocks out of view are kept for when they come back.
export const BLOCK = 4, BLOCK_OVER = 64, KEEP_BLOCKS = 24;
export function blockStep(cellPx) { return cellPx >= LOD_PX[1] ? 0 : cellPx >= LOD_PX[2] ? 4 : cellPx >= LOD_PX[2] / 2 ? 8 : 16; }
const POND_LEVEL = -0.08, POND_BANK = -0.18, POND_DEPTH = -0.55;
const SEASON_GROUND = {
  spring: { grass: '#98c96c', path: '#d0c3a4', water: '#64a8cb' },
  summer: {},
  autumn: { grass: '#b2a35a', path: '#c8b691', soil: '#86603f', water: '#5893b4' },
  winter: { grass: '#eef2f4', path: '#d8dcdd', soil: '#cdd2d4', water: '#a8c6d6', road: '#b9bdc0', sand: '#e4e2da', rock: '#e6eaec' },
};
const SEA_COLOR = { spring: '#4f97c2', summer: '#3f8fc0', autumn: '#4a7f9f', winter: '#7fa3b8' };

// Ground: an a×b grid, 1 cell = 1 unit. Cell (x, z) is centered at world (x+0.5-w/2, 0, z+0.5-d/2).
export function createGround(THREE, g, rng, palette) {
  const w = g.width, d = g.depth;
  const group = new THREE.Group();
  group.name = 'ground';

  // Top surface (0.41): the shape comes from the heights (topShape below) and each cell's color from a small
  // texture with one texel per cell, so a flat stretch of ground is a few big triangles, not two per cell.
  // 0.63: in squares of CHUNK cells (chunks below), all in the group `top`.
  // Tile kind per cell (later areas paint over earlier ones). Terrain (sand, rock, snow, seabed) is laid over these
  // from the heights, in applyHeights, so baseKinds keeps what the scene file painted.
  const baseKinds = new Array(w * d).fill('grass');
  const kinds = baseKinds;
  // Per-cell color jitter (hue, saturation, lightness) is fixed once; a season change only swaps base colors and repaints.
  // The random numbers are kept (0.41), so new roads can set their cells' jitter without building the ground again.
  // A ground bigger than 400 x 400 (0.89) keeps none of this: its jitter is worked out from the cell's number when
  // needed, and its colors are kept in bytes, not floats. That is about 230 MB less on a 2000 x 2000 ground; the
  // colors differ by less than a byte step, and the jitter pattern is another one than before.
  const big = w * d > 400 * 400;
  const draws = big ? null : new Float64Array(w * d * 3);
  if (!big) for (let i = 0; i < w * d * 3; i++) draws[i] = rng();
  const salt = big ? Math.floor(rng() * 4294967296) >>> 0 : 0;
  const draw = n => { let x = (n ^ salt) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x7feb352d); x = Math.imul(x ^ (x >>> 15), 0x846ca68b); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  const jit = big ? null : new Float32Array(w * d * 3);
  const J = [0, 0, 0];
  function jitAt(i) {
    if (!big) { J[0] = jit[i * 3]; J[1] = jit[i * 3 + 1]; J[2] = jit[i * 3 + 2]; return J; }
    const j = baseKinds[i] === 'grass' ? 0.06 : baseKinds[i] === 'road' ? 0.012 : 0.03;
    J[0] = (draw(i * 3) - 0.5) * 0.015; J[1] = (draw(i * 3 + 1) - 0.5) * j; J[2] = (draw(i * 3 + 2) - 0.5) * j;
    return J;
  }
  function layBase(roads, hidden = null) {
    baseKinds.fill('grass');
    for (const t of g.tiles || []) {
      const [ax, az, aw, ad] = t.area;
      for (let z = az; z < Math.min(d, az + ad); z++) for (let x = ax; x < Math.min(w, ax + aw); x++) baseKinds[z * w + x] = t.type;
    }
    // Roads paint over tile kinds, except where a tunnel runs under the hill (0.59: hidden(x, z) says where)
    for (const r of roads || []) for (const [x, z] of roadCells({ ...r, axis: roadAxis(r) }, w, d)) if (!(hidden && hidden(x, z))) baseKinds[z * w + x] = 'road';
    if (!big) for (let i = 0; i < w * d; i++) {
      const j = kinds[i] === 'grass' ? 0.06 : kinds[i] === 'road' ? 0.012 : 0.03;
      jit[i * 3] = (draws[i * 3] - 0.5) * 0.015; jit[i * 3 + 1] = (draws[i * 3 + 1] - 0.5) * j; jit[i * 3 + 2] = (draws[i * 3 + 2] - 0.5) * j;
    }
  }
  layBase(g.roads);
  const shownKinds = baseKinds.slice();
  const seasonBase = {};
  for (const [season, cols] of Object.entries(SEASON_GROUND)) {
    seasonBase[season] = {};
    for (const k of KINDS) seasonBase[season][k] = new THREE.Color(cols[k] || palette.colors[k] || palette.colors.grass);
  }
  const c = new THREE.Color();
  // On a big ground (0.89) colors are bytes, 0 to 255 for 0 to 1
  const S = big ? 255 : 1;
  const keep = v => big ? Math.round(v * 255) : v;
  function cellColors(season) {
    const out = big ? new Uint8Array(w * d * 3) : new Float32Array(w * d * 3);
    const base = seasonBase[season] || seasonBase.summer;
    for (let i = 0; i < w * d; i++) {
      const jj = jitAt(i);
      c.copy(base[shownKinds[i]]).offsetHSL(jj[0], jj[1], jj[2]);
      out[i * 3] = keep(c.r); out[i * 3 + 1] = keep(c.g); out[i * 3 + 2] = keep(c.b);
    }
    return out;
  }
  // Cell colors: texel (x, z) is cell (x, z), in the same linear values vertex colors had before 0.41
  const colors = big ? new Uint8Array(w * d * 4) : new Float32Array(w * d * 4);
  const cellTex = new THREE.DataTexture(colors, w, d, THREE.RGBAFormat, big ? THREE.UnsignedByteType : THREE.FloatType);
  cellTex.magFilter = cellTex.minFilter = THREE.NearestFilter;
  cellTex.generateMipmaps = false;
  cellTex.colorSpace = THREE.NoColorSpace;
  function paint(cells) {
    for (let i = 0, k = 0; i < w * d; i++, k += 4) { colors[k] = cells[i * 3]; colors[k + 1] = cells[i * 3 + 1]; colors[k + 2] = cells[i * 3 + 2]; colors[k + 3] = S; }
    cellTex.needsUpdate = true;
  }
  let season = 'summer';
  let shown = cellColors(season), from = shown, to = shown, blend = 1, mixed = null, sinceRepaint = 0;
  paint(shown);
  // Repaints only some cells (0.68: an edit on a 2000 x 2000 ground used to work out all four million colors):
  // each(fn) calls fn(i) for every cell to repaint. While a season change is still blending, everything is repainted.
  function recolor(each) {
    if (blend < 1 || shown !== to) { shown = to = from = cellColors(season); blend = 1; paint(shown); return; }
    const base = seasonBase[season] || seasonBase.summer;
    each(i => {
      const jj = jitAt(i);
      c.copy(base[shownKinds[i]]).offsetHSL(jj[0], jj[1], jj[2]);
      const r = keep(c.r), gg = keep(c.g), bb = keep(c.b);
      shown[i * 3] = r; shown[i * 3 + 1] = gg; shown[i * 3 + 2] = bb;
      colors[i * 4] = r; colors[i * 4 + 1] = gg; colors[i * 4 + 2] = bb; colors[i * 4 + 3] = S;
    });
    cellTex.needsUpdate = true;
  }
  const rectCells = r => fn => { for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) fn(z * w + x); };

  // Height: hand-made hills plus the generated terrain (mountains and sea).
  // Without a sea, the ground eases back to 0 within 2 cells of the edge.
  // shore(x, z): signed distance to the nearest water, sea or painted (below 0 = in the water). null when there is none.
  let hills = [], terrain = null, mtn = [], shore = null, seaS = null, pond = null;
  function sumHills(list, gx, gz) {
    let h = 0;
    for (const hl of list) {
      // A hill this point is not within reach of adds nothing (0.66: a big ground asks this four million times)
      const ax = gx - hl.at[0], az = gz - hl.at[1];
      if (ax >= hl.radius || -ax >= hl.radius || az >= hl.radius || -az >= hl.radius) continue;
      const s = Math.hypot(ax, az) / hl.radius;
      if (s < 1) h += hl.height * 0.5 * (1 + Math.cos(Math.PI * s));
    }
    return h;
  }
  function heightAt(gx, gz) {
    if (!hills.length && !mtn.length && !shore) return 0;
    let h = sumHills(hills, gx, gz) + sumHills(mtn, gx, gz);
    const e = Math.min(1, Math.max(0, Math.min(gx, gz, w - gx, d - gz) / 2));
    const land = Math.max(0, h * e * e * (3 - 2 * e));
    let y = seaS ? shapeHeight(land, seaS(gx, gz)) : land;
    if (pond) {
      // The ground has one height per cell corner, so a pond's border corners already sit under the water line:
      // the pond surface then covers whole cells, and the land around it eases down to the bank.
      const p = pond(gx, gz);
      if (p <= 0.001) y = Math.min(y, POND_BANK + (POND_DEPTH - POND_BANK) * (-p > 1 ? 1 : (-p) * (-p) * (3 + 2 * p)));
      else if (y > 0) y *= Math.min(1, p / 1.5) ** 2 * (3 - 2 * Math.min(1, p / 1.5));
    }
    return Math.min(MAX_HEIGHT, y);
  }
  // A cell is water (sea or painted) when the middle of the cell is past the shore. layKinds keeps the answer for
  // every cell (0.41), as it works out the shore there anyway.
  const waterCells = new Uint8Array(w * d);
  const isWater = (x, z) => !!shore && x >= 0 && z >= 0 && x < w && z < d && waterCells[z * w + x] === 1;
  // What the height makes of a cell's middle (0: not worked out yet, 1: nothing, 2: rock, 3: snow), kept until the
  // heights change (0.66), so laying new roads does not work out four million heights again
  const highKind = new Uint8Array(w * d);
  // r (0.68): only the cells x0..x1, z0..z1 (inclusive); the whole ground when left out
  function layKinds(r = null) {
    const x0 = r ? r.x0 : 0, z0 = r ? r.z0 : 0, x1 = r ? r.x1 : w - 1, z1 = r ? r.z1 : d - 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) layKindAt(x, z);
  }
  function layKindAt(x, z) {
    {
      const i = z * w + x, b = baseKinds[i];
      let k = b;
      const s = shore ? shore(x + 0.5, z + 0.5) : Infinity;
      waterCells[i] = s < 0 ? 1 : 0;
      const ss = seaS ? seaS(x + 0.5, z + 0.5) : Infinity; // beaches only along the sea, not around ponds
      if (pond && pond(x + 0.5, z + 0.5) < 0) k = 'water';
      else if (s < 0) k = 'seabed';
      else if (b === 'road' || b === 'water' || b === 'path') k = b;
      else if (ss < BEACH) k = 'sand';
      else {
        if (!highKind[i]) { const hc = heightAt(x + 0.5, z + 0.5); highKind[i] = hc >= SNOW_AT ? 3 : hc >= ROCK_AT ? 2 : 1; }
        if (highKind[i] === 3) k = 'snow'; else if (highKind[i] === 2) k = 'rock';
      }
      shownKinds[i] = k;
    }
  }
  let minHeight = 0, H = null;
  const W1 = w + 1;
  // The squares (0.63), row by row from low z. Each knows its cells, its lowest and highest corner and its mesh,
  // which is null while its shape is not built. A shape stops at its square's edge: flat stretches are joined only
  // inside one square, and two squares share the corner heights on their common edge, so they meet with no crack.
  const cw = Math.ceil(w / CHUNK), cdn = Math.ceil(d / CHUNK);
  const lazy = cw * cdn > LAZY_OVER;
  const top = new THREE.Group();
  top.name = 'ground-top';
  const chunks = [];
  for (let cz = 0; cz < cdn; cz++) for (let cx = 0; cx < cw; cx++) {
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    chunks.push({ cx, cz, x0, z0, x1: Math.min(w, x0 + CHUNK), z1: Math.min(d, z0 + CHUNK), lo: 0, hi: 0, mesh: null, wanted: !lazy, seen: 0, step: 1, want: 1, full: 0 });
  }
  // The blocks of squares drawn as one when far away (0.69, BLOCK above); none on a ground of BLOCK_OVER squares or fewer
  const blocky = cw * cdn > BLOCK_OVER;
  const blocks = [];
  if (blocky) for (let bz = 0; bz < Math.ceil(cdn / BLOCK); bz++) for (let bx = 0; bx < Math.ceil(cw / BLOCK); bx++) {
    const list = [];
    for (let cz = bz * BLOCK; cz < Math.min(cdn, (bz + 1) * BLOCK); cz++) for (let cx = bx * BLOCK; cx < Math.min(cw, (bx + 1) * BLOCK); cx++) list.push(chunks[cz * cw + cx]);
    const b = { bx, bz, chunks: list, x0: list[0].x0, z0: list[0].z0, x1: list[list.length - 1].x1, z1: list[list.length - 1].z1, mesh: null, step: 0, want: 0, on: false, seen: 0 };
    for (const ch of list) ch.block = b;
    blocks.push(b);
  }
  // A square draws its own mesh when it is seen and its block is not drawn as one
  const own = ch => ch.wanted && !(ch.block && ch.block.on);
  let topMat = null, viewTick = 0;
  function buildBlock(b) {
    const geo = coarseShape(THREE, w, d, H, b.x0, b.z0, b.x1, b.z1, b.want);
    b.step = b.want;
    if (b.mesh) { b.mesh.geometry.dispose(); b.mesh.geometry = geo; return; }
    const m = new THREE.Mesh(geo, topMat);
    m.receiveShadow = true;
    m.name = `ground-block ${b.bx},${b.bz}`;
    m.userData.block = [b.bx, b.bz];
    m.matrixAutoUpdate = false;
    b.mesh = m;
    top.add(m);
  }
  function dropBlock(b) {
    if (!b.mesh) return;
    top.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; b.step = 0;
  }
  function buildChunk(ch) {
    // A flat square, or one seen close, gets its full shape; a far hilly one its coarse shape (0.64)
    // A coarse shape is used only when it has fewer triangles than the full one: a square that is mostly flat with
    // one small hill is lighter in full. The full count is learned once for each set of heights (ch.full).
    ch.step = ch.hi > ch.lo ? ch.want : 1;
    let geo = null;
    if (ch.step > 1) {
      geo = coarseShape(THREE, w, d, H, ch.x0, ch.z0, ch.x1, ch.z1, ch.step);
      if (ch.full === 0) { const f = topShape(THREE, w, d, H, ch.x0, ch.z0, ch.x1, ch.z1); ch.full = f.index.count; f.dispose(); }
      if (geo.index.count >= ch.full) { geo.dispose(); geo = null; }
    }
    if (!geo) geo = topShape(THREE, w, d, H, ch.x0, ch.z0, ch.x1, ch.z1);
    if (geo.userData.step === undefined) geo.userData.step = 1;
    if (geo.userData.step === 1) ch.full = geo.index.count;
    if (ch.mesh) { ch.mesh.geometry.dispose(); ch.mesh.geometry = geo; return; }
    const m = new THREE.Mesh(geo, topMat);
    m.receiveShadow = true;
    m.name = chunks.length === 1 ? 'ground-top' : `ground-top ${ch.cx},${ch.cz}`;
    m.userData.chunk = [ch.cx, ch.cz];
    m.matrixAutoUpdate = false;
    ch.mesh = m;
    top.add(m);
  }
  function dropChunk(ch) {
    if (!ch.mesh) return;
    top.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null;
  }
  function chunkHeights() {
    for (const ch of chunks) {
      let lo = Infinity, hi = -Infinity;
      for (let z = ch.z0; z <= ch.z1; z++) for (let x = ch.x0; x <= ch.x1; x++) { const y = H[z * W1 + x]; if (y < lo) lo = y; if (y > hi) hi = y; }
      ch.lo = lo; ch.hi = hi; ch.full = 0;
    }
  }
  // Builds what is wanted, shows only that, and lets the oldest shapes out of view go past KEEP_BUILT
  function syncChunks() {
    if (!topMat) return;
    for (const ch of chunks) {
      if (own(ch)) {
        if (!ch.mesh || ch.step !== (ch.hi > ch.lo ? ch.want : 1)) buildChunk(ch);
        ch.mesh.visible = true; ch.seen = viewTick;
      }
      else if (ch.mesh) ch.mesh.visible = false;
    }
    for (const b of blocks) {
      if (b.on) {
        if (!b.mesh || b.step !== b.want) buildBlock(b);
        b.mesh.visible = true; b.seen = viewTick;
      } else if (b.mesh) b.mesh.visible = false;
    }
    if (!lazy) return;
    const built = chunks.filter(ch => ch.mesh && !own(ch)).sort((a, b) => a.seen - b.seen);
    let n = chunks.filter(ch => ch.mesh).length;
    for (const ch of built) { if (n <= KEEP_BUILT) break; dropChunk(ch); n--; }
    const spare = blocks.filter(b => b.mesh && !b.on).sort((a, c) => a.seen - c.seen);
    for (let i = 0; i < spare.length - KEEP_BLOCKS; i++) dropBlock(spare[i]);
  }
  // The ground's shape from the height at every cell corner (0.41). A cell whose four corners are level is flat;
  // flat cells at the same height are joined into rectangles, each drawn as a fan around its middle through every
  // grid point on its edge (so it meets its neighbours point for point and leaves no cracks). A single flat cell
  // and every sloped cell keep the two triangles they always had, split the same way.
  // r (0.68): only the corners x0..x1, z0..z1 (inclusive) can have changed; the rest keep their heights, shapes and
  // colors. Left out (or before the first heights), everything is worked out.
  function applyHeights(r = null) {
    if (r && H) return applyHeightsIn(r);
    H = new Float32Array(W1 * (d + 1));
    minHeight = 0;
    for (let z = 0; z <= d; z++) for (let x = 0; x <= w; x++) { const y = heightAt(x, z); H[z * W1 + x] = y; if (y < minHeight) minHeight = y; }
    chunkHeights();
    // New heights: the squares on show get their new shape now, the rest let theirs go and build it when seen
    for (const ch of chunks) { if (own(ch) && topMat) buildChunk(ch); else dropChunk(ch); }
    for (const b of blocks) { if (b.on && topMat) buildBlock(b); else dropBlock(b); }
    highKind.fill(0);
    layKinds();
    shown = to = from = cellColors(season); blend = 1; paint(shown);
    if (sides) updateSides();
  }
  function applyHeightsIn(r) {
    const x0 = Math.max(0, r.x0), z0 = Math.max(0, r.z0), x1 = Math.min(w, r.x1), z1 = Math.min(d, r.z1);
    if (x0 > x1 || z0 > z1) return;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) H[z * W1 + x] = heightAt(x, z);
    minHeight = 0;
    for (let i = 0; i < H.length; i++) if (H[i] < minHeight) minHeight = H[i];
    for (const ch of chunks) {
      if (ch.x1 < x0 || ch.x0 > x1 || ch.z1 < z0 || ch.z0 > z1) continue;
      let lo = Infinity, hi = -Infinity;
      for (let z = ch.z0; z <= ch.z1; z++) for (let x = ch.x0; x <= ch.x1; x++) { const y = H[z * W1 + x]; if (y < lo) lo = y; if (y > hi) hi = y; }
      ch.lo = lo; ch.hi = hi; ch.full = 0;
      if (own(ch) && topMat) buildChunk(ch); else dropChunk(ch);
    }
    for (const b of blocks) {
      if (b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue;
      if (b.on && topMat) buildBlock(b); else dropBlock(b);
    }
    // The cells that touch a changed corner
    const cells = { x0: Math.max(0, x0 - 1), z0: Math.max(0, z0 - 1), x1: Math.min(w - 1, x1), z1: Math.min(d - 1, z1) };
    for (let z = cells.z0; z <= cells.z1; z++) highKind.fill(0, z * w + cells.x0, z * w + cells.x1 + 1);
    layKinds(cells);
    recolor(rectCells(cells));
    if (sides) updateSides();
  }
  // The corners a change of hills reaches (0.68): false when nothing changed, 'all' when it is most of the ground
  function reachOf(list) {
    if (!list.length) return false;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const h of list) {
      x0 = Math.min(x0, h.at[0] - h.radius); z0 = Math.min(z0, h.at[1] - h.radius);
      x1 = Math.max(x1, h.at[0] + h.radius); z1 = Math.max(z1, h.at[1] + h.radius);
    }
    return { x0: Math.floor(x0) - 1, z0: Math.floor(z0) - 1, x1: Math.ceil(x1) + 1, z1: Math.ceil(z1) + 1 };
  }
  // The things in only one of two lists (counted, so two like hills are two)
  function onlyInOne(a, b, key) {
    const left = new Map();
    for (const v of a) { const k = key(v); left.set(k, [...(left.get(k) || []), v]); }
    const out = [];
    for (const v of b) { const k = key(v), l = left.get(k); if (l && l.length) l.pop(); else out.push(v); }
    for (const l of left.values()) out.push(...l);
    return out;
  }
  const hillKey = h => `${h.at[0]},${h.at[1]},${h.radius},${h.height}`;
  function union(a, b) {
    if (a === 'all' || b === 'all') return 'all';
    if (!a) return b; if (!b) return a;
    return { x0: Math.min(a.x0, b.x0), z0: Math.min(a.z0, b.z0), x1: Math.max(a.x1, b.x1), z1: Math.max(a.z1, b.z1) };
  }
  // Works out again only what a change reaches; a reach over a quarter of the ground works out everything
  function applyReach(r) {
    if (!r) return;
    if (r === 'all' || (Math.min(w, r.x1) - Math.max(0, r.x0)) * (Math.min(d, r.z1) - Math.max(0, r.z0)) > w * d / 4) applyHeights();
    else applyHeights(r);
  }
  function setHillsData(heights) {
    const next = heights && Array.isArray(heights.hills) ? heights.hills.map(h => ({ ...h, at: [...h.at] })) : [];
    const r = H ? reachOf(onlyInOne(hills, next, hillKey)) : 'all';
    hills = next;
    applyReach(r);
  }
  // What a change of terrain reaches (0.68): mountains by their hills, painted water by the cells near it (the
  // water's pull on the land reaches 3 cells, its bank 1.5 more), a sea everywhere
  function terrainReach(a, b) {
    const seaOf = t => (t && t.sea && t.sea.side !== 'none' ? `${t.sea.side},${t.sea.size},${t.seed}` : '');
    if (seaOf(a) !== seaOf(b)) return 'all';
    const mKey = m => JSON.stringify(m);
    const moved = onlyInOne((a && a.mountains) || [], (b && b.mountains) || [], mKey);
    let r = reachOf(mountainHills({ mountains: moved }, w, d));
    const wet = onlyInOne((a && a.water) || [], (b && b.water) || [], ([x, z]) => z * w + x);
    if (wet.length) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of wet) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, z + 1); }
      r = union(r, { x0: x0 - 6, z0: z0 - 6, x1: x1 + 6, z1: z1 + 6 });
    }
    return r;
  }
  function setTerrainData(t) {
    terrain = t || null; mtn = mountainHills(terrain, w, d);
    seaS = shoreField(terrain, w, d); pond = waterField(terrain, w, d);
    shore = seaS && pond ? (x, z) => Math.min(seaS(x, z), pond(x, z)) : seaS || pond;
  }
  let sides = null;
  setTerrainData(g.terrain);
  setHillsData(g.heights);

  // Grid lines are a repeating mipmapped texture, not Line objects,
  // so they fade smoothly at a distance instead of shimmering on phones.
  const gridTex = makeGridTexture(THREE, w, d);
  topMat = cellColored(THREE, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, map: gridTex }), cellTex, w, d);
  syncChunks();
  group.add(top);
  const chunkBall = new THREE.Sphere(), chunkBox = new THREE.Box3();
  const hitPoint = new THREE.Vector3();

  // Soil sides and plinth, for the diorama look
  // The soil top sat almost level with the grass and flickered on phones (z-fighting),
  // so the soil top is lowered by 0.02 and pushed back in depth.
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), palette.mat('soil', { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
  soil.receiveShadow = true;
  group.add(soil);
  // Side walls that follow the ground's edge down to the soil, so a sea or a slope at the edge shows no gap.
  // Where the edge is under the sea, a glassy water wall stands from the seabed up to the water surface.
  const sideGeo = new THREE.BufferGeometry(), waterSideGeo = new THREE.BufferGeometry();
  const edgePts = [];
  for (let x = 0; x <= w; x++) edgePts.push([x, 0, 0, -1]);
  for (let z = 0; z <= d; z++) edgePts.push([w, z, 1, 0]);
  for (let x = w; x >= 0; x--) edgePts.push([x, d, 0, 1]);
  for (let z = d; z >= 0; z--) edgePts.push([0, z, -1, 0]);
  const BOTTOM = -1;
  function stripPositions(topOf, bottomOf) {
    const arr = [];
    for (let i = 0; i < edgePts.length - 1; i++) {
      const [x0, z0] = edgePts[i], [x1, z1] = edgePts[i + 1];
      if (x0 === x1 && z0 === z1) continue;
      const a = [x0 - w / 2, z0 - d / 2], b = [x1 - w / 2, z1 - d / 2];
      const ta = topOf(x0, z0), tb = topOf(x1, z1), ba = bottomOf(x0, z0), bb = bottomOf(x1, z1);
      arr.push(a[0], ta, a[1], a[0], ba, a[1], b[0], tb, b[1]);
      arr.push(b[0], tb, b[1], a[0], ba, a[1], b[0], bb, b[1]);
    }
    return new Float32Array(arr);
  }
  function updateSides() {
    sideGeo.setAttribute('position', new THREE.BufferAttribute(stripPositions((x, z) => heightAt(x, z), () => BOTTOM), 3));
    sideGeo.computeVertexNormals();
    waterSideGeo.setAttribute('position', new THREE.BufferAttribute(stripPositions(() => SEA_LEVEL, (x, z) => Math.min(SEA_LEVEL, heightAt(x, z))), 3));
    waterSideGeo.computeVertexNormals();
    // Soil block top sits just below the lowest ground, so it never shows through the sea.
    const top = Math.min(-0.02, minHeight - 0.02);
    soil.scale.y = top - BOTTOM;
    soil.position.y = (top + BOTTOM) / 2;
    waterSide.visible = sea.visible = !!seaS;
    // Pond surface: one quad per painted water cell, a little above the sea line
    const cells = (terrain && terrain.water) || [];
    const arr = new Float32Array(cells.length * 18);
    let k = 0;
    for (const [x, z] of cells) {
      const x0 = x - w / 2, z0 = z - d / 2, x1 = x0 + 1, z1 = z0 + 1, y = POND_LEVEL;
      arr.set([x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1], k); k += 18;
    }
    pondGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    pondGeo.computeVertexNormals();
    pondGeo.computeBoundingSphere();
    ponds.visible = cells.length > 0;
  }
  const sideMesh = new THREE.Mesh(sideGeo, palette.mat('soil', { side: THREE.DoubleSide }));
  sideMesh.receiveShadow = true;
  group.add(sideMesh);
  const seaMat = new THREE.MeshStandardMaterial({ color: SEA_COLOR.summer, transparent: true, opacity: 0.78, roughness: 0.25, metalness: 0.05, depthWrite: false });
  const waterSide = new THREE.Mesh(waterSideGeo, new THREE.MeshStandardMaterial({ color: SEA_COLOR.summer, transparent: true, opacity: 0.55, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  group.add(waterSide);
  // Sea surface: one sheet over the whole ground at the water level. Land is above it, so it shows only over the sea.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(w, d), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_LEVEL;
  sea.renderOrder = 2;
  sea.name = 'sea';
  group.add(sea);
  const pondGeo = new THREE.BufferGeometry();
  const ponds = new THREE.Mesh(pondGeo, seaMat);
  ponds.renderOrder = 2;
  ponds.name = 'ponds';
  group.add(ponds);
  sides = true;
  updateSides();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8), palette.mat('plinth', { roughness: 0.7 }));
  plinth.position.y = -1.1;
  plinth.receiveShadow = true;
  group.add(plinth);

  return {
    group, top, width: w, depth: d, kinds,
    heightAt,
    get hills() { return hills.map(h => ({ ...h, at: [...h.at] })); },
    setHills(list) { setHillsData({ hills: list }); },
    get terrain() { return terrain; },
    setTerrain(t) {
      const r = terrainReach(terrain, t || null);
      if (!r) { terrain = t || null; return; }
      setTerrainData(t); applyReach(r);
    },
    get hasWater() { return !!shore; },
    isWater,
    // Shore distance at a point (below 0 = in the water), or null without water
    shoreAt(gx, gz) { return shore ? shore(gx, gz) : null; },
    // Height of the water surface at a point: painted water sits a little higher than the sea
    waterLevelAt(gx, gz) { return pond && pond(gx, gz) < 0 ? POND_LEVEL : SEA_LEVEL; },
    kindAt(x, z) { return shownKinds[z * w + x]; },
    get shownKinds() { return shownKinds; },
    // Seat height for a fw×fd block at `at`: the lowest of its four corners and center (so parts never float)
    baseHeight(at, fw, fd) {
      const pts = [[at[0], at[1]], [at[0] + fw, at[1]], [at[0], at[1] + fd], [at[0] + fw, at[1] + fd], [at[0] + fw / 2, at[1] + fd / 2]];
      return Math.min(...pts.map(([x, z]) => heightAt(x, z)));
    },
    topHeight(at, fw, fd) {
      let m = 0;
      for (let x = at[0]; x <= at[0] + fw; x++) for (let z = at[1]; z <= at[1] + fd; z++) m = Math.max(m, heightAt(x, z));
      return m;
    },
    get season() { return season; },
    // New roads (0.41): repaints the cells under them, in the season shown now, with no new shape
    // 0.68: only the cells whose kind changed are worked out and repainted
    setRoads(roads, hidden = null) {
      const before = baseKinds.slice();
      layBase(roads, hidden);
      const changed = [];
      for (let i = 0; i < w * d; i++) if (before[i] !== baseKinds[i]) changed.push(i);
      if (!changed.length) return;
      for (const i of changed) layKindAt(i % w, Math.floor(i / w));
      recolor(fn => { for (const i of changed) fn(i); });
    },
    // The height at a cell corner as drawn (0.68)
    cornerAt(x, z) { return H[z * W1 + x]; },
    // True while the colors are still blending to a new season (0.41: the engine draws every frame then)
    get changing() { return blend < 1; },
    setSeason(next, instant = false) {
      if (!SEASON_GROUND[next] || next === season) return;
      season = next;
      from = shown === mixed ? shown.slice() : shown; to = cellColors(next); blend = instant ? 1 : 0;
      seaMat.color.set(SEA_COLOR[next]); waterSide.material.color.set(SEA_COLOR[next]);
      if (instant) { shown = to; paint(shown); }
    },
    update(dt) {
      if (blend >= 1) return;
      blend = Math.min(1, blend + dt / 1.2);
      // A big ground (over 200 x 200 cells) repaints its colors 20 times a second during the change, not every picture
      if (w * d > 40000 && blend < 1) { sinceRepaint += dt; if (sinceRepaint < 0.05) return; }
      sinceRepaint = 0;
      const u = blend * blend * (3 - 2 * blend);
      // One pass that mixes each cell and writes its six corners, into buffers made once (0.28: big grounds)
      if (!mixed) mixed = big ? new Uint8Array(from.length) : new Float32Array(from.length);
      for (let i = 0, k = 0; i < w * d; i++, k += 4) {
        const j = i * 3;
        const r = from[j] + (to[j] - from[j]) * u, gg = from[j + 1] + (to[j + 1] - from[j + 1]) * u, bb = from[j + 2] + (to[j + 2] - from[j + 2]) * u;
        mixed[j] = r; mixed[j + 1] = gg; mixed[j + 2] = bb;
        colors[k] = r; colors[k + 1] = gg; colors[k + 2] = bb;
      }
      shown = blend >= 1 ? to : mixed;
      cellTex.needsUpdate = true;
    },
    // The material of the round road ends (0.59, engine/roads/marks.js): each vertex reads its color from one cell of
    // the ground's cell colors (its cellUv), so a cap matches the road next to it through every season change.
    roadCapMaterial() { return capColored(THREE, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), cellTex); },
    setGridVisible(v) { topMat.map = v ? gridTex : null; topMat.needsUpdate = true; },
    // The squares of the top surface (0.63). setView(see): see(box) is asked for each square with its box in world
    // coordinates and says whether the camera can see it; null shows every square. A lazy ground builds the squares
    // seen and lets go of the oldest unseen shapes past KEEP_BUILT; a small one keeps all built and only hides them.
    chunkSize: CHUNK,
    get lazyChunks() { return lazy; },
    // Whether the square holding point (x, z), in cells, is on show (0.66: a big ground draws movers only there)
    shownAt(x, z) {
      const cx = Math.min(cw - 1, Math.max(0, Math.floor(x / CHUNK))), cz = Math.min(cdn - 1, Math.max(0, Math.floor(z / CHUNK)));
      const ch = chunks[cz * cw + cx];
      return !ch || ch.wanted;
    },
    setView(see) {
      viewTick++;
      for (const ch of chunks) {
        if (!see) { ch.wanted = true; ch.want = 1; continue; }
        chunkBox.min.set(ch.x0 - w / 2, ch.lo - 0.05, ch.z0 - d / 2);
        chunkBox.max.set(ch.x1 - w / 2, ch.hi + 0.05, ch.z1 - d / 2);
        // see() answers false (out of view), true (in full) or the pixels one cell covers there (0.64)
        const a = see(chunkBox, chunkBox.getBoundingSphere(chunkBall));
        ch.wanted = !!a;
        if (!a) continue;
        if (a === true || !(a > 0)) { ch.want = 1; continue; }
        // Changes step only away from the edge between two steps, so a slow zoom does not flip a square back and forth
        const next = lodStep(a);
        if (next !== ch.want && lodStep(a * 1.15) === next && lodStep(a / 1.15) === next) ch.want = next;
      }
      // A far block is drawn as one (0.69): asked like a square, with its box; the step changes away from the edge too
      for (const b of blocks) {
        if (!see) { b.on = false; b.want = 0; continue; }
        let lo = Infinity, hi = -Infinity;
        for (const ch of b.chunks) { if (ch.lo < lo) lo = ch.lo; if (ch.hi > hi) hi = ch.hi; }
        chunkBox.min.set(b.x0 - w / 2, lo - 0.05, b.z0 - d / 2);
        chunkBox.max.set(b.x1 - w / 2, hi + 0.05, b.z1 - d / 2);
        const a = see(chunkBox, chunkBox.getBoundingSphere(chunkBall));
        if (a === true || !(a > 0)) { if (a) b.want = 0; }
        else {
          const next = blockStep(a);
          if (next !== b.want && blockStep(a * 1.15) === next && blockStep(a / 1.15) === next) b.want = next;
        }
        b.on = b.want > 0 && b.chunks.some(ch => ch.wanted);
      }
      syncChunks();
      return this.chunkInfo();
    },
    chunkInfo() {
      let built = 0, shown = 0, coarse = 0, joined = 0, blocksShown = 0;
      for (const ch of chunks) { if (ch.mesh) built++; if (ch.mesh && ch.mesh.visible) { shown++; if ((ch.mesh.geometry.userData.step || 1) > 1) coarse++; } }
      for (const b of blocks) if (b.mesh && b.mesh.visible) { blocksShown++; joined += b.chunks.filter(ch => ch.wanted).length; }
      // blocks: far blocks drawn as one mesh (0.69), joined: the squares seen inside them
      return { size: CHUNK, across: cw, down: cdn, total: chunks.length, built, shown, coarse, lazy, blocks: blocksShown, joined };
    },
    // Where a ray meets the top surface (world point) or null: the squares on show first, then for a square whose
    // shape is not built, walking along the ray over the heights, so a click lands even before the square is drawn.
    raycast(ray) {
      const meshes = top.children.filter(m => m.visible);
      const hit = meshes.length ? ray.intersectObjects(meshes, false)[0] : null;
      if (hit) return hit.point.clone();
      const o = ray.ray.origin, dir = ray.ray.direction;
      if (dir.y >= 0) return null;
      const steps = Math.ceil(Math.max(w, d) * 4), far = (o.y - minHeight + 1) / -dir.y;
      let prev = 0;
      for (let i = 1; i <= steps; i++) {
        const t = far * i / steps;
        hitPoint.copy(dir).multiplyScalar(t).add(o);
        const gx = hitPoint.x + w / 2, gz = hitPoint.z + d / 2;
        if (gx < 0 || gz < 0 || gx > w || gz > d) { prev = t; continue; }
        if (hitPoint.y <= heightAt(gx, gz)) {
          let a = prev, b = t;
          for (let k = 0; k < 20; k++) { const m = (a + b) / 2; hitPoint.copy(dir).multiplyScalar(m).add(o); if (hitPoint.y <= heightAt(hitPoint.x + w / 2, hitPoint.z + d / 2)) b = m; else a = m; }
          return hitPoint.copy(dir).multiplyScalar(b).add(o).clone();
        }
        prev = t;
      }
      return null;
    },
    // Grid coordinates (continuous, 0..w) to world coordinates
    gridToWorld(gx, gz) { return new THREE.Vector3(gx - w / 2, 0, gz - d / 2); },
    worldToGrid(p) { return { gx: p.x + w / 2, gz: p.z + d / 2 }; },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      for (const ch of chunks) dropChunk(ch);
      for (const b of blocks) dropBlock(b);
      topMat.dispose();
      seaMat.dispose(); waterSide.material.dispose();
      gridTex.dispose(); cellTex.dispose();
    },
    // A cell's color as drawn (linear r, g, b), for checks
    cellColor(x, z) { const k = (z * w + x) * 4; return [colors[k] / S, colors[k + 1] / S, colors[k + 2] / S]; },
  };
}

// The ground's top shape from corner heights H ((w+1) x (d+1), row by row from low z), see applyHeights
// 0.63: only the cells x0..x1, z0..z1 (a square of the ground; the whole ground when left out), with flat stretches
// joined inside it alone. Positions and uv stay those of the whole ground, so the pieces fit together.
export function topShape(THREE, w, d, H, X0 = 0, Z0 = 0, X1 = w, Z1 = d) {
  const W1 = w + 1, pos = [], uv = [], index = [];
  // Corner and cell marks for this square alone (lw x ld cells), so a square of a big ground needs little memory
  const lw = X1 - X0, ld = Z1 - Z0, L1 = lw + 1;
  const vid = new Int32Array(L1 * (ld + 1)).fill(-1);
  const add = (gx, gz, y) => { pos.push(gx - w / 2, y, gz - d / 2); uv.push(gx / w, 1 - gz / d); return pos.length / 3 - 1; };
  const at = (x, z) => { const k = (z - Z0) * L1 + (x - X0); return vid[k] >= 0 ? vid[k] : (vid[k] = add(x, z, H[z * W1 + x])); };
  const level = (x, z) => { const i = z * W1 + x, h = H[i]; return h === H[i + 1] && h === H[i + W1] && h === H[i + W1 + 1]; };
  const usedL = new Uint8Array(lw * ld);
  const used = { at: (x, z) => usedL[(z - Z0) * lw + (x - X0)], row: (z, xa, xb) => usedL.fill(1, (z - Z0) * lw + (xa - X0), (z - Z0) * lw + (xb - X0)) };
  // Two triangles a b d and b c d, as PlaneGeometry splits a cell: a (x, z), b (x, z+1), c (x+1, z+1), d (x+1, z)
  const cell = (x, z) => { const a = at(x, z), b = at(x, z + 1), c = at(x + 1, z + 1), dd = at(x + 1, z); index.push(a, b, dd, b, c, dd); };
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
    if (used.at(x, z)) continue;
    if (!level(x, z)) { cell(x, z); continue; }
    const h = H[z * W1 + x], fits = (cx, cz) => !used.at(cx, cz) && level(cx, cz) && H[cz * W1 + cx] === h;
    let x1 = x + 1;
    while (x1 < X1 && fits(x1, z)) x1++;
    let z1 = z + 1;
    for (; z1 < Z1; z1++) { let ok = true; for (let cx = x; cx < x1 && ok; cx++) ok = fits(cx, z1); if (!ok) break; }
    for (let cz = z; cz < z1; cz++) used.row(cz, x, x1);
    if (x1 - x === 1 && z1 - z === 1) { cell(x, z); continue; }
    // The edge from (x, z) up the low-x side, along the high-z side, down the high-x side and back: seen from above,
    // each fan triangle then faces up, as the cells' do
    const ring = [];
    for (let cz = z; cz < z1; cz++) ring.push(at(x, cz));
    for (let cx = x; cx < x1; cx++) ring.push(at(cx, z1));
    for (let cz = z1; cz > z; cz--) ring.push(at(x1, cz));
    for (let cx = x1; cx > x; cx--) ring.push(at(cx, z));
    const mid = add((x + x1) / 2, (z + z1) / 2, h);
    for (let k = 0; k < ring.length; k++) index.push(mid, ring[k], ring[(k + 1) % ring.length]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// A far square's shape (0.64): corners every `step` cells (and the square's last row and column), two triangles each,
// split as the cells are; plus a wall along each edge, faced both ways, from the highest to the lowest corner height
// of the full shape on that stretch of edge, so no gap shows where it meets a neighbour drawn in more detail.
export function coarseShape(THREE, w, d, H, X0, Z0, X1, Z1, step) {
  const W1 = w + 1, pos = [], uv = [], index = [];
  const xs = [], zs = [];
  for (let x = X0; x < X1; x += step) xs.push(x); xs.push(X1);
  for (let z = Z0; z < Z1; z += step) zs.push(z); zs.push(Z1);
  const add = (gx, gz, y) => { pos.push(gx - w / 2, y, gz - d / 2); uv.push(gx / w, 1 - gz / d); return pos.length / 3 - 1; };
  const vid = [];
  for (const z of zs) for (const x of xs) vid.push(add(x, z, H[z * W1 + x]));
  const nx = xs.length;
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = vid[j * nx + i], b = vid[(j + 1) * nx + i], c = vid[(j + 1) * nx + i + 1], dd = vid[j * nx + i + 1];
    index.push(a, b, dd, b, c, dd);
  }
  // Walls: for each stretch between two coarse corners on an edge, from the highest corner height on it down to the lowest
  const wall = (p, q, along) => {
    let lo = Infinity, hi = -Infinity;
    for (const [x, z] of along) { const y = H[z * W1 + x]; if (y < lo) lo = y; if (y > hi) hi = y; }
    lo -= 0.05; hi += 0.01;
    const a = add(p[0], p[1], hi), b = add(q[0], q[1], hi), c = add(q[0], q[1], lo), e = add(p[0], p[1], lo);
    index.push(a, b, c, a, c, e, a, c, b, a, e, c);
  };
  const run = (x0, z0, x1, z1) => { const out = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push([x, z]); return out; };
  for (let i = 0; i + 1 < nx; i++) {
    wall([xs[i], Z0], [xs[i + 1], Z0], run(xs[i], Z0, xs[i + 1], Z0));
    wall([xs[i], Z1], [xs[i + 1], Z1], run(xs[i], Z1, xs[i + 1], Z1));
  }
  for (let j = 0; j + 1 < zs.length; j++) {
    wall([X0, zs[j]], [X0, zs[j + 1]], run(X0, zs[j], X0, zs[j + 1]));
    wall([X1, zs[j]], [X1, zs[j + 1]], run(X1, zs[j], X1, zs[j + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  g.userData.step = step;
  return g;
}

// The ground material multiplies its color by the cell's texel (0.41), where vertex colors did this before. The cell
// is found from the ground's own x and z, so it works with the grid lines switched off too.
function cellColored(THREE, material, cellTex, w, d) {
  material.onBeforeCompile = shader => {
    shader.uniforms.cellTex = { value: cellTex };
    shader.uniforms.cellSize = { value: new THREE.Vector2(w, d) };
    shader.vertexShader = 'varying vec2 vCellUv;\nuniform vec2 cellSize;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vCellUv = (position.xz + 0.5 * cellSize) / cellSize;');
    shader.fragmentShader = 'varying vec2 vCellUv;\nuniform sampler2D cellTex;\n' + shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n  diffuseColor.rgb *= texture2D(cellTex, vCellUv).rgb;');
  };
  material.customProgramCacheKey = () => 'ground-cells';
  material.userData.cellTex = cellTex;
  return material;
}

function capColored(THREE, material, cellTex) {
  material.onBeforeCompile = shader => {
    shader.uniforms.cellTex = { value: cellTex };
    shader.vertexShader = 'attribute vec2 cellUv;\nvarying vec2 vCapUv;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vCapUv = cellUv;');
    shader.fragmentShader = 'varying vec2 vCapUv;\nuniform sampler2D cellTex;\n' + shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n  diffuseColor.rgb *= texture2D(cellTex, vCapUv).rgb;');
  };
  material.customProgramCacheKey = () => 'road-caps';
  return material;
}

// One-cell grid pattern (slightly darker edge), repeated across the ground.
function makeGridTexture(THREE, w, d) {
  const N = 64, line = 2, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const edge = x < line / 2 || x >= N - line / 2 || y < line / 2 || y >= N - line / 2;
    const v = edge ? 225 : 255;
    const i = (y * N + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w, d);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
