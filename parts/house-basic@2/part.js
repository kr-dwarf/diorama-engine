// Part: basic house, second version (house-basic@2)
// 2×2 cells, 1-2 floors. Windows light up at dusk, at night, and on dark rainy or foggy days.
// Snow settles on the roof in winter or while it snows.
// New in @2: a brick chimney (chimney 1) that smokes when it is cold (winter, snow, or autumn evenings),
// a stone step at the door, a porch light, and window sills. @1 stays as it was, so old scenes look the same.
export const meta = {
  name: 'house-basic',
  version: 2,
  footprint: [2, 2],
  maxHeight: 3.5,
  budget: 900,
  params: {
    floors: { type: 'number', min: 1, max: 2, default: 1 },
    roof: { type: 'number', min: 0, max: 2, default: 0 },
    chimney: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['roofRed', 'roofBlue', 'roofGreen'];

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const floors = Math.round(params.floors);
  const house = new THREE.Group();
  const W = 1.6, D = 1.4, FH = 0.9;
  const bodyH = floors * FH;

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, D), mat(rng() < 0.5 ? 'wall' : 'wallWarm'));
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // Gable roof: a triangular prism laid on its side
  const roofH = 0.7;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 - 0.12, 0);
  shape.lineTo(W / 2 + 0.12, 0);
  shape.lineTo(0, roofH);
  shape.lineTo(-W / 2 - 0.12, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: D + 0.2, bevelEnabled: false });
  roofGeo.translate(0, 0, -(D + 0.2) / 2);
  const roof = new THREE.Mesh(roofGeo, mat(ROOFS[Math.round(params.roof) % ROOFS.length]));
  roof.position.y = bodyH;
  roof.castShadow = true;
  house.add(roof);

  // Roof snow: the same shape, slightly larger (a bit shorter front to back), laid on top and hidden by default.
  // A little of the roof color still shows at the gable ends.
  const snowCap = new THREE.Mesh(roofGeo, mat('#f4f7f8'));
  snowCap.scale.set(1.03, 1.06, 0.97);
  snowCap.position.y = bodyH + 0.03;
  snowCap.visible = false;
  house.add(snowCap);

  // Door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.04), mat('door'));
  door.position.set(-0.4, 0.275, D / 2 + 0.01);
  house.add(door);

  // Windows: dark by day, lit at night. The material is shared, so it is cloned.
  const winMat = mat('glass').clone();
  const glow = new THREE.Color(ctx.palette.colors.glassLit);
  const winGeo = new THREE.BoxGeometry(0.3, 0.3, 0.04);
  for (let f = 0; f < floors; f++) {
    const y = f * FH + 0.5;
    const front = new THREE.Mesh(winGeo, winMat);
    front.position.set(0.35, y, D / 2 + 0.01);
    house.add(front);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(winGeo, winMat);
      side.rotation.y = Math.PI / 2;
      side.position.set(sx * (W / 2 + 0.01), y, 0);
      house.add(side);
    }
  }
  // Window sills under the front windows
  const sillGeo = new THREE.BoxGeometry(0.36, 0.04, 0.08);
  for (let f = 0; f < floors; f++) {
    const sill = new THREE.Mesh(sillGeo, mat('plinth'));
    sill.position.set(0.35, f * FH + 0.33, D / 2 + 0.04);
    house.add(sill);
  }

  // Stone step at the door (inside the cells: the house is 1.4 deep in 2 cells)
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.2), mat('rock'));
  step.position.set(-0.4, 0.03, D / 2 + 0.1);
  step.receiveShadow = true;
  house.add(step);

  // Porch light above the door
  const porchMat = new THREE.MeshStandardMaterial({ color: '#d8d2c0', emissive: '#000000', roughness: 0.5, flatShading: true });
  const porch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), porchMat);
  porch.position.set(-0.4, 0.66, D / 2 + 0.03);
  house.add(porch);

  // Chimney on the right-hand roof slope, with smoke puffs that start stacked on top of it
  const puffs = [];
  if (Math.round(params.chimney) === 1) {
    const cx = W / 4, run = W / 2 + 0.12;
    const slopeY = bodyH + roofH * (1 - (cx + 0.1) / run); // roof height at the chimney's outer side
    const top = bodyH + roofH + 0.18;
    const ch = top - slopeY + 0.05;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.2, ch, 0.2), mat('#9a5a44'));
    chimney.position.set(cx, top - ch / 2, -0.2);
    chimney.castShadow = true;
    house.add(chimney);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.26), mat('#6e6a64'));
    cap.position.set(cx, top + 0.02, -0.2);
    house.add(cap);
    const puffGeo = new THREE.IcosahedronGeometry(0.09, 0);
    const smoke = new THREE.MeshStandardMaterial({ color: '#d9d9d6', roughness: 1, transparent: true, opacity: 0.75, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(puffGeo, smoke);
      p.position.set(cx, top + 0.04 + 0.09 + i * 0.17, -0.2);
      p.visible = false;
      house.add(p);
      puffs.push(p);
    }
    house.userData.smokeFrom = { x: cx, y: top + 0.13, z: -0.2, rise: 3.34 - (top + 0.13) };
  }
  house.userData.puffs = puffs;
  house.userData.porch = porchMat;
  house.userData.win = winMat;
  house.userData.glow = glow;
  house.userData.lightsOn = rng() < 0.85; // some houses stay dark at night
  house.userData.snowCap = snowCap;
  house.userData.phase = 'day';
  house.userData.season = 'summer';
  house.userData.weather = 'clear';
  return house;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase === 'dusk' || u.phase === 'night';
  const gloomy = u.weather === 'rain' || u.weather === 'fog';
  const on = u.lightsOn && (dark || gloomy);
  const m = u.win;
  m.emissive.copy(on ? u.glow : m.color.clone().setScalar(0));
  m.emissiveIntensity = on ? (dark ? 1.4 : 0.8) : 0;
  u.snowCap.visible = u.season === 'winter' || u.weather === 'snow';
  u.porch.emissive.set(on || dark ? '#ffd890' : '#000000');
  u.porch.emissiveIntensity = dark ? 1.2 : 0;
  // Smoke when it is cold: winter, snow, or an autumn evening
  const cold = u.season === 'winter' || u.weather === 'snow' || (u.season === 'autumn' && u.phase !== 'day');
  u.smoking = cold && u.puffs.length > 0;
  for (const p of u.puffs) p.visible = u.smoking;
}

// Smoke puffs rise, drift a little and fade, then start again at the chimney. They never go above maxHeight.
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
