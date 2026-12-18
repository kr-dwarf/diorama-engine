// Part: rune-stone (rune-stone@1)
// 1×1 cell. A tall standing stone on a small mound, carved with glowing grooves: a circle, a line down the middle
// and short marks either side, plain shapes and not any real script or letters. The grooves pulse softly by day
// and shine after dark.
// tone: the glow, 0 blue, 1 amber, 2 green.
export const meta = {
  name: 'rune-stone',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.5,
  budget: 500,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
};

const TONES = [['#9fdcff', '#3aa8ff'], ['#ffd08a', '#ff9a2a'], ['#a8f5c0', '#2fd17a']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const t = TONES[Math.max(0, Math.min(2, Math.round((p && p.tone) || 0)))];
  const g = new THREE.Group();
  const rock = mat('#8b867c'), earth = mat('#6f8a50'), pebble = mat('#77726a');
  const rune = new THREE.MeshStandardMaterial({ color: t[0], emissive: t[1], emissiveIntensity: 0.4, roughness: 0.5, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.25, 1), earth), 0, 0, 0).receiveShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.25, 5).scale(1, 1, 0.6), rock), 0, 0.68, 0);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 5).scale(1, 1, 0.6), rock), 0, 1.38, 0);
  for (const [x, z] of [[0.3, 0.15], [-0.28, -0.12], [0.12, -0.3]]) put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), pebble), x, 0.05, z);
  // The grooves on the front face: a ring, a line down the middle, short marks either side
  const fz = 0.115;
  put(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 3, 12), rune), 0, 1.0, fz);
  put(box(0.022, 0.5, 0.01, rune), 0, 0.68, fz + 0.01);
  for (const y of [0.56, 0.72]) {
    put(box(0.09, 0.02, 0.01, rune), -0.06, y, fz + 0.01).rotation.z = 0.5;
    put(box(0.09, 0.02, 0.01, rune), 0.06, y + 0.06, fz + 0.01).rotation.z = -0.5;
  }
  g.userData = { rune, base: 0.4 };
  return g;
}

export function react(obj, s) {
  if (!s.dayPhase) return;
  obj.userData.base = s.dayPhase === 'night' ? 1.8 : s.dayPhase === 'day' ? 0.4 : 1.1;
  obj.userData.rune.emissiveIntensity = obj.userData.base;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.rune) return;
  u.rune.emissiveIntensity = u.base * (0.8 + 0.2 * Math.sin(t * 1.5));
}
