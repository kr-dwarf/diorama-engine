// Part: elder-tree (elder-tree@1)
// 2×2 cells. A huge, very old tree: a thick trunk twisted out of three stems, big roots spreading over the ground,
// low crooked branches and a wide, lumpy crown. Little lanterns hang from the lower branches and a hollow at the
// foot of the trunk glows. People come to look at it (does 'visit'). The lanterns light up after dark.
// leaves: 0 summer green, 1 silver green, 2 autumn gold. In autumn and winter the crown follows the season.
export const meta = {
  name: 'elder-tree',
  version: 1,
  footprint: [2, 2],
  maxHeight: 4.2,
  budget: 1600,
  params: {
    leaves: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
  does: ['visit'],
};

const LEAVES = [['#4f8a46', '#3f7339'], ['#8fae8a', '#759a72'], ['#d2a13a', '#b9832c']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const li = Math.max(0, Math.min(2, Math.round((p && p.leaves) || 0)));
  const g = new THREE.Group();
  const bark = mat('#5f4632'), barkDark = mat('#4a3626'), moss = mat('#5e7a44'), cord = mat('#3a3028');
  const leafA = new THREE.MeshStandardMaterial({ color: LEAVES[li][0], roughness: 0.9, flatShading: true });
  const leafB = new THREE.MeshStandardMaterial({ color: LEAVES[li][1], roughness: 0.9, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#f7d68a', emissive: '#ffb347', emissiveIntensity: 0.1, roughness: 0.5, flatShading: true });
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // A tapered limb between two points
  const limb = (a, b, r1, r2, m) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = new THREE.Vector3().subVectors(B, A);
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 6), m);
    o.position.copy(A).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    o.castShadow = true;
    g.add(o);
  };
  // Three stems twisting round each other into one trunk
  for (let k = 0; k < 3; k++) {
    const a = k * 2.09;
    limb([Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [Math.cos(a + 1.2) * 0.12, 1.2, Math.sin(a + 1.2) * 0.12], 0.2, 0.14, k ? bark : barkDark);
    limb([Math.cos(a + 1.2) * 0.12, 1.2, Math.sin(a + 1.2) * 0.12], [Math.cos(a + 2) * 0.1, 2.0, Math.sin(a + 2) * 0.1], 0.14, 0.1, bark);
  }
  // Roots over the ground
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.4;
    limb([Math.cos(a) * 0.2, 0.18, Math.sin(a) * 0.2], [Math.cos(a) * 0.82, 0.02, Math.sin(a) * 0.82], 0.11, 0.03, k % 2 ? bark : barkDark);
  }
  put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0).scale(1.3, 0.4, 1), moss), -0.4, 0.06, 0.45);
  // The glowing hollow at the foot, facing front
  put(new THREE.Mesh(new THREE.CircleGeometry(0.1, 8).scale(0.8, 1.3, 1), lamp), 0, 0.42, 0.29);
  // Low crooked branches with lanterns on cords
  const arms = [[0.4, 1.7, 2.4], [2.5, 1.6, 2.3], [4.5, 1.8, 2.5]];
  for (const [a, y0, y1] of arms) {
    const ex = Math.cos(a) * 0.85, ez = Math.sin(a) * 0.85;
    limb([0, y0, 0], [ex, y1, ez], 0.1, 0.04, bark);
    const lx = Math.cos(a) * 0.6, lz = Math.sin(a) * 0.6, ly = y0 + (y1 - y0) * 0.7;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.3, 3), cord), lx, ly - 0.15, lz);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), lamp), lx, ly - 0.34, lz);
    put(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.05, 6), cord), lx, ly - 0.27, lz);
  }
  // The crown: lumps of leaves in two shades
  const crown = [[0, 3.05, 0, 0.9, leafA], [0.55, 2.7, 0.2, 0.5, leafB], [-0.5, 2.75, -0.15, 0.55, leafB], [0.15, 2.6, -0.55, 0.5, leafA], [-0.2, 2.65, 0.55, 0.45, leafA], [0.3, 3.5, -0.1, 0.5, leafB]];
  for (const [x, y, z, r, m] of crown) put(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), m), x, y, z);
  g.userData = { lamp, leafA, leafB, li };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.lamp.emissiveIntensity = s.dayPhase === 'night' ? 1.8 : s.dayPhase === 'day' ? 0.1 : 1.1;
  if (s.season) {
    const L = s.season === 'autumn' ? LEAVES[2] : s.season === 'winter' ? ['#9aa59a', '#8a948a'] : LEAVES[u.li];
    u.leafA.color.set(L[0]);
    u.leafB.color.set(L[1]);
  }
}
