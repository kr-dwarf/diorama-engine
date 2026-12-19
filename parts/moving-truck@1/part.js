// Part: moving truck (moving-truck@1)
// 1×3 cells. A removals truck: a blue cab and a tall plain box with a roller door at the back. No company name,
// number or lettering. In the day it goes from house to house (0.88): it stops in front of one for a while, its
// back door rolls up, a ramp comes down and a stack of boxes stands beside it, then it drives on to the next.
// Head lights glow at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'moving-truck',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 1.6,
  footprint: [1, 3],
  maxHeight: 1.4,
  budget: 900,
  sizeAs: 'truck',
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const PAINT = ['#3f6ea8', '#4f8a5b', '#e07b39'];
const LEN = 2.8, WID = 0.86, R = 0.15;
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const cab = mat(PAINT[Math.round(p.paint)]), box = mat('#ecebe6'), dark = mat('metal'), glass = mat('#3a4654'), card = mat('#b08a5a');
  const add = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const wheel = new THREE.CylinderGeometry(R, R, 0.12, 10).rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.07, WID / 2 - 0.07]) for (const z of [LEN / 2 - 0.35, -LEN / 2 + 0.55, -LEN / 2 + 0.25]) add(wheel, dark, x, R, z);
  add(new THREE.BoxGeometry(WID - 0.1, 0.1, LEN - 0.1), dark, 0, 0.2, 0);
  // The cab and its windows
  add(new THREE.BoxGeometry(WID, 0.6, 0.62), cab, 0, 0.55, LEN / 2 - 0.35);
  add(new THREE.BoxGeometry(WID - 0.06, 0.2, 0.02), glass, 0, 0.68, LEN / 2 - 0.035);
  add(new THREE.BoxGeometry(WID + 0.01, 0.18, 0.34), glass, 0, 0.68, LEN / 2 - 0.27);
  // The box, with a band along its foot, and the roller door at the back (it rolls up when stopped at a house)
  add(new THREE.BoxGeometry(WID + 0.02, 1.0, 2.0), box, 0, 0.75, -0.38);
  add(new THREE.BoxGeometry(WID + 0.03, 0.06, 2.0), cab, 0, 0.3, -0.38);
  const door = add(new THREE.BoxGeometry(WID - 0.06, 0.86, 0.02), mat('#c9c6bd'), 0, 0.74, -1.385);
  // The ramp, folded under the back, and a stack of boxes on the ground beside the back (shown when stopped)
  const ramp = add(new THREE.BoxGeometry(0.5, 0.03, 0.5), dark, 0, 0.12, -1.15);
  const pile = new THREE.Group();
  g.add(pile);
  add(new THREE.BoxGeometry(0.22, 0.18, 0.22), card, -WID / 2 + 0.11, 0.09, -1.15, pile);
  add(new THREE.BoxGeometry(0.2, 0.16, 0.2), card, -WID / 2 + 0.12, 0.26, -1.16, pile);
  add(new THREE.BoxGeometry(0.2, 0.14, 0.2), card, WID / 2 - 0.12, 0.07, -1.1, pile);
  pile.visible = false;
  const headMat = lamp(THREE, '#ece6d0');
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.08, 0.02), headMat, sx * 0.28, 0.33, LEN / 2 - 0.035);
  g.userData = { door, ramp, pile, headMat, phase: 'day', weather: 'clear', open: 0, unload: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  u.headMat.emissiveIntensity = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog' ? 1.3 : 0;
}

// While the engine says it is unloading (obj.userData.unload) the door rolls up, the ramp comes down behind and
// the boxes stand beside it
export function tick(obj, dt) {
  const u = obj.userData;
  u.open = Math.max(0, Math.min(1, u.open + (u.unload ? 1 : -1) * (dt || 0) * 1.5));
  u.door.position.y = 0.74 + u.open * 0.36;
  u.door.scale.y = 1 - u.open * 0.85;
  u.ramp.position.z = -1.15 - u.open * 0.5;
  u.ramp.position.y = 0.12 - u.open * 0.1;
  u.pile.visible = u.open > 0.6;
}
