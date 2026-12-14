// Part: an open pavilion of the Joseon era, a jeongja (jeongja@1)
// 2×2 cells. A stone base, a raised wooden floor with a low rail, four round posts and a hipped tile roof
// whose four corners turn up. A paper lantern under the eaves glows at night. Snow settles on the roof in winter.
export const meta = {
  name: 'jeongja',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.4,
  budget: 2400,
  params: {
    roof: { type: 'number', min: 0, max: 1, default: 0 },
    lantern: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#4b5056', '#5a6570'];

// A four-sided roof: a cone pushed out to a square, so every ring is a square, sagging a little between
// the eaves and the top, with the four corners lifted.
function roofGeometry(THREE, half, rise, lift) {
  const geo = new THREE.ConeGeometry(half, rise, 16, 4, true);
  geo.translate(0, rise / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    let corner = 0;
    if (r > 1e-6) {
      const k = r / Math.max(Math.abs(x), Math.abs(z)); // push the circle out to the square around it
      p.setX(i, x * k); p.setZ(i, z * k);
      corner = Math.min(Math.abs(x), Math.abs(z)) * k / r; // 1 at a corner, 0 in the middle of a side
    }
    const out = 1 - y / rise; // 1 at the eaves, 0 at the top
    p.setY(i, y - 0.1 * Math.sin(out * Math.PI) + lift * Math.pow(out, 3) * Math.pow(corner, 3));
  }
  geo.computeVertexNormals();
  return geo;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const wood = mat('#6b4a2e');
  const BASE = 0.2, FLOOR = 0.55, TOP = 1.45, H = 0.62;

  // Stone base and steps
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, BASE, 1.8), mat('#b5afa3'));
  base.position.y = BASE / 2;
  base.receiveShadow = true;
  g.add(base);
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.12), mat('rock'));
  step.position.set(0, 0.05, 0.93);
  g.add(step);

  // Wooden floor on short posts
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), mat('#9a7650'));
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  g.add(floor);
  const postGeo = new THREE.CylinderGeometry(0.07, 0.075, TOP - BASE, 7);
  for (const x of [-H, H]) for (const z of [-H, H]) {
    const post = new THREE.Mesh(postGeo, wood);
    post.position.set(x, BASE + (TOP - BASE) / 2, z);
    post.castShadow = true;
    g.add(post);
  }
  // Low rail on three sides, open at the front
  const railY = FLOOR + 0.22;
  const railX = new THREE.BoxGeometry(2 * H, 0.04, 0.04);
  const railZ = new THREE.BoxGeometry(0.04, 0.04, 2 * H);
  const back = new THREE.Mesh(railX, wood);
  back.position.set(0, railY, -H);
  g.add(back);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(railZ, wood);
    side.position.set(sx * H, railY, 0);
    g.add(side);
  }
  const spindle = new THREE.BoxGeometry(0.03, 0.22, 0.03);
  for (let i = 1; i < 4; i++) {
    const t = -H + (i * 2 * H) / 4;
    const s1 = new THREE.Mesh(spindle, wood);
    s1.position.set(t, FLOOR + 0.11, -H);
    g.add(s1);
    for (const sx of [-1, 1]) {
      const s2 = new THREE.Mesh(spindle, wood);
      s2.position.set(sx * H, FLOOR + 0.11, t);
      g.add(s2);
    }
  }
  // Beams that hold the roof
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * H + 0.16, 0.12, 2 * H + 0.16), wood);
  beam.position.y = TOP + 0.06;
  g.add(beam);

  // Hipped tile roof and its top knob
  const roofGeo = roofGeometry(THREE, 1.0, 0.72, 0.2);
  const roofMat = mat(ROOFS[Math.round(params.roof) % ROOFS.length], { side: THREE.DoubleSide });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = TOP - 0.05;
  roof.castShadow = true;
  g.add(roof);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.14, 6), mat('#3e4246'));
  knob.position.y = TOP - 0.05 + 0.72 + 0.02;
  g.add(knob);
  const snowCap = new THREE.Mesh(roofGeo, mat('snow'));
  snowCap.scale.set(0.96, 1, 0.96);
  snowCap.position.y = TOP - 0.01;
  snowCap.visible = false;
  g.add(snowCap);

  // A red and blue paper lantern under the front eave
  let glow = null;
  if (Math.round(params.lantern) === 1) {
    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.015), mat('#3a2a1c'));
    cord.position.set(0.32, TOP - 0.08, H + 0.02);
    g.add(cord);
    glow = new THREE.MeshStandardMaterial({ color: '#c8443a', emissive: '#000000', roughness: 0.8, flatShading: true });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 6), glow);
    top.position.set(0.32, TOP - 0.21, H + 0.02);
    g.add(top);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.07, 6), mat('#3c5a8c'));
    bottom.position.set(0.32, TOP - 0.3, H + 0.02);
    g.add(bottom);
  }

  const u = g.userData;
  u.glow = glow;
  u.snowCap = snowCap;
  u.lit = rng() < 0.9;
  u.phase = 'day'; u.season = 'summer'; u.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snowCap.visible = u.season === 'winter' || u.weather === 'snow';
  if (u.glow) {
    const on = u.lit && (u.phase === 'dusk' || u.phase === 'night');
    u.glow.emissive.set(on ? '#ff8a5c' : '#000000');
    u.glow.emissiveIntensity = on ? 1 : 0;
  }
}
