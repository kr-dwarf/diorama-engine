// Part: tiled-roof house of the Joseon era, a hanok (hanok@1)
// 3×3 cells. A stone platform, wooden posts, white walls, paper doors and a wooden porch,
// under a curved tile roof whose corners turn up. The paper doors glow at night.
// Snow settles on the roof in winter. A low side chimney smokes on cold days and at mealtimes (dawn and dusk).
export const meta = {
  name: 'hanok',
  version: 1,
  footprint: [3, 3],
  maxHeight: 2.6,
  budget: 2600,
  params: {
    roof: { type: 'number', min: 0, max: 1, default: 0 },
    chimney: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#4b5056', '#5a6570'];

// The roof: a cross-section that sags between the eaves and the ridge, pushed along the house,
// then bent so the four corners turn up.
function roofGeometry(THREE, len, wid, rise, thick, lift) {
  const half = wid / 2, n = 8;
  const shape = new THREE.Shape();
  const top = s => rise * Math.pow(s, 1.7);
  shape.moveTo(-half, 0);
  for (let i = 1; i <= n; i++) { const s = i / n; shape.lineTo(-half + half * s, top(s)); }
  for (let i = n - 1; i >= 0; i--) { const s = i / n; shape.lineTo(half - half * s, top(s)); }
  for (let i = 0; i <= n; i++) { const s = i / n; shape.lineTo(half - half * s, top(s) - thick); }
  for (let i = n - 1; i >= 0; i--) { const s = i / n; shape.lineTo(-half + half * s, top(s) - thick); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, steps: 6 });
  geo.translate(0, thick, -len / 2);
  geo.rotateY(Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const ex = Math.abs(p.getX(i)) / (len / 2), ez = Math.abs(p.getZ(i)) / half;
    p.setY(i, p.getY(i) + lift * Math.pow(ex, 4) * Math.pow(ez, 2));
  }
  geo.computeVertexNormals();
  return geo;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const wood = mat('#6b4a2e');
  const PLAT = 0.25, WALL = 0.85, BW = 2.2, BD = 1.6;

  // Stone platform
  const plat = new THREE.Mesh(new THREE.BoxGeometry(2.6, PLAT, 2.3), mat('#b5afa3'));
  plat.position.y = PLAT / 2;
  plat.receiveShadow = true;
  g.add(plat);
  // Stone steps at the front
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.2), mat('rock'));
  step.position.set(0, 0.06, 1.25);
  g.add(step);

  // White walls and the wooden frame
  const body = new THREE.Mesh(new THREE.BoxGeometry(BW, WALL, BD), mat('#efe9dc'));
  body.position.y = PLAT + WALL / 2;
  body.castShadow = true;
  g.add(body);
  const postGeo = new THREE.BoxGeometry(0.1, WALL, 0.1);
  for (const x of [-BW / 2, -BW / 6, BW / 6, BW / 2]) for (const z of [-BD / 2, BD / 2]) {
    const post = new THREE.Mesh(postGeo, wood);
    post.position.set(x, PLAT + WALL / 2, z);
    g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.1, 0.15, BD + 0.1), wood);
  beam.position.y = PLAT + WALL + 0.075;
  g.add(beam);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.06, 0.06, BD + 0.06), wood);
  sill.position.y = PLAT + 0.03;
  g.add(sill);

  // Wooden porch along the front
  const porch = new THREE.Mesh(new THREE.BoxGeometry(BW, 0.06, 0.3), mat('#9a7650'));
  porch.position.set(0, PLAT + 0.15, BD / 2 + 0.15);
  g.add(porch);
  const legGeo = new THREE.BoxGeometry(0.06, 0.15, 0.06);
  for (const x of [-BW / 2 + 0.05, 0, BW / 2 - 0.05]) {
    const leg = new THREE.Mesh(legGeo, wood);
    leg.position.set(x, PLAT + 0.075, BD / 2 + 0.26);
    g.add(leg);
  }

  // Paper doors: three on the front, one on each side. They glow at night.
  const paper = new THREE.MeshStandardMaterial({ color: '#e9dcc0', emissive: '#000000', roughness: 0.9, flatShading: true });
  const doorGeo = new THREE.BoxGeometry(0.5, 0.55, 0.03);
  for (const x of [-BW / 3, 0, BW / 3]) {
    const d = new THREE.Mesh(doorGeo, paper);
    d.position.set(x, PLAT + 0.42, BD / 2 + 0.01);
    g.add(d);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.55, 0.035), wood);
    bar.position.set(x, PLAT + 0.42, BD / 2 + 0.015);
    g.add(bar);
  }
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.45), paper);
    w.position.set(sx * (BW / 2 + 0.01), PLAT + 0.5, 0);
    g.add(w);
  }

  // Curved tile roof with a ridge and raised ridge ends
  const roofMat = mat(ROOFS[Math.round(params.roof) % ROOFS.length]);
  const y0 = PLAT + WALL - 0.1;
  const roofGeo = roofGeometry(THREE, 2.6, 2.9, 0.9, 0.1, 0.22);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = y0;
  roof.castShadow = true;
  g.add(roof);
  const ridgeY = y0 + 0.9 + 0.1;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.16), mat('#3e4246'));
  ridge.position.y = ridgeY + 0.03;
  g.add(ridge);
  for (const sx of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.18), mat('#3e4246'));
    end.position.set(sx * 1.1, ridgeY + 0.09, 0);
    end.rotation.z = -sx * 0.25;
    g.add(end);
  }
  // Roof snow: the same roof a little higher, hidden until winter
  const snowCap = new THREE.Mesh(roofGeo, mat('snow'));
  snowCap.scale.set(0.97, 1, 0.97);
  snowCap.position.y = y0 + 0.04;
  snowCap.visible = false;
  g.add(snowCap);

  // Low side chimney with smoke
  const puffs = [];
  if (Math.round(params.chimney) === 1) {
    const cx = 1.38, cz = -0.6, ch = 0.95;
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.14, ch, 0.14), mat('#8d7a66'));
    stack.position.set(cx, ch / 2, cz);
    stack.castShadow = true;
    g.add(stack);
    const smoke = new THREE.MeshStandardMaterial({ color: '#dcdcd8', roughness: 1, transparent: true, opacity: 0.7, flatShading: true });
    const puffGeo = new THREE.IcosahedronGeometry(0.06, 0);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(puffGeo, smoke);
      p.position.set(cx, ch + 0.05 + i * 0.1, cz);
      p.visible = false;
      g.add(p);
      puffs.push(p);
    }
    g.userData.smokeFrom = { x: cx, y: ch + 0.05, z: cz, rise: 1.2 };
  }

  const u = g.userData;
  u.paper = paper;
  u.puffs = puffs;
  u.snowCap = snowCap;
  u.lightsOn = rng() < 0.85;
  u.phase = 'day'; u.season = 'summer'; u.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase === 'dusk' || u.phase === 'night';
  const on = u.lightsOn && (dark || u.weather === 'fog');
  u.paper.emissive.set(on ? '#ffcf86' : '#000000');
  u.paper.emissiveIntensity = on ? (dark ? 0.9 : 0.4) : 0;
  u.snowCap.visible = u.season === 'winter' || u.weather === 'snow';
  const cold = u.season === 'winter' || u.weather === 'snow';
  const meal = u.phase === 'dawn' || u.phase === 'dusk';
  u.smoking = (cold || meal) && u.puffs.length > 0;
  for (const p of u.puffs) p.visible = u.smoking;
}

// Smoke rises straight up and fades out, then starts again at the chimney
export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u.smoking) return;
  const s = u.smokeFrom;
  u.puffs.forEach((p, i) => {
    const k = (t * 0.3 + i / u.puffs.length) % 1;
    p.position.set(s.x - k * 0.05, s.y + k * s.rise, s.z + Math.sin(t * 1.2 + i) * 0.02);
    const sc = 0.8 + k * 0.4;
    p.scale.set(sc, sc, sc);
  });
}
