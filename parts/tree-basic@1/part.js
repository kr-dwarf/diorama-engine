// 부품: 기본 나무 (tree-basic@1)
// 계약: meta, build(ctx, params), react(obj, state), tick(obj, dt, t)만 내보낸다.
// 불러오기, 네트워크, 화면 접근 없이 ctx로 받은 THREE와 팔레트만 쓴다.
export const meta = {
  name: 'tree-basic',
  version: 1,
  footprint: [2, 2],
  maxHeight: 6,
  budget: 1500,
  params: {
    height: { type: 'number', min: 2, max: 5, default: 3.2 },
  },
  listens: ['dayPhase'],
};

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const h = params.height;
  const tree = new THREE.Group();

  const trunkH = h * 0.42;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, trunkH, 6), mat('bark'));
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  tree.add(trunk);

  const crown = new THREE.Group();
  crown.position.y = trunkH;
  const leaves = ['leafA', 'leafB', 'leafC'];
  const blobs = 2 + Math.floor(rng() * 2);
  const top = h - trunkH;
  for (let i = 0; i < blobs; i++) {
    const r = Math.min(0.75, 0.5 + rng() * 0.25) * (i === 0 ? 1 : 0.8);
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(leaves[Math.floor(rng() * leaves.length)]));
    const y = Math.min(top - r, r * 0.9 + i * (top - 2 * r) / Math.max(1, blobs - 1));
    blob.position.set((rng() - 0.5) * 0.4, Math.max(r * 0.6, y), (rng() - 0.5) * 0.4);
    blob.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    blob.castShadow = true;
    crown.add(blob);
  }
  tree.add(crown);

  tree.userData.crown = crown;
  tree.userData.phase = rng() * Math.PI * 2;
  tree.userData.sway = 1;
  return tree;
}

export function react(obj, state) {
  if (state.dayPhase) obj.userData.sway = state.dayPhase === 'night' ? 0.35 : 1;
}

export function tick(obj, dt, t) {
  const c = obj.userData.crown;
  const a = obj.userData.sway * 0.035;
  c.rotation.z = Math.sin(t * 1.3 + obj.userData.phase) * a;
  c.rotation.x = Math.cos(t * 1.1 + obj.userData.phase) * a * 0.6;
}
