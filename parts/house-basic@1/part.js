// Part: basic house (house-basic@1)
// 2×2 cells, 1-2 floors. Windows light up at dusk, at night, and on dark rainy or foggy days.
// Snow settles on the roof in winter or while it snows.
export const meta = {
  name: 'house-basic',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3,
  budget: 600,
  params: {
    floors: { type: 'number', min: 1, max: 2, default: 1 },
    roof: { type: 'number', min: 0, max: 2, default: 0 },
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
}
