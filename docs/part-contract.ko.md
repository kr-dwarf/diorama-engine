# 부품 계약 (engine 0.12, 장면 형식 0.7)

[English](part-contract.md)

부품은 파일 하나(`parts/<이름>@<버전>/part.js`)짜리 모듈이다. 엔진과 부품 사이의 약속은 이 문서 하나뿐이다.

## 내보내는 것
| 이름 | 꼭 있어야 함 | 하는 일 |
|---|---|---|
| `meta` | 예 | 이름, 버전, 차지하는 칸, 최대 높이, 삼각형 예산, 받는 값, 듣는 신호 |
| `build(ctx, params)` | 예 | 3D 객체 하나를 만들어 돌려준다 |
| `react(obj, state)` | 아니오 | 들은 신호가 바뀌면 `obj`의 겉모습을 바꾼다 |
| `pose(obj, state)` | 아니오 | 걷는 사람만: 사람이 하는 일에 맞춰 팔다리를 놓는다 (아래 사람 참고) |
| `tick(obj, dt, t)` | 아니오 | 작은 움직임만 (흔들림, 깜빡임). 고정 간격마다 한 번 돈다. `dt`는 1/60초, `t`는 가상 시간(초)이라 어느 화면에서나, 재생에서도 똑같이 보인다 |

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
  listens: ['dayPhase'],        // time, dayPhase, season, weather, traffic 중에서
};
```

### 다니는 부품 (kind: 'mover')
버스, 승용차, 배, 비행기처럼 스스로 다니는 부품은 meta에 이 줄들을 더 쓴다.
```js
  kind: 'mover',                // 없으면 'static' (칸에 박히는 부품)
  speed: 2.2,                   // 칸/초, 0.5~6
  travel: 'road',               // 'road'(기본), 'water', 'air', 'foot'
  draft: 0.12,                  // 물에서만: 배 밑이 물 아래로 잠기는 깊이, 0~0.5 (기본 0.1)
```
- `travel: 'road'`는 길을 따라 달리고, `'water'`는 바다와 직접 놓은 물 위를 다니고(물 위에 놓아야 한다), `'air'`는 엔진이 정한 높이(가장 높은 땅보다 위)로 바닥 위를 난다.
- footprint는 `[폭, 길이]`이고 2×4칸 이하. 앞은 +z, 바닥(바퀴, 배 밑)은 y = 0.
- 다니는 부품도 `tick(obj, dt, t)`를 쓸 수 있다. 도는 프로펠러 같은 작은 움직임만.
- 위치와 방향, 정지와 출발은 엔진이 정한다. 부품은 겉모습(불빛 등)만 바꾼다.
- 길에서 `speed`는 순항 속도다. 엔진이 알아서 그 속도까지 올리고, 꺾을 때 줄이고, 신호에 선다. 제동, 출발, 회전 때 차체를 살짝 기울이므로 바퀴는 y = 0에 두고 차체는 가운데에 둔다.
- 장면 파일에서는 `parts`가 아니라 `movers`에 `{ "id", "part", "at": [x, z], "params", "speed"(선택) }`로 들어간다.
  사람은 `"home"`(자기 집의 id)도 함께 적힌다.

## 사람

걷는 사람은 `travel: 'foot'`, footprint `[1, 1]`인 다니는 부품이다. 키는 0.7칸쯤이고 발이 y = 0에 있으며 +z를 본다.
움직임은 엔진이 맡는다. 갈 곳을 고르고, 빈 땅으로 길을 찾고, 길가에서 차를 기다리고, 버스를 탄다.
부품은 사람 모양을 그리고, 사람이 밖에 있는 동안 매 걸음 불리는 `pose(obj, state)`를 내보낼 수 있다.

- `state.action`: `'walk'`, `'stand'`, `'sit'`, `'wait'`, `'post'`(우체통에 편지 넣기) 중 하나.
- `state.phase`: 0부터 2π까지, 한 걸음이 얼마나 지났는지 (다리와 팔 흔들기용).
- `state.carry`: `null`, `'letter'`, `'bag'` 중 하나.

앉을 때는 엔진이 사람을 자리 높이로 올린다. 엉덩이와 무릎을 굽혀 발이 바닥에 닿게 한다.
검사기는 모든 동작과 드는 것으로 `pose`를 불러 보고, 사람이 칸 안과 `maxHeight` 아래에 있는지 본다.

제자리에 있는 부품은 `meta.does`로 거기서 사람이 할 수 있는 일을 적는다. `'home'`, `'sit'`, `'wait'`, `'shop'`,
`'post'`의 목록이다. 집은 집, 벤치는 앉는 곳, 정류장은 기다리는 곳, 우체통은 편지 넣는 곳으로 적지 않아도
정해져 있고, `shop-basic@1`은 `does: ['shop']`을 적는다. 알려진 부품은 엔진이 사람이 서거나 앉는 자리와 들어가는
곳을 정해 두었다. `does`가 있는 새 부품은 앞쪽 칸에서 들어가는 자리 하나를 얻는다.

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
| `season` | `spring`, `summer`, `autumn`, `winter` |
| `weather` | `clear`, `cloudy`, `rain`, `snow`, `fog` |
| `traffic` | `{ x, z }`. 각각 `green`, `yellow`, `red`. z는 +z 쪽을 보는 등이 보여 줄 색, x는 +x 쪽을 보는 등이 보여 줄 색 |

`traffic`은 부품 기준 방향으로 온다. 부품을 90도나 270도 돌려 놓으면 엔진이 x와 z를 바꿔 준다. 신호(`traffic`)를 듣는 부품이 교차로 모서리 2칸 안에 있으면 그 교차로는 신호등 교차로가 되고, 버스가 신호를 지킨다.

`react`는 바뀐 신호만 담은 `state`를 받는다. 예: `{ dayPhase: 'night' }`. 처음 놓일 때는 듣는 신호를 모두 담아 한 번 부른다.
여러 신호를 함께 따져야 하면(예: 겨울이거나 눈이 오면 지붕에 눈) 받은 값을 `obj.userData`에 적어 두고 함께 본다.
날씨 세기, 빗줄기, 눈송이, 안개, 하늘 어둡기, 바닥 색, 언덕 높이는 엔진이 맡는다. 부품은 자기 겉모습만 바꾼다.
언덕 위에 놓이면 엔진이 부품을 칸 묶음 한가운데의 땅 높이에 앉힌다. 밑바닥이 넓은 부품(집 등)이 비탈 아래쪽에서 뜨면 엔진이 그 밑에 흙 받침을 채운다. 부품은 언덕을 몰라도 된다.
숨겨 둔 모양(예: `visible = false`인 지붕 눈)도 크기와 높이 검사에 들어간다.

## 검사 (모두 통과해야 장면에 올라간다)
1. **정적 검사:** 코드를 실행하지 않고 읽는다. import, require, fetch, XMLHttpRequest, WebSocket, document, window, globalThis, self, 저장소, eval, `Function(`, 타이머, navigator, location, postMessage가 있으면 탈락. 주석은 빼고 본다. 문자열 안의 단어도 걸리니 색 이름 같은 데도 쓰지 않는다.
2. **meta 검사:** 위 형식, 폴더 이름과 이름@버전 일치. 다니는 부품은 speed와 footprint 크기도 본다.
3. **격리 실행 검사:** 값 3가지(기본, 최소, 최대) × 난수 3가지로 9번 만들어 본다. 매번 칸 안, 땅 위, 최대 높이 아래여야 하고, 모든 조각(메시)이 땅이나 다른 조각에 닿아 있어야 하고(떠 있는 조각 없음), 삼각형 예산을 넘지 않아야 한다. 새벽·낮·저녁·밤, 0~24시, 계절 4가지, 날씨 5가지, 신호 9가지(x, z 각각 초록·노랑·빨강)를 보내 `react`가 에러 없이 도는지, `tick`이 10프레임 도는지 본다. 전부 500ms 안에 끝나야 한다.

검사에서 떨어진 부품, 실행 중에 에러를 낸 부품은 회색 상자로 바뀌고 장면은 계속 돈다.

## 검사 돌리기
```
node tools/check-part.mjs parts/house-basic@1/part.js
```
결과는 화면에 찍히고 같은 폴더의 `report.json`에도 남는다.

## 버전과 고정된 부품

공개된 부품은 `parts/frozen.json`에 지문과 함께 적혀 있고, 하나라도 바뀌면 `npm test`가 실패한다.
공개된 부품을 바꾸려면 다음 버전 폴더(`house-basic@2`)로 복사하고 `meta.version`을 올린 뒤, 공개할 때 `node tools/freeze-parts.mjs`를 돌린다. `@1`을 쓰는 장면은 모습이 그대로 남는다.

## 매니페스트

`node tools/freeze-parts.mjs`는 공개된 부품 옆에 `manifest.json`도 쓴다. `meta`에서 읽은 `sha256`, `kind`, `footprint`, `maxHeight`, `travel`, `speed`, `draft`, `budget`, `listens`, `does`, `params`가 들어 있어서, 도구나 AI가 부품을 돌리지 않고도 읽을 수 있다. 검사기는 불러오기 전에 이것을 본다. 파일의 sha256이 다르면 부품 코드가 한 줄도 돌기 전에 실패하고, `meta`가 달라졌으면 `manifest` 검사가 실패한다. `node tools/freeze-parts.mjs --check`는 고정되지 않은 부품과, 없거나 낡은 매니페스트를 찾는다.

장면은 `pins`(부품마다 sha256)를 저장한다. 파일이 고정값과 다른 부품은 `pin` 검사에 실패해 회색 상자가 된다.
