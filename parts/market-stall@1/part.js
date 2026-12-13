// Part: market stall of a medieval village square (market-stall@1)
// 2×1 cells. A wooden counter under a striped cloth awning, with baskets of apples, cabbages and bread on top and
// barrels at the side. Open from 7:00 to 19:00; when closed a plain cloth covers the goods. Snow on the awning in winter.
// People shop here.
export const meta = {
  name: 'market-stall',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.6,
  budget: 1400,
  does: ['shop'],
  params: {
    awning: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['time', 'season', 'weather'],
};

const AWNINGS = [['#b8473a', '#efe6d6'], ['#3f6fa8', '#efe6d6'], ['#4f8a5b', '#e8d38a']];
const GOODS = ['#c0392b', '#8fb34a', '#c9934e', '#d9b23a'];

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const wood = mat('#7a5a3c');
  const [ca, cb] = AWNINGS[Math.max(0, Math.min(2, Math.round(p.awning)))];
  // Counter on four legs
  const top = box(1.5, 0.06, 0.5, wood);
  top.position.set(0, 0.56, 0.05);
  top.castShadow = true;
  g.add(top);
  const front = box(1.5, 0.46, 0.04, mat('#8a6a48'));
  front.position.set(0, 0.3, 0.28);
  g.add(front);
  for (const x of [-0.72, 0.72]) for (const z of [-0.17, 0.27]) {
    const leg = box(0.05, 0.53, 0.05, wood);
    leg.position.set(x, 0.265, z);
    g.add(leg);
  }
  // Two back posts and two short front posts hold a sloping awning of stripes
  for (const x of [-0.76, 0.76]) {
    const back = box(0.06, 1.42, 0.06, wood);
    back.position.set(x, 0.71, -0.24);
    g.add(back);
    const fr = box(0.05, 0.6, 0.05, wood);
    fr.position.set(x, 0.59 + 0.3, 0.3);
    g.add(fr);
  }
  const snow = [];
  const stripes = 6, sw = 1.64 / stripes, len = 0.66, ang = Math.atan2(1.42 - 1.19, 0.54);
  for (let i = 0; i < stripes; i++) {
    const s = box(sw, 0.03, len, mat(i % 2 ? cb : ca));
    s.position.set(-0.82 + sw / 2 + i * sw, (1.42 + 1.19) / 2, 0.03);
    s.rotation.x = ang;
    s.castShadow = true;
    g.add(s);
  }
  const sn = box(1.6, 0.03, len - 0.04, mat('snow'));
  sn.position.set(0, (1.42 + 1.19) / 2 + 0.03, 0.03);
  sn.rotation.x = ang;
  sn.visible = false;
  g.add(sn);
  snow.push(sn);
  // Goods: low baskets filled with round fruit, cabbages or loaves
  const goods = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const x = -0.54 + i * 0.36;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.08, 8), mat('#a8834f'));
    basket.position.set(x, 0.63, 0.05);
    goods.add(basket);
    const c = GOODS[(i + Math.floor(rng() * 4)) % 4];
    for (let k = 0; k < 3; k++) {
      const fruit = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), mat(c));
      fruit.position.set(x - 0.06 + k * 0.06, 0.7, 0.05 + (k % 2 ? 0.04 : -0.03));
      goods.add(fruit);
    }
  }
  g.add(goods);
  // A plain cloth over the counter when the stall is closed
  const cover = box(1.52, 0.18, 0.52, mat('#c9bfa8'));
  cover.position.set(0, 0.68, 0.05);
  cover.visible = false;
  g.add(cover);
  // Barrels at the side
  for (const [x, z] of [[0.82, -0.3]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 8), mat('#7a5a3c'));
    barrel.position.set(x - 0.06, 0.15, z + 0.12);
    g.add(barrel);
  }
  g.userData = { goods, cover, snow, time: 12, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const open = u.time >= 7 && u.time < 19;
  u.goods.visible = open;
  u.cover.visible = !open;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = on;
}
