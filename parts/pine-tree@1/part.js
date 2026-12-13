// Part: Korean red pine (pine-tree@1)
// 2×2 cells, 2.5-4.5 tall. A bent red-brown trunk with flat layers of dark needles.
// Green all year; in winter or snow, snow sits on top of each layer. The top sways a little in the wind.
export const meta = {
  name: 'pine-tree',
  version: 1,
  footprint: [2, 2],
  maxHeight: 5,
  budget: 1600,
  params: {
    height: { type: 'number', min: 2.5, max: 4.5, default: 3.4 },
  },
  listens: ['season', 'weather'],
};

const NEEDLES = ['#2f5d34', '#3a6b3a', '#284f2d'];
const keep = (v, r) => Math.max(-(1 - r - 0.08), Math.min(1 - r - 0.08, v));

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const h = params.height;
  const g = new THREE.Group();
  const top = new THREE.Group(); // the part that sways
  g.add(top);
  const bark = mat('#8a4b32');
  const up = new THREE.Vector3(0, 1, 0);

  // Bent trunk: three pieces, each joined to the last
  const lean = rng() * Math.PI * 2;
  const pts = [new THREE.Vector3(0, 0, 0)];
  const trunkH = h - 0.78 * 0.32; // the trunk reaches into the top layer
  for (let i = 1; i <= 3; i++) {
    const k = i / 3;
    const bend = (i === 2 ? -0.12 : 0.18) * k + (rng() - 0.5) * 0.06;
    pts.push(new THREE.Vector3(keep(Math.cos(lean) * bend, 0.2), trunkH * k, keep(Math.sin(lean) * bend, 0.2)));
  }
  for (let i = 0; i < 3; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = a.distanceTo(b);
    const r0 = 0.17 - i * 0.035, r1 = r0 - 0.035;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len + 0.06, 6), bark);
    seg.position.copy(a).add(b).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    seg.castShadow = true;
    (i === 0 ? g : top).add(seg);
  }

  // Layers of needles: one wide layer at the top of the trunk, two lower ones on short branches
  const needles = NEEDLES.map(c => mat(c));
  const snowM = mat('snow');
  const snows = [];
  const layers = [
    { at: pts[3], r: 0.78, y: h - 0.78 * 0.32 },
    { at: pts[2], r: 0.58, y: trunkH * 0.74, out: 0.42 },
    { at: pts[2], r: 0.5, y: trunkH * 0.62, out: -0.4 },
  ];
  for (const L of layers) {
    const dir = lean + (L.out > 0 ? 1.2 : -1.6);
    const cx = keep(L.at.x + (L.out ? Math.cos(dir) * Math.abs(L.out) : 0), L.r);
    const cz = keep(L.at.z + (L.out ? Math.sin(dir) * Math.abs(L.out) : 0), L.r);
    if (L.out) {
      // Short branch from the trunk to the layer
      const a = new THREE.Vector3(L.at.x, L.y - 0.15, L.at.z), b = new THREE.Vector3(cx, L.y, cz);
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, a.distanceTo(b) + 0.05, 5), bark);
      br.position.copy(a).add(b).multiplyScalar(0.5);
      br.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
      top.add(br);
    }
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(L.r, 1), needles[Math.floor(rng() * needles.length)]);
    blob.scale.set(1, 0.32, 1);
    blob.position.set(cx, L.y, cz);
    blob.rotation.y = rng() * 3;
    blob.castShadow = true;
    top.add(blob);
    const snow = new THREE.Mesh(new THREE.IcosahedronGeometry(L.r * 0.85, 0), snowM);
    snow.scale.set(1, 0.18, 1);
    snow.position.set(cx, L.y + L.r * 0.22, cz);
    snow.visible = false;
    top.add(snow);
    snows.push(snow);
  }
  g.userData.top = top;
  g.userData.snows = snows;
  g.userData.phase = rng() * Math.PI * 2;
  g.userData.season = 'summer';
  g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = on;
}

// A very small sway: the top turns about the ground by less than half a degree
export function tick(obj, dt, t) {
  const u = obj.userData;
  u.top.rotation.z = Math.sin(t * 0.8 + u.phase) * 0.006;
  u.top.rotation.x = Math.sin(t * 0.6 + u.phase * 1.3) * 0.004;
}
