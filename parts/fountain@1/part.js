// Part: fountain (fountain@1)
// 2×2 cells. A round stone fountain for a square: a low basin with a wide rim people sit on, a pedestal with two
// bowls, and water that rises and falls from the top and spills from the upper bowl. The water stops and the pool
// freezes in winter. People sit on the rim (does 'sit').
export const meta = {
  name: 'fountain',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.0,
  budget: 700,
  params: {
    stone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
  does: ['sit'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = mat(Math.round(p.stone || 0) ? '#b9b2a6' : '#d6d0c4'), dark = mat('#a39c90');
  const cyl = (r0, r1, h, n, m) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  put(new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.03, 1.96), mat('#c9c4b8')), 0, 0.015, 0).receiveShadow = true;
  // Basin: an outer wall, a rim to sit on, and the pool inside
  put(cyl(0.86, 0.9, 0.2, 16, stone), 0, 0.13, 0).castShadow = true;
  put(cyl(0.9, 0.9, 0.04, 16, dark), 0, 0.25, 0);
  const pool = put(cyl(0.76, 0.76, 0.02, 16, new THREE.MeshStandardMaterial({ color: '#5fa0c0', roughness: 0.15, flatShading: true })), 0, 0.2, 0);
  // Pedestal and two bowls
  put(cyl(0.08, 0.11, 0.5, 8, stone), 0, 0.45, 0).castShadow = true;
  put(cyl(0.34, 0.12, 0.1, 12, stone), 0, 0.5, 0).castShadow = true;
  put(cyl(0.04, 0.06, 0.2, 8, stone), 0, 0.64, 0);
  put(cyl(0.18, 0.07, 0.07, 10, stone), 0, 0.76, 0).castShadow = true;
  // Water: a jet on top and a ring falling from the lower bowl
  const waterM = new THREE.MeshStandardMaterial({ color: '#cfe8f4', transparent: true, opacity: 0.7, roughness: 0.1, flatShading: true });
  const jet = put(cyl(0.015, 0.04, 0.16, 6, waterM), 0, 0.88, 0);
  const fall = put(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.28, 12, 1, true), waterM), 0, 0.36, 0);
  const ice = put(cyl(0.76, 0.76, 0.025, 16, mat('#e4eef2')), 0, 0.205, 0);
  ice.visible = false;
  const snow = put(cyl(0.9, 0.9, 0.03, 16, mat('snow')), 0, 0.285, 0);
  snow.visible = false;
  g.userData = { jet, fall, pool, ice, snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const off = u.season === 'winter';
  u.jet.visible = u.fall.visible = !off;
  u.ice.visible = off;
  u.pool.visible = !off;
  u.snow.visible = off || u.weather === 'snow';
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u.jet.visible) return;
  const k = 0.75 + 0.25 * Math.sin(t * 2.4);
  u.jet.scale.y = k;
  u.jet.position.y = 0.8 + 0.08 * k;
  u.fall.scale.set(1, 0.92 + 0.08 * Math.sin(t * 3.1), 1);
}
