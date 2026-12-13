// Part: gate in a low wooden fence (fence-gate@1)
// 1×1 cell with two posts and two picket leaves. It joins fences (meta.joins 'fence'): it stands across the line
// of the fences beside it. Alone it stands along its own x. The leaves open toward its +z side.
// paint 0: white, 1: plain wood (as fence@1). open 0: open by day (7:00 to 20:00), 1: always open, 2: always shut.
// People can walk through it (meta.walkThrough). Snow on the post tops in winter.
export const meta = {
  name: 'fence-gate',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 900,
  joins: 'fence',
  walkThrough: true,
  params: {
    paint: { type: 'number', min: 0, max: 1, default: 0 },
    open: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['time', 'dayPhase', 'season', 'weather'],
};

function alongZ(joins) {
  const j = joins || {};
  return !(j.px || j.nx) && !!(j.pz || j.nz);
}

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const body = new THREE.Group();
  if (alongZ(ctx.joins)) body.rotation.y = -Math.PI / 2;
  g.add(body);
  const wood = mat(Math.round(params.paint) === 1 ? '#8a6542' : '#f1efe8');
  const snows = [];
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.08), wood);
    post.position.set(side * 0.44, 0.31, 0);
    post.castShadow = true;
    body.add(post);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.07, 4), wood);
    cap.position.set(side * 0.44, 0.655, 0);
    cap.rotation.y = Math.PI / 4;
    body.add(cap);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), mat('snow'));
    s.position.set(side * 0.44, 0.635, 0);
    s.visible = false;
    body.add(s);
    snows.push(s);
  }
  const doors = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.4, 0, 0);
    for (const y of [0.16, 0.38]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.05, 0.03), wood);
      rail.position.set(-side * 0.195, y, 0);
      hinge.add(rail);
    }
    for (const x of [0.06, 0.195, 0.33]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.025), wood);
      p.position.set(-side * x, 0.29, 0.025);
      p.castShadow = true;
      hinge.add(p);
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
