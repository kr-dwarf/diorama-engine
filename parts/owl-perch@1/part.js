// Part: owl perch (owl-perch@1)
// 1×1 cells. A tall gnarled dead branch stuck in a mossy stone, with a crossbar near the top where a big round owl
// sits beside a little hanging lantern and a bundle of rolled letters. The owl turns its head slowly from side to
// side and its eyes shine after dark, when the lantern glows. Snow lies on the owl's head in winter.
// owl 0 brown, 1 grey, 2 snowy white.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'owl-perch',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.8,
  budget: 700,
  sizeAs: 'free',
  params: {
    owl: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
};

const OWL = ['#8a6a4a', '#8f8f8a', '#eeeeea'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat('#6b5440'), owlM = mat(OWL[Math.round(p.owl)]);
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const rock = put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), mat('rock')), 0, 0.12, 0);
  rock.scale.y = 0.55;
  rock.castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.5, 6), wood), 0, 0.8, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5).rotateZ(Math.PI / 2), wood), 0, 1.35, 0).castShadow = true;
  // The owl on the right of the bar
  const owl = put(new THREE.Group(), 0.16, 1.38, 0);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), owlM), 0, 0.1, 0, owl).scale.y = 1.2;
  const head = put(new THREE.Group(), 0, 0.24, 0, owl);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), owlM), 0, 0, 0, head).castShadow = true;
  for (const sx of [-1, 1]) put(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 4), owlM), sx * 0.05, 0.08, 0, head);
  const eyeM = mat('#e2b23c'), eyes = [];
  for (const sx of [-1, 1]) eyes.push(put(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), eyeM), sx * 0.032, 0.01, 0.068, head));
  put(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 4).rotateX(Math.PI / 2 + 0.6), mat('#3a3028')), 0, -0.025, 0.08, head);
  const snow = put(new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 3, 0, Math.PI * 2, 0, Math.PI / 3), mat('snow')), 0, 0.025, 0, head);
  snow.visible = false;
  // Lantern and letters on the left of the bar
  put(box(0.008, 0.08, 0.008, mat('metal')), -0.2, 1.31, 0);
  const lamp = put(box(0.06, 0.08, 0.06, mat('lampGlow')), -0.2, 1.24, 0);
  for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5).rotateZ(Math.PI / 2), mat('#f2ead6')), -0.08, 1.39 + i * 0.022, 0.02 - i * 0.01);
  g.userData = {
    head, eyes, lamp, snow, t: 0,
    eye: eyeM, eyeLit: mat('#ffe070', { emissive: new THREE.Color('#ffd040'), emissiveIntensity: 1.2 }),
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    for (const e of u.eyes) e.material = on ? u.eyeLit : u.eye;
    u.lamp.material = on ? u.on : u.off;
  }
  if (s.season !== undefined) u.snow.visible = s.season === 'winter';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.head.rotation.y = Math.sin(u.t * 0.4) * 1.1;
}
