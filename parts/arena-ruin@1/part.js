// Part: arena-ruin (arena-ruin@1)
// 4×4 cells. An ancient oval arena in the manner of a famous Roman one: an outer wall of three tiers of arches, broken
// down on one side so the rings of stone seats show inside, round a sandy floor. No writing. People come to see it
// (does 'visit') and tour guides work at its front corner (jobs: guide). The arches are lit warm after dark.
export const meta = {
  name: 'arena-ruin',
  version: 1,
  footprint: [4, 4],
  maxHeight: 1.6,
  budget: 3200,
  params: {},
  listens: ['dayPhase', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: '#d8c7a2', emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.95, flatShading: true });
  const arch = new THREE.MeshStandardMaterial({ color: '#5e5448', emissive: '#ffb860', emissiveIntensity: 0, roughness: 0.9, flatShading: true });
  const seat = mat('#c4b38f'), sand = mat('#e2cf9e'), grass = mat('#93a96a'), rubble = mat('#bfae8a');
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  put(new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.02, 3.96), grass), 0, 0.01, 0).receiveShadow = true;
  // An oval: x is stretched by SX
  const SX = 1.2, R = 1.55;
  // The sandy floor and the rings of seats rising outward
  const floor = put(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 20), sand), 0, 0.03, 0);
  floor.scale.x = SX; floor.receiveShadow = true;
  const rings = [[0.72, 0.18], [0.92, 0.34], [1.12, 0.5], [1.32, 0.66]];
  for (const [r, h] of rings) {
    const ringM = new THREE.Mesh(new THREE.RingGeometry(r, R - 0.06, 24, 1), seat);
    ringM.rotation.x = -Math.PI / 2;
    ringM.scale.x = SX;
    put(ringM, 0, h, 0).receiveShadow = true;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 24, 1, true), seat);
    face.scale.x = SX;
    put(face, 0, h - 0.08, 0);
  }
  // The outer wall: segments round the oval, each with an arch on every tier. On the broken side (toward -x, +z)
  // the top tiers are gone, falling away unevenly.
  const N = 28;
  for (let k = 0; k < N; k++) {
    const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, am = (a0 + a1) / 2;
    const p0 = [Math.cos(a0) * R * SX, Math.sin(a0) * R], p1 = [Math.cos(a1) * R * SX, Math.sin(a1) * R];
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.02;
    const cx = (p0[0] + p1[0]) / 2, cz = (p0[1] + p1[1]) / 2, ry = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    // How broken: 0 whole, 1 lost the top tier, 2 only the ground tier
    const d = Math.cos(am - 2.4);
    const tiers = d > 0.8 ? 1 : d > 0.45 ? 2 : 3;
    for (let t = 0; t < tiers; t++) {
      const y = 0.06 + t * 0.44, h = t === 2 && tiers === 3 ? 0.4 : 0.42;
      const seg = put(new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.12), wall), cx, y + h / 2, cz);
      seg.rotation.y = ry;
      const o = put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.5, h * 0.6, 0.02), arch), cx + Math.cos(am) * 0.062, y + h * 0.42, cz + Math.sin(am) * 0.062);
      o.rotation.y = ry;
      o.castShadow = false;
      const ledge = put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.16), seat), cx, y + h + 0.015, cz);
      ledge.rotation.y = ry;
    }
  }
  // Fallen stones on the broken side
  for (const [x, z, s] of [[-1.55, 1.62, 0.12], [-1.72, 1.35, 0.09], [-1.2, 1.82, 0.1], [-1.85, 0.9, 0.08]]) put(new THREE.Mesh(new THREE.BoxGeometry(s * 1.4, s, s), rubble), x, 0.02 + s / 2, z).rotation.y = x * 2;
  g.userData = { wall, arch, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const night = u.phase === 'night', dim = u.phase !== 'day' || u.weather === 'fog';
  u.wall.emissiveIntensity = night ? 0.22 : dim ? 0.1 : 0;
  u.arch.emissiveIntensity = night ? 0.9 : dim ? 0.4 : 0;
}
