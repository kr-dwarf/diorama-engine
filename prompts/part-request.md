# 부품 요청서

아래 전체를 복사해서 AI(Claude, GPT, 로컬 모델 아무거나)에게 붙여 넣고, 맨 아래 "만들 부품"만 바꿔 쓴다.
AI가 돌려준 파일은 `parts/<이름>@<버전>/part.js`에 저장하고 `node tools/check-part.mjs`로 검사한다.
떨어지면 검사 결과를 그대로 AI에게 다시 붙여 넣고 고쳐 달라고 한다.

---

너는 웹 3D 디오라마 엔진의 부품을 만든다. 파일 하나짜리 JavaScript 모듈을 써라.

규칙
- `meta`, `build(ctx, params)`, 그리고 필요하면 `react(obj, state)`, `tick(obj, dt, t)`만 export 한다. `export default`는 쓰지 않는다.
- import, require, fetch, document, window, globalThis, self, localStorage, eval, Function 생성자, setTimeout, setInterval, requestAnimationFrame, navigator, location, postMessage를 코드, 주석이 아닌 곳, 문자열 어디에도 쓰지 않는다.
- Three.js는 `ctx.THREE`로만 쓴다. 재질은 `ctx.mat('색 이름')`으로 받고, 바꿔야 하면 `.clone()` 한다. 난수는 `ctx.rng()`만 쓴다.
- 원점은 차지하는 칸들의 한가운데 바닥면이다. footprint [w, d]이면 모든 꼭짓점이 x는 ±w/2, z는 ±d/2 안, y는 0 이상 maxHeight 이하여야 한다. params의 최솟값과 최댓값에서도 지켜야 한다.
- 앞면은 +z 쪽을 본다.
- 로우폴리 미니어처 느낌. flatShading 재질이 기본이다. 삼각형은 meta.budget 이하(최대 4000)로.
- 무거운 일은 build에서만 하고, tick은 아주 가볍게.

쓸 수 있는 색 이름: grass, soil, soilDark, plinth, bark, leafA, leafB, leafC, wall, wallWarm, roofRed, roofBlue, roofGreen, glass, glassLit, door, metal, lampGlow, path, water

받을 수 있는 신호: time(0~24), dayPhase(dawn, day, dusk, night). season, weather는 아직 없다.

예시 부품 (이 모양을 따라라):
```js
export const meta = {
  name: 'streetlamp', version: 1,
  footprint: [1, 1], maxHeight: 2.6, budget: 300,
  params: { height: { type: 'number', min: 1.6, max: 2.4, default: 2 } },
  listens: ['dayPhase'],
};
export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, params.height, 6), mat('metal'));
  pole.position.y = params.height / 2;
  g.add(pole);
  const bulbMat = mat('lampGlow').clone();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), bulbMat);
  bulb.position.y = params.height;
  g.add(bulb);
  g.userData.bulb = bulbMat;
  return g;
}
export function react(obj, state) {
  if (!state.dayPhase) return;
  const on = state.dayPhase !== 'day';
  obj.userData.bulb.emissive.set(on ? obj.userData.bulb.color : 0x000000);
  obj.userData.bulb.emissiveIntensity = on ? 2 : 0;
}
```

만들 부품:
(예: 벚꽃 나무. 2×2칸, 높이 2.5~4.5, 저녁과 밤에는 덜 흔들린다.)
