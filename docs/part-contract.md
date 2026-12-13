# 부품 계약 (engine 0.2)

부품은 파일 하나(`parts/<이름>@<버전>/part.js`)짜리 모듈이다. 엔진과 부품 사이의 약속은 이 문서 하나뿐이다.

## 내보내는 것
| 이름 | 꼭 있어야 함 | 하는 일 |
|---|---|---|
| `meta` | 예 | 이름, 버전, 차지하는 칸, 최대 높이, 삼각형 예산, 받는 값, 듣는 신호 |
| `build(ctx, params)` | 예 | 3D 객체 하나를 만들어 돌려준다 |
| `react(obj, state)` | 아니오 | 들은 신호가 바뀌면 `obj`의 겉모습을 바꾼다 |
| `tick(obj, dt, t)` | 아니오 | 매 프레임 작은 움직임만 (흔들림, 깜빡임) |

이 네 가지 말고는 아무것도 내보내지 않는다. `export default`도 쓰지 않는다.

## meta
```js
export const meta = {
  name: 'house-basic',          // 영소문자, 숫자, - 만. 폴더 이름과 같아야 한다
  version: 1,                   // 1 이상의 정수. 폴더 이름과 같아야 한다
  footprint: [2, 2],            // [가로칸, 세로칸], 1~16
  maxHeight: 3,                 // 0~60
  budget: 600,                  // 삼각형 수. 없으면 4000, 4000을 넘을 수 없다
  params: {                     // 숫자 값만. min ≤ default ≤ max
    floors: { type: 'number', min: 1, max: 2, default: 1 },
  },
  listens: ['dayPhase'],        // time, dayPhase, season, weather 중에서
};
```

## ctx (엔진이 주는 도구)
- `ctx.THREE`: Three.js 전체. 부품은 아무것도 import하지 않고 이것만 쓴다.
- `ctx.mat(이름, 옵션)`: 팔레트 재질. 여러 부품이 함께 쓰므로 바꾸지 말고, 바꿔야 하면 `.clone()` 한다.
- `ctx.palette.colors`: 팔레트 색 목록 (`engine/palette/palette.js`).
- `ctx.rng()`: 0~1 난수. 장면 seed와 부품 id에서 나오므로 같은 장면은 늘 같은 모양이 된다. `Math.random()` 대신 이걸 쓴다.
- `ctx.cell`: 1칸의 크기 (지금은 1).

## 좌표
- 부품의 원점은 차지하는 칸들의 한가운데 바닥면이다.
- 가로는 x, 세로는 z, 위는 y. footprint `[w, d]`이면 x는 ±w/2, z는 ±d/2 안에 있어야 한다.
- 문이나 앞면은 +z 쪽을 본다. 돌리기는 엔진이 한다.

## 신호
| 신호 | 값 |
|---|---|
| `time` | 0~24 (분이 바뀔 때마다) |
| `dayPhase` | `dawn`, `day`, `dusk`, `night` |
| `season` | v0.3부터 |
| `weather` | v0.3부터 |

`react`는 바뀐 신호만 담은 `state`를 받는다. 예: `{ dayPhase: 'night' }`.

## 검사 (모두 통과해야 장면에 올라간다)
1. **정적 검사:** 코드를 실행하지 않고 읽는다. import, require, fetch, XMLHttpRequest, WebSocket, document, window, globalThis, self, 저장소, eval, `Function(`, 타이머, navigator, location, postMessage가 있으면 탈락. 주석은 빼고 본다. 문자열 안의 단어도 걸리니 색 이름 같은 데도 쓰지 않는다.
2. **meta 검사:** 위 형식, 폴더 이름과 이름@버전 일치.
3. **격리 실행 검사:** 값 3가지(기본, 최소, 최대) × 난수 3가지로 9번 만들어 본다. 매번 칸 안, 땅 위, 최대 높이 아래여야 하고, 삼각형 예산을 넘지 않아야 한다. 새벽·낮·저녁·밤과 0~24시를 보내 `react`가 에러 없이 도는지, `tick`이 10프레임 도는지 본다. 전부 500ms 안에 끝나야 한다.

검사에서 떨어진 부품, 실행 중에 에러를 낸 부품은 회색 상자로 바뀌고 장면은 계속 돈다.

## 검사 돌리기
```
node tools/check-part.mjs parts/house-basic@1/part.js
```
결과는 화면에 찍히고 같은 폴더의 `report.json`에도 남는다.
