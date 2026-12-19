// Part: fire station, second version (fire-station@2)
// 2×2 cells. The red and white two-storey town fire station of @1 (two tall garage doors, a band of windows above,
// a hose-drying tower at one side; no crest, no text) with the station inside (0.85). The garage doors stand rolled
// up, so the fire engine shows in its bay. When the page shows the insides, the roofs, the upper floor and the top of
// the tower lift away: the engine in the garage, lockers, a pole down from upstairs and a table in the crew room.
// Firefighters wait at the table, by the lockers and by the engine (meta.rooms). Windows and door lamps glow after
// dark and in rain or fog; snow on the roofs in winter. @1 stays as it was, so old scenes look the same.
export const meta = {
  name: 'fire-station',
  version: 2,
  footprint: [2, 2],
  maxHeight: 3,
  budget: 2000,
  sizeAs: 'building',
  floors: 2,
  params: {},
  listens: ['dayPhase', 'season', 'weather', 'inside'],
  rooms: [
    { x: 0.6, y: 0.12, z: 0.32, pose: 'sit', face: Math.PI },
    { x: 0.6, y: 0.12, z: -0.38, pose: 'stand', face: Math.PI },
    { x: -0.74, y: 0.12, z: 0.42, pose: 'work', face: Math.PI / 2 },
  ],
};

const W = 1.8, D = 1.5, FH = 1.1, T = 0.06, BASE = 0.08, SLAB = 0.04;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const hide = [], panes = [];
  const red = mat('#b8423a'), white = mat('#f1efe8'), dark = mat('#2b2f33');
  const box = (w, h, d, m, x, y, z, o = {}) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = !!o.shadow;
    b.receiveShadow = true;
    g.add(b);
    if (o.up) hide.push(b);
    return b;
  };
  box(W + 0.08, BASE, D + 0.08, mat('#9a9890'), 0, BASE / 2, 0, { shadow: true });
  // Ground floor: red walls; the front is two open bays with rolled-up doors and a pier between them
  const y0 = BASE, floor = BASE + SLAB;
  box(W - T * 2, SLAB, D - T * 2, mat('#a8a49a'), 0, y0 + SLAB / 2, 0);
  box(W, FH, T, red, 0, y0 + FH / 2, -D / 2 + T / 2, { shadow: true });
  for (const sx of [-1, 1]) box(T, FH, D - T * 2, red, sx * (W / 2 - T / 2), y0 + FH / 2, 0, { shadow: true });
  box(0.16, FH, T, red, -0.08, y0 + FH / 2, D / 2 - T / 2, { shadow: true });            // pier between the bays
  box(0.5, FH, T, red, 0.65, y0 + FH / 2, D / 2 - T / 2, { shadow: true });              // wall by the crew door
  box(W, 0.3, T, red, 0, y0 + FH - 0.15, D / 2 - T / 2, { shadow: true });              // lintel over the bays
  box(0.7, 0.22, 0.08, mat('#d8d2c4'), -0.48, y0 + FH - 0.41, D / 2 - 0.02);            // rolled-up door
  box(0.28, 0.6, 0.03, white, 0.65, y0 + 0.3, D / 2 + 0.01);                            // crew door
  const lamps = [box(0.07, 0.07, 0.05, mat('lampGlow'), 0.65, y0 + 0.72, D / 2 + 0.03)];
  // Upper floor: white walls with a band of windows, lifted away to see inside
  const y1 = BASE + FH;
  box(W - T * 2, SLAB, D - T * 2, mat('#d8d2c4'), 0, y1 + SLAB / 2, 0, { up: true });
  box(W, FH, T, white, 0, y1 + FH / 2, D / 2 - T / 2, { shadow: true, up: true });
  box(W, FH, T, white, 0, y1 + FH / 2, -D / 2 + T / 2, { shadow: true, up: true });
  for (const sx of [-1, 1]) box(T, FH, D - T * 2, white, sx * (W / 2 - T / 2), y1 + FH / 2, 0, { shadow: true, up: true });
  for (const x of [-0.6, -0.2, 0.2, 0.6]) panes.push(box(0.26, 0.36, 0.03, mat('glass'), x, y1 + 0.55, D / 2 + 0.01, { up: true }));
  const top = BASE + 2 * FH;
  box(W + 0.1, 0.1, D + 0.1, red, 0, top + 0.05, 0, { shadow: true, up: true });
  const snow = box(W + 0.06, 0.04, D + 0.06, mat('snow'), 0, top + 0.12, 0);
  snow.visible = false;
  // Hose-drying tower at the back right corner, rising above the roof
  box(0.36, 0.55, 0.36, red, 0.66, top + 0.1 + 0.275, -0.5, { shadow: true, up: true });
  box(0.42, 0.06, 0.42, white, 0.66, top + 0.68, -0.5, { up: true });

  // Inside: the engine in the left bay, a wall to the crew room, lockers, the pole, a table with a bench
  box(T, FH * 0.9, D * 0.7, red, 0.25, floor + FH * 0.45, -D / 2 + T + D * 0.35);
  const ex = -0.4;
  for (const z of [-0.35, 0.3]) for (const sx of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(ex + sx * 0.21, floor + 0.09, z);
    g.add(wheel);
  }
  box(0.46, 0.3, 1.0, mat('#c8302a'), ex, floor + 0.09 + 0.15, -0.05, { shadow: true });
  box(0.44, 0.18, 0.28, mat('#c8302a'), ex, floor + 0.39 + 0.09, 0.3);
  box(0.4, 0.1, 0.02, mat('glass'), ex, floor + 0.49, 0.45);
  box(0.06, 0.04, 0.06, mat('#3f6ea8'), ex, floor + 0.59, 0.3);
  box(0.36, 0.05, 0.6, mat('metal'), ex, floor + 0.415, -0.2);
  for (let k = 0; k < 3; k++) box(0.16, 0.5, 0.16, mat('#6f7a84'), 0.42 + k * 0.17, floor + 0.25, -D / 2 + T + 0.08);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, FH, 6), mat('#c9c6be'));
  pole.position.set(0.34, floor + FH / 2, -0.05);
  g.add(pole);
  box(0.4, 0.03, 0.26, mat('#8a6542'), 0.6, floor + 0.28, 0.1);
  box(0.05, 0.265, 0.05, mat('#8a6542'), 0.6, floor + 0.1325, 0.1);
  box(0.4, 0.025, 0.1, mat('#8a6542'), 0.6, floor + 0.21, 0.32);
  for (const lx of [-0.17, 0.17]) box(0.03, 0.2, 0.08, mat('#8a6542'), 0.6 + lx, floor + 0.1, 0.32);
  // What lifts away goes in one group, so the engine can draw it as one piece and hide it at once (0.85)
  const lid = new THREE.Group();
  g.add(lid);
  for (const m of hide) lid.add(m);
  g.userData = { panes, lamps, lid, snow, lit: mat('glassLit'), dark: mat('glass'), on: mat('#fff1c2', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1 }), off: mat('lampGlow'), season: 'summer', weather: 'clear', inside: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.inside !== undefined) u.inside = !!s.inside;
  const lit = u.phase === 'dusk' || u.phase === 'night' || u.weather === 'fog' || u.weather === 'rain';
  for (const m of u.panes) m.material = lit ? u.lit : u.dark;
  for (const m of u.lamps) m.material = lit ? u.on : u.off;
  u.lid.visible = !u.inside;
  u.snow.visible = !u.inside && (u.season === 'winter' || u.weather === 'snow');
}
