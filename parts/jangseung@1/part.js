// Part: a pair of village guardian posts of the Joseon era, jangseung (jangseung@1)
// 1×1 cell. Two carved wooden posts on a low mound of stones: the taller one wears a tall hat, the shorter
// one does not. Each has big round eyes, a long nose and a grin with teeth. No writing is carved on them.
// Snow settles on the hat and the heads in winter.
export const meta = {
  name: 'jangseung',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.9,
  budget: 1600,
  params: {
    paint: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const FACES = [['#8a7560', '#8a7560'], ['#b5493a', '#c9a074']]; // plain weathered wood, or painted red and yellow faces

function post(THREE, mat, wood, face, height, hat, snows) {
  const p = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, height, 7), wood);
  trunk.position.y = height / 2;
  trunk.castShadow = true;
  p.add(trunk);
  // The head: the top of the post, a little wider, painted or plain
  const hy = height - 0.22;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.34, 7), mat(face));
  head.position.y = hy;
  p.add(head);
  const white = mat('#ece6d6'), black = mat('#22201d');
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), white);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(sx * 0.045, hy + 0.08, 0.11);
    p.add(eye);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.01), black);
    dot.position.set(sx * 0.045, hy + 0.08, 0.127);
    p.add(dot);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.02), black);
    brow.position.set(sx * 0.045, hy + 0.13, 0.115);
    brow.rotation.z = -sx * 0.35;
    p.add(brow);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), mat(face));
  nose.position.set(0, hy + 0.01, 0.12);
  p.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.02), black);
  mouth.position.set(0, hy - 0.08, 0.112);
  p.add(mouth);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.012), white);
  teeth.position.set(0, hy - 0.075, 0.122);
  p.add(teeth);
  const top = height + 0.0;
  if (hat) {
    // A tall black hat with a brim
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 8), black);
    brim.position.y = top + 0.01;
    p.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 8), black);
    crown.position.y = top + 0.12;
    p.add(crown);
    const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8), mat('snow'));
    snow.position.y = top + 0.03;
    snow.visible = false;
    p.add(snow);
    snows.push(snow);
  } else {
    const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.03, 7), mat('snow'));
    snow.position.y = top + 0.015;
    snow.visible = false;
    p.add(snow);
    snows.push(snow);
  }
  return p;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const wood = mat('#7d6b58');
  const [faceA, faceB] = FACES[Math.round(params.paint) % FACES.length];

  // A low mound of stones
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.1, 8), mat('#a49e93'));
  mound.position.y = 0.05;
  mound.receiveShadow = true;
  g.add(mound);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng() * 0.4;
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + rng() * 0.03, 0), mat('rock'));
    s.position.set(Math.cos(a) * 0.34, 0.1, Math.sin(a) * 0.34);
    g.add(s);
  }

  const snows = [];
  const tall = post(THREE, mat, wood, faceA, 1.45, true, snows);
  tall.position.set(-0.17, 0.1, 0);
  tall.rotation.y = 0.08;
  g.add(tall);
  const short = post(THREE, mat, wood, faceB, 1.3, false, snows);
  short.position.set(0.18, 0.1, 0.02);
  short.rotation.y = -0.08;
  g.add(short);

  g.userData.snows = snows;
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
