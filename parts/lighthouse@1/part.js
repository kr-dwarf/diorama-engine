// Part: harbor lighthouse (lighthouse@1)
// 2×2 cells. A round tapering tower in painted bands on a stone base, an iron gallery with a railing, a glass lantern
// room and a domed cap. After dark and in fog or rain the lamp lights up and two soft beams sweep slowly around.
// Snow lies on the gallery and the cap in winter.
// bands 0 red and white, 1 white only, 2 green and white.
export const meta = {
  name: 'lighthouse',
  version: 1,
  footprint: [2, 2],
  maxHeight: 4.6,
  budget: 1600,
  params: {
    bands: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BANDS = [['#c8463a', '#f1efe8'], ['#f1efe8', '#e4e1d8'], ['#3f8a5a', '#f1efe8']];
const BASE = 0.32, TOWER = 2.9, R0 = 0.56, R1 = 0.36;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const cyl = (rt, rb, h, seg, m) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const [ca, cb] = BANDS[Math.max(0, Math.min(2, Math.round(p.bands)))];
  // Eight-sided stone base with a door step
  const base = at(cyl(0.82, 0.88, BASE, 8, mat('rock')), 0, BASE / 2, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  // The tower in six bands, each a little narrower than the one below
  const n = 6, bh = TOWER / n;
  for (let i = 0; i < n; i++) {
    const rb = R0 + (R1 - R0) * (i / n), rt = R0 + (R1 - R0) * ((i + 1) / n);
    const band = at(cyl(rt, rb, bh, 16, mat(i % 2 ? cb : ca)), 0, BASE + bh * (i + 0.5), 0);
    band.castShadow = true;
  }
  // Door and small windows up the front (+z)
  const door = at(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.06), mat('door')), 0, BASE + 0.21, R0 - 0.01);
  door.rotation.x = -Math.atan2(R0 - R1, TOWER);
  for (const y of [1.3, 2.3]) {
    const r = R0 + (R1 - R0) * ((y - BASE) / TOWER);
    at(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.05), mat('glass')), 0, y, r - 0.005);
  }
  // Gallery: a dark iron deck, eight posts and a ring rail
  const top = BASE + TOWER;
  const deck = at(cyl(0.58, 0.5, 0.08, 16, mat('metal')), 0, top + 0.04, 0);
  deck.castShadow = true;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    at(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), mat('metal')), Math.cos(a) * 0.54, top + 0.19, Math.sin(a) * 0.54);
  }
  const rail = at(new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.018, 4, 24).rotateX(Math.PI / 2), mat('metal')), 0, top + 0.3, 0);
  rail.castShadow = true;
  // Lantern room: a ring of glass on a short wall, with the lamp inside
  const wall = at(cyl(0.3, 0.3, 0.1, 12, mat(ca)), 0, top + 0.13, 0);
  wall.castShadow = true;
  const lampMat = new THREE.MeshStandardMaterial({ color: '#d9d4c2', emissive: '#ffe6a0', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const glassMat = mat('glass').clone();
  glassMat.transparent = true;
  glassMat.opacity = 0.55;
  const lantern = at(cyl(0.28, 0.28, 0.42, 12, glassMat), 0, top + 0.39, 0);
  lantern.castShadow = false;
  const lamp = at(cyl(0.12, 0.12, 0.26, 8, lampMat), 0, top + 0.31, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    at(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.025), mat('metal')), Math.cos(a) * 0.285, top + 0.39, Math.sin(a) * 0.285);
  }
  // Domed cap with a vent ball
  const capY = top + 0.6;
  const cap = at(new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(ca === '#f1efe8' ? 'metal' : ca)), 0, capY, 0);
  cap.castShadow = true;
  at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('metal')), 0, capY + 0.36, 0);
  // Two beams that sweep around after dark (kept inside the part's cells)
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.28, depthWrite: false });
  const pivot = new THREE.Group();
  pivot.position.set(0, top + 0.31, 0);
  g.add(pivot);
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.7, 10, 1, true), beamMat);
    beam.rotation.z = s * Math.PI / 2;
    beam.position.x = s * 0.47;
    beam.visible = false;
    pivot.add(beam);
  }
  // Snow on the gallery and the cap
  const snow = [];
  const sGal = at(new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 4, 20).rotateX(Math.PI / 2), mat('snow')), 0, top + 0.1, 0);
  const sCap = at(new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 4, 0, Math.PI * 2, 0, Math.PI / 4), mat('snow')), 0, capY + 0.005, 0);
  sGal.visible = sCap.visible = false;
  snow.push(sGal, sCap);
  g.userData = { lampMat, pivot, beams: pivot.children, snow, on: false, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.on = u.phase !== 'day' || u.weather === 'fog' || u.weather === 'rain';
  u.lampMat.emissiveIntensity = u.on ? 1.6 : 0;
  for (const b of u.beams) b.visible = u.on;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = snow;
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (u.on) u.pivot.rotation.y += dt * 0.9;
}
