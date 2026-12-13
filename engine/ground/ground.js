// 계절마다 바닥 종류별 기본색. 여름은 팔레트 색 그대로.
import { roadCells } from '../roads/roads.js';
import { roadAxis } from '../core/scene.js';
const KINDS = ['grass', 'path', 'soil', 'water', 'road'];
export const MAX_HEIGHT = 12;
const SEASON_GROUND = {
  spring: { grass: '#98c96c', path: '#d0c3a4', water: '#64a8cb' },
  summer: {},
  autumn: { grass: '#b2a35a', path: '#c8b691', soil: '#86603f', water: '#5893b4' },
  winter: { grass: '#eef2f4', path: '#d8dcdd', soil: '#cdd2d4', water: '#a8c6d6', road: '#b9bdc0' },
};

// 바닥: a×b 격자. 1칸 = 1. 칸 (x, z)의 중심은 월드 좌표 (x+0.5-w/2, 0, z+0.5-d/2).
export function createGround(THREE, g, rng, palette) {
  const w = g.width, d = g.depth;
  const group = new THREE.Group();
  group.name = 'ground';

  // 윗면: 칸마다 풀색을 살짝 다르게
  const geo = new THREE.PlaneGeometry(w, d, w, d).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  // 칸마다 종류를 정한다 (뒤에 적은 영역이 위에 덮인다)
  const kinds = new Array(w * d).fill('grass');
  for (const t of g.tiles || []) {
    const [ax, az, aw, ad] = t.area;
    for (let z = az; z < Math.min(d, az + ad); z++) for (let x = ax; x < Math.min(w, ax + aw); x++) kinds[z * w + x] = t.type;
  }
  // 길은 칸 종류 위에 덮인다
  for (const r of g.roads || []) for (const [x, z] of roadCells({ ...r, axis: roadAxis(r) }, w, d)) kinds[z * w + x] = 'road';
  // 칸마다 색 흔들림(색조, 채도, 밝기)을 한 번 정해 두고, 계절이 바뀌면 기본색만 바꿔 다시 칠한다.
  const jit = new Float32Array(w * d * 3);
  for (let i = 0; i < w * d; i++) {
    const j = kinds[i] === 'grass' ? 0.06 : kinds[i] === 'road' ? 0.012 : 0.03;
    jit[i * 3] = (rng() - 0.5) * 0.015; jit[i * 3 + 1] = (rng() - 0.5) * j; jit[i * 3 + 2] = (rng() - 0.5) * j;
  }
  const seasonBase = {};
  for (const [season, cols] of Object.entries(SEASON_GROUND)) {
    seasonBase[season] = {};
    for (const k of KINDS) seasonBase[season][k] = new THREE.Color(cols[k] || palette.colors[k] || palette.colors.grass);
  }
  const c = new THREE.Color();
  function cellColors(season) {
    const out = new Float32Array(w * d * 3);
    const base = seasonBase[season] || seasonBase.summer;
    for (let i = 0; i < w * d; i++) {
      c.copy(base[kinds[i]]).offsetHSL(jit[i * 3], jit[i * 3 + 1], jit[i * 3 + 2]);
      out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
    }
    return out;
  }
  const colors = new Float32Array(w * d * 6 * 3);
  // PlaneGeometry는 칸을 윗줄부터(z가 작은 쪽부터) 왼쪽→오른쪽 순서로 만든다. 칸 하나 = 삼각형 2개 = 꼭짓점 6개.
  function paint(cells) {
    let k = 0;
    for (let i = 0; i < w * d; i++) for (let v = 0; v < 6; v++) { colors[k++] = cells[i * 3]; colors[k++] = cells[i * 3 + 1]; colors[k++] = cells[i * 3 + 2]; }
  }
  let season = 'summer';
  let shown = cellColors(season), from = shown, to = shown, blend = 1;
  paint(shown);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // 높이: 언덕 목록으로 꼭짓점의 y를 정한다. 가장자리 2칸 안에서는 0으로 가라앉는다.
  let hills = [];
  function heightAt(gx, gz) {
    if (!hills.length) return 0;
    let h = 0;
    for (const hl of hills) {
      const s = Math.hypot(gx - hl.at[0], gz - hl.at[1]) / hl.radius;
      if (s < 1) h += hl.height * 0.5 * (1 + Math.cos(Math.PI * s));
    }
    const e = Math.min(1, Math.max(0, Math.min(gx, gz, w - gx, d - gz) / 2));
    return Math.min(MAX_HEIGHT, Math.max(0, h * e * e * (3 - 2 * e)));
  }
  function applyHeights() {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i) + w / 2, pos.getZ(i) + d / 2));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  setHillsData(g.heights);
  function setHillsData(heights) { hills = heights && Array.isArray(heights.hills) ? heights.hills.map(h => ({ ...h, at: [...h.at] })) : []; applyHeights(); }

  // 격자선은 선(Line)이 아니라 밉맵이 있는 반복 텍스처로 그린다.
  // 멀리서 보면 선이 부드럽게 흐려져서 휴대폰에서 자글자글 깨지지 않는다.
  const gridTex = makeGridTexture(THREE, w, d);
  const top = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, map: gridTex }));
  top.receiveShadow = true;
  top.name = 'ground-top';
  group.add(top);

  // 흙 단면과 받침대: 디오라마처럼 보이게
  // 흙 윗면이 풀 윗면과 거의 같은 높이라 휴대폰에서 서로 겹쳐 깜빡였다(z-fighting).
  // 흙은 윗면을 0.02 아래로 내리고, 깊이도 뒤로 밀어 둔다.
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.98, d), palette.mat('soil', { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
  soil.position.y = -0.51;
  soil.receiveShadow = true;
  group.add(soil);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8), palette.mat('plinth', { roughness: 0.7 }));
  plinth.position.y = -1.1;
  plinth.receiveShadow = true;
  group.add(plinth);

  return {
    group, top, width: w, depth: d, kinds,
    heightAt,
    get hills() { return hills.map(h => ({ ...h, at: [...h.at] })); },
    setHills(list) { setHillsData({ hills: list }); },
    // 칸 묶음(at에서 fw×fd)을 놓을 높이: 네 모서리와 가운데 중 가장 낮은 곳 (부품이 뜨지 않게)
    baseHeight(at, fw, fd) {
      const pts = [[at[0], at[1]], [at[0] + fw, at[1]], [at[0], at[1] + fd], [at[0] + fw, at[1] + fd], [at[0] + fw / 2, at[1] + fd / 2]];
      return Math.min(...pts.map(([x, z]) => heightAt(x, z)));
    },
    topHeight(at, fw, fd) {
      let m = 0;
      for (let x = at[0]; x <= at[0] + fw; x++) for (let z = at[1]; z <= at[1] + fd; z++) m = Math.max(m, heightAt(x, z));
      return m;
    },
    get season() { return season; },
    setSeason(next, instant = false) {
      if (!SEASON_GROUND[next] || next === season) return;
      season = next;
      from = shown; to = cellColors(next); blend = instant ? 1 : 0;
      if (instant) { shown = to; paint(shown); geo.attributes.color.needsUpdate = true; }
    },
    update(dt) {
      if (blend >= 1) return;
      blend = Math.min(1, blend + dt / 1.2);
      const u = blend * blend * (3 - 2 * blend);
      const cur = new Float32Array(from.length);
      for (let i = 0; i < cur.length; i++) cur[i] = from[i] + (to[i] - from[i]) * u;
      shown = blend >= 1 ? to : cur;
      paint(shown);
      geo.attributes.color.needsUpdate = true;
    },
    setGridVisible(v) { top.material.map = v ? gridTex : null; top.material.needsUpdate = true; },
    // 격자 좌표(연속값, 0~w)를 월드 좌표로
    gridToWorld(gx, gz) { return new THREE.Vector3(gx - w / 2, 0, gz - d / 2); },
    worldToGrid(p) { return { gx: p.x + w / 2, gz: p.z + d / 2 }; },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      top.material.dispose();
      gridTex.dispose();
    },
  };
}

// 한 칸짜리 격자 무늬(가장자리만 살짝 어둡게)를 바닥 크기만큼 반복한다.
function makeGridTexture(THREE, w, d) {
  const N = 64, line = 2, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const edge = x < line / 2 || x >= N - line / 2 || y < line / 2 || y >= N - line / 2;
    const v = edge ? 225 : 255;
    const i = (y * N + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w, d);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
