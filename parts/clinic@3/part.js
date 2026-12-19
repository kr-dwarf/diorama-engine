// Part: clinic, third version (clinic@3)
// 2×1 cells. The small one-storey neighborhood clinic of @2 (cream walls with a pale teal band, wide front windows, a
// glass double door under a little canopy with a ramp, two potted plants; no sign, cross or other emblem) with rooms
// inside (0.85). When the page shows the insides, the roof lifts away: a waiting room with a row of chairs, a
// reception desk, and an examination room with a couch behind a wall. Doctors and nurses work here (does 'work',
// jobs: doctor, nurse); patients wait on the chairs (meta.rooms). Windows and the door glow after dark and in fog.
// Snow on the roof in winter. @1 and @2 stay as they were, so old scenes look the same.
export const meta = {
  name: 'clinic',
  version: 3,
  footprint: [2, 1],
  maxHeight: 1.5,
  budget: 1400,
  sizeAs: 'building',
  floors: 1,
  params: {},
  listens: ['dayPhase', 'season', 'weather', 'inside'],
  does: ['work'],
  jobs: ['doctor', 'nurse'],
  rooms: [
    { x: 0.52, y: 0.11, z: -0.09, pose: 'stand', face: Math.PI / 2 },
    { x: -0.1, y: 0.11, z: -0.26, pose: 'stand', face: 0 },
    { x: -0.7, y: 0.09, z: -0.22, pose: 'sit', face: 0 },
    { x: -0.48, y: 0.09, z: -0.22, pose: 'sit', face: 0 },
    { x: 0.8, y: 0.12, z: -0.09, pose: 'sit', face: -Math.PI / 2 },
  ],
};

const W = 1.86, D = 0.66, FH = 1.1, T = 0.05, BASE = 0.08, SLAB = 0.03;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const hide = [], panes = [];
  const cream = mat('#efe6d2'), teal = mat('#8fc1b5'), wood = mat('#8a6542');
  const box = (w, h, d, m, x, y, z, o = {}) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = !!o.shadow;
    b.receiveShadow = true;
    g.add(b);
    if (o.up) hide.push(b);
    return b;
  };
  const z0 = -0.12; // the building sits toward the back, leaving room for the ramp in front
  box(W + 0.06, BASE, D + 0.06, mat('plinth'), 0, BASE / 2, z0, { shadow: true });
  const floor = BASE + SLAB;
  box(W - T * 2, SLAB, D - T * 2, mat('#e3e6e2'), 0, BASE + SLAB / 2, z0);
  box(W, FH, T, cream, 0, BASE + FH / 2, z0 + D / 2 - T / 2, { shadow: true });
  box(W, FH, T, cream, 0, BASE + FH / 2, z0 - D / 2 + T / 2, { shadow: true });
  for (const sx of [-1, 1]) box(T, FH, D - T * 2, cream, sx * (W / 2 - T / 2), BASE + FH / 2, z0, { shadow: true });
  box(W + 0.02, 0.08, D + 0.02, teal, 0, BASE + FH - 0.04, z0, { up: true });
  box(W + 0.02, 0.06, 0.02, teal, 0, BASE + 0.3, z0 + D / 2 + 0.01);
  // Wide windows either side of the glass doors
  for (const x of [-0.6, 0.6]) panes.push(box(0.5, 0.36, 0.03, mat('glass'), x, BASE + 0.6, z0 + D / 2 + 0.01));
  panes.push(box(0.34, 0.66, 0.03, mat('glass'), 0, BASE + 0.33, z0 + D / 2 + 0.01));
  // Canopy on two posts, a ramp to the door, two potted plants
  box(0.6, 0.04, 0.28, teal, 0, BASE + 0.86, z0 + D / 2 + 0.14);
  for (const sx of [-1, 1]) box(0.03, 0.86, 0.03, mat('metal'), sx * 0.27, BASE + 0.43, z0 + D / 2 + 0.24);
  box(0.42, 0.04, 0.22, mat('rock'), 0, 0.02, z0 + D / 2 + 0.13);
  for (const sx of [-1, 1]) {
    box(0.1, 0.12, 0.1, mat('#9a5a44'), sx * 0.42, 0.06, z0 + D / 2 + 0.16);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat('leafA'));
    leaves.position.set(sx * 0.42, 0.2, z0 + D / 2 + 0.16);
    g.add(leaves);
  }
  // Flat roof and its snow
  const top = BASE + FH;
  box(W + 0.08, 0.08, D + 0.08, mat('#c9c6be'), 0, top + 0.04, z0, { shadow: true, up: true });
  const snow = box(W + 0.04, 0.04, D + 0.04, mat('snow'), 0, top + 0.1, z0);
  snow.visible = false;

  // Inside: waiting chairs along the back on the left, the reception desk in the middle, the examination room on
  // the right behind a wall, with a couch and a small cabinet
  for (const x of [-0.7, -0.48]) {
    box(0.16, 0.03, 0.14, teal, x, floor + 0.22, z0 - 0.1);
    box(0.03, 0.205, 0.03, mat('metal'), x, floor + 0.1025, z0 - 0.1);
  }
  box(0.36, 0.28, 0.12, wood, -0.1, floor + 0.14, z0 + 0.02);
  box(0.4, 0.03, 0.16, mat('#f4f2ec'), -0.1, floor + 0.295, z0 + 0.02);
  box(T, FH * 0.85, D - T * 2, cream, 0.32, floor + FH * 0.425, z0);
  box(0.24, 0.2, 0.44, mat('#f4f2ec'), 0.76, floor + 0.1, z0 + 0.03);
  box(0.22, 0.04, 0.12, mat('#8fc1b5'), 0.76, floor + 0.22, z0 - 0.13);
  box(0.14, 0.3, 0.1, mat('#dfe3e6'), 0.45, floor + 0.15, z0 - 0.21);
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
