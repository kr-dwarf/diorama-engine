// Part: fairy-ring (fairy-ring@1)
// 2×2 cells. A ring of small pale mushrooms on a patch of darker grass, with a few tiny flowers inside it. After
// dark little lights rise and drift over the ring, and the mushroom caps glow faintly.
export const meta = {
  name: 'fairy-ring',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1,
  budget: 900,
  params: {},
  listens: ['dayPhase'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const grass = mat('#5f8a45'), stem = mat('#efe6d2'), petal = mat('#f2e27a'), petal2 = mat('#e7a7d8');
  const cap = new THREE.MeshStandardMaterial({ color: '#f4ecd8', emissive: '#bfffe0', emissiveIntensity: 0, roughness: 0.7, flatShading: true });
  const mote = new THREE.MeshStandardMaterial({ color: '#f6ffd6', emissive: '#d8ff8a', emissiveIntensity: 1.8, roughness: 0.5, flatShading: true });
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.02, 12), grass), 0, 0.01, 0).receiveShadow = true;
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2, r = 0.66 + Math.sin(k * 2.3) * 0.05, s = 0.8 + ((k * 7) % 5) * 0.08;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.018 * s, 0.024 * s, 0.1 * s, 5), stem), x, 0.05 * s + 0.02, z);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), cap), x, 0.1 * s + 0.02, z);
  }
  for (const [x, z, m] of [[0.2, 0.1, petal], [-0.25, 0.2, petal2], [0.05, -0.3, petal], [-0.1, -0.05, petal2]]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 3), grass), x, 0.06, z);
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.025, 0), m), x, 0.11, z);
  }
  // The drifting lights, hidden by day
  const motes = new THREE.Group();
  motes.visible = false;
  g.add(motes);
  const list = [];
  for (let k = 0; k < 7; k++) {
    const m = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.022, 0), mote), 0, 0, 0, motes);
    m.castShadow = false;
    list.push({ m, a: k * 0.7, r: 0.25 + (k % 3) * 0.18, s: 0.3 + (k % 4) * 0.12 });
  }
  g.userData = { cap, motes, list };
  return g;
}

export function react(obj, s) {
  if (!s.dayPhase) return;
  const u = obj.userData;
  u.motes.visible = s.dayPhase !== 'day';
  u.cap.emissiveIntensity = s.dayPhase === 'night' ? 0.6 : s.dayPhase === 'day' ? 0 : 0.3;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.list || !u.motes.visible) return;
  for (const q of u.list) {
    const a = q.a + t * q.s;
    q.m.position.set(Math.cos(a) * q.r, 0.3 + Math.sin(t * 0.9 + q.a * 2) * 0.18 + q.r * 0.6, Math.sin(a) * q.r);
  }
}
