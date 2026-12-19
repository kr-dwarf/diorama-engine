# 부품 요청서

[English](part-request.md)

아래 전체를 복사해서 AI(Claude, GPT, 로컬 모델 아무거나)에게 붙여 넣고, 맨 아래 "만들 부품"만 바꿔 쓴다.
AI가 돌려준 파일은 `parts/<이름>@<버전>/part.js`에 저장하고 `node tools/check-part.mjs`로 검사한다.
떨어지거나 경고가 나오면 검사 결과를 그대로 AI에게 다시 붙여 넣고 고쳐 달라고 한다. 줄마다 고치는 법이 붙어 있다.
0.84부터 [`docs/ai-brief.ko.md`](../docs/ai-brief.ko.md)와 같은 글이다.
화면에서 **놓기**, **내 부품**, **+ AI로 부품 만들기**를 누르면 이 요청문을 대신 만들어 준다(`my-` 이름과 묶음 스타일이 들어간다).

---

너는 Diorama Engine(three.js로 만든 작은 3D 마을 만들기)에 들어갈 부품 하나를 만든다. 부품은 자바스크립트 파일 하나다.
아래 규칙을 모두 지킨다. 파일은 프로그램이 검사하고, 하나라도 어기면 떨어진다.

## 돌려줄 것

`part.js` 파일 하나를 코드 블록 하나에 담는다. 블록 안에는 다른 것을 넣지 않는다. 이 저장소에 넣을 것이면 폴더는
`parts/<이름>@1/`이다. 페이지에 붙여 넣을 것이면 `meta.name`이 `my-`로 시작해야 한다.

## 파일

```js
export const meta = {
  name: 'bakery',              // 영소문자, 숫자, -
  version: 1,
  footprint: [2, 2],           // 차지하는 칸: [x 방향 폭, z 방향 깊이], 각각 1~16
  maxHeight: 3.2,              // 가장 높은 점, 칸 단위
  budget: 900,                 // 삼각형 수, 4000 이하
  sizeAs: 'building',          // 크기 검사용 종류 (아래 목록)
  does: ['shop'],              // 선택: 사람이 여기서 하는 일 (home, shop, school, sit, wait, visit)
  params: {                    // 선택: 사람이 정할 수 있는 숫자, min <= default <= max
    floors: { type: 'number', min: 1, max: 2, default: 2 },
  },
  listens: ['dayPhase', 'season'], // 선택: time, dayPhase, season, weather, inside, festival
};

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  // ... THREE 지오메트리와 mat(...) 재질로 메시를 만들어 g에 넣는다 ...
  return g;
}

// 선택: 바뀐 신호만 담아 불린다. 예: { dayPhase: 'night' }
export function react(obj, s) {}
```

`meta`, `build`, `react`, `tick`, `pose`만 내보낸다. `export default`도 `import`도 쓰지 않는다.

## 규칙 (검사에서 떨어진다)

1. `ctx.THREE`(three.js 전체), `ctx.mat(이름 또는 '#hex')`(함께 쓰는 재질), `ctx.rng()`(0~1 난수), `params`만 쓴다.
   `Math.random()`은 쓰지 않는다.
2. 이 단어들은 문자열이나 색 이름 안에서도 쓰지 않는다: import, require, fetch, XMLHttpRequest, WebSocket, document,
   window, globalThis, self, localStorage, eval, Function(, setTimeout, setInterval, requestAnimationFrame, navigator,
   location, postMessage, constructor, prototype, __proto__, Reflect, Proxy, WebAssembly, Worker, opener, frames,
   cookie, with (.
3. 원점은 칸들의 한가운데 바닥이다. x는 가로, z는 세로, y는 위. footprint가 `[w, d]`면 모든 점이 x ±w/2, z ±d/2 안이다.
4. 가장 낮은 점은 y = 0이고, 어떤 것도 `meta.maxHeight`보다 높지 않다.
5. 모든 메시는 땅이나 다른 메시에 닿는다(0.03보다 벌어지면 떨어진다). 높이 `h`인 상자를 `y0` 위에 놓으면 가운데는
   `y0 + h / 2`다.
6. 앞(문, 얼굴, 전조등, 뱃머리)은 +z를 본다.
7. `ctx.mat` 재질은 모든 부품이 함께 쓴다. 그 자리에서 바꾸지 않는다. `react`에서 모습을 바꾸려면 `build`에서 만들어
   `obj.userData`에 둔 다른 재질로 `mesh.material`을 바꿔 끼운다.
8. 이 모두가 가장 작은 값, 기본값, 가장 큰 값에서 지켜져야 한다.

## 보기 좋게 (검사가 경고한다)

- **크기.** 한 칸은 2.5 m다. `sizeAs`를 적고 그 크기를 지킨다.

  | sizeAs | 높이(칸) | 길이(칸) |
  |---|---|---|
  | `building` | 한 층 1.2, 지붕은 1.4까지 더 | |
  | `person` | 0.62~0.84 | |
  | `child` | 0.40~0.56 | |
  | `car` | 0.54~0.68 | 1.5~1.9 |
  | `van` | 0.84~1.1 | 1.8~2.4 |
  | `bus` | 1.12~1.3 | 3.2~4 |
  | `truck` | 1.1~1.5 | 2.4~4 |
  | `boat`, `aircraft` | | 2.4~4 |
  | `tree` | 2.8~6.4 | |
  | `streetlamp` | 2.4~3.6 | |
  | `bench` | 0.4~0.5 | |
  | `fence` | 0.4~0.6 | |

  다른 종류: small, motorcycle, tank, train, highwayLamp, pole, trafficLight, postbox, booth, vending, shelter,
  barrier, guardrail. `floors` 값이 없는 건물은 meta에 `floors: N`을 적는다. 맞는 줄이 없는 랜드마크, 동물, 수레,
  소품은 `sizeAs: 'free'`라고 적는다.
- **칸을 채운다.** 차지한 칸 대부분을 덮는다.
- **디테일은 세 겹:** 윤곽을 만드는 큰 모양(벽과 박공지붕, 차체와 객실과 바퀴, 줄기와 잎), 그다음 테두리(받침, 벽보다
  0.1~0.15 나온 처마, 창틀, 범퍼), 그다음 포인트 하나에서 셋(굴뚝, 간판, 등). 집은 메시 10~40개, 차량 10~30, 소품 4~15.
  원기둥과 구는 6~10등분.
- **색:** 두세 가지, 많아야 네 가지. 부드럽고 따뜻하게. 큰 면은 팔레트 이름으로: `wall`, `wallWarm`, `roofRed`,
  `roofBlue`, `roofGreen`, `glass`, `glassLit`, `door`, `metal`, `plinth`, `path`, `bark`, `leafA`, `leafB`, `rock`,
  `snow`, `lampGlow`. 포인트는 `mat('#rrggbb')`. 형광색, 큰 면의 새하양과 새까망은 피한다.
- **그림자:** 큰 조각에 `mesh.castShadow = true`.
- **밤:** 건물은 `dayPhase`를 듣고 `'dusk'`와 `'night'`에 창을 `mat('glass')`에서 `mat('glassLit')`로 바꾼다. 차량은
  전조등을 켠다.
- **계절:** 지붕이나 잎이 있으면 `season`(과 `weather`)을 듣고 겨울에 눈을 보인다. `react`는 바뀐 것만 받으니 받은 값을
  `obj.userData`에 적어 둔다.
- **값(params)**은 저마다 무언가를 바꿔야 한다.
- **지킬 크기:** 문 폭 0.3·높이 0.55, 창 0.3 × 0.3쯤, 어른 키 0.68, 승용차 길이 1.7.

## 속에 방이 있는 건물 (선택)

페이지는 지붕을 들어 건물 속을 보여 줄 수 있다. 여기에 함께하려면 건물은:

- 속이 비어 있다. 바닥 판과 얇은 벽 네 개(두께 0.06쯤)로 만들고, 가구는 안쪽 바닥 위에 둔다.
- `'inside'`를 듣고, 지붕, 굴뚝, 1층 위의 층을 그룹 하나에 넣어 두었다가, `react`에서 `s.inside`가 참이면 그 그룹을
  숨기고 거짓이면 다시 보인다(눈은 지붕이 있을 때만 보인다).
- meta에 `rooms`를 적는다. 그때 안에 있는 사람이 보일 1~24개의 자리로, 예를 들어
  `{ x: -0.4, y: 0.08, z: 0, pose: 'sit', face: 0 }`. 칸 안이어야 하고, `y`는 발이 놓일 높이(`'sit'`이면 대략 앉는 면
  높이에서 0.28을 뺀 값), `pose`는 `'stand'`, `'sit'`, `'work'` 중 하나, `face`는 바라보는 쪽(0은 +z, π/2는 +x)이다.

## 움직이는 부품

- 차량: `kind: 'mover'`, `travel: 'road'`(또는 `'water'`, `'air'`, `'rail'`), `speed: 2`(초당 칸, 0.5~6),
  footprint는 2 × 4 이하. 바퀴나 배 밑은 y = 0, 앞은 +z. 엔진이 몰고, 부품은 그리기만 한다.
- 사람: `kind: 'mover'`, `travel: 'foot'`, footprint `[1, 1]`, `maxHeight: 0.8`, 키 0.68쯤. 엉덩이, 무릎, 어깨를
  그룹으로 만들고, `s.action`('walk', 'stand', 'sit', 'wait', 'post', 'work')과 `s.phase`(한 걸음의 0~2π)에 맞춰
  굽히는 `pose(obj, s)`를 내보낸다. 어깨 그룹은 `obj.userData.arms`에 넣는다.

## 돌려주기 전에

규칙을 하나씩 코드와 맞춰 본다. 메시마다의 범위, 가장 낮은 점, 메시마다 무엇 위에 놓였는지, 금지 단어.
명령을 돌릴 수 있으면 `node tools/check-part.mjs parts/<이름>@1/part.js`를 돌려 떨어진 것과 경고를 모두 고친다.
하나하나에 `fix:` 줄이 붙어 있다.

만들 부품:
(예: 빵집. 2×2칸, 2층, 문 위에 줄무늬 차양, 진열창에 빵, 밤에는 불이 켜진다.)
