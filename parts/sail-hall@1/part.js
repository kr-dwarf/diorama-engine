// Part: sail-hall (sail-hall@1)
// 4×3 cells. A harbour concert hall in the manner of a famous one: a broad granite podium with wide steps, and on it
// two rows of white shell roofs rising like sails, the tallest at the back, their open fronts glazed. No lettering.
// People come to see it (does 'visit') and tour guides work at its front corner (jobs: guide). The glass glows and
// the shells are lit after dark.
export const meta = {
  name: 'sail-hall',
  version: 1,
  footprint: [4, 3],
  maxHeight: 1.8,
  budget: 2400,
  params: {},
  listens: ['dayPhase', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: '#f4f1e8', emissive: '#fff1d6', emissiveIntensity: 0, roughness: 0.45, flatShading: true, side: THREE.DoubleSide });
  const glass = new THREE.MeshStandardMaterial({ color: '#4c5a62', emissive: '#ffd99a', emissiveIntensity: 0, roughness: 0.3, flatShading: true, side: THREE.DoubleSide });
  const podium = mat('#c9b79c'), step = mat('#d8c8ae'), rib = mat('#e2ddd0');
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  // Podium across the back two thirds, broad steps down to the front
  put(new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.28, 2.0), podium), 0, 0.14, -0.45).receiveShadow = true;
  for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.2), step), -0.9, 0.045 + k * 0.09, 0.95 - k * 0.2);
  put(new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.02, 0.9), step), 0, 0.01, 1.0).receiveShadow = true;
  // A shell: a slice of a sphere, opening toward +z, tilted back
  const sail = (x, z, r, h, tilt, turn) => {
    const geo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI, 0, Math.PI / 2);
    const m = new THREE.Mesh(geo, shell);
    m.scale.set(r * 0.55, h, r);
    m.rotation.set(-tilt, Math.PI / 2 + turn, 0);
    put(m, x, 0.28, z);
    // the glazed front: a fan under the shell's open edge
    const front = new THREE.Mesh(new THREE.CircleGeometry(1, 8, 0, Math.PI), glass);
    front.scale.set(r * 0.5, h * 0.92, 1);
    front.rotation.set(0, turn, 0);
    put(front, x + Math.sin(turn) * 0.01, 0.28, z + Math.cos(turn) * 0.01).castShadow = false;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, r * 0.9), rib);
    ridge.position.set(x - Math.sin(turn) * r * 0.45, 0.28 + h * 0.98, z - Math.cos(turn) * r * 0.45);
    ridge.rotation.y = turn;
    g.add(ridge);
  };
  // Back row: three shells, tall, nested; front row: two smaller
  sail(-0.95, -0.45, 0.9, 1.4, 0.15, 0.08);
  sail(-0.25, -0.75, 0.75, 1.1, 0.2, 0.05);
  sail(0.38, -1.0, 0.55, 0.8, 0.25, 0.02);
  sail(0.95, -0.2, 0.7, 1.05, 0.18, -0.15);
  sail(1.5, -0.55, 0.5, 0.72, 0.22, -0.18);
  g.userData = { shell, glass, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const night = u.phase === 'night', dim = u.phase !== 'day' || u.weather === 'fog';
  u.glass.emissiveIntensity = dim ? 1.0 : 0;
  u.shell.emissiveIntensity = night ? 0.3 : dim ? 0.12 : 0;
}
