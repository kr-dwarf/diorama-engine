// Part: school, third version (school@3)
// 3×2 cells. A two-storey school (rows of windows, a middle entrance tower with a clock, steps at the door, a
// flagpole with a plain pennant; no name, emblem or national flag) with classrooms inside (0.85). When the page shows
// the insides, the roof, the upper floor and the top of the tower lift away: two classrooms either side of a hallway,
// each with a blackboard, a teacher's desk and six small desks. Children sit at the desks and a teacher stands at
// the front of each room (meta.rooms). Windows glow on dark mornings and evenings while school is in.
// @1 and @2 stay as they were, so old scenes look the same.
const desks = [];
for (const side of [-1, 1]) for (const dx of [0.66, 0.98]) for (const z of [-0.33, 0, 0.33]) {
  desks.push({ x: side * (dx - 0.13), y: 0.12, z, pose: 'sit', face: -side * Math.PI / 2 });
}
export const meta = {
  name: 'school',
  version: 3,
  footprint: [3, 2],
  maxHeight: 3,
  budget: 2600,
  sizeAs: 'building',
  floors: 2,
  does: ['school'],
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'time', 'season', 'weather', 'inside'],
  // Two teachers at the blackboards, then twelve children at the desks
  rooms: [
    { x: -1.18, y: 0.12, z: 0.05, pose: 'stand', face: Math.PI / 2 },
    { x: 1.18, y: 0.12, z: 0, pose: 'stand', face: -Math.PI / 2 },
    ...desks,
  ],
};

const WALLS = ['#e8dcc4', '#d8c3a5', '#cfd8d3', '#e6cfc0'];
const TRIM = ['#8a5a44', '#6b4f3a', '#4f6d7a', '#7a5c6e'];
const W = 2.8, D = 1.3, FH = 1.1, T = 0.06, BASE = 0.08, SLAB = 0.04;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const hide = [];
  const k = Math.max(0, Math.min(3, Math.round(p.color)));
  const wall = mat(WALLS[k]), trim = mat(TRIM[k]);
  const box = (w, h, d, m, x, y, z, o = {}) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = !!o.shadow;
    b.receiveShadow = true;
    g.add(b);
    if (o.up) hide.push(b);
    return b;
  };
  const panes = [];
  const pane = (w, h, x, y, z, up) => { const b = box(w, h, 0.03, mat('glass'), x, y, z, { up }); panes.push(b); return b; };

  box(W + 0.08, BASE, D + 0.08, mat('plinth'), 0, BASE / 2, 0, { shadow: true });
  for (let f = 0; f < 2; f++) {
    const y0 = BASE + f * FH, up = f > 0;
    box(W - T * 2, SLAB, D - T * 2, mat(up ? '#d8d2c4' : '#c9a77c'), 0, y0 + SLAB / 2, 0, { up });
    box(W, FH, T, wall, 0, y0 + FH / 2, D / 2 - T / 2, { shadow: true, up });
    box(W, FH, T, wall, 0, y0 + FH / 2, -D / 2 + T / 2, { shadow: true, up });
    for (const sx of [-1, 1]) box(T, FH, D - T * 2, wall, sx * (W / 2 - T / 2), y0 + FH / 2, 0, { shadow: true, up });
    // A band of trim under each row of windows, then four windows a side, front and back
    box(W + 0.02, 0.05, 0.02, trim, 0, y0 + 0.3, D / 2 + 0.01, { up });
    box(W + 0.02, 0.05, 0.02, trim, 0, y0 + 0.3, -D / 2 - 0.01, { up });
    for (const sx of [-1, 1]) box(0.02, 0.05, D, trim, sx * (W / 2 + 0.01), y0 + 0.3, 0, { up });
    for (const zs of [1, -1]) for (const x of [-1.15, -0.75, 0.75, 1.15]) pane(0.26, 0.4, x, y0 + 0.58, zs * (D / 2 + 0.01), up);
  }
  // Roof: a low parapet all round, with snow on it in winter
  const top = BASE + 2 * FH;
  box(W + 0.1, 0.1, D + 0.1, trim, 0, top + 0.05, 0, { shadow: true, up: true });
  const snow = box(W + 0.06, 0.04, D + 0.06, mat('snow'), 0, top + 0.12, 0);
  snow.visible = false;

  // Entrance tower in the middle of the front: the door and steps below, the clock up top
  const TW = 0.62, TD = 0.24, tz = D / 2 + TD / 2;
  box(TW, FH, TD, wall, 0, BASE + FH / 2, tz, { shadow: true });
  box(TW, FH + 0.4, TD, wall, 0, BASE + FH + (FH + 0.4) / 2, tz, { shadow: true, up: true });
  box(TW + 0.06, 0.06, TD + 0.06, trim, 0, BASE + 2 * FH + 0.43, tz, { up: true });
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), mat('#f4f2ec'));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0, BASE + 2 * FH + 0.15, tz + TD / 2 + 0.015);
  g.add(clock);
  hide.push(clock);
  box(0.02, 0.1, 0.01, mat('metal'), 0, BASE + 2 * FH + 0.19, tz + TD / 2 + 0.035, { up: true });
  box(0.07, 0.02, 0.01, mat('metal'), 0.03, BASE + 2 * FH + 0.15, tz + TD / 2 + 0.035, { up: true });
  box(0.3, 0.6, 0.03, mat('door'), 0, BASE + 0.3, tz + TD / 2 + 0.01);
  for (let s = 0; s < 2; s++) box(0.5 - s * 0.08, 0.04, 0.08, mat('rock'), 0, 0.02 + s * 0.04, D / 2 + TD + 0.04 - s * 0.03);
  // Flagpole at the front corner with a plain pennant
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.9, 6), mat('metal'));
  pole.position.set(1.32, 0.95, 0.85);
  g.add(pole);
  box(0.22, 0.12, 0.01, mat('#e2b23c'), 1.21, 1.76, 0.85);

  // Inside, on the ground floor: a hallway in the middle, a classroom each side
  const floor = BASE + SLAB, wood = mat('#8a6542'), desk = mat('#c9a77c');
  for (const sx of [-1, 1]) {
    box(T, FH * 0.9, D * 0.62, wall, sx * 0.32, floor + FH * 0.45, -D / 2 + T + D * 0.31); // walls of the hallway
    box(0.03, 0.34, 0.7, mat('#2f4a3a'), sx * (W / 2 - T - 0.015), floor + 0.5, 0);       // blackboard
    box(0.18, 0.2, 0.3, wood, sx * 1.2, floor + 0.1, -0.42);                              // teacher's desk
  }
  for (const r of meta.rooms.slice(2)) {
    const sx = Math.sign(r.x), dx = r.x + sx * 0.13;
    box(0.16, 0.025, 0.22, desk, dx, floor + 0.2, r.z);
    box(0.03, 0.1875, 0.03, wood, dx, floor + 0.094, r.z);
    box(0.1, 0.02, 0.1, wood, r.x, floor + 0.13, r.z);
    box(0.025, 0.12, 0.025, wood, r.x, floor + 0.06, r.z);
  }
  // What lifts away goes in one group, so the engine can draw it as one piece and hide it at once (0.85)
  const lid = new THREE.Group();
  g.add(lid);
  for (const m of hide) lid.add(m);
  g.userData = { panes, lid, snow, lit: mat('glassLit'), dark: mat('glass'), season: 'summer', weather: 'clear', time: 12, inside: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.inside !== undefined) u.inside = !!s.inside;
  const dim = u.phase !== 'day' || u.weather === 'fog' || u.weather === 'rain';
  const lit = dim && u.time >= 7 && u.time < 20;
  for (const m of u.panes) m.material = lit ? u.lit : u.dark;
  u.lid.visible = !u.inside;
  u.snow.visible = !u.inside && (u.season === 'winter' || u.weather === 'snow');
}
