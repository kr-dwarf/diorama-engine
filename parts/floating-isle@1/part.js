// Part: floating-isle (floating-isle@1)
// 2×2 cells. A small island of rock that floats in the air above a ring of stones: a jagged cone of rock hanging
// under a flat top of grass, with a little tree, a boulder and a thin waterfall running off the edge down into
// a small pool on the ground. It bobs and turns very slowly. Glowing crystals in the rock underneath light up after dark.
// height 1.15 to 1.6: how high it floats.
export const meta = {
  name: 'floating-isle',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.2,
  budget: 1200,
  params: {
    height: { type: 'number', min: 1.15, max: 1.6, default: 1.35 },
  },
  listens: ['dayPhase'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const h = Math.max(1.15, Math.min(1.6, Number.isFinite(p && p.height) ? p.height : 1.35));
  const g = new THREE.Group();
  const rock = mat('#857b6e'), rockDark = mat('#6b6257'), grass = mat('#6f9a4e'), bark = mat('#6b4a30');
  const leaf = mat('#4f8a46'), water = new THREE.MeshStandardMaterial({ color: '#a9dcf2', transparent: true, opacity: 0.7, roughness: 0.2, flatShading: true });
  const gem = new THREE.MeshStandardMaterial({ color: '#bfe9ff', emissive: '#5cc2ff', emissiveIntensity: 0.2, roughness: 0.3, flatShading: true });
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // The ring of stones on the ground under it
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.3;
    put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0).scale(1, 0.6, 1), rockDark), Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62);
  }
  // The island, in its own group so it can bob
  const isle = new THREE.Group();
  isle.position.y = h;
  g.add(isle);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.0, 7).rotateX(Math.PI), rock), 0, -0.5, 0, isle);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.5, 6).rotateX(Math.PI), rockDark), 0.22, -0.82, -0.1, isle);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.78, 0.12, 7), grass), 0, 0.06, 0, isle).receiveShadow = true;
  // Crystals poking out under the rock
  for (const [x, y, z, r] of [[0.3, -0.45, 0.35, 0.3], [-0.35, -0.55, 0.1, -0.4], [0.05, -0.72, -0.2, 0.2]]) {
    const c = put(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6).rotateX(Math.PI), gem), x, y, z, isle);
    c.rotation.z = r;
  }
  // A small round tree and a boulder on top
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6), bark), -0.2, 0.37, -0.15, isle);
  put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), leaf), -0.2, 0.78, -0.15, isle);
  put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), leaf), -0.02, 0.62, -0.05, isle);
  put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), rockDark), 0.35, 0.18, 0.2, isle);
  // A trickle of water off the front edge, thinning as it falls
  put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.18), water), 0.1, 0.12, 0.66, isle);
  // The falling water reaches all the way down to a small pool on the ground (it does not bob with the island)
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h + 0.06, 5), water), 0.1, (h + 0.06) / 2, 0.72);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 8).scale(1.3, 1, 0.7), water), 0.1, 0.015, 0.72);
  g.userData = { isle, gem, h };
  return g;
}

export function react(obj, s) {
  if (!s.dayPhase) return;
  obj.userData.gem.emissiveIntensity = s.dayPhase === 'night' ? 1.6 : s.dayPhase === 'day' ? 0.2 : 0.9;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.isle) return;
  u.isle.position.y = u.h + Math.sin(t * 0.7) * 0.06;
  u.isle.rotation.y = t * 0.05;
}
