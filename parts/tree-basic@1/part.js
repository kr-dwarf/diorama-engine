// 부품: 기본 나무 (tree-basic@1)
// 계약: meta, build(ctx, params), react(obj, state), tick(obj, dt, t)만 내보낸다.
// 계절마다 잎 색이 바뀌고(봄 꽃분홍, 가을 단풍, 겨울 눈), 눈이 오면 잎에 눈이 얹힌다.
// 불러오기, 네트워크, 화면 접근 없이 ctx로 받은 THREE와 팔레트만 쓴다.
export const meta = {
  name: 'tree-basic',
  version: 1,
  footprint: [2, 2],
  maxHeight: 6,
  budget: 1500,
  params: {
    height: { type: 'number', min: 2, max: 5, default: 3.2 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const h = params.height;
  const tree = new THREE.Group();

  // 줄기: 땅에서 왕관 아래까지
  const trunkH = h * 0.4;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, trunkH + 0.2, 6), mat('bark'));
  trunk.position.y = (trunkH + 0.2) / 2;
  trunk.castShadow = true;
  tree.add(trunk);

  // 잎 덩어리: 키가 커도 덩어리끼리 늘 겹치게 쌓는다 (사이가 벌어져 떠 보이지 않게).
  // 키가 크면 덩어리 수를 늘리고(2~5개), 위로 갈수록 조금씩 작아진다.
  const crown = new THREE.Group();
  crown.position.y = trunkH;
  // 잎 재질은 나무마다 복제해서 쓴다 (계절에 따라 색을 바꾸므로)
  const leaves = ['leafA', 'leafB', 'leafC'].map(n => mat(n).clone());
  const r0 = 0.55 + rng() * 0.2;
  const rTop = r0 * 0.8;
  const first = r0 * 0.55;               // 첫 덩어리 중심 (줄기 끝을 감싼다)
  const last = Math.max(first, h - trunkH - rTop); // 마지막 덩어리 꼭대기가 키에 딱 닿게
  const n = Math.min(5, Math.max(2, Math.ceil((last - first) / (0.7 * rTop)) + 1));
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1);
    const r = r0 + (rTop - r0) * u;
    const which = Math.floor(rng() * leaves.length);
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leaves[which]);
    blob.position.set((rng() - 0.5) * 0.3, first + (last - first) * u, (rng() - 0.5) * 0.3);
    blob.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    blob.castShadow = true;
    crown.add(blob);
  }
  // 왕관 안쪽 줄기: 왕관과 함께 흔들려서 덩어리 사이로 삐져나오지 않는다
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, last, 5), mat('bark'));
  inner.position.y = last / 2;
  crown.add(inner);
  tree.add(crown);

  tree.userData.crown = crown;
  tree.userData.phase = rng() * Math.PI * 2;
  tree.userData.sway = 1;
  tree.userData.leaves = leaves;
  tree.userData.kind = rng(); // 봄에 꽃이 피는 나무인지, 가을에 어떤 단풍인지 정하는 값
  tree.userData.season = 'summer';
  tree.userData.weather = 'clear';
  return tree;
}

// 계절별 잎 색 3가지 (leafA, leafB, leafC 자리)
const SEASON_LEAVES = {
  spring: ['#7dbf55', '#9fd36b', '#6aae4a'],
  blossom: ['#f3b6c8', '#f7cfdb', '#e9a3b9'],
  summer: ['#4e8f3a', '#64a548', '#3d7a34'],
  autumn: ['#d9822b', '#c4492f', '#e0b13a'],
  autumnLate: ['#c9a23a', '#b9862e', '#a8692b'],
  winter: ['#e9eef0', '#dfe7ea', '#cdd8dc'],
};

function paintLeaves(obj) {
  const u = obj.userData;
  let set = u.season;
  if (set === 'spring' && u.kind < 0.35) set = 'blossom';
  if (set === 'autumn' && u.kind > 0.6) set = 'autumnLate';
  const cols = SEASON_LEAVES[set] || SEASON_LEAVES.summer;
  // 눈이 오면 겨울이 아니어도 잎이 하얗게 덮인다
  const snowy = u.weather === 'snow' && u.season !== 'winter' ? 0.55 : 0;
  u.leaves.forEach((m, i) => {
    m.color.set(cols[i]);
    if (snowy) m.color.lerp(m.color.clone().set('#f2f5f7'), snowy);
  });
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.sway = state.dayPhase === 'night' ? 0.35 : 1;
  if (state.season || state.weather) {
    if (state.season) u.season = state.season;
    if (state.weather) u.weather = state.weather;
    paintLeaves(obj);
  }
  // 비와 눈 오는 날은 조금 더 흔들린다
  if (state.weather) u.windy = state.weather === 'rain' ? 1.8 : state.weather === 'snow' ? 1.3 : 1;
}

export function tick(obj, dt, t) {
  const c = obj.userData.crown;
  const a = obj.userData.sway * (obj.userData.windy || 1) * 0.035;
  c.rotation.z = Math.sin(t * 1.3 + obj.userData.phase) * a;
  c.rotation.x = Math.cos(t * 1.1 + obj.userData.phase) * a * 0.6;
}
