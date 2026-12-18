// Part: palace-gate (palace-gate@1)
// 3×2 cells. A great palace gate in the manner of old Korean royal ones: a long granite base pierced by three arched
// passages, the middle one tallest, and on it a wooden gate tower with red columns, painted green and red bands under
// the eaves and a two-tier grey tiled roof with lifted corners. The board between the roofs is left plain, with no
// writing. People come to see it (does 'visit') and tour guides work at its front corner (jobs: guide). Lanterns
// glow in the passages after dark. Snow lies on the roofs in winter.
export const meta = {
  name: 'palace-gate',
  version: 1,
  footprint: [3, 2],
  maxHeight: 2.0,
  budget: 2400,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const granite = mat('#c3bdb1'), granDark = mat('#aaa395'), dark = mat('#2f2b27'), red = mat('#a63a2c');
  const green = mat('#2f7d6d'), band = mat('#c9473a'), wood = mat('#7a4a30'), tile = mat('#4c535a'), ridge = mat('#3e4449');
  const board = mat('#2d3a3a'), snowM = mat('#f4f6f8');
  const lamp = new THREE.MeshStandardMaterial({ color: '#f1dca4', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.5, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const snow = new THREE.Group();
  snow.visible = false;
  g.add(snow);
  // The stone base, with three dark arched passages through it (front and back), and a coping
  put(box(2.9, 0.66, 1.1, granite), 0, 0.33, 0).receiveShadow = true;
  put(box(2.96, 0.05, 1.16, granDark), 0, 0.685, 0);
  for (const [x, w, h] of [[-0.85, 0.3, 0.38], [0, 0.4, 0.46], [0.85, 0.3, 0.38]]) for (const s of [-1, 1]) {
    put(box(w, h - w / 2, 0.02), x, (h - w / 2) / 2, s * 0.556).material = dark;
    const top = put(new THREE.Mesh(new THREE.CircleGeometry(w / 2, 8, 0, Math.PI), dark), x, h - w / 2, s * 0.557);
    top.rotation.y = s > 0 ? 0 : Math.PI;
    const l = put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.05), lamp), x, h - w / 2 - 0.02, s * 0.5);
    l.castShadow = false;
  }
  // The gate tower: a floor, red columns, plain wooden walls between them, green and red bands under the eaves
  const Y = 0.71;
  put(box(1.9, 0.04, 0.8, wood), 0, Y + 0.02, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.34, 6), red), -0.85 + i * 0.34, Y + 0.21, s * 0.33);
  put(box(1.62, 0.26, 0.6, wood), 0, Y + 0.19, 0);
  put(box(1.84, 0.05, 0.76, green), 0, Y + 0.405, 0);
  put(box(1.86, 0.025, 0.78, band), 0, Y + 0.44, 0);
  // A hip roof: four sloping faces on a box, the corners lifted by small upturned tips
  const roof = (y, w, d, h) => {
    // a square pyramid (a four-sided cone turned to face the sides), stretched in a holder to w by d
    const hold = new THREE.Group();
    hold.scale.set(w, 1, d);
    hold.position.y = y + h / 2;
    g.add(hold);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.707, h, 4, 1), tile);
    r.rotation.y = Math.PI / 4;
    r.castShadow = true;
    hold.add(r);
    put(box(w * 0.45, 0.04, 0.05, ridge), 0, y + h - 0.01, 0);
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const tip = put(box(0.1, 0.025, 0.1, tile), sx * w / 2 * 0.98, y + 0.03, sz * d / 2 * 0.98);
      tip.rotation.set(sz * 0.35, 0, -sx * 0.35);
    }
    const sh = new THREE.Group();
    sh.scale.set(w, 1, d);
    sh.position.y = y + h / 2 + 0.02;
    snow.add(sh);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.66, h * 0.9, 4, 1), snowM);
    s.rotation.y = Math.PI / 4;
    sh.add(s);
  };
  roof(Y + 0.45, 2.3, 1.3, 0.26);
  // The upper storey with the plain board, then the top roof
  put(box(1.3, 0.2, 0.5, wood), 0, Y + 0.68, 0);
  put(box(1.34, 0.04, 0.54, green), 0, Y + 0.8, 0);
  put(box(0.3, 0.12, 0.02, board), 0, Y + 0.68, 0.262);
  roof(Y + 0.82, 1.8, 1.0, 0.36);
  g.userData = { lamp, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.lamp.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.3 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
