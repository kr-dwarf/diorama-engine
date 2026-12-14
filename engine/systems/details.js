// Auto details: small things the engine adds by reading the world around them.
// Puddles on roads and paths when it rains, snow banks along roads in winter, piers where land meets open water,
// flower beds beside houses, and washing lines between houses that stand close together.
// Details are only for looks: they take no cells, are never saved, and are planned again whenever the world changes.
// Each choice comes from a hash of the scene seed and the cell, so the same scene always gets the same details,
// and an edit only changes the details next to it.

export const DETAIL_KINDS = ['puddle', 'snowbank', 'pier', 'garden', 'washing'];
export const DETAIL_LIMITS = { puddle: 300, snowbank: 400, pier: 12, garden: 200, washing: 24 };

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// A number in [0, 1) fixed by the seed, the kind of detail and the cell
export function cellHash(seed, kind, x, z) {
  let h = 2166136261 ^ (seed | 0);
  for (let i = 0; i < kind.length; i++) h = Math.imul(h ^ kind.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (x | 0), 2246822519);
  h = Math.imul(h ^ (z | 0), 3266489917);
  h ^= h >>> 15; h = Math.imul(h, 668265263); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// world: { seed, w, d, kindAt(x, z), isWater(x, z), isRoad(x, z), isTaken(x, z), houses: [{ id, at: [x, z], fw, fd }] }
// Returns the details as plain data, so it can be checked without drawing anything.
export function planDetails(world) {
  const { seed, w, d } = world;
  const inside = (x, z) => x >= 0 && z >= 0 && x < w && z < d;
  // Each cell asked once (0.41): 1 water, 2 road, 4 taken
  const cells = new Uint8Array(w * d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) cells[z * w + x] = (world.isWater(x, z) ? 1 : 0) | (world.isRoad(x, z) ? 2 : 0) | (world.isTaken(x, z) ? 4 : 0);
  const water = (x, z) => inside(x, z) && (cells[z * w + x] & 1) === 1;
  const road = (x, z) => inside(x, z) && (cells[z * w + x] & 2) === 2;
  const land = (x, z) => inside(x, z) && cells[z * w + x] === 0;
  const H = (kind, x, z) => cellHash(seed, kind, x, z);
  const plan = { puddle: [], snowbank: [], pier: [], garden: [], washing: [] };

  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    // Puddles: some road cells, more on paths, a few on grass beside a road
    if (plan.puddle.length < DETAIL_LIMITS.puddle) {
      const kind = world.kindAt(x, z);
      const nearRoad = SIDES.some(([dx, dz]) => road(x + dx, z + dz));
      const p = road(x, z) ? 0.12 : land(x, z) && kind === 'path' ? 0.22 : land(x, z) && kind === 'grass' && nearRoad ? 0.05 : 0;
      const h = H('puddle', x, z);
      if (h < p) plan.puddle.push({ x: x + 0.25 + (h / p) * 0.5, z: z + 0.25 + H('puddle-z', x, z) * 0.5, r: 0.16 + H('puddle-r', x, z) * 0.16, turn: H('puddle-t', x, z) * Math.PI });
    }
    // Snow banks: land beside a road, pushed to the side that faces the road
    if (plan.snowbank.length < DETAIL_LIMITS.snowbank && land(x, z)) {
      const side = SIDES.find(([dx, dz]) => road(x + dx, z + dz));
      if (side && H('snowbank', x, z) < 0.45) plan.snowbank.push({ x: x + 0.5 + side[0] * 0.3, z: z + 0.5 + side[1] * 0.3, s: 0.7 + H('snowbank-s', x, z) * 0.5, along: side[0] === 0 ? 'x' : 'z' });
    }
  }

  // Piers: from a land cell a short way out over water that stays open for 3 cells, kept 6 cells apart.
  // Ships sail only where a cell and all 8 around it are water, so a pier inside the first water cell never meets one.
  const pierSpots = [];
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    if (!land(x, z)) continue;
    for (const [dx, dz] of SIDES) {
      if (water(x + dx, z + dz) && water(x + 2 * dx, z + 2 * dz) && water(x + 3 * dx, z + 3 * dz)
        && water(x + dx - dz, z + dz - dx) && water(x + dx + dz, z + dz + dx)) {
        pierSpots.push({ x, z, dx, dz, h: H('pier', x * 4 + dx + 1, z * 4 + dz + 1) });
      }
    }
  }
  pierSpots.sort((a, b) => a.h - b.h);
  const area = Math.max(1, Math.floor((w * d) / 250));
  for (const s of pierSpots) {
    if (plan.pier.length >= Math.min(DETAIL_LIMITS.pier, area)) break;
    if (plan.pier.some(p => Math.max(Math.abs(p.x - s.x), Math.abs(p.z - s.z)) < 6)) continue;
    plan.pier.push({ x: s.x, z: s.z, dx: s.dx, dz: s.dz, len: 0.8 + (s.h * 3 % 1) * 0.3 }); // stays in the first water cell, where ships do not sail
  }

  // Flower beds: free land cells next to a house
  const gardenCells = new Set();
  for (const hs of world.houses) {
    for (let x = hs.at[0] - 1; x <= hs.at[0] + hs.fw; x++) for (let z = hs.at[1] - 1; z <= hs.at[1] + hs.fd; z++) {
      const edge = x === hs.at[0] - 1 || x === hs.at[0] + hs.fw || z === hs.at[1] - 1 || z === hs.at[1] + hs.fd;
      const corner = (x === hs.at[0] - 1 || x === hs.at[0] + hs.fw) && (z === hs.at[1] - 1 || z === hs.at[1] + hs.fd);
      if (!edge || corner || !land(x, z) || world.kindAt(x, z) === 'sand') continue;
      const key = `${x},${z}`;
      if (gardenCells.has(key) || H('garden', x, z) >= 0.35) continue;
      gardenCells.add(key);
      if (plan.garden.length < DETAIL_LIMITS.garden) plan.garden.push({ x: x + 0.5, z: z + 0.5, flower: Math.floor(H('garden-c', x, z) * 4) });
    }
  }

  // Washing lines: two houses facing each other across 1 to 3 free cells, overlapping by at least 1.5 cells
  const houses = [...world.houses].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const gapFree = (x0, x1, z0, z1) => {
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if (!land(x, z)) return false;
    return true;
  };
  // Only houses near each other can share a line, so each house is checked against those in the squares around it
  // (0.41), in the same order as before, which gives the same lines without trying every pair
  let reach = 0;
  for (const hs of houses) reach = Math.max(reach, hs.fw, hs.fd);
  reach += 4;
  const SQ = 16, squares = new Map(), sq = v => Math.floor(v / SQ);
  houses.forEach((hs, k) => { const key = sq(hs.at[0]) * 65536 + sq(hs.at[1]); if (!squares.has(key)) squares.set(key, []); squares.get(key).push(k); });
  const nearby = i => {
    const a = houses[i], out = [];
    for (let sx = sq(a.at[0] - reach); sx <= sq(a.at[0] + reach); sx++) for (let sz = sq(a.at[1] - reach); sz <= sq(a.at[1] + reach); sz++) {
      for (const k of squares.get(sx * 65536 + sz) || []) if (k > i) out.push(k);
    }
    return out.sort((p, q) => p - q);
  };
  for (let i = 0; i < houses.length && plan.washing.length < DETAIL_LIMITS.washing; i++) {
    for (const j of nearby(i)) {
      if (plan.washing.length >= DETAIL_LIMITS.washing) break;
      const a = houses[i], b = houses[j];
      for (const axis of ['x', 'z']) {
        const [p, q] = axis === 'x' ? [0, 1] : [1, 0];
        const sz = axis === 'x' ? ['fw', 'fd'] : ['fd', 'fw'];
        const [l, r] = a.at[p] < b.at[p] ? [a, b] : [b, a];
        const gap = r.at[p] - (l.at[p] + l[sz[0]]);
        if (gap < 1 || gap > 3) continue;
        const lo = Math.max(l.at[q], r.at[q]), hi = Math.min(l.at[q] + l[sz[1]], r.at[q] + r[sz[1]]);
        if (hi - lo < 1.5) continue;
        const from = l.at[p] + l[sz[0]], to = r.at[p];
        const free = axis === 'x' ? gapFree(from, to, Math.floor(lo), Math.ceil(hi)) : gapFree(Math.floor(lo), Math.ceil(hi), from, to);
        if (!free || H('washing', Math.min(a.at[0], b.at[0]) * 131 + gap, Math.min(a.at[1], b.at[1]) * 137 + (axis === 'x' ? 0 : 1)) >= 0.7) continue;
        const mid = (lo + hi) / 2;
        // The line runs from wall to wall, a little in from each wall face
        const A = axis === 'x' ? [from - 0.15, mid] : [mid, from - 0.15];
        const B = axis === 'x' ? [to + 0.15, mid] : [mid, to + 0.15];
        plan.washing.push({ a: A, b: B, clothes: 2 + Math.floor(H('washing-n', A[0] * 7, A[1] * 7) * 3), tint: Math.floor(H('washing-c', B[0] * 7, B[1] * 7) * 4) });
      }
    }
  }
  return plan;
}

// Draws a plan. `place` gives heights: { heightAt(gx, gz), waterLevelAt(gx, gz), w, d }.
export function createDetails(THREE, palette) {
  const group = new THREE.Group();
  group.name = 'details';
  const state = { season: 'summer', weather: 'clear', intensity: 0.6, phase: 'day' };
  let parts = {}; // kind -> { obj, count }
  const disposables = [];
  const puddleMat = new THREE.MeshStandardMaterial({ color: '#5d6c78', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.7, flatShading: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const FLOWERS = ['#e86a7a', '#f2c94c', '#f4f2ec', '#9a7fd1'];
  const CLOTHES = [['#f4f2ec', '#7fb0d8', '#e8a0a8'], ['#f2c94c', '#f4f2ec', '#86b86a'], ['#d8483a', '#3f7fbf', '#f4f2ec'], ['#c9ccd0', '#e08a33', '#f4f2ec']];
  const flowerMats = FLOWERS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));

  function clear() {
    group.clear();
    for (const g of disposables.splice(0)) g.dispose();
    parts = {};
  }

  function instanced(geo, mat, list, fill) {
    disposables.push(geo);
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    mesh.count = list.length;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    list.forEach((it, i) => { fill(it, p, e, s); q.setFromEuler(e); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  function build(plan, place) {
    clear();
    const wx = gx => gx - place.w / 2, wz = gz => gz - place.d / 2;
    // Puddles: flat ovals just above the ground
    const pud = instanced(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), puddleMat, plan.puddle, (it, p, e, s) => {
      p.set(wx(it.x), place.heightAt(it.x, it.z) + 0.035, wz(it.z)); e.set(0, it.turn, 0); s.set(it.r * 1.4, 1, it.r);
    });
    pud.name = 'puddles';
    group.add(pud);
    // Snow banks: low lumps along the road edge
    const bank = instanced(new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), palette.mat('snow'), plan.snowbank, (it, p, e, s) => {
      p.set(wx(it.x), place.heightAt(it.x, it.z), wz(it.z)); e.set(0, it.along === 'x' ? 0 : Math.PI / 2, 0); s.set(0.42 * it.s, 0.12 * it.s, 0.2 * it.s);
    });
    bank.name = 'snow-banks';
    group.add(bank);
    // Piers: a plank deck on posts, from the shore out over the water
    const piers = new THREE.Group();
    piers.name = 'piers';
    const deckGeo = new THREE.BoxGeometry(1, 0.05, 1), postGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 5);
    disposables.push(deckGeo, postGeo);
    for (const it of plan.pier) {
      const sx = it.x + 0.5 + it.dx * 0.3, sz = it.z + 0.5 + it.dz * 0.3; // shore end, a little inside the land cell
      const ex = sx + it.dx * it.len, ez = sz + it.dz * it.len;
      const top = Math.max(place.waterLevelAt(ex, ez), place.heightAt(sx, sz) - 0.05) + 0.12;
      const deck = new THREE.Mesh(deckGeo, palette.mat('#9a6a3e'));
      deck.position.set(wx((sx + ex) / 2), top, wz((sz + ez) / 2));
      deck.scale.set(it.dx ? it.len : 0.42, 1, it.dz ? it.len : 0.42);
      deck.castShadow = true;
      piers.add(deck);
      for (let k = 0.4; k <= it.len + 1e-6; k += Math.max(0.5, it.len / 3)) for (const side of [-1, 1]) {
        const px = sx + it.dx * k - it.dz * side * 0.17, pz = sz + it.dz * k - it.dx * side * 0.17;
        const bottom = Math.min(place.heightAt(px, pz), place.waterLevelAt(px, pz)) - 0.3;
        const post = new THREE.Mesh(postGeo, palette.mat('#7b5233'));
        post.position.set(wx(px), (top + bottom) / 2, wz(pz));
        post.scale.set(1, top - bottom, 1);
        piers.add(post);
      }
    }
    group.add(piers);
    // Flower beds: a soil patch with a few flower heads
    const bedGeo = new THREE.BoxGeometry(0.62, 0.06, 0.62);
    const beds = instanced(bedGeo, palette.mat('soilDark'), plan.garden, (it, p, e, s) => {
      p.set(wx(it.x), place.heightAt(it.x, it.z) + 0.03, wz(it.z)); e.set(0, 0, 0); s.set(1, 1, 1);
    });
    beds.name = 'flower-beds';
    group.add(beds);
    const flowerGroup = new THREE.Group();
    flowerGroup.name = 'flowers';
    const headGeo = new THREE.IcosahedronGeometry(0.07, 0);
    disposables.push(headGeo);
    FLOWERS.forEach((_, c) => {
      const list = [];
      for (const it of plan.garden) if (it.flower === c) for (const [ox, oz] of [[-0.15, -0.12], [0.14, -0.1], [0, 0.14]]) list.push({ x: it.x + ox, z: it.z + oz });
      const m = new THREE.InstancedMesh(headGeo, flowerMats[c], Math.max(1, list.length));
      m.count = list.length;
      const mt = new THREE.Matrix4();
      list.forEach((it, i) => { mt.makeTranslation(wx(it.x), place.heightAt(it.x, it.z) + 0.12, wz(it.z)); m.setMatrixAt(i, mt); });
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false;
      flowerGroup.add(m);
    });
    group.add(flowerGroup);
    // Washing lines: two poles, a line and a few clothes
    const lines = new THREE.Group();
    lines.name = 'washing-lines';
    const poleGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5), clothGeo = new THREE.BoxGeometry(0.16, 0.2, 0.015);
    disposables.push(poleGeo, clothGeo);
    for (const it of plan.washing) {
      const [ax, az] = it.a, [bx, bz] = it.b;
      const ya = place.heightAt(ax, az), yb = place.heightAt(bx, bz);
      const H = 1.05;
      for (const [x, z, y] of [[ax, az, ya], [bx, bz, yb]]) {
        const pole = new THREE.Mesh(poleGeo, palette.mat('metal'));
        pole.position.set(wx(x), y + H / 2, wz(z)); pole.scale.set(1, H, 1);
        lines.add(pole);
      }
      const len = Math.hypot(bx - ax, bz - az);
      const cord = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, len), palette.mat('#e8e4d8'));
      disposables.push(cord.geometry);
      cord.position.set(wx((ax + bx) / 2), (ya + yb) / 2 + H - 0.02, wz((az + bz) / 2));
      cord.rotation.y = Math.atan2(bx - ax, bz - az);
      lines.add(cord);
      for (let k = 0; k < it.clothes; k++) {
        const f = (k + 1) / (it.clothes + 1);
        const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
        const cloth = new THREE.Mesh(clothGeo, palette.mat(CLOTHES[it.tint][k % 3]));
        cloth.position.set(wx(x), ya + (yb - ya) * f + H - 0.13, wz(z));
        cloth.rotation.y = cord.rotation.y + Math.PI / 2;
        lines.add(cloth);
      }
    }
    group.add(lines);
    parts = {
      puddle: { obj: pud, count: plan.puddle.length },
      snowbank: { obj: bank, count: plan.snowbank.length },
      pier: { obj: piers, count: plan.pier.length },
      garden: { obj: beds, flowers: flowerGroup, count: plan.garden.length },
      washing: { obj: lines, count: plan.washing.length },
    };
    apply();
  }

  // What shows depends on the season, the weather and the time of day
  function apply() {
    if (!parts.puddle) return;
    const { season, weather, intensity, phase } = state;
    parts.puddle.obj.visible = weather === 'rain';
    puddleMat.opacity = 0.35 + 0.5 * intensity;
    parts.snowbank.obj.visible = season === 'winter' || (weather === 'snow' && intensity >= 0.5);
    parts.garden.flowers.visible = season === 'spring' || season === 'summer';
    parts.washing.obj.visible = phase === 'day' && weather !== 'rain' && weather !== 'snow' && weather !== 'fog';
  }
  function react(s) { Object.assign(state, s); apply(); }

  function counts() {
    const out = {};
    for (const k of DETAIL_KINDS) out[k] = { count: parts[k] ? parts[k].count : 0, visible: !!(parts[k] && parts[k].obj.visible && group.visible) };
    out.flowers = !!(parts.garden && parts.garden.flowers.visible && group.visible);
    return out;
  }
  return { group, build, clear, react, counts };
}
