// Part: near-future glass apartment tower (glass-tower@1)
// 2×2 cells. A slim tower of glass bands between thin white floor slabs, with vertical fins on the front, a glass
// lobby under a canopy, and a roof garden with small trees and solar panels. After dark most floors light up (a
// few stay dark) and a red light on the roof mast blinks. Snow lies on the roof garden in winter. People live here.
// floors 3 to 8. tint 0 sea green, 1 bronze, 2 silver blue.
export const meta = {
  name: 'glass-tower',
  version: 1,
  footprint: [2, 2],
  maxHeight: 6.8,
  budget: 1200,
  does: ['home'],
  params: {
    floors: { type: 'number', min: 3, max: 8, default: 6 },
    tint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const TINTS = ['#5d8c8a', '#8a7358', '#6f88a6'];
const FLOOR_H = 0.66, W = 1.6, LOBBY = 0.5;

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const floors = Math.max(3, Math.min(8, Math.round(p.floors)));
  const tint = TINTS[Math.max(0, Math.min(2, Math.round(p.tint)))];
  const slab = mat('#eef0ee');
  // Two glass materials: most floors light up after dark, a few stay dark
  const litMat = new THREE.MeshStandardMaterial({ color: tint, emissive: '#ffe2b0', emissiveIntensity: 0, roughness: 0.25, metalness: 0.1, flatShading: true });
  const dimMat = new THREE.MeshStandardMaterial({ color: tint, emissive: '#cfe6ff', emissiveIntensity: 0, roughness: 0.25, metalness: 0.1, flatShading: true });
  // Lobby: a recessed glass box under a canopy, with a door at the front (+z)
  const lobby = at(box(W - 0.3, LOBBY, W - 0.3, litMat), 0, LOBBY / 2, 0);
  lobby.castShadow = true;
  at(box(W + 0.12, 0.05, 0.36, slab), 0, LOBBY + 0.025, W / 2).castShadow = true;
  at(box(0.36, 0.38, 0.03, mat('#2c3238')), 0, 0.19, (W - 0.3) / 2 + 0.01);
  for (const x of [-0.6, 0.6]) at(box(0.06, LOBBY, 0.06, slab), x, LOBBY / 2, W / 2 + 0.12);
  // Floors: a slab, then a band of glass, up the tower
  let y = LOBBY;
  for (let i = 0; i < floors; i++) {
    const s = at(box(W + 0.08, 0.06, W + 0.08, slab), 0, y + 0.03, 0);
    s.castShadow = true;
    s.receiveShadow = true;
    const glass = at(box(W - 0.06, FLOOR_H - 0.06, W - 0.06, rng() < 0.2 ? dimMat : litMat), 0, y + 0.06 + (FLOOR_H - 0.06) / 2, 0);
    glass.castShadow = true;
    y += FLOOR_H;
  }
  const roofY = y;
  const roof = at(box(W + 0.08, 0.08, W + 0.08, slab), 0, roofY + 0.04, 0);
  roof.castShadow = true;
  // Vertical fins on the front and back faces
  const finH = roofY - LOBBY;
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) {
    const fin = at(box(0.04, finH, 0.08, slab), -0.6 + i * 0.4, LOBBY + finH / 2, z * (W / 2 + 0.03));
    fin.castShadow = true;
  }
  // Roof garden: a planter with grass, three small round trees, and a row of tilted solar panels
  const top = roofY + 0.08;
  at(box(0.8, 0.12, 0.8, mat('#9a9c98')), -0.35, top + 0.06, -0.35);
  at(box(0.76, 0.02, 0.76, mat('grass')), -0.35, top + 0.13, -0.35);
  for (const [x, z] of [[-0.55, -0.55], [-0.15, -0.5], [-0.45, -0.12]]) {
    at(box(0.04, 0.16, 0.04, mat('bark')), x, top + 0.22, z);
    const crown = at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), mat('leafB')), x, top + 0.36, z);
    crown.castShadow = true;
  }
  const panelMat = mat('#2a3a55');
  for (let i = 0; i < 3; i++) {
    const pz = -0.55 + i * 0.3;
    at(box(0.04, 0.12, 0.04, mat('metal')), 0.45, top + 0.06, pz);
    const pan = at(box(0.6, 0.03, 0.22, panelMat), 0.45, top + 0.14, pz);
    pan.rotation.x = -0.35;
  }
  // Mast with a blinking red light
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.5, 6), mat('metal')), 0.45, top + 0.25, 0.45);
  const beacon = new THREE.MeshStandardMaterial({ color: '#7a2a24', emissive: '#ff3b2e', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  at(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), beacon), 0.45, top + 0.52, 0.45);
  // Snow on the planter and the roof
  const snow = [];
  const s1 = at(box(0.78, 0.03, 0.78, mat('snow')), -0.35, top + 0.15, -0.35);
  const s2 = at(box(W, 0.03, W * 0.4, mat('snow')), 0, top + 0.015, 0.55);
  s1.visible = s2.visible = false;
  snow.push(s1, s2);
  g.userData = { litMat, dimMat, beacon, snow, dark: false, t: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.dark = u.phase !== 'day';
  const gloom = u.weather === 'rain' || u.weather === 'fog';
  u.litMat.emissiveIntensity = u.dark ? 0.75 : gloom ? 0.3 : 0;
  u.dimMat.emissiveIntensity = u.dark ? 0.08 : 0;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = on;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.beacon.emissiveIntensity = u.dark && u.t % 1.6 < 0.4 ? 2 : 0;
}
