// Part: row house of the 1980s (villa@1)
// 2×2 cells. A red-brick row house of two or three floors with a flat roof, a low parapet, a water tank on the roof,
// balconies with iron railings on the upper floors and a small canopy over the entrance.
// Windows light up in the evening and on dark rainy or foggy days. Snow lies on the roof in winter. People live here.
export const meta = {
  name: 'villa',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.4,
  budget: 900,
  does: ['home'],
  params: {
    floors: { type: 'number', min: 2, max: 3, default: 2 },
    brick: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BRICKS = ['#a4533d', '#8c4a3a', '#b8875e'];

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const floors = Math.max(2, Math.min(3, Math.round(p.floors)));
  const W = 1.7, D = 1.4, FH = 0.82, base = 0.1;
  const bodyH = floors * FH;
  const brick = mat(BRICKS[Math.max(0, Math.min(2, Math.round(p.brick)))]);

  const plinth = box(W + 0.06, base, D + 0.06, mat('#9b968c'));
  plinth.position.y = base / 2;
  g.add(plinth);
  const body = box(W, bodyH, D, brick);
  body.position.y = base + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Light bands of mortar between the floors
  for (let f = 1; f < floors; f++) {
    const band = box(W + 0.02, 0.05, D + 0.02, mat('#d8cfc0'));
    band.position.y = base + f * FH;
    g.add(band);
  }
  // Flat roof with a parapet
  const top = base + bodyH;
  const slab = box(W + 0.08, 0.08, D + 0.08, mat('#bcb6aa'));
  slab.position.y = top + 0.04;
  g.add(slab);
  const parH = 0.14;
  for (const [w, d, x, z] of [[W + 0.08, 0.06, 0, (D + 0.02) / 2], [W + 0.08, 0.06, 0, -(D + 0.02) / 2], [0.06, D + 0.08, (W + 0.02) / 2, 0], [0.06, D + 0.08, -(W + 0.02) / 2, 0]]) {
    const wall = box(w, parH, d, mat('#bcb6aa'));
    wall.position.set(x, top + 0.08 + parH / 2, z);
    g.add(wall);
  }
  // Roof snow, hidden by default
  const snow = box(W, 0.06, D, mat('snow'));
  snow.position.y = top + 0.11;
  snow.visible = false;
  g.add(snow);
  // Water tank on the roof: a round tank on a small steel stand
  const stand = box(0.36, 0.12, 0.36, mat('metal'));
  stand.position.set(-0.45, top + 0.14, -0.3);
  g.add(stand);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 10), mat('#4f7fae'));
  tank.position.set(-0.45, top + 0.2 + 0.17, -0.3);
  tank.castShadow = true;
  g.add(tank);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.08, 10), mat('#4f7fae'));
  lid.position.set(-0.45, top + 0.54 + 0.04, -0.3);
  g.add(lid);
  const tankSnow = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 10), mat('snow'));
  tankSnow.position.set(-0.45, top + 0.635, -0.3);
  tankSnow.visible = false;
  g.add(tankSnow);

  // Windows: front and both sides, on every floor
  const win = mat('glass').clone();
  const glow = new THREE.Color(ctx.palette.colors.glassLit);
  const wGeo = new THREE.BoxGeometry(0.34, 0.32, 0.04);
  for (let f = 0; f < floors; f++) {
    const y = base + f * FH + 0.45;
    for (const x of f === 0 ? [0.45] : [-0.45, 0.45]) {
      const w = new THREE.Mesh(wGeo, win);
      w.position.set(x, y, D / 2 + 0.01);
      g.add(w);
      const frame = box(0.4, 0.04, 0.06, mat('#e8e2d6'));
      frame.position.set(x, y - 0.18, D / 2 + 0.03);
      g.add(frame);
    }
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(wGeo, win);
      w.rotation.y = Math.PI / 2;
      w.position.set(sx * (W / 2 + 0.01), y, 0.1);
      g.add(w);
    }
  }
  // Balconies with railings on the upper floors, in front of the left window
  const rail = mat('#3c4146');
  for (let f = 1; f < floors; f++) {
    const y = base + f * FH;
    const floorSlab = box(0.6, 0.05, 0.18, mat('#bcb6aa'));
    floorSlab.position.set(-0.45, y + 0.02, D / 2 + 0.09);
    g.add(floorSlab);
    const top = box(0.6, 0.03, 0.03, rail);
    top.position.set(-0.45, y + 0.3, D / 2 + 0.165);
    g.add(top);
    for (let k = 0; k < 5; k++) {
      const bar = box(0.025, 0.26, 0.025, rail);
      bar.position.set(-0.72 + k * 0.135, y + 0.16, D / 2 + 0.165);
      g.add(bar);
    }
  }
  // Entrance: a metal door with a small canopy and a lamp
  const door = box(0.34, 0.6, 0.04, mat('#5d6a74'));
  door.position.set(-0.45, base + 0.3, D / 2 + 0.01);
  g.add(door);
  const canopy = box(0.5, 0.04, 0.22, mat('#7d8a8f'));
  canopy.position.set(-0.45, base + 0.7, D / 2 + 0.1);
  g.add(canopy);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#e8e2cf', emissive: '#000000', roughness: 0.5, flatShading: true });
  const lamp = box(0.08, 0.06, 0.06, lampMat);
  lamp.position.set(-0.45, base + 0.66, D / 2 + 0.03);
  g.add(lamp);
  const step = box(0.46, 0.06, 0.16, mat('rock'));
  step.position.set(-0.45, 0.03, D / 2 + 0.08);
  g.add(step);

  g.userData = { win, glow, lampMat, snows: [snow, tankSnow], lightsOn: rng() < 0.85, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase === 'dusk' || u.phase === 'night';
  const on = u.lightsOn && (dark || u.weather === 'rain' || u.weather === 'fog');
  u.win.emissive.copy(on ? u.glow : u.win.color.clone().setScalar(0));
  u.win.emissiveIntensity = on ? (dark ? 1.3 : 0.7) : 0;
  u.lampMat.emissive.set(dark ? '#ffd890' : '#000000');
  u.lampMat.emissiveIntensity = dark ? 1.2 : 0;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snowy;
}
