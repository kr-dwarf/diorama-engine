// Part: country signal box (signal-box@1)
// 2×2 cells. The cabin a signalman worked the points and signals from: a brick lower storey, a wooden upper room
// with a band of windows on three sides, a hipped slate roof with a stove pipe, and an outside wooden stair with a
// landing at the door. The windows glow after dark and in fog, and snow settles on the roof in winter. No text.
// paint 0 cream and green, 1 red-brown and white, 2 grey-blue and white.
export const meta = {
  name: 'signal-box',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.7,
  budget: 1600,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PAINTS = [['#e6dcc0', '#3f6b4f'], ['#8a4a35', '#efe9dc'], ['#7d93a3', '#eeeae2']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const [wallC, trimC] = PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))];
  const wall = mat(wallC), trim = mat(trimC), brick = mat('#8a4a3a'), dark = mat('#3a332d'), plank = mat('#7a5a3e');
  const glass = new THREE.MeshStandardMaterial({ color: '#2d3640', emissive: '#000000', roughness: 0.3, flatShading: true });

  // The box stands at the back (-z) of its cells; the stair climbs at the front
  const W = 1.3, D = 1.0, CZ = -0.4, B = 0.55, U = 0.5;
  const base = put(box(W, B, D, brick), 0, B / 2, CZ);
  base.castShadow = true; base.receiveShadow = true;
  put(box(0.3, 0.32, 0.02, dark), 0.3, 0.17, CZ + D / 2 + 0.01);
  put(box(W + 0.06, 0.05, D + 0.06, trim), 0, B + 0.025, CZ);
  const room = put(box(W, U, D, wall), 0, B + 0.05 + U / 2, CZ);
  room.castShadow = true;
  // Window band on the front and both ends, with glazing bars
  const wy = B + 0.05 + U * 0.58, wh = U * 0.5;
  put(box(W - 0.16, wh, 0.02, glass), 0, wy, CZ + D / 2 + 0.011);
  for (const s of [-1, 1]) put(box(0.02, wh, D - 0.2, glass), s * (W / 2 + 0.011), wy, CZ);
  for (let k = 0; k < 6; k++) put(box(0.025, wh + 0.02, 0.03, trim), -W / 2 + 0.08 + k * ((W - 0.16) / 5), wy, CZ + D / 2 + 0.02);
  put(box(W - 0.12, 0.03, 0.03, trim), 0, wy - wh / 2 - 0.015, CZ + D / 2 + 0.02);
  // Hipped roof: a squashed four-sided cone
  const top = B + 0.05 + U;
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.42, 4, 1).rotateY(Math.PI / 4), mat('#4b5257')), 0, top + 0.21, CZ);
  roof.scale.set(0.84, 1, 0.66);
  roof.castShadow = true;
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.3, 4, 1).rotateY(Math.PI / 4), mat('snow')), 0, top + 0.29, CZ);
  snow.scale.set(0.8, 1, 0.62); snow.visible = false;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6), dark), 0.38, top + 0.34, CZ - 0.2);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 6), dark), 0.38, top + 0.52, CZ - 0.2);
  // Outside stair along the front to a landing at the door on the right end
  const LX = W / 2 + 0.15, LZ = CZ + 0.15;
  put(box(0.34, 0.04, 0.44, plank), LX, B + 0.03, LZ);
  for (const s of [-1, 1]) put(box(0.04, B + 0.03, 0.04, dark), LX + 0.13, (B + 0.03) / 2, LZ + s * 0.18);
  put(box(0.02, 0.36, 0.26, dark), W / 2 + 0.011, B + 0.05 + 0.18, LZ);
  const steps = 6;
  for (let k = 0; k < steps; k++) {
    const y = (k + 0.5) * (B / steps);
    put(box(0.3, 0.03, 0.1, plank), LX, y, LZ + 0.27 + (steps - k) * 0.1);
  }
  for (const s of [-1, 1]) {
    const str = put(box(0.03, 0.05, 0.84, dark), LX + s * 0.16, B * 0.5, LZ + 0.62);
    str.rotation.x = 0.74;
  }
  const rail = put(box(0.03, 0.03, 0.78), LX + 0.15, B * 0.5 + 0.28, LZ + 0.6);
  rail.material = dark; rail.rotation.x = -0.62;
  put(box(0.03, B + 0.32, 0.03, dark), LX + 0.15, (B + 0.32) / 2, LZ + 0.94);
  g.userData.glass = glass;
  g.userData.snow = snow;
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const lit = u.phase !== 'day' || u.weather === 'fog';
  u.glass.color.set(lit ? '#f2d9a6' : '#2d3640');
  u.glass.emissive.set(lit ? '#5e4018' : '#000000');
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
