// Part: basic house, third version (house-basic@3)
// 2×2 cells, 1-2 floors, the look of @2 (gable roof, brick chimney that smokes when it is cold, a stone step, a porch
// light, window sills, panes lit after dark) with rooms inside (0.85). When the page shows the insides, the roof and
// any upper floor lift away: a bedroom on the left, a kitchen with a table and two chairs on the right, a wall
// between them. People at home sit on the bed or at the table, or stand at the counter (meta.rooms).
// Floors are 1.1 cells (2.75 m), measured as a building. @1 and @2 stay as they were, so old scenes look the same.
export const meta = {
  name: 'house-basic',
  version: 3,
  footprint: [2, 2],
  maxHeight: 3.9,
  budget: 1400,
  sizeAs: 'building',
  params: {
    floors: { type: 'number', min: 1, max: 2, default: 1 },
    roof: { type: 'number', min: 0, max: 2, default: 0 },
    chimney: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather', 'inside'],
  // Where people at home show when the insides are seen: on the bed, at the table, at the counter
  rooms: [
    { x: -0.5, y: 0.08, z: -0.02, pose: 'sit', face: 0 },
    { x: 0.27, y: 0.08, z: 0.2, pose: 'sit', face: Math.PI / 2 },
    { x: 0.68, y: 0.08, z: 0.2, pose: 'sit', face: -Math.PI / 2 },
    { x: 0.5, y: 0.1, z: -0.4, pose: 'stand', face: Math.PI },
  ],
};

const ROOFS = ['roofRed', 'roofBlue', 'roofGreen'];
const W = 1.7, D = 1.5, FH = 1.1, T = 0.06, BASE = 0.06, SLAB = 0.04;

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const floors = Math.round(params.floors);
  const house = new THREE.Group();
  const hide = []; // what lifts away when the insides are shown: the roof and any upper floor
  const box = (w, h, d, m, x, y, z, o = {}) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = !!o.shadow;
    b.receiveShadow = true;
    house.add(b);
    if (o.upper) hide.push(b);
    return b;
  };
  const wallMat = mat(rng() < 0.5 ? 'wall' : 'wallWarm');
  const wood = mat('#8a6542'), floorWood = mat('#c9a77c');
  const winMat = mat('glass').clone();
  const glow = new THREE.Color(ctx.palette.colors.glassLit);
  const bodyH = floors * FH;

  // Base, then each floor: a floor slab and four thin walls. Upper floors lift away with the roof.
  box(W + 0.08, BASE, D + 0.08, mat('plinth'), 0, BASE / 2, 0, { shadow: true });
  for (let f = 0; f < floors; f++) {
    const y0 = BASE + f * FH, up = f > 0;
    box(W - T * 2, SLAB, D - T * 2, floorWood, 0, y0 + SLAB / 2, 0, { upper: up });
    box(W, FH, T, wallMat, 0, y0 + FH / 2, D / 2 - T / 2, { shadow: true, upper: up });
    box(W, FH, T, wallMat, 0, y0 + FH / 2, -D / 2 + T / 2, { shadow: true, upper: up });
    for (const sx of [-1, 1]) box(T, FH, D - T * 2, wallMat, sx * (W / 2 - T / 2), y0 + FH / 2, 0, { shadow: true, upper: up });
    // Panes front and sides, a sill under the front one
    const y = y0 + 0.62;
    box(0.3, 0.3, 0.04, winMat, 0.35, y, D / 2 + 0.01, { upper: up });
    box(0.36, 0.04, 0.08, mat('plinth'), 0.35, y - 0.17, D / 2 + 0.04, { upper: up });
    for (const sx of [-1, 1]) box(0.04, 0.3, 0.3, winMat, sx * (W / 2 + 0.01), y, 0, { upper: up });
  }
  // Door, step and porch light on the front (+z)
  box(0.3, 0.58, 0.04, mat('door'), -0.4, BASE + 0.29, D / 2 + 0.01);
  box(0.42, 0.06, 0.18, mat('rock'), -0.4, 0.03, D / 2 + 0.11);
  const porchMat = new THREE.MeshStandardMaterial({ color: '#d8d2c0', emissive: '#000000', roughness: 0.5, flatShading: true });
  box(0.08, 0.08, 0.06, porchMat, -0.4, BASE + 0.72, D / 2 + 0.03);

  // Rooms on the ground floor (seen from above when the roof lifts)
  const top = BASE + SLAB; // the floor people stand on
  box(T, FH * 0.9, D * 0.55, wallMat, 0.1, top + FH * 0.45, -D / 2 + T + D * 0.275);     // wall between the rooms
  // Bedroom: bed with a blanket and a pillow, a rug, a small chest
  box(0.42, 0.22, 0.62, wood, -0.5, top + 0.11, -0.36);
  box(0.4, 0.06, 0.44, mat('#6f8fb0'), -0.5, top + 0.25, -0.26);
  box(0.3, 0.06, 0.14, mat('#f1efe8'), -0.5, top + 0.25, -0.58);
  box(0.5, 0.01, 0.4, mat('#a8584a'), -0.42, top + 0.005, 0.3);
  box(0.18, 0.3, 0.16, wood, -0.68, top + 0.15, 0.1);
  // Kitchen: a counter along the back wall, a table and two chairs
  box(0.62, 0.32, 0.18, mat('#e8e2d6'), 0.45, top + 0.16, -D / 2 + T + 0.09);
  box(0.62, 0.03, 0.2, mat('metal'), 0.45, top + 0.335, -D / 2 + T + 0.1);
  box(0.3, 0.03, 0.3, wood, 0.48, top + 0.3, 0.2);
  box(0.05, 0.285, 0.05, wood, 0.48, top + 0.1425, 0.2);
  for (const sx of [-1, 1]) {
    box(0.14, 0.03, 0.14, wood, 0.48 + sx * 0.25, top + 0.24, 0.2);
    box(0.04, 0.225, 0.04, wood, 0.48 + sx * 0.25, top + 0.1125, 0.2);
  }

  // Gable roof over the top floor, with snow on it in winter
  const roofH = 0.75;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 - 0.12, 0);
  shape.lineTo(W / 2 + 0.12, 0);
  shape.lineTo(0, roofH);
  shape.lineTo(-W / 2 - 0.12, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: D + 0.2, bevelEnabled: false });
  roofGeo.translate(0, 0, -(D + 0.2) / 2);
  const roofTop = BASE + bodyH;
  const roof = new THREE.Mesh(roofGeo, mat(ROOFS[Math.round(params.roof) % ROOFS.length]));
  roof.position.y = roofTop;
  roof.castShadow = true;
  house.add(roof);
  hide.push(roof);
  const snowCap = new THREE.Mesh(roofGeo, mat('#f4f7f8'));
  snowCap.scale.set(1.03, 1.06, 0.97);
  snowCap.position.y = roofTop + 0.03;
  snowCap.visible = false;
  house.add(snowCap);

  // Chimney on the right-hand slope, with smoke puffs that start stacked on top of it
  const puffs = [];
  if (Math.round(params.chimney) === 1) {
    const cx = W / 4, run = W / 2 + 0.12;
    const slopeY = roofTop + roofH * (1 - (cx + 0.1) / run);
    const ctop = roofTop + roofH + 0.18;
    const ch = ctop - slopeY + 0.05;
    const chimney = box(0.2, ch, 0.2, mat('#9a5a44'), cx, ctop - ch / 2, -0.2, { shadow: true, upper: true });
    chimney.castShadow = true;
    box(0.26, 0.04, 0.26, mat('#6e6a64'), cx, ctop + 0.02, -0.2, { upper: true });
    const puffGeo = new THREE.IcosahedronGeometry(0.09, 0);
    const smoke = new THREE.MeshStandardMaterial({ color: '#d9d9d6', roughness: 1, transparent: true, opacity: 0.75, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(puffGeo, smoke);
      p.position.set(cx, ctop + 0.13, -0.2); // all start in the chimney's mouth; tick spreads them out
      p.visible = false;
      house.add(p);
      puffs.push(p);
    }
    house.userData.smokeFrom = { x: cx, y: ctop + 0.13, z: -0.2, rise: 3.6 - (ctop + 0.13) };
  }
  // What lifts away goes in one group, so the engine can draw it as one piece and hide it at once (0.85)
  const lid = new THREE.Group();
  house.add(lid);
  for (const m of hide) lid.add(m);
  Object.assign(house.userData, {
    puffs, lid, snowCap, porch: porchMat, win: winMat, glow,
    lightsOn: rng() < 0.85, phase: 'day', season: 'summer', weather: 'clear', inside: false,
  });
  return house;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  if (state.inside !== undefined) u.inside = !!state.inside;
  const dark = u.phase === 'dusk' || u.phase === 'night';
  const on = u.lightsOn && (dark || u.weather === 'rain' || u.weather === 'fog');
  u.win.emissive.copy(on ? u.glow : u.win.color.clone().setScalar(0));
  u.win.emissiveIntensity = on ? (dark ? 1.4 : 0.8) : 0;
  u.porch.emissive.set(on || dark ? '#ffd890' : '#000000');
  u.porch.emissiveIntensity = dark ? 1.2 : 0;
  // Seen inside: the roof, its snow, the chimney and any upper floor lift away
  u.lid.visible = !u.inside;
  u.snowCap.visible = !u.inside && (u.season === 'winter' || u.weather === 'snow');
  const cold = u.season === 'winter' || u.weather === 'snow' || (u.season === 'autumn' && u.phase !== 'day');
  u.smoking = cold && u.puffs.length > 0 && !u.inside;
  for (const p of u.puffs) p.visible = u.smoking;
}

// Smoke puffs rise, drift a little and fade, then start again at the chimney. They never go above maxHeight (3.6 + a puff).
export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u.smoking) return;
  const s = u.smokeFrom;
  u.puffs.forEach((p, i) => {
    const k = ((t * 0.35 + i / u.puffs.length) % 1);
    p.position.set(s.x + k * 0.25 + Math.sin(t * 1.3 + i) * 0.03, s.y + k * s.rise, s.z - k * 0.1);
    const g = 0.7 + k * 1.1;
    p.scale.set(g, g, g);
  });
}
