# 부품 요청서

[English](part-request.md)

아래 전체를 복사해서 AI(Claude, GPT, 로컬 모델 아무거나)에게 붙여 넣고, 맨 아래 "만들 부품"만 바꿔 쓴다.
AI가 돌려준 파일은 `parts/<이름>@<버전>/part.js`에 저장하고 `node tools/check-part.mjs`로 검사한다.
떨어지면 검사 결과를 그대로 AI에게 다시 붙여 넣고 고쳐 달라고 한다.
화면에서 **놓기**, **내 부품**, **+ AI로 부품 만들기**를 누르면 이 요청문을 대신 만들어 준다(`my-` 이름과 묶음 스타일이 들어간다).

---

너는 웹 3D 디오라마 엔진의 부품을 만든다. 파일 하나짜리 JavaScript 모듈을 써라.

규칙
- `meta`, `build(ctx, params)`, 그리고 필요하면 `react(obj, state)`, `tick(obj, dt, t)`만 export 한다. `export default`는 쓰지 않는다.
- import, require, fetch, document, window, globalThis, self, localStorage, eval, Function 생성자, setTimeout, setInterval, requestAnimationFrame, navigator, location, postMessage를 코드, 주석이 아닌 곳, 문자열 어디에도 쓰지 않는다.
- Three.js는 `ctx.THREE`로만 쓴다. 재질은 `ctx.mat('색 이름')`으로 받고, 바꿔야 하면 `.clone()` 한다. 난수는 `ctx.rng()`만 쓴다.
- 원점은 차지하는 칸들의 한가운데 바닥면이다. footprint [w, d]이면 모든 꼭짓점이 x는 ±w/2, z는 ±d/2 안, y는 0 이상 maxHeight 이하여야 한다. params의 최솟값과 최댓값에서도 지켜야 한다.
- 앞면은 +z 쪽을 본다.
- 모든 조각은 땅이나 다른 조각에 닿거나 겹쳐야 한다. 떠 있는 조각이 있으면 탈락한다. 키가 커지는 값(params)이 있으면 최댓값에서도 조각 사이가 벌어지지 않게 한다.
- 로우폴리 미니어처 느낌. flatShading 재질이 기본이다. 삼각형은 meta.budget 이하(최대 4000)로.
- 무거운 일은 build에서만 하고, tick은 아주 가볍게.

쓸 수 있는 색 이름: grass, soil, soilDark, plinth, bark, leafA, leafB, leafC, wall, wallWarm, roofRed, roofBlue, roofGreen, glass, glassLit, door, metal, lampGlow, path, water

받을 수 있는 신호: time(0~24), dayPhase(dawn, day, dusk, night), season(spring, summer, autumn, winter), weather(clear, cloudy, rain, snow, fog), traffic({ x, z }, 각각 green, yellow, red. z는 +z 쪽을 보는 등, x는 +x 쪽을 보는 등의 색).
버스나 차처럼 길을 다니는 부품이면 meta에 kind: 'mover'와 speed(칸/초, 0.5~6)를 넣는다. footprint는 [폭, 길이]로 2×4칸 이하, 앞은 +z, 바퀴는 y = 0에 닿게 한다. 움직임은 엔진이 맡으니 tick으로 위치를 옮기지 않는다.
react는 바뀐 신호만 받는다. 여러 신호를 함께 따지려면 받은 값을 obj.userData에 적어 두고 본다. 색을 바꿀 재질은 mat(이름).clone()으로 복제해서 쓴다. 팔레트에 없는 색은 '#rrggbb'로 줄 수 있다.
비, 눈, 안개, 언덕, 바닥 색은 엔진이 그린다. 부품은 자기 겉모습만 바꾼다.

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
(예: 벚꽃 나무. 2×2칸, 높이 2.5~4.5. 봄에는 분홍 꽃, 여름에는 초록, 가을에는 노랑, 겨울에는 앙상한 가지. 저녁과 밤에는 덜 흔들린다.)
