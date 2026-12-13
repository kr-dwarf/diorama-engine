// Part: fishing pier (fishing-pier@1)
// 1×2 cells, a shore part (0.26): the back cell stands on land and the front cell over the water. A plank deck on
// two beams, piles into the water, low side rails, two fish crates to sit on at the far end, two rods in holders with
// their lines and floats, a bait bucket and a lantern on a post that lights up after dark. People come here to fish
// (meta.does 'fish'): they walk out from the land side and sit on the crates, looking out over the water.
export const meta = {
  name: 'fishing-pier',
  version: 1,
  footprint: [1, 2],
  maxHeight: 1.0,
  budget: 900,
  shore: true,
  does: ['fish'],
  params: {
    wood: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const WOODS = ['#9a7652', '#7a5a3e', '#8e8a80'];
const DECK = 0.06; // top of the deck

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const wi = Math.max(0, Math.min(2, Math.round(p.wood)));
  const wood = mat(WOODS[wi]), dark = mat('#5b4634');
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  // Two beams along the pier and the planks across them
  for (const sx of [-1, 1]) at(box(0.06, 0.03, 1.9, dark), sx * 0.3, 0.015, 0);
  for (let i = 0; i < 9; i++) {
    const plank = at(box(0.72, 0.03, 0.18, wood), 0, DECK - 0.015, -0.84 + i * 0.21);
    plank.castShadow = true;
    plank.receiveShadow = true;
  }
  // Piles under the water end
  for (const sx of [-1, 1]) for (const z of [0.15, 0.85]) {
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.78, 6), dark);
    at(pile, sx * 0.33, DECK - 0.39, z);
  }
  // Low rails along the water end
  for (const sx of [-1, 1]) {
    for (const z of [-0.15, 0.4, 0.92]) at(box(0.04, 0.26, 0.04, dark), sx * 0.34, DECK + 0.13, z);
    at(box(0.04, 0.04, 1.11, wood), sx * 0.34, DECK + 0.27, 0.385);
  }
  // Fish crates to sit on (their tops are where a seated person rests)
  for (const sx of [-1, 1]) {
    const crate = at(box(0.18, 0.34, 0.18, mat(sx < 0 ? '#5f7f8f' : '#8f6a4f')), sx * 0.19, DECK + 0.17, 0.66);
    crate.castShadow = true;
  }
  // A bait bucket between them
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), mat('#c9a227')), 0, DECK + 0.06, 0.5);
  // Rods in holders on the front rail posts, each with its line down to a float on the water
  const floats = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.34;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.6, 5), mat('#2b2f33'));
    rod.position.set(x, DECK + 0.52, 0.94);
    rod.rotation.x = 0.08;
    g.add(rod);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.96, 3), mat('#e8e8e8'));
    at(line, x, 0.4, 0.962);
    const float = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), mat('#d9480f'));
    at(float, x, -0.1, 0.962);
    floats.push(float);
  }
  // A lantern on a post at the land end
  at(box(0.05, 0.7, 0.05, dark), -0.34, DECK + 0.35, -0.86);
  const glowMat = new THREE.MeshStandardMaterial({ color: '#f1e3b5', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.4 });
  at(box(0.1, 0.12, 0.1, glowMat), -0.34, DECK + 0.76, -0.86);
  at(box(0.13, 0.03, 0.13, dark), -0.34, DECK + 0.835, -0.86);
  // Snow on the deck in winter
  const snow = at(box(0.7, 0.02, 1.85, mat('snow')), 0, DECK + 0.01, 0);
  snow.visible = false;
  g.userData = { floats, glowMat, snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (s.dayPhase) u.glowMat.emissiveIntensity = s.dayPhase === 'night' ? 0.9 : s.dayPhase === 'dusk' || s.dayPhase === 'dawn' ? 0.5 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

// The floats bob a little on the water
export function tick(obj, dt, t) {
  const f = obj.userData.floats;
  for (let i = 0; i < f.length; i++) f[i].position.y = -0.1 + 0.012 * Math.sin(t / 600 + i * 2.1);
}
