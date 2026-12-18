// Part: crystal-cluster (crystal-cluster@1)
// 1×1 cell. A cluster of tall, six-sided crystals pushing up through a mossy rock, the biggest in the middle and
// smaller ones leaning out around it. They shine softly by day and glow after dark.
// tone: 0 ice blue, 1 violet, 2 green, 3 rose. size 0.7 to 1 scales the cluster.
export const meta = {
  name: 'crystal-cluster',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.3,
  budget: 500,
  params: {
    tone: { type: 'number', min: 0, max: 3, default: 0 },
    size: { type: 'number', min: 0.7, max: 1, default: 1 },
  },
  listens: ['dayPhase'],
};

const TONES = [['#bfe9ff', '#5cc2ff'], ['#d9bfff', '#9a5cff'], ['#bff7d2', '#3fd47e'], ['#ffc9df', '#ff6aa6']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const t = TONES[Math.max(0, Math.min(3, Math.round((p && p.tone) || 0)))];
  const sz = Math.max(0.7, Math.min(1, Number.isFinite(p && p.size) ? p.size : 1));
  const g = new THREE.Group();
  const rock = mat('#7c776e'), moss = mat('#647f4b');
  const gem = new THREE.MeshStandardMaterial({ color: t[0], emissive: t[1], emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.1, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0).scale(1.1, 0.45, 1), rock), 0, 0.1, 0).receiveShadow = true;
  put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0).scale(1, 0.4, 1), moss), -0.18, 0.16, 0.14);
  // A crystal: a six-sided prism with a pointed tip, standing on the rock and leaning out
  const crystal = (r, h, x, z, lx, lz) => {
    const c = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, h, 6), gem);
    body.position.y = h / 2;
    body.castShadow = true;
    c.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.8, 6), gem);
    tip.position.y = h + r * 0.9;
    c.add(tip);
    c.position.set(x, 0.12, z);
    c.rotation.set(lx, 0, lz);
    c.scale.setScalar(sz);
    g.add(c);
  };
  crystal(0.1, 0.72, 0, 0, 0, 0);
  crystal(0.07, 0.44, 0.15, 0.05, 0.1, -0.45);
  crystal(0.065, 0.38, -0.13, -0.08, -0.25, 0.4);
  crystal(0.055, 0.3, 0.02, 0.17, 0.5, 0.05);
  crystal(0.05, 0.26, -0.05, -0.18, -0.5, -0.1);
  g.userData = { gem };
  return g;
}

export function react(obj, s) {
  if (!s.dayPhase) return;
  const u = obj.userData;
  u.gem.emissiveIntensity = s.dayPhase === 'night' ? 1.5 : s.dayPhase === 'day' ? 0.25 : 0.8;
}
