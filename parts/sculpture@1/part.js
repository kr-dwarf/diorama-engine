// Part: sculpture (sculpture@1)
// 1×1 cell. An abstract sculpture on a plinth for a square: plain shapes only, no figure, emblem or writing.
// form 0 stacked rings, 1 a twisted column of blocks, 2 a leaning arch. It turns slowly when form is 0.
export const meta = {
  name: 'sculpture',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.2,
  budget: 600,
  params: {
    form: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const form = Math.round(p.form || 0);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.5), mat('#c9c4b8'));
  plinth.position.y = 0.18; plinth.castShadow = true; g.add(plinth);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.56), mat('#b0a99c'));
  cap.position.y = 0.375; g.add(cap);
  const art = new THREE.Group(); art.position.y = 0.39; g.add(art);
  if (form === 0) {
    const steel = mat('#b8c2cc');
    [[0.2, 0.18, 0], [0.16, 0.42, 0.6], [0.12, 0.62, 1.2]].forEach(([r, y, a]) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 5, 14), steel);
      t.position.y = y; t.rotation.set(Math.PI / 2 - 0.5, a, 0); t.castShadow = true; art.add(t);
    });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.66, 6), mat('#7a828a'));
    rod.position.y = 0.33; art.add(rod);
  } else if (form === 1) {
    const cols = ['#c0604a', '#d68a4a', '#c0604a', '#d68a4a', '#c0604a'];
    cols.forEach((c, i) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.2), mat(c));
      b.position.y = 0.07 + i * 0.13; b.rotation.y = i * 0.3; b.castShadow = true; art.add(b);
    });
  } else {
    const bronze = mat('#8a6a3a');
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 14, Math.PI), bronze);
    arch.position.y = 0.02; arch.rotation.z = 0.25; arch.castShadow = true; art.add(arch);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), mat('#b8c2cc'));
    ball.position.set(0.02, 0.34, 0); art.add(ball);
  }
  const snow = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.54), mat('snow'));
  snow.position.y = 0.4; snow.visible = false; g.add(snow);
  g.userData = { art, snow, spin: form === 0, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (u.spin) u.art.rotation.y += dt * 0.15;
}
