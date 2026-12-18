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

  // Top surface (0.41): the shape comes from the heights (topShape below) and each cell's color from a small
  // texture with one texel per cell, so a flat stretch of ground is a few big triangles, not two per cell.
  let geo = new THREE.BufferGeometry();
  // Tile kind per cell (later areas paint over earlier ones). Terrain (sand, rock, snow, seabed) is laid over these
  // from the heights, in applyHeights, so baseKinds keeps what the scene file painted.
  const baseKinds = new Array(w * d).fill('grass');
  const kinds = baseKinds;
  // Per-cell color jitter (hue, saturation, lightness) is fixed once; a season change only swaps base colors and repaints.
  // The random numbers are kept (0.41), so new roads can set their cells' jitter without building the ground again.
  const draws = new Float64Array(w * d * 3);
  for (let i = 0; i < w * d * 3; i++) draws[i] = rng();
  const jit = new Float32Array(w * d * 3);
  function layBase(roads, hidden = null) {
    baseKinds.fill('grass');
    for (const t of g.tiles || []) {
      const [ax, az, aw, ad] = t.area;
      for (let z = az; z < Math.min(d, az + ad); z++) for (let x = ax; x < Math.min(w, ax + aw); x++) baseKinds[z * w + x] = t.type;
    }
    // Roads paint over tile kinds, except where a tunnel runs under the hill (0.59: hidden(x, z) says where)
    for (const r of roads || []) for (const [x, z] of roadCells({ ...r, axis: roadAxis(r) }, w, d)) if (!(hidden && hidden(x, z))) baseKinds[z * w + x] = 'road';
    for (let i = 0; i < w * d; i++) {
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
  function cellColors(season) {
    const out = new Float32Array(w * d * 3);
    const base = seasonBase[season] || seasonBase.summer;
    for (let i = 0; i < w * d; i++) {
      c.copy(base[shownKinds[i]]).offsetHSL(jit[i * 3], jit[i * 3 + 1], jit[i * 3 + 2]);
      out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
    }
    return out;
  }
  // Cell colors: texel (x, z) is cell (x, z), in the same linear values vertex colors had before 0.41
  const colors = new Float32Array(w * d * 4);
  const cellTex = new THREE.DataTexture(colors, w, d, THREE.RGBAFormat, THREE.FloatType);
  cellTex.magFilter = cellTex.minFilter = THREE.NearestFilter;
  cellTex.generateMipmaps = false;
  cellTex.colorSpace = THREE.NoColorSpace;
  function paint(cells) {
    for (let i = 0, k = 0; i < w * d; i++, k += 4) { colors[k] = cells[i * 3]; colors[k + 1] = cells[i * 3 + 1]; colors[k + 2] = cells[i * 3 + 2]; colors[k + 3] = 1; }
    cellTex.needsUpdate = true;
  }
  let season = 'summer';
  let shown = cellColors(season), from = shown, to = shown, blend = 1, mixed = null, sinceRepaint = 0;
  paint(shown);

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
  // A cell is water (sea or painted) when the middle of the cell is past the shore. layKinds keeps the answer for
  // every cell (0.41), as it works out the shore there anyway.
  const waterCells = new Uint8Array(w * d);
  const isWater = (x, z) => !!shore && x >= 0 && z >= 0 && x < w && z < d && waterCells[z * w + x] === 1;
  function layKinds() {
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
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
        const hc = heightAt(x + 0.5, z + 0.5);
        if (hc >= SNOW_AT) k = 'snow'; else if (hc >= ROCK_AT) k = 'rock';
      }
      shownKinds[i] = k;
    }
  }
  let minHeight = 0, top = null;
  // The ground's shape from the height at every cell corner (0.41). A cell whose four corners are level is flat;
  // flat cells at the same height are joined into rectangles, each drawn as a fan around its middle through every
  // grid point on its edge (so it meets its neighbours point for point and leaves no cracks). A single flat cell
  // and every sloped cell keep the two triangles they always had, split the same way.
  function applyHeights() {
    const W1 = w + 1, H = new Float32Array(W1 * (d + 1));
    minHeight = 0;
    for (let z = 0; z <= d; z++) for (let x = 0; x <= w; x++) { const y = heightAt(x, z); H[z * W1 + x] = y; if (y < minHeight) minHeight = y; }
    const next = topShape(THREE, w, d, H);
    if (top) { top.geometry = next; geo.dispose(); }
    geo = next;
    layKinds();
    shown = to = from = cellColors(season); blend = 1; paint(shown);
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
  top = new THREE.Mesh(geo, cellColored(THREE, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, map: gridTex }), cellTex, w, d));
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
    // New roads (0.41): repaints the cells under them, in the season shown now, with no new shape
    setRoads(roads, hidden = null) { layBase(roads, hidden); layKinds(); shown = to = from = cellColors(season); blend = 1; paint(shown); },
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
      if (!mixed) mixed = new Float32Array(from.length);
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
    setGridVisible(v) { top.material.map = v ? gridTex : null; top.material.needsUpdate = true; },
    // Grid coordinates (continuous, 0..w) to world coordinates
    gridToWorld(gx, gz) { return new THREE.Vector3(gx - w / 2, 0, gz - d / 2); },
    worldToGrid(p) { return { gx: p.x + w / 2, gz: p.z + d / 2 }; },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      top.material.dispose();
      seaMat.dispose(); waterSide.material.dispose();
      gridTex.dispose(); cellTex.dispose();
    },
    // A cell's color as drawn (linear r, g, b), for checks
    cellColor(x, z) { const k = (z * w + x) * 4; return [colors[k], colors[k + 1], colors[k + 2]]; },
  };
}

// The ground's top shape from corner heights H ((w+1) x (d+1), row by row from low z), see applyHeights
export function topShape(THREE, w, d, H) {
  const W1 = w + 1, pos = [], uv = [], index = [];
  const vid = new Int32Array(W1 * (d + 1)).fill(-1);
  const add = (gx, gz, y) => { pos.push(gx - w / 2, y, gz - d / 2); uv.push(gx / w, 1 - gz / d); return pos.length / 3 - 1; };
  const at = (x, z) => { const i = z * W1 + x; return vid[i] >= 0 ? vid[i] : (vid[i] = add(x, z, H[i])); };
  const level = (x, z) => { const i = z * W1 + x, h = H[i]; return h === H[i + 1] && h === H[i + W1] && h === H[i + W1 + 1]; };
  const used = new Uint8Array(w * d);
  // Two triangles a b d and b c d, as PlaneGeometry splits a cell: a (x, z), b (x, z+1), c (x+1, z+1), d (x+1, z)
  const cell = (x, z) => { const a = at(x, z), b = at(x, z + 1), c = at(x + 1, z + 1), dd = at(x + 1, z); index.push(a, b, dd, b, c, dd); };
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    if (used[z * w + x]) continue;
    if (!level(x, z)) { cell(x, z); continue; }
    const h = H[z * W1 + x], fits = (cx, cz) => !used[cz * w + cx] && level(cx, cz) && H[cz * W1 + cx] === h;
    let x1 = x + 1;
    while (x1 < w && fits(x1, z)) x1++;
    let z1 = z + 1;
    for (; z1 < d; z1++) { let ok = true; for (let cx = x; cx < x1 && ok; cx++) ok = fits(cx, z1); if (!ok) break; }
    for (let cz = z; cz < z1; cz++) used.fill(1, cz * w + x, cz * w + x1);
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
