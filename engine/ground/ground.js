// Base color per tile kind for each season. Summer uses the palette colors as they are.
import { roadCells } from '../roads/roads.js';
import { roadAxis } from '../core/scene.js';
import { mountainHills, shoreField, waterField, shapeHeight, SEA_LEVEL, SEA_DEPTH, BEACH, ROCK_AT, SNOW_AT } from './terrain.js';
const KINDS = ['grass', 'path', 'soil', 'water', 'road', 'sand', 'rock', 'snow', 'seabed'];
export const MAX_HEIGHT = 12;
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

  // Top surface: each cell gets a slightly different shade
  const geo = new THREE.PlaneGeometry(w, d, w, d).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  // Tile kind per cell (later areas paint over earlier ones). Terrain (sand, rock, snow, seabed) is laid over these
  // from the heights, in applyHeights, so baseKinds keeps what the scene file painted.
  const baseKinds = new Array(w * d).fill('grass');
  const kinds = baseKinds;
  for (const t of g.tiles || []) {
    const [ax, az, aw, ad] = t.area;
    for (let z = az; z < Math.min(d, az + ad); z++) for (let x = ax; x < Math.min(w, ax + aw); x++) baseKinds[z * w + x] = t.type;
  }
  // Roads paint over tile kinds
  for (const r of g.roads || []) for (const [x, z] of roadCells({ ...r, axis: roadAxis(r) }, w, d)) baseKinds[z * w + x] = 'road';
  const shownKinds = baseKinds.slice();
  // Per-cell color jitter (hue, saturation, lightness) is fixed once; a season change only swaps base colors and repaints.
  const jit = new Float32Array(w * d * 3);
  for (let i = 0; i < w * d; i++) {
    const j = kinds[i] === 'grass' ? 0.06 : kinds[i] === 'road' ? 0.012 : 0.03;
    jit[i * 3] = (rng() - 0.5) * 0.015; jit[i * 3 + 1] = (rng() - 0.5) * j; jit[i * 3 + 2] = (rng() - 0.5) * j;
  }
  const seasonBase = {};
  for (const [season, cols] of Object.entries(SEASON_GROUND)) {
    seasonBase[season] = {};
    for (const k of KINDS) seasonBase[season][k] = new THREE.Color(cols[k] || palette.colors[k] || palette.colors.grass);
  }
  const c = new THREE.Color();
  function cellColors(season) {
    const out = new Float32Array(w * d * 3);
    const base = seasonBase[season] || seasonBase.summer;
    for (let i = 0; i < w * d; i++) {
      c.copy(base[shownKinds[i]]).offsetHSL(jit[i * 3], jit[i * 3 + 1], jit[i * 3 + 2]);
      out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
    }
    return out;
  }
  const colors = new Float32Array(w * d * 6 * 3);
  // PlaneGeometry lays cells out row by row from low z, left to right. One cell = 2 triangles = 6 vertices.
  function paint(cells) {
    let k = 0;
    for (let i = 0; i < w * d; i++) for (let v = 0; v < 6; v++) { colors[k++] = cells[i * 3]; colors[k++] = cells[i * 3 + 1]; colors[k++] = cells[i * 3 + 2]; }
  }
  let season = 'summer';
  let shown = cellColors(season), from = shown, to = shown, blend = 1, mixed = null, sinceRepaint = 0;
  paint(shown);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Height: hand-made hills plus the generated terrain (mountains and sea).
  // Without a sea, the ground eases back to 0 within 2 cells of the edge.
  // shore(x, z): signed distance to the nearest water, sea or painted (below 0 = in the water). null when there is none.
  let hills = [], terrain = null, mtn = [], shore = null, seaS = null, pond = null;
  function sumHills(list, gx, gz) {
    let h = 0;
    for (const hl of list) {
      const s = Math.hypot(gx - hl.at[0], gz - hl.at[1]) / hl.radius;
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
  // A cell is water (sea or painted) when the middle of the cell is past the shore.
  const isWater = (x, z) => !!shore && x >= 0 && z >= 0 && x < w && z < d && shore(x + 0.5, z + 0.5) < 0;
  function layKinds() {
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const i = z * w + x, b = baseKinds[i];
      let k = b;
      const s = shore ? shore(x + 0.5, z + 0.5) : Infinity;
      const ss = seaS ? seaS(x + 0.5, z + 0.5) : Infinity; // beaches only along the sea, not around ponds
      if (pond && pond(x + 0.5, z + 0.5) < 0) k = 'water';
      else if (s < 0) k = 'seabed';
      else if (b === 'road' || b === 'water' || b === 'path') k = b;
      else if (ss < BEACH) k = 'sand';
      else {
        const hc = heightAt(x + 0.5, z + 0.5);
        if (hc >= SNOW_AT) k = 'snow'; else if (hc >= ROCK_AT) k = 'rock';
      }
      shownKinds[i] = k;
    }
  }
  let minHeight = 0;
  function applyHeights() {
    const pos = geo.attributes.position;
    minHeight = 0;
    for (let i = 0; i < pos.count; i++) { const y = heightAt(pos.getX(i) + w / 2, pos.getZ(i) + d / 2); pos.setY(i, y); minHeight = Math.min(minHeight, y); }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    layKinds();
    if (geo.attributes.color) { shown = to = from = cellColors(season); blend = 1; paint(shown); geo.attributes.color.needsUpdate = true; }
    if (sides) updateSides();
  }
  function setHillsData(heights) { hills = heights && Array.isArray(heights.hills) ? heights.hills.map(h => ({ ...h, at: [...h.at] })) : []; applyHeights(); }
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
  const top = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, map: gridTex }));
  top.receiveShadow = true;
  top.name = 'ground-top';
  group.add(top);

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
    setTerrain(t) { setTerrainData(t); applyHeights(); },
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
    setSeason(next, instant = false) {
      if (!SEASON_GROUND[next] || next === season) return;
      season = next;
      from = shown === mixed ? shown.slice() : shown; to = cellColors(next); blend = instant ? 1 : 0;
      seaMat.color.set(SEA_COLOR[next]); waterSide.material.color.set(SEA_COLOR[next]);
      if (instant) { shown = to; paint(shown); geo.attributes.color.needsUpdate = true; }
    },
    update(dt) {
      if (blend >= 1) return;
      blend = Math.min(1, blend + dt / 1.2);
      // A big ground (over 200 x 200 cells) repaints its colors 20 times a second during the change, not every picture
      if (w * d > 40000 && blend < 1) { sinceRepaint += dt; if (sinceRepaint < 0.05) return; }
      sinceRepaint = 0;
      const u = blend * blend * (3 - 2 * blend);
      // One pass that mixes each cell and writes its six corners, into buffers made once (0.28: big grounds)
      if (!mixed) mixed = new Float32Array(from.length);
      let k = 0;
      for (let i = 0; i < w * d; i++) {
        const j = i * 3;
        const r = from[j] + (to[j] - from[j]) * u, gg = from[j + 1] + (to[j + 1] - from[j + 1]) * u, bb = from[j + 2] + (to[j + 2] - from[j + 2]) * u;
        mixed[j] = r; mixed[j + 1] = gg; mixed[j + 2] = bb;
        for (let v = 0; v < 6; v++) { colors[k++] = r; colors[k++] = gg; colors[k++] = bb; }
      }
      shown = blend >= 1 ? to : mixed;
      geo.attributes.color.needsUpdate = true;
    },
    setGridVisible(v) { top.material.map = v ? gridTex : null; top.material.needsUpdate = true; },
    // Grid coordinates (continuous, 0..w) to world coordinates
    gridToWorld(gx, gz) { return new THREE.Vector3(gx - w / 2, 0, gz - d / 2); },
    worldToGrid(p) { return { gx: p.x + w / 2, gz: p.z + d / 2 }; },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      top.material.dispose();
      seaMat.dispose(); waterSide.material.dispose();
      gridTex.dispose();
    },
  };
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
