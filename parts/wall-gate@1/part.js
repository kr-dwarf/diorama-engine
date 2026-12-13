// Part: gate in a Joseon stone wall (wall-gate@1)
// 1×1 cell with two stone piers, wooden posts, a small tile roof and two wooden doors. It joins stone walls
// (meta.joins 'stone-wall'): it stands across the line of the walls beside it, and those walls reach up to its piers.
// Alone it stands along its own x. The doors open toward its +z side (turn it to open the other way).
// open 0: open by day (7:00 to 20:00), shut at night. open 1: always open. open 2: always shut.
// People can walk through it (meta.walkThrough). Snow on the roof in winter.
export const meta = {
  name: 'wall-gate',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.4,
  budget: 1200,
  joins: 'stone-wall',
  walkThrough: true,
  params: {
    open: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['time', 'dayPhase', 'season', 'weather'],
};

const STONES = ['#8f8b84', '#a29d94', '#7e7a73'];
const H = 0.6, T = 0.26;

// The gate runs along x unless the walls beside it run along z
function alongZ(joins) {
  const j = joins || {};
  return !(j.px || j.nx) && !!(j.pz || j.nz);
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const body = new THREE.Group();
  if (alongZ(ctx.joins)) body.rotation.y = -Math.PI / 2;
  g.add(body);
  const stone = mat('#8a867f'), wood = mat('#6b4a2f'), door = mat('#7a5634'), tile = mat('#4b5056');
  const snows = [];
  for (const side of [-1, 1]) {
    // Stone pier, as thick as the wall
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, T), stone);
    pier.position.set(side * 0.44, H / 2, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    body.add(pier);
    for (const face of [-1, 1]) for (let row = 0; row < 2; row++) {
      const r = 0.07 + rng() * 0.02;
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(STONES[Math.floor(rng() * STONES.length)]));
      s.position.set(side * 0.42, 0.15 + row * 0.25, face * (T / 2));
      s.scale.set(0.8, 0.75, 0.6);
      s.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      body.add(s);
    }
    const ps = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, T + 0.02), mat('snow'));
    ps.position.set(side * 0.44, H + 0.02, 0);
    ps.visible = false;
    body.add(ps);
    snows.push(ps);
    // Wooden post inside the pier
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.1), wood);
    post.position.set(side * 0.34, 0.5, 0);
    post.castShadow = true;
    body.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.1), wood);
  lintel.position.y = 0.96;
  body.add(lintel);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.12), wood);
  sill.position.y = 0.02;
  body.add(sill);
  // Small tile roof along the gate
  const shape = new THREE.Shape();
  shape.moveTo(-0.24, 0); shape.lineTo(0, 0.16); shape.lineTo(0.24, 0); shape.lineTo(-0.24, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  roofGeo.translate(0, 0, -0.5);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, tile);
  roof.position.y = 1.0;
  roof.castShadow = true;
  body.add(roof);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.07), mat('#3e4246'));
  ridge.position.y = 1.165;
  body.add(ridge);
  const rs = new THREE.Mesh(roofGeo, mat('snow'));
  rs.scale.set(1, 1, 0.9);
  rs.position.y = 1.03;
  rs.visible = false;
  body.add(rs);
  snows.push(rs);
  // Two doors, hinged at the posts; open means swung toward +z
  const doors = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.3, 0, 0);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.84, 0.04), door);
    leaf.position.set(-side * 0.15, 0.45, 0);
    leaf.castShadow = true;
    hinge.add(leaf);
    for (const y of [0.2, 0.7]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.05), wood);
      band.position.set(-side * 0.15, y, 0);
      hinge.add(band);
    }
    body.add(hinge);
    doors.push({ hinge, open: side < 0 ? -Math.PI / 2 : Math.PI / 2 });
  }
  const u = g.userData;
  u.doors = doors;
  u.mode = Math.round(params.open);
  u.snows = snows;
  u.season = 'summer';
  u.weather = 'clear';
  u.time = 12;
  setDoors(u);
  return g;
}

function setDoors(u) {
  const open = u.mode === 1 || (u.mode === 0 && u.time >= 7 && u.time < 20);
  u.isOpen = open;
  for (const d of u.doors) d.hinge.rotation.y = open ? d.open : 0;
}

export function react(obj, state) {
  const u = obj.userData;
  if (typeof state.time === 'number') u.time = state.time;
  else if (state.dayPhase) u.time = state.dayPhase === 'night' ? 0 : state.dayPhase === 'dawn' ? 6 : state.dayPhase === 'dusk' ? 19 : 12;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  setDoors(u);
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snow;
}
