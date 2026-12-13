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
  const bases = {};
  for (const name of ['grass', 'path', 'soil', 'water']) bases[name] = new THREE.Color(palette.colors[name] || palette.colors.grass);
  const c = new THREE.Color();
  const colors = new Float32Array(w * d * 6 * 3);
  let k = 0;
  // PlaneGeometry는 칸을 윗줄부터(z가 작은 쪽부터) 왼쪽→오른쪽 순서로 만든다
  for (let i = 0; i < w * d; i++) {
    const kind = kinds[i];
    const jitter = kind === 'grass' ? 0.06 : 0.03;
    c.copy(bases[kind]).offsetHSL((rng() - 0.5) * 0.015, (rng() - 0.5) * jitter, (rng() - 0.5) * jitter);
    for (let v = 0; v < 6; v++) { colors[k++] = c.r; colors[k++] = c.g; colors[k++] = c.b; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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
