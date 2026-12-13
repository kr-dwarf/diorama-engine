// Part: steam train (steam-train@1)
// A mover part (kind: 'mover', travel: 'rail') like a small branch-line steam train from the early 1900s: a tank
// engine with a long round boiler, a tall chimney, a steam dome and a closed cab, big red-spoked driving wheels and
// a pilot at the front, a coal tender behind it, and one to three wooden coaches with a raised clerestory roof.
// Smoke puffs rise from the chimney while it runs (more when it pulls away), the headlamp and the coach windows
// glow after dark and in rain or fog. No brand, no logo, no number.
// Each car is a child group marked userData.car with userData.length, so the engine can bend the train car by car.
// coaches: 1-3. color 0 black, 1 dark green, 2 maroon. wood 0 teak brown, 1 dark red.
export const meta = {
  name: 'steam-train',
  version: 1,
  kind: 'mover',
  travel: 'rail',
  speed: 2.2,
  footprint: [1, 12],
  maxHeight: 1.5,
  budget: 4000,
  params: {
    coaches: { type: 'number', min: 1, max: 3, default: 2 },
    color: { type: 'number', min: 0, max: 2, default: 0 },
    wood: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#26282a', '#24432f', '#5b2124'];
const WOODS = ['#8a5a36', '#6e2f27'];
const LOCO = 2.0, TENDER = 1.1, COACH = 2.2, GAP = 0.12;
const PUFFS = 4;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const n = Math.max(1, Math.min(3, Math.round(p.coaches)));
  const paint = mat(COLORS[Math.max(0, Math.min(2, Math.round(p.color)))]);
  const wood = mat(WOODS[Math.max(0, Math.min(1, Math.round(p.wood)))]);
  const trim = mat('#b08d3c');   // brass bands
  const red = mat('#9c2d23');    // wheels and buffer beam
  const dark = mat('#1d1e1f');
  const grey = mat('#55585b');
  const roofMat = mat('#3e3a36');
  const coal = mat('#141414');
  const glass = new THREE.MeshStandardMaterial({ color: '#2b3239', emissive: '#000000', roughness: 0.3, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#f3efe0', emissive: '#ffe7a6', emissiveIntensity: 0.2, roughness: 0.3, flatShading: true });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cylZ = (r, len, m, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2), m);
  const cylY = (r0, r1, h, m, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
  const wheel = (r, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 12).rotateZ(Math.PI / 2), m);
  const lens = [LOCO, TENDER, ...Array(n).fill(COACH)];
  const total = lens.reduce((a, b) => a + b, 0) + GAP * (lens.length - 1);
  let z = total / 2;
  const puffs = [];
  const smokeMat = [];
  let chimney = null;
  lens.forEach((L, i) => {
    const car = new THREE.Group();
    car.userData = { car: true, length: L };
    car.position.z = z - L / 2;
    z -= L + GAP;
    const put = (o, x, y, zz) => { o.position.set(x, y, zz); car.add(o); return o; };
    if (i === 0) {
      // Locomotive: frame, big driving wheels, small front wheels, boiler, smokebox, chimney, dome, cab
      put(box(0.5, 0.08, L - 0.1, dark), 0, 0.17, 0);
      put(box(0.58, 0.1, 0.06, red), 0, 0.17, L / 2 - 0.03); // buffer beam
      for (const bx of [-0.2, 0.2]) put(cylZ(0.035, 0.08, grey, 6), bx, 0.17, L / 2 + 0.03);
      // Pilot (a slanted guard at the front)
      const pilot = put(box(0.5, 0.12, 0.08, grey), 0, 0.07, L / 2 - 0.02);
      pilot.rotation.x = -0.5;
      for (const sx of [-1, 1]) {
        for (const wz of [-0.25, 0.25]) {
          put(wheel(0.17, red), sx * 0.29, 0.17, wz - 0.1);
          put(wheel(0.07, grey), sx * 0.3, 0.17, wz - 0.1);
        }
        put(wheel(0.09, red), sx * 0.29, 0.09, L / 2 - 0.3);
        // The rod joining the driving wheels
        put(box(0.02, 0.03, 0.56, grey), sx * 0.33, 0.17, -0.1);
        // Cylinder at the front
        put(cylZ(0.07, 0.3, paint, 8), sx * 0.27, 0.25, L / 2 - 0.32);
      }
      const boiler = put(cylZ(0.22, L - 0.75, paint, 14), 0, 0.46, 0.22);
      boiler.castShadow = true;
      for (const bz of [-0.15, 0.3]) put(cylZ(0.225, 0.03, trim, 14), 0, 0.46, bz);
      put(cylZ(0.235, 0.25, dark, 14), 0, 0.46, L / 2 - 0.2); // smokebox
      put(cylZ(0.15, 0.02, grey, 12), 0, 0.46, L / 2 - 0.07); // smokebox door
      put(cylZ(0.05, 0.04, lamp, 10), 0, 0.73, L / 2 - 0.1);  // headlamp
      chimney = put(cylY(0.07, 0.055, 0.24, dark), 0, 0.79, L / 2 - 0.22);
      chimney.castShadow = true;
      put(cylY(0.09, 0.075, 0.04, dark), 0, 0.92, L / 2 - 0.22);
      const dome = put(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), trim), 0, 0.66, 0.15);
      dome.castShadow = true;
      put(cylY(0.09, 0.09, 0.05, trim), 0, 0.66, 0.15);
      // Side tanks along the boiler
      for (const sx of [-1, 1]) put(box(0.12, 0.26, 0.7, paint), sx * 0.24, 0.36, 0.05);
      // Cab: walls with windows, a curved-looking roof
      const cab = put(box(0.6, 0.48, 0.55, paint), 0, 0.46, -L / 2 + 0.33);
      cab.castShadow = true;
      for (const sx of [-1, 1]) put(box(0.006, 0.14, 0.2, glass), sx * 0.303, 0.58, -L / 2 + 0.33);
      for (const wx of [-0.15, 0.15]) put(new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), glass), wx, 0.6, -L / 2 + 0.33 + 0.276);
      put(box(0.66, 0.04, 0.65, roofMat), 0, 0.72, -L / 2 + 0.33).castShadow = true;
      put(box(0.6, 0.03, 0.55, roofMat), 0, 0.75, -L / 2 + 0.33);
    } else if (i === 1) {
      // Tender: a low box heaped with coal
      for (const sx of [-1, 1]) for (const wz of [-0.3, 0.3]) put(wheel(0.1, red), sx * 0.28, 0.1, wz);
      put(box(0.5, 0.06, L - 0.06, dark), 0, 0.16, 0);
      const body = put(box(0.6, 0.34, L - 0.1, paint), 0, 0.36, 0);
      body.castShadow = true;
      put(box(0.62, 0.03, L - 0.08, trim), 0, 0.5, 0);
      const heap = put(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.26, 0.16, 6), coal), 0, 0.6, 0.05);
      heap.scale.z = 1.6;
    } else {
      // Wooden coach: plank body, windows, end balconies, clerestory roof
      for (const s of [-1, 1]) {
        put(box(0.46, 0.08, 0.42, grey), 0, 0.08, s * (L / 2 - 0.42));
        for (const sx of [-1, 1]) for (const wz of [-0.12, 0.12]) put(wheel(0.08, dark), sx * 0.26, 0.09, s * (L / 2 - 0.42) + wz);
      }
      put(box(0.56, 0.05, L - 0.04, dark), 0, 0.15, 0);
      const body = put(box(0.6, 0.42, L - 0.4, wood), 0, 0.39, 0);
      body.castShadow = true;
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 5; k++) put(box(0.008, 0.13, 0.2, glass), sx * 0.303, 0.47, -L / 2 + 0.5 + k * ((L - 1.0) / 4));
        put(box(0.006, 0.02, L - 0.42, trim), sx * 0.302, 0.36, 0);
      }
      // Open end balconies with a railing
      for (const s of [-1, 1]) {
        put(box(0.58, 0.03, 0.2, dark), 0, 0.18, s * (L / 2 - 0.1));
        put(box(0.58, 0.14, 0.015, grey), 0, 0.27, s * (L / 2 - 0.02));
      }
      put(box(0.66, 0.04, L - 0.06, roofMat), 0, 0.62, 0).castShadow = true;
      put(box(0.3, 0.07, L - 0.5, roofMat), 0, 0.67, 0);
      for (const sx of [-1, 1]) put(box(0.006, 0.03, L - 0.6, glass), sx * 0.152, 0.67, 0);
    }
    // Coupling to the next car
    if (i < lens.length - 1) put(box(0.06, 0.04, GAP + 0.04, dark), 0, 0.17, -(L / 2 + GAP / 2));
    g.add(car);
    if (i === 0) {
      // Smoke puffs: each its own material so they fade one by one
      for (let k = 0; k < PUFFS; k++) {
        const m = new THREE.MeshStandardMaterial({ color: '#9a9a96', transparent: true, opacity: 0, roughness: 1, depthWrite: false });
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), m);
        s.position.set(0, 0.95, LOCO / 2 - 0.22);
        car.add(s);
        puffs.push(s); smokeMat.push(m);
      }
    }
  });
  g.userData.steam = { glass, lamp, puffs, smokeMat, phase: 'day', weather: 'clear', t: 0, last: null, work: 0.5, top: LOCO / 2 - 0.22 };
  return g;
}

export function react(obj, state) {
  const u = obj.userData.steam;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lamp.emissiveIntensity = on ? 1.8 : 0.2;
  u.glass.color.set(dark ? '#f2d9a6' : '#2b3239');
  u.glass.emissive.set(dark ? '#5e4018' : '#000000');
}

// Smoke: puffs leave the chimney one after another, drift back over the train, grow and fade. The engine works
// harder (thicker, quicker puffs) when it is pulling away, judged by how far the locomotive moved since last time.
export function tick(obj, dt) {
  const u = obj.userData.steam;
  const loco = obj.children[0];
  if (!loco) return;
  // The engine moves each car itself, so the locomotive's own position is where it is on the ground
  const wp = loco.position;
  if (wp) {
    const now = { x: wp.x, z: wp.z };
    const v = u.last && dt > 0 ? Math.hypot(now.x - u.last.x, now.z - u.last.z) / dt : 0;
    u.last = now;
    const want = v < 0.05 ? 0.2 : v < 1.2 ? 1 : 0.6;
    u.work += (want - u.work) * Math.min(1, dt * 1.5);
  }
  u.t = (u.t + dt * (0.5 + u.work * 0.7)) % 1;
  u.puffs.forEach((s, k) => {
    const f = (u.t + k / PUFFS) % 1;
    s.position.set(0, 0.95 + f * 0.45, u.top - f * 0.5);
    s.scale.setScalar(0.6 + f * (1.2 + u.work));
    u.smokeMat[k].opacity = (0.25 + 0.4 * u.work) * (1 - f);
  });
}
