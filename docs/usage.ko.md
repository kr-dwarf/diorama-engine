# 디오라마 엔진 사용법

[English](usage.md)

## 1. 띄우기

정적 파일뿐이다. 프로젝트 폴더에서:

```
python3 -m http.server 8765      # 또는: npm start
```

http://localhost:8765/ 를 연다. `index.html`을 디스크에서 바로(`file://`) 열면 브라우저가 모듈 불러오기를 막아서 안 된다.

주소 옵션 (함께 쓸 수 있다, 예: `?scene=small-town&season=winter&t=19`):

| 옵션 | 하는 일 |
|---|---|
| `?scene=demo`, `?scene=small-town`, `?scene=island`, `?scene=harbor` | 예제 장면 열기 |
| `?details=0` | 자동 디테일을 끈 채로 시작 |
| `?fresh` | 이 브라우저에 저장된 장면을 무시하고 처음 동네 열기 |
| `?t=18` | 시계를 18시에 맞추고 멈춰 둠 |
| `?season=winter` | spring, summer, autumn, winter |
| `?weather=snow` | clear, cloudy, rain, snow, fog |
| `?lang=ko` | 한국어 화면 (`?lang=en`은 영어) |

장면은 바뀔 때마다 브라우저에 저장된다.

## 2. 조작판

- **시계:** 재생과 멈춤, 또는 슬라이더 끌기. 옆 표시가 새벽, 낮, 저녁, 밤을 보여 준다.
- **계절과 날씨** 칩. 날씨 세기는 아래쪽 슬라이더.
- **둘러보기:** 끌어서 돌리고, 두 손가락이나 휠로 확대.
- **놓기:** 부품을 고르고 ↻로 돌린 뒤 바닥을 누른다. 버스와 승용차는 가까운 길에, 배는 누른 물 위에 올라가고, 비행기는 누른 곳 위에서 날기 시작한다.
- **지우기:** 한 번에 하나만: 부품 하나, 버스·승용차·배·비행기·사람 하나, 길 (한 칸, 또는 교차로 사이 한 구간). 마우스를 올리면 지워질 곳이 빨갛게 보인다.
- **언덕:** 누를 때마다 바닥이 1씩 올라간다(내리기도 된다). **평평하게**는 언덕을 모두 없앤다.
- **길:** 시작점과 끝점을 누른다. 가로나 세로로, 폭 1~3칸.
- **지형:** 봉우리 수(1~8), 높이(0.5~12), 퍼짐(2~40)을 정하고 바닥을 누를 때마다 그 숫자대로 산이 하나씩 더 생긴다(16개까지).
  **산 지우기**는 누른 산을 지우고, **산 모두 지우기**는 다 없앤다. 바다 쪽(없음, 한쪽 끝, 사방이면 섬)과 바다 폭은 바꾸면 바로 보인다.
- **물:** 누를 때마다 물이 놓인다(1×1, 2×2, 3×3칸). 연못이나 강을 만든다. **물 지우기**로 다시 땅이 된다. 부품과 길 자리는 비켜 간다.
  물에 잠긴 부품, 길, 버스와 근처에 물이 없어진 배는 빠지고, 몇 개가 빠졌는지 알려 준다.
- **바닥 만들기:** 적은 크기(한 변 4~200칸)의 빈 바닥.
- **사람 (놓기):** 피부, 머리색, 머리 모양, 윗옷, 아랫옷, 모자를 고르거나 **아무렇게나**를 누른다. **이 모습 저장**은 이 브라우저에 모습을 12개까지 담아 두고, **저장한 모습**에서 골라 다시 놓을 수 있다. 빈 땅을 누르면 사람이 놓인다. 사람은 가장 가까운 집을 자기 집으로 삼고 스스로 하루를 보낸다.
- **예제:** 처음 동네, 작은 마을, 섬마을, 항구 거리 열기.
- **디테일:** 자동 디테일(웅덩이, 눈 더미, 부두, 꽃밭, 빨랫줄)을 켜고 끈다. 겉모습만 바뀐다.
- **장면 파일 (JSON):** 지금 장면 복사, 또는 붙여 넣어 열기.
- **부품 검사 결과:** 쓰고 있는 부품마다 검사기가 본 것.

휴대폰에서는 조작판이 접혀 있고, 손잡이를 누르면 펴진다.

## 3. 장면 파일

장면은 JSON 객체 하나다. 모든 항목은 빼도 되고, 빠진 것은 기본값이 된다.

```json
{
  "engine": "0.8",
  "seed": 7,
  "ground": {
    "width": 28, "depth": 24,
    "terrain": {
      "seed": 3,
      "mountains": [{ "at": [9, 8], "peaks": 2, "height": 6, "spread": 5, "seed": 3 }],
      "sea": { "side": "east", "size": 4 },
      "water": [[3, 20], [4, 20]]
    },
    "heights": { "hills": [{ "at": [8.5, 17], "radius": 3, "height": 1.4 }] },
    "tiles": [{ "area": [25, 0, 3, 3], "type": "water" }],
    "roads": [{ "from": [4, 12], "to": [24, 12], "width": 2 }]
  },
  "systems": {
    "clock": { "start": "07:30", "speed": 1200 },
    "season": { "current": "spring" },
    "weather": { "type": "clear", "intensity": 0.6 },
    "traffic": { "green": 8 }
  },
  "parts": [
    { "id": "house-1", "part": "house-basic@1", "at": [5, 9], "rotate": 0, "params": { "floors": 1, "roof": 0 } }
  ],
  "movers": [
    { "id": "bus-1", "part": "bus-basic@1", "at": [8, 4], "params": { "color": 0 } }
  ],
  "pins": { "house-basic@1": "<part.js의 sha256>", "bus-basic@1": "<part.js의 sha256>" }
}
```

| 항목 | 뜻 |
|---|---|
| `engine` | 장면 형식 버전. 0.2부터 0.8까지 모두 열린다 |
| `seed` | 모든 무작위를 정한다. 같은 파일은 늘 같은 모습 |
| `ground.width`, `ground.depth` | 격자 크기(칸), 4~200 |
| `ground.heights` | `"flat"` 또는 `{ "hills": [{ "at": [x, z], "radius", "height" }] }`. 언덕 64개, 높이 12까지. 가장자리 2칸은 평평 |
| `ground.terrain` | 산, 바다, 직접 놓은 물 (아래 참고). 빼면 평평한 땅 |
| `ground.tiles` | `{ "area": [x, z, 가로, 세로], "type" }`, type은 grass, path, soil, water, sand. 뒤에 적은 것이 위에 덮인다 |
| `ground.roads` | `{ "from": [x, z], "to": [x, z], "width" }`, 폭 1~3, 가로나 세로만. 좌표는 중심선, 길 64개까지 |
| `systems.clock` | `start`는 "HH:MM", `speed`는 실제 1초에 흐르는 게임 초 (1200이면 하루가 72초) |
| `systems.season.current` | spring, summer, autumn, winter |
| `systems.weather` | `type` (clear, cloudy, rain, snow, fog)과 `intensity` 0~1 |
| `systems.traffic.green` | 한 방향 초록 시간(초), 3~60. 노랑 2초와 모두 빨강 2초는 고정 |
| `parts[]` | `id`, `part` (이름@버전), `at` (왼쪽 아래 모서리 칸), `rotate` (0, 90, 180, 270), `params` |
| `movers[]` | `id`, `part`, `at`, `params`, `speed`(선택). 버스는 `at`에서 가장 가까운 차로로 붙고, 배는 `at`(또는 바로 옆 물)에서, 비행기는 `at` 위에서 시작한다. 사람은 `at`에서 가장 가까운 빈 땅에서 시작하고 `home`(집 id)을 지닌다 |
| `custom` | `{ "my-이름@1": "<part.js 코드>" }`, 화면에서 만든 부품. 16개까지, 하나에 60,000자까지. 저장할 때 적힌다. 파일이나 링크로 연 장면에 딸려 온 코드는 **실행하기**를 고른 뒤에만 돈다 |
| `pins` | `{ "이름@버전": sha256 }`, 저장할 때 적힌다. 파일이 고정값과 달라진 부품은 회색 상자가 되고(탈것은 빠진다), 그래서 부품이 바뀌어도 내 장면이 몰래 바뀌지 않는다 |

칸 (x, z)는 0부터 센 x번째 열, z번째 줄의 칸이다. `[5, 9]`에 놓인 2×2 부품은 5~6열, 9~10줄을 차지한다.

길은 칸을 꽉 채운다. 폭 2 길의 중심선은 칸 경계(12처럼), 폭 3 길은 칸 가운데(14.5처럼)에 있다. 엔진이 어긋난 길은 맞추고 겹친 길은 합친다.

부품은 서로나 길과 겹칠 수 없다. 겹친 부품이 있는 장면은 그 부품을 빼고 몇 개를 뺐는지 알려 준다.

### 지형

`ground.terrain`은 숫자 몇 개로 땅을 만든다. 숫자가 같으면 언제나 같은 땅이 나온다.

| 필드 | 뜻 |
|---|---|
| `seed` | 바다 물가 모양을 정한다 |
| `mountains[]` | 산 16개까지. 산마다 `at` (가운데 `[x, z]`), `peaks`, `height`, `spread`, 자기 `seed`가 있다 |
| `mountains[].peaks` | 큰 봉우리 수, 1~8. 봉우리마다 둘레에 낮은 어깨 봉우리가 붙는다 |
| `mountains[].height` | 가장 높은 봉우리 높이, 0.5~12칸. 5.5부터 바위, 8.5부터 눈 |
| `mountains[].spread` | 산이 퍼지는 넓이, 2~40칸 |
| `sea.side` | none, north (z = 0 쪽 끝), south, east, west, around (섬) |
| `sea.size` | 끝에서 바다가 몇 칸인지. 물가는 구불구불하고 모래사장과 물 아래 바닥이 생긴다 |
| `water` | 직접 놓은 물 칸 `[x, z]`, 4000칸까지. 연못이나 강. 둘레에 모래사장은 없다 |

손으로 올린 언덕은 따로 남아 그 위에 얹힌다. 부품, 길, 언덕은 물에 둘 수 없다
(`code: "onWater"`). 바다를 만들면 잠긴 부품과 길, 길을 잃은 버스가 빠진다.

## 4. 예제 장면

`scenes/small-town.scene.json`은 28×24 바닥에 모든 기능을 보여 준다.

- 순환 도로와 큰길, 가로지르는 길 (모두 폭 2칸)
- 가운데 신호등 교차로 하나와 그 모서리의 신호등 네 개
- 큰길을 보는 집 여덟 채, 구역 안과 도로 바깥의 나무, 가로등
- 한 구역 나무 밑의 작은 언덕과 구석의 연못
- 네 가지 색 버스 네 대와 여러 색 승용차 여섯 대
- 봄 아침. 눈 오는 저녁은 `?scene=small-town&season=winter&t=19`.

`scenes/island.scene.json`은 40×32 섬이다. 북서쪽에 눈 덮인 봉우리 셋, 사방 모래사장, 남동쪽 순환 길에 집 열한 채, 연못, 버스 두 대, 바다의 배 세 척, 비행기 한 대가 있다. 땅은 `ground.terrain`만으로 만들었다.
저녁은 `?scene=island&t=19`.

`scenes/harbor.scene.json`은 36×28 항구 거리다. 남쪽 바다를 따라 큰길이 있고, 양쪽에 굴뚝 있는 집, 버스 정류장 두 곳, 벤치, 우체통, 가게, 사람 열두 명, 버스 한 대, 트럭 두 대, 승용차 두 대, 배 두 척, 비행기 한 대가 있다. 자동 디테일을 켜면 부두, 꽃밭, 집 사이 빨랫줄이 생긴다. 굴뚝 연기와 눈 더미는 `?scene=harbor&season=winter&t=18`, 사람들이 집을 나서는 모습은 `?scene=harbor&t=9`.

`scenes/joseon-village.scene.json`은 32×24 조선 마을의 가을 저녁이다. 돌담 안에 장독대를 둔 기와집 두 채, 초가집 네 채, 언덕의 소나무, 개울이 있다. 지붕에 쌓인 눈과 굴뚝 연기는 `?scene=joseon-village&season=winter&t=7`.

`scenes/city-1980s.scene.json`은 32×24 1980년대 도시 거리의 겨울 저녁이다. 큰길과 옆길을 따라 빨간 벽돌 연립주택이 서 있고, 구멍가게 두 곳, 공중전화, 가로등 달린 전봇대, 집 뒤 연탄, 옛날 승용차, 버스, 트럭, 사람들이 있다. 가게 셔터가 내려간 새벽은 `?scene=city-1980s&t=6`, 여름 오후는 `?scene=city-1980s&season=summer&t=14`.

조작판의 예제 목록에서 열거나, 내 장면의 출발점으로 복사해 쓴다.

## 5. 부품 추가하기

1. 손으로, 또는 [`prompts/part-request.ko.md`](../prompts/part-request.ko.md)로 AI에게 부품을 만든다.
2. `parts/<이름>@<버전>/part.js`로 저장한다 (예: `parts/bench@1/part.js`).
3. 검사: `node tools/check-part.mjs parts/bench@1/part.js`.
4. 장면에 넣는다: `{ "id": "bench-1", "part": "bench@1", "at": [10, 6], "rotate": 90 }`. 다니는 부품이면 `movers`에 넣는다. 화면이 부품을 불러와 다시 검사하고 놓는다.

이렇게 추가한 부품은 묶음(아래)에 적으면 놓기 도구에 나온다.

### 화면에서 부품 만들기

**놓기**, **내 부품** 묶음, **+ AI로 부품 만들기** 순서로 누른다.

1. 원하는 부품을 적고 맞출 **분위기**를 고른다(그 묶음의 스타일 설명이 요청문에 들어간다).
2. **AI 요청문 복사**가 요청문을 복사한다. 아무 AI에게나 준다. 화면이 클립보드를 못 쓰면 요청문이 코드 칸에 들어가니 직접 복사한다.
3. 받은 답을 코드 칸에 붙여 넣는다. **검사**는 `tools/check-part.mjs`와 같은 검사를 하고, **내 부품에 넣기**는 보관한다.

이런 부품은 이름이 `my-<이름>`이어야 한다(`meta.name: 'my-pavilion'`, `my-pavilion@1`로 쓴다). 이 브라우저에 16개까지 남고, 그 부품을 쓰는 모든 장면의 `custom`에 함께 저장된다. 고치려면 다음 버전으로 넣는다. **이 부품 지우기**는 장면에서 더 쓰지 않을 때 지운다.

파일이나 링크로 연 장면에 내가 넣지 않은 코드가 딸려 오면 화면은 그 코드를 돌리지 않는다. 그 부품은 회색 상자로 남고 막대가 먼저 묻는다. **코드 보기**는 코드 칸에 보여 주고, **실행하기**는 돌리고 내 부품에 넣고, **나중에**는 상자로 둔다. 장면을 준 사람을 믿을 때만 실행한다. 검사는 실수와 뻔한 오용을 잡지만 격리된 실행 환경은 아니다.

화면은 이 코드를 `data:` 주소로 돌린다. 엄격한 콘텐츠 보안 정책(CSP)으로 띄운 페이지는 이를 막을 수 있고, 그러면 검사 결과가 그렇게 알려 준다.

### 묶음

`packs/index.json`에 묶음 순서가 있고, `packs/<이름>/pack.json`은 이렇게 생겼다:

```json
{
  "format": "diorama-pack", "version": 1, "name": "joseon",
  "title": { "en": "Joseon village", "ko": "조선 마을" },
  "about": { "en": "…", "ko": "…" },
  "style": "Joseon-era Korean village: …",
  "parts": [{ "ref": "hanok@1", "names": { "en": "Tiled house", "ko": "기와집" } }]
}
```

`style`은 그 묶음에서 만드는 AI 요청문에 들어간다. 한 부품이 여러 묶음에 들어가도 된다. 묶음은 부품 목록일 뿐이고 부품은 `parts/`에 그대로 있다.

전체 규칙은 [`part-contract.ko.md`](part-contract.ko.md)에 있다.

## 6. 내 페이지에서 엔진 쓰기

```js
import { createEngine } from './engine/core/engine.js';

const engine = createEngine(document.querySelector('canvas'));
await engine.loadScene(await (await fetch('scenes/small-town.scene.json')).json());
engine.setSeason('winter');
engine.setWeather('snow');
engine.clock.set(19);            // 19시
engine.clock.play(true);
```

페이지에는 `index.html`과 같은 import map(`three`, `three/addons/`가 `vendor/`를 가리킴)이 있어야 한다.
그 밖의 기능: `place(ref, cell, params, rotate)` (`cell = { gx, gz }`), `addRoad(a, b, width)`, `removeAt(화면x, 화면y, mode)`, `shapeHill(cell, dir)`, `addMountain(cell, { peaks, height, spread })`, `removeMountainAt(cell)`, `clearMountains()`, `setSea({ side, size })`, `paintWater(cell, on, brush)`, `setTerrain(spec)` (null이면 평평한 땅, 모두 빠진 수를 돌려준다), `moversState()`(버스, 승용차, 배, 비행기가 지금 어디 있는지), `serialize()`, `onChange(fn)`, `bus.on(signal, fn)`, `step(n)`, `replayLog()`, `replay(log, { toStep })`, `setDetails(on)`, `detailsState()`(디테일 종류마다 몇 개이고 보이는지), `detailsPlan()`(어디에 놓이는지), `peopleCount`, `peopleState()`(사람마다 어디서 무엇을 하고 무엇을 들었는지), `busState()`(버스마다 승객과 정류장), `placesState()`(사람이 갈 수 있는 곳과 쓰는 사람 수), `walkable(x, z)`(0 막힘, 1 빈 땅, 2 횡단보도, 6 차도). 실패하면 `{ ok: false, code, reason }`을 돌려준다. `code`는 바뀌지 않는 이름이고 `reason`은 영어 문장이다.

## 재생

엔진은 화면 프레임 수와 상관없이 고정 간격(가상 1초에 60걸음)으로 돌고, 시스템마다 장면의 `seed`에서 만든 따로 된 난수(날씨, 탈것마다 하나, 탈것 공용)를 쓴다.
엔진을 거친 편집은 모두 몇 번째 걸음에 일어났는지와 함께 기록된다. 조작판의 **재생 기록 복사**로 기록을 복사하고, 같은 칸에 붙여 넣고 **붙여 넣은 장면·재생 열기**를 누르면 편집을 하나씩 다시 해서 같은 세계를 만든다.

```js
const log = engine.replayLog();          // { format: 'diorama-replay', version: 1, base, steps, events }
await other.replay(log);                 // 같은 세계, 같은 자리의 같은 버스
await other.replay(log, { toStep: 600 }); // 가상 10초에서 멈춤
engine.step(60);                         // 지금 가상 1초를 바로 돌림 (시험, 영상)
```

`replay`는 `{ ok, applied, failed, ignored, steps }`를 돌려준다. 모르는 편집이나, 걸음이 0부터 36000(가상 10분) 사이의 정수가 아닌 편집은 `ignored`로 센다.
기록은 편집 20000개까지 남고, 넘으면 `full: true`가 되고 더 늘지 않는다.

## 영상과 공유

조작판의 **영상과 공유**를 연다. 준비된 대본(한 바퀴 둘러보기, 탈것 따라가기, 낮에서 밤까지, 만드는 과정 타임랩스)을 고르거나 칸에 직접 쓰고, WebM이나 GIF를 고른 뒤 **녹화**를 누른다. 페이지가 먼저 대본을 검사해서 무엇을 만들지, 무엇을 고쳐야 하는지 알려 준다. 녹화하는 동안 엔진은 정해진 간격으로 한 장씩 세상을 직접 돌려서, 느린 컴퓨터에서도 빠른 컴퓨터와 같은 영상이 나온다. 끝나면 장면은 원래대로 돌아간다. **지금 화면 넣기**는 지금 카메라를 대본에 새 장면으로 넣는다. **AI 요청 복사**는 `prompts/video-script.md`에 이 장면의 크기와 움직이는 것, 사람의 이름표를 붙여 복사한다.

대본 예시와 규칙은 영어 사용법([usage.md](usage.md#video-and-sharing))과 같다. 위치는 칸 단위(x는 가로, z는 세로, y는 높이)이고, 카메라는 `orbit`(빙 돌기), `top`(위에서), `fly`(날아가기), `fixed`(고정), `follow`(이름표로 따라가기)가 있다. `source: "replay"`는 장면을 연 뒤의 편집을 타임랩스로 만든다. 크기는 480x270부터 1920x1080까지, 세로와 정사각형도 있고, 초당 12~60장, 길이는 120초까지(GIF는 30초, 가로 800픽셀, 초당 15장까지).

WebM은 브라우저의 영상 인코더(VP9, 안 되면 VP8)로 만든다. 인코더가 없는 브라우저는 MediaRecorder로 실제 시간대로 녹화한다. 영상과 GIF는 저장하기 전까지 브라우저 안에만 있다.

**공유 링크 복사**는 장면과 카메라 위치를 링크의 `#` 뒤에 담는다. 이 부분은 서버로 가지 않는다. 링크를 열면 그 장면이 그 시점으로 열린다. 큰 장면은 링크가 길어지고 일부 앱은 긴 링크를 자르는데, 8000자가 넘으면 페이지가 알려 준다. 링크는 페이지가 올라가 있는 곳에서만 열린다.

## 큰 바닥

바닥은 한 변 200칸까지 된다. 같은 설정의 부품이 한 장면에 32개 이상이면(예: 같은 높이의 `tree-basic@1` 숲) 엔진이 묶어서 그린다. 닮은 모양 여섯 가지를 만들어 두고 모든 복사본을 그것으로 그려서, 나무 수천 그루가 그리기 몇십 번으로 끝난다. 장면 파일은 그대로다. 같은 가지를 쓰는 나무는 함께 흔들리고 함께 계절이 바뀐다. `engine.drawStats()`로 다음 화면에 무엇이 그려지는지 볼 수 있고, `node tools/bench-size.mjs`는 브라우저 없이 큰 시험 도시의 시간을 잰다(CPU만 잰다. 휴대폰에서 얼마나 부드러운지는 휴대폰 그래픽에 달려 있어 직접 돌려 봐야 한다). 그림자는 바닥 전체에 펼쳐지므로 200칸 바닥에서는 작은 바닥보다 흐리다.

## 7. 시험

```
npm test
```

Node 18 이상만 있으면 된다. 모든 부품, 고정된 부품, 모든 예제 장면(브라우저 없이 열고 버스, 승용차, 배를 3분 움직임), 길 지우기, 지형, 부드러운 주행, 배와 비행기, 고정 간격 시간, 재생, 매니페스트와 부품 고정, 사람, 영상, 큰 바닥과 묶어 그리기, 묶음과 화면에서 만든 부품을 시험한다.
