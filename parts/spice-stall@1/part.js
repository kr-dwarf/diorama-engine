// Part: spice stall (spice-stall@1)
// 1×1 cells. A market stall under a striped cloth canopy on four poles: a wooden counter with cone-shaped heaps of
// spices in red, yellow, orange and green in round baskets, hanging bundles of dried herbs, sacks at its foot and a
// little hanging lamp. No sign or lettering. The lamp glows at dusk and night, the canopy flaps in the wind, and a
// cover goes over the counter in winter. canopy 0 red and white, 1 blue and white, 2 green and yellow.
export const meta = {
  name: 'spice-stall',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.1,
  budget: 800,
  sizeAs: 'free',
  params: {
    canopy: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const CANOPY = [['#c8463b', '#f4f2ec'], ['#3f6ea8', '#f4f2ec'], ['#4f8a5b', '#e2b23c']];
const SPICE = ['#c8352c', '#e2b23c', '#e07b2e', '#6a8f3a', '#8a4a2a', '#d9c090'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [ca, cb] = CANOPY[Math.round(p.canopy)].map(c => mat(c));
  const wood = mat('#8a5a3a'), basket = mat('#c8a874');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.04, 0.95, 0.04, wood), sx * 0.4, 0.475, sz * 0.36);
  put(box(0.78, 0.42, 0.36, wood), 0, 0.21, 0.08); // counter
  const spices = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.26 + (i % 3) * 0.26, z = 0.0 + Math.floor(i / 3) * 0.16;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.05, 8), basket), x, 0.445, z);
    spices.push(put(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.1, 8), mat(SPICE[i])), x, 0.52, z));
  }
  // Canopy: striped strips, tilting toward the front
  const canopy = put(new THREE.Group(), 0, 0.96, 0);
  for (let i = 0; i < 6; i++) put(box(0.15, 0.02, 0.86, i % 2 ? cb : ca), -0.375 + i * 0.15, 0, 0, canopy);
  canopy.rotation.x = -0.08;
  // Herbs hanging from the back bar, sacks below
  put(box(0.8, 0.03, 0.03, wood), 0, 0.85, -0.36);
  for (const x of [-0.25, 0, 0.25]) put(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5).rotateX(Math.PI), mat('#6a8f3a')), x, 0.76, -0.36);
  for (const x of [-0.25, 0.22]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 7), mat('#c8b488')), x, 0.1, -0.25).castShadow = true;
  const lamp = put(box(0.07, 0.08, 0.07, mat('lampGlow')), 0.3, 0.87, 0.3);
  const cover = put(box(0.78, 0.18, 0.36, mat('#8a8f94')), 0, 0.51, 0.08);
  cover.visible = false;
  g.userData = { canopy, lamp, spices, cover, t: 0, wind: 0.3, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.lamp.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
  if (s.season !== undefined) { const w = s.season === 'winter'; u.cover.visible = w; for (const sp of u.spices) sp.visible = !w; }
  if (s.weather !== undefined) u.wind = s.weather === 'rain' || s.weather === 'snow' ? 1 : 0.3;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.canopy.rotation.x = -0.08 + Math.sin(u.t * 2.7) * 0.025 * u.wind;
}
