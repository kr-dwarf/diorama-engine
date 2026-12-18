// Part: pyramid (pyramid@1)
// 4×4 cells. A great stone pyramid in the manner of the ancient desert ones: a square base on a sand plinth, rows of
// stone courses shown as fine steps up its faces, a paler cap at the top, and a few fallen blocks at its foot. No
// writing. People come to see it (does 'visit') and tour guides work at its front corner (jobs: guide). After dark its
// faces are lit warm.
export const meta = {
  name: 'pyramid',
  version: 1,
  footprint: [4, 4],
  maxHeight: 2.6,
  budget: 900,
  params: {},
  listens: ['dayPhase', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#d9be86', emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.95, flatShading: true });
  const sand = mat('#e4cf9c'), cap = mat('#efe2c0'), block = mat('#c9ad78');
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  put(new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.04, 3.96), sand), 0, 0.02, 0).receiveShadow = true;
  // Stone courses: square slabs, each a little smaller and higher, so the faces read as fine steps
  const N = 12, B = 1.82, H = 2.4;
  for (let k = 0; k < N; k++) {
    const h0 = 0.04 + H * k / N, h = H / N;
    const half = B * (1 - k / N);
    if (half < 0.12) break;
    put(new THREE.Mesh(new THREE.BoxGeometry(half * 2, h, half * 2), k % 2 ? block : stone), 0, h0 + h / 2, 0);
  }
  // The pale cap on top
  const top = put(new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.27, 4), cap), 0, 0.04 + H * (N - 1) / N + 0.13, 0);
  top.rotation.y = Math.PI / 4;
  // A few fallen blocks at the foot, in fixed places so every copy looks the same
  for (const [x, z, s, r] of [[1.85, 1.2, 0.14, 0.3], [1.7, 1.55, 0.1, 0.8], [-1.6, 1.82, 0.12, 0.1], [1.84, -1.4, 0.11, 1.1], [-1.86, -0.3, 0.09, 0.5]]) {
    put(new THREE.Mesh(new THREE.BoxGeometry(s * 1.3, s, s), block), x, 0.04 + s / 2, z).rotation.y = r;
  }
  g.userData = { stone, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  u.stone.emissiveIntensity = u.phase === 'night' ? 0.3 : u.phase !== 'day' || u.weather === 'fog' ? 0.12 : 0;
}
