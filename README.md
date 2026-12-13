# 디오라마 엔진 v0.2

가로×세로 칸 수만 넣으면 평평한 격자 바닥이 생기고, AI가 만든 부품을 검사한 뒤 그 위에 꽂아 넣는 작은 3D 디오라마 엔진.
엔진이 틀(바닥, 시간, 빛, 검사)을 쥐고, 부품은 정해진 계약대로만 들어온다.

## 지금 되는 것
- a×b 격자 바닥 (4~120칸, 1칸 = 1), 흙 단면과 받침대. 칸 종류: 풀, 길, 흙, 물 (v0.2)
- 시계 시스템: 0~24시, 새벽·낮·저녁·밤 신호, 재생과 슬라이더
- 하늘과 빛: 시간에 따라 해, 달, 하늘색, 그림자가 바뀜
- 부품 계약과 검사기: 정적 검사 → meta 검사 → 격리 실행 검사(값 3가지 × 난수 3가지). 실패하면 회색 상자
- 부품 3개 (v0.2): `tree-basic@1`, `house-basic@1` (밤에 창문 불), `streetlamp@1` (저녁부터 불)
- 시험용 부품 `test-too-tall@1`: 일부러 높이 제한을 어겨서 검사기가 막는지 보여 준다
- 놓기 도구에서 부품을 골라 돌려서 놓기, 지우기
- 명령줄 검사 도구 `tools/check-part.mjs`, AI 부품 요청서 `prompts/part-request.md`, 계약 문서 `docs/part-contract.md`
- 장면 파일(JSON) 복사와 붙여 넣기, 브라우저 자동 저장

## 돌려 보기
정적 파일만 있으면 된다. 폴더에서 아무 정적 서버나 띄운다.
```
python3 -m http.server 8765
```
그리고 http://localhost:8765/ 를 연다. `?fresh`를 붙이면 저장된 장면을 무시하고 처음 장면을 연다. `?t=18`처럼 시간을 주면 그 시각에 멈춘 채로 연다.

## 폴더
```
index.html            화면
docs/                 부품 계약 문서
prompts/              AI 부품 요청서
tools/                부품 검사 명령줄 도구
app/                  조작판 (엔진을 쓰는 쪽)
engine/core/          엔진 본체, 신호 버스, 난수, 장면 형식
engine/ground/        격자 바닥
engine/systems/       시계, 하늘과 빛
engine/validator/     부품 검사기
engine/palette/       공통 색과 재질
parts/<이름@버전>/part.js   부품
scenes/               장면 파일
vendor/               Three.js 0.170.0 (MIT)
```

## 부품 계약
```js
export const meta = {
  name: 'tree-basic', version: 1,
  footprint: [2, 2],      // 차지하는 칸
  maxHeight: 6,           // 이보다 높으면 탈락
  budget: 1500,           // 삼각형 수 (최대 4000)
  params: { height: { type: 'number', min: 2, max: 5, default: 3.2 } },
  listens: ['dayPhase'],  // time, dayPhase, season, weather 중에서
};
export function build(ctx, params) { /* ctx.THREE, ctx.mat(이름), ctx.rng() 로만 만든다 */ }
export function react(obj, state) { /* 들은 신호에 반응 */ }
export function tick(obj, dt, t) { /* 매 프레임 (선택) */ }
```
부품 안에서는 import, 네트워크, 화면, 전역, 타이머, 저장소를 쓸 수 없다. 칸 중심이 (0, 0, 0)이고, 칸 밖이나 땅 밑으로 나가면 탈락한다.

## AI로 부품 만들기
1. `prompts/part-request.md` 전체를 AI에게 붙여 넣고 맨 아래에 만들 부품을 적는다.
2. 받은 파일을 `parts/<이름>@<버전>/part.js`로 저장한다.
3. `node tools/check-part.mjs parts/<이름>@<버전>/part.js`로 검사한다. 떨어지면 결과를 AI에게 돌려준다.
4. 통과하면 장면 파일 `parts`에 `"part": "<이름>@<버전>"`으로 넣는다.

## 다음 단계
v0.3 계절·날씨·높이맵, v0.4 길과 이동(경로, 신호등, 버스), v0.5 공개 준비.

## 라이선스
MIT. `vendor/` 안의 Three.js는 Three.js 저자들의 MIT 라이선스를 따른다 (`vendor/THREE-LICENSE`).
