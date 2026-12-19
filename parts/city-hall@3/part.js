// Part: city hall, third version (city-hall@3)
// 3×2 cells. The plain two-storey civic building of @2 (pale stone, two rows of tall windows, a porch of four
// columns under a low gable, steps to the door, a small round dome; no crest, flag, sign or lettering) with a lobby
// inside (0.85). When the page shows the insides, the roof, the dome, the gable and the upper floor lift away: a long
// counter where two clerks stand, benches where visitors wait, a desk in an office at each end and two plants.
// Clerks work here (does 'work', jobs: clerk). Windows glow after dark and in fog; snow on the roof in winter.
// @1 and @2 stay as they were, so old scenes look the same.
export const meta = {
  name: 'city-hall',
  version: 3,
  footprint: [3, 2],
  maxHeight: 3,
  budget: 2400,
  sizeAs: 'building',
  floors: 2,
  params: {
    stone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather', 'inside'],
  does: ['work'],
  jobs: ['clerk'],
  rooms: [
    { x: -0.3, y: 0.14, z: -0.33, pose: 'stand', face: 0 },
    { x: 0.3, y: 0.14, z: -0.33, pose: 'stand', face: 0 },
    { x: -1.02, y: 0.14, z: -0.05, pose: 'sit', face: Math.PI / 2 },
    { x: 1.02, y: 0.14, z: -0.05, pose: 'sit', face: -Math.PI / 2 },
    { x: -0.25, y: 0.14, z: 0.24, pose: 'sit', face: Math.PI },
    { x: 0.25, y: 0.14, z: 0.24, pose: 'sit', face: Math.PI },
  ],
};

const STONES = ['#e8e1d2', '#d9d0bd', '#dcd8d0'];
const W = 2.8, D = 1.2, FH = 1.1, T = 0.06, BASE = 0.1, SLAB = 0.04;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const hide = [], panes = [];
  const stone = mat(STONES[Math.max(0, Math.min(2, Math.round(p.stone)))]), trim = mat('#bfb6a4');
  const box = (w, h, d, m, x, y, z, o = {}) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = !!o.shadow;
    b.receiveShadow = true;
    g.add(b);
    if (o.up) hide.push(b);
    return b;
  };
  box(W + 0.1, BASE, D + 0.1, trim, 0, BASE / 2, 0, { shadow: true });
  for (let f = 0; f < 2; f++) {
    const y0 = BASE + f * FH, up = f > 0;
    box(W - T * 2, SLAB, D - T * 2, mat(up ? '#d8d2c4' : '#cdc4b4'), 0, y0 + SLAB / 2, 0, { up });
    box(W, FH, T, stone, 0, y0 + FH / 2, D / 2 - T / 2, { shadow: true, up });
    box(W, FH, T, stone, 0, y0 + FH / 2, -D / 2 + T / 2, { shadow: true, up });
    for (const sx of [-1, 1]) box(T, FH, D - T * 2, stone, sx * (W / 2 - T / 2), y0 + FH / 2, 0, { shadow: true, up });
    // Tall windows: three each side of the porch, front and back
    for (const zs of [1, -1]) for (const x of [-1.15, -0.85, -0.55, 0.55, 0.85, 1.15]) panes.push(box(0.16, 0.55, 0.03, mat('glass'), x, y0 + 0.55, zs * (D / 2 + 0.01), { up }));
  }
  const top = BASE + 2 * FH;
  box(W + 0.12, 0.1, D + 0.12, trim, 0, top + 0.05, 0, { shadow: true, up: true });
  const snow = box(W + 0.08, 0.04, D + 0.08, mat('snow'), 0, top + 0.12, 0);
  snow.visible = false;
  // Small round dome on a drum in the middle of the roof
  box(0.4, 0.14, 0.4, stone, 0, top + 0.17, 0, { up: true });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7f9a8c'));
  dome.position.set(0, top + 0.24, 0);
  dome.castShadow = true;
  g.add(dome);
  hide.push(dome);

  // Porch: four columns on a step, a flat top and a low gable over it; the door behind
  const PD = 0.26, pz = D / 2 + PD / 2;
  box(1.0, 0.06, PD + 0.02, trim, 0, BASE + 0.03, pz);
  for (const x of [-0.4, -0.13, 0.13, 0.4]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, FH - 0.06, 8), stone);
    c.position.set(x, BASE + 0.06 + (FH - 0.06) / 2, pz + 0.06);
    c.castShadow = true;
    g.add(c);
  }
  box(1.04, 0.08, PD + 0.04, trim, 0, BASE + FH + 0.04, pz);
  const gable = new THREE.Shape([new THREE.Vector2(-0.52, 0), new THREE.Vector2(0.52, 0), new THREE.Vector2(0, 0.26)]);
  const gGeo = new THREE.ExtrudeGeometry(gable, { depth: PD, bevelEnabled: false });
  gGeo.translate(0, 0, D / 2);
  const ped = new THREE.Mesh(gGeo, stone);
  ped.position.y = BASE + FH + 0.08;
  g.add(ped);
  hide.push(ped);
  box(0.32, 0.62, 0.03, mat('#6b4f3a'), 0, BASE + 0.31, D / 2 + 0.01);
  for (let s = 0; s < 2; s++) box(0.9 - s * 0.12, 0.05, 0.06, trim, 0, 0.025 + s * 0.05, D / 2 + PD + 0.04 - s * 0.03);

  // The lobby: a long counter, benches for visitors, an office desk at each end, two plants
  const floor = BASE + SLAB, wood = mat('#8a6542');
  box(1.0, 0.3, 0.14, wood, 0, floor + 0.15, -0.18);
  box(1.04, 0.03, 0.18, mat('#c9a77c'), 0, floor + 0.315, -0.18);
  for (const x of [-0.25, 0.25]) {
    box(0.36, 0.03, 0.12, wood, x, floor + 0.24, 0.24);
    for (const lx of [-0.15, 0.15]) box(0.03, 0.225, 0.1, wood, x + lx, floor + 0.1125, 0.24);
  }
  for (const sx of [-1, 1]) {
    box(T, FH * 0.9, D * 0.6, stone, sx * 0.75, floor + FH * 0.45, -D / 2 + T + D * 0.3); // office walls
    box(0.22, 0.24, 0.36, wood, sx * 1.18, floor + 0.12, -0.05);                           // office desk
    box(0.1, 0.025, 0.1, wood, sx * 1.02, floor + 0.24, -0.05);                            // its chair
    box(0.03, 0.225, 0.03, wood, sx * 1.02, floor + 0.1125, -0.05);
    const pot = box(0.1, 0.12, 0.1, mat('#9a5a44'), sx * 0.6, floor + 0.06, 0.4);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), mat('leafA'));
    leaves.position.set(pot.position.x, floor + 0.2, 0.4);
    g.add(leaves);
  }
  // What lifts away goes in one group, so the engine can draw it as one piece and hide it at once (0.85)
  const lid = new THREE.Group();
  g.add(lid);
  for (const m of hide) lid.add(m);
  g.userData = { panes, lid, snow, lit: mat('glassLit'), dark: mat('glass'), season: 'summer', weather: 'clear', inside: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.inside !== undefined) u.inside = !!s.inside;
  const lit = u.phase === 'dusk' || u.phase === 'night' || u.weather === 'fog';
  for (const m of u.panes) m.material = lit ? u.lit : u.dark;
  u.lid.visible = !u.inside;
  u.snow.visible = !u.inside && (u.season === 'winter' || u.weather === 'snow');
}
