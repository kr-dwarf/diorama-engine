// Part: leaning-tower (leaning-tower@1)
// 2×2 cells. A round white marble bell tower in the manner of a famous leaning one: a plain ground storey, six
// storeys ringed with slim columns and ledges, and a smaller bell storey on top, the whole tower leaning a little to
// one side on a square of lawn. No lettering. People come to see it (does 'visit') and tour guides work at its front
// corner (jobs: guide). The marble is floodlit after dark. Snow lies on the ledges in winter.
export const meta = {
  name: 'leaning-tower',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.2,
  budget: 2600,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: '#efe9dc', emissive: '#ffe7bd', emissiveIntensity: 0, roughness: 0.7, flatShading: true });
  const shade = mat('#d9d0bd'), dark = mat('#6f6a60'), lawn = mat('#7fa65a'), snowM = mat('#f4f6f8');
  const cyl = (r0, r1, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  const lawnM = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.02, 1.96), lawn);
  lawnM.position.y = 0.01; lawnM.receiveShadow = true; g.add(lawnM);
  // The tower leans toward +x about its foot
  const t = new THREE.Group();
  t.rotation.z = -0.075;
  g.add(t);
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; t.add(o); return o; };
  const snow = new THREE.Group();
  snow.visible = false;
  t.add(snow);
  put(cyl(0.44, 0.46, 0.06, shade), 0, 0.03, 0);
  put(cyl(0.4, 0.4, 0.42, marble), 0, 0.27, 0);
  // Blind arches on the ground storey
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const arch = put(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.02), shade), Math.sin(a) * 0.402, 0.25, Math.cos(a) * 0.402);
    arch.rotation.y = a;
  }
  // Six storeys of columns round a core, each with a ledge on top
  let y = 0.48;
  const H = 0.3;
  for (let lv = 0; lv < 6; lv++) {
    put(cyl(0.45, 0.45, 0.035, shade), 0, y + 0.018, 0);
    put(cyl(0.33, 0.33, H, lv % 2 ? marble : shade, 10), 0, y + H / 2, 0);
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5 + (lv % 2) * 0.1;
      put(cyl(0.017, 0.017, H - 0.03, marble, 5), Math.sin(a) * 0.41, y + H / 2 + 0.01, Math.cos(a) * 0.41);
    }
    const s = cyl(0.44, 0.44, 0.015, snowM);
    s.position.y = y + 0.044;
    snow.add(s);
    y += H + 0.035;
  }
  put(cyl(0.45, 0.45, 0.04, shade), 0, y + 0.02, 0);
  // The bell storey: smaller, with dark openings and a low cap
  y += 0.04;
  put(cyl(0.28, 0.28, 0.32, marble, 10), 0, y + 0.16, 0);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.02), dark), Math.sin(a) * 0.282, y + 0.16, Math.cos(a) * 0.282).rotation.y = a;
  }
  put(cyl(0.31, 0.31, 0.035, shade), 0, y + 0.34, 0);
  put(cyl(0.12, 0.26, 0.08, shade, 10), 0, y + 0.4, 0);
  const cap = cyl(0.3, 0.3, 0.015, snowM);
  cap.position.y = y + 0.36;
  snow.add(cap);
  g.userData = { marble, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.marble.emissiveIntensity = u.phase === 'night' ? 0.35 : u.phase !== 'day' || u.weather === 'fog' ? 0.15 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
