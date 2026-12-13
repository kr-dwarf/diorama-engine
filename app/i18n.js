// UI text in English and Korean. English is the default; Korean is picked for Korean browsers,
// by ?lang=ko, or with the language button (the choice is remembered).
// Elements in index.html name their text with data-i18n (text), data-i18n-aria (aria-label)
// and data-i18n-ph (placeholder).

const LANG_KEY = 'diorama-engine-lang';

const en = {
  title: 'Diorama Engine v0.6',
  loading: 'Loading scene…',
  'aria.view': 'Diorama scene',
  'aria.panel': 'Controls',
  'aria.grab': 'Fold or unfold the controls',
  'aria.play': 'Play time',
  'aria.pause': 'Pause time',
  'aria.slider': 'Time of day',
  'aria.season': 'Season',
  'aria.weather': 'Weather',
  'aria.tools': 'Tools',
  'aria.partPick': 'Part to place',
  'aria.rotate': 'Rotate placement',
  'aria.hillTool': 'Hill tool',
  'aria.eraseRange': 'Road erase range',
  'aria.roadWidth': 'Road width',
  'aria.power': 'Weather strength',
  'aria.json': 'Scene file',
  'aria.example': 'Example scene',
  'phase.dawn': 'Dawn', 'phase.day': 'Day', 'phase.dusk': 'Dusk', 'phase.night': 'Night',
  'season.spring': 'Spring', 'season.summer': 'Summer', 'season.autumn': 'Autumn', 'season.winter': 'Winter',
  'weather.clear': 'Clear', 'weather.cloudy': 'Cloudy', 'weather.rain': 'Rain', 'weather.snow': 'Snow', 'weather.fog': 'Fog',
  'tool.look': 'Look', 'tool.place': 'Place', 'tool.erase': 'Erase', 'tool.hill': 'Hill', 'tool.road': 'Road', 'tool.terrain': 'Land', 'tool.water': 'Water',
  'terrain.peaks': 'Peaks', 'terrain.height': 'Height', 'terrain.spread': 'Spread', 'terrain.sea': 'Sea', 'terrain.seaSize': 'Sea width',
  'terrain.clear': 'Remove all mountains',
  'terrain.hint': 'Each tap on the ground adds a mountain with these numbers.',
  'mountain.add': 'Add mountain', 'mountain.remove': 'Remove mountain',
  'water.add': 'Add water', 'water.remove': 'Remove water',
  'water.hint': 'Tap the ground to put down water, one tap at a time. Parts and roads stay dry.',
  'aria.mountainTool': 'Mountain tool', 'aria.waterTool': 'Water tool', 'aria.brush': 'Brush size',
  'sea.none': 'None', 'sea.around': 'All around (island)', 'sea.north': 'North edge', 'sea.south': 'South edge', 'sea.east': 'East edge', 'sea.west': 'West edge',
  'part.tree-basic@1': 'Tree', 'part.house-basic@1': 'House', 'part.streetlamp@1': 'Lamp',
  'part.traffic-light@1': 'Signal', 'part.bus-basic@1': 'Bus',
  'hill.up': 'Raise', 'hill.down': 'Lower', flatten: 'Flatten',
  'erase.cell': 'One road cell', 'erase.segment': 'Between crossings', 'erase.hint': 'Erases only what you tap',
  'road.narrow': 'Narrow', 'road.normal': 'Normal', 'road.wide': 'Wide',
  'road.start': 'Tap the start point', 'road.end': 'Tap the end point',
  'size.w': 'Width', 'size.d': 'Depth', make: 'Make ground',
  'size.hint': 'A new ground is empty. 4 to 120 cells.',
  power: 'Weather strength',
  grid: 'Grid',
  openExample: 'Open example',
  'example.demo': 'Demo town',
  'example.small-town': 'Small town',
  'example.island': 'Island village',
  reports: 'Part check results',
  sceneFile: 'Scene file (JSON)',
  copy: 'Copy', openPasted: 'Open pasted scene',
  langButton: '한국어',
  'toast.place': p => `Tap the ground to place a ${p}`,
  'toast.erase': 'Erases only the part, bus or road cell you tap',
  'toast.road': 'Tap a start and an end point to make a road',
  'toast.hill': 'Each tap raises the hill by 1',
  'toast.terrain': 'Set the numbers, then tap the ground to add a mountain',
  'toast.mountainRemove': 'Tap a mountain to remove it',
  'toast.mountainAdded': n => `Added a mountain (${n} in all)`,
  'toast.mountainRemoved': 'Removed that mountain',
  'toast.mountainsCleared': 'Removed every mountain',
  'toast.seaMade': 'Changed the sea',
  'toast.seaCleared': (p, r, b) => `Done. The water took ${p} part(s), ${r} road(s) and ${b} bus(es)`,
  'toast.water': 'Tap the ground to put down water',
  'toast.waterRemove': 'Tap water to dry it up',
  'toast.waterSkipped': n => `Left ${n} cell(s) under parts or roads dry`,
  'toast.flat': 'The ground is flat again',
  'toast.broken': 'The part failed its checks, so a gray box was placed',
  'toast.busRuns': 'The bus drives along the road',
  'toast.nothing': 'Nothing to erase here',
  'toast.roadCell': 'Erased one road cell',
  'toast.roadSegment': 'Erased the road between crossings',
  'toast.roadMade': 'Road made',
  'toast.made': (w, d) => `Made a ${w}×${d} ground`,
  'toast.example': name => `Opened the example: ${name}`,
  'toast.skipped': n => `Left out ${n} part(s) that could not be placed`,
  'toast.copied': 'Scene file copied',
  'toast.copyManual': 'Select the text to copy it',
  'toast.opened': 'Opened the pasted scene',
  'toast.openFail': m => `Could not read the scene file: ${m}`,
  'report.pass': 'pass', 'report.fail': 'fail',
  'report.broken': n => `${n} part(s) became gray boxes: `,
  'count.none': 'No parts',
  count: (label, n) => `${label} ${n}`,
  'count.roads': n => `Roads ${n}`,
  'count.hills': n => `Hills ${n}`,
  'count.mountains': n => `Mountains ${n}`,
  'count.broken': n => `Gray boxes ${n}`,
};

const ko = {
  title: '디오라마 엔진 v0.6',
  loading: '장면 불러오는 중…',
  'aria.view': '디오라마 장면',
  'aria.panel': '조작판',
  'aria.grab': '조작판 접기/펴기',
  'aria.play': '시간 재생',
  'aria.pause': '시간 멈춤',
  'aria.slider': '하루 중 시간',
  'aria.season': '계절',
  'aria.weather': '날씨',
  'aria.tools': '도구',
  'aria.partPick': '놓을 부품',
  'aria.rotate': '놓을 방향 돌리기',
  'aria.hillTool': '언덕 도구',
  'aria.eraseRange': '길 지우는 범위',
  'aria.roadWidth': '길 폭',
  'aria.power': '날씨 세기',
  'aria.json': '장면 파일',
  'aria.example': '예제 장면',
  'phase.dawn': '새벽', 'phase.day': '낮', 'phase.dusk': '저녁', 'phase.night': '밤',
  'season.spring': '봄', 'season.summer': '여름', 'season.autumn': '가을', 'season.winter': '겨울',
  'weather.clear': '맑음', 'weather.cloudy': '흐림', 'weather.rain': '비', 'weather.snow': '눈', 'weather.fog': '안개',
  'tool.look': '보기', 'tool.place': '놓기', 'tool.erase': '지우기', 'tool.hill': '언덕', 'tool.road': '길', 'tool.terrain': '지형', 'tool.water': '물',
  'terrain.peaks': '봉우리', 'terrain.height': '높이', 'terrain.spread': '퍼짐', 'terrain.sea': '바다', 'terrain.seaSize': '바다 폭',
  'terrain.clear': '산 모두 지우기',
  'terrain.hint': '바닥을 누를 때마다 이 숫자대로 산이 하나씩 생겨요.',
  'mountain.add': '산 놓기', 'mountain.remove': '산 지우기',
  'water.add': '물 놓기', 'water.remove': '물 지우기',
  'water.hint': '바닥을 누를 때마다 물이 놓여요. 부품과 길 자리는 비켜 가요.',
  'aria.mountainTool': '산 도구', 'aria.waterTool': '물 도구', 'aria.brush': '붓 크기',
  'sea.none': '없음', 'sea.around': '사방 (섬)', 'sea.north': '북쪽 끝', 'sea.south': '남쪽 끝', 'sea.east': '동쪽 끝', 'sea.west': '서쪽 끝',
  'part.tree-basic@1': '나무', 'part.house-basic@1': '집', 'part.streetlamp@1': '가로등',
  'part.traffic-light@1': '신호등', 'part.bus-basic@1': '버스',
  'hill.up': '올리기', 'hill.down': '내리기', flatten: '평평하게',
  'erase.cell': '길 한 칸', 'erase.segment': '교차로 사이', 'erase.hint': '누른 것 하나만 지워요',
  'road.narrow': '좁게', 'road.normal': '보통', 'road.wide': '넓게',
  'road.start': '시작점을 눌러 주세요', 'road.end': '끝점을 눌러 주세요',
  'size.w': '가로', 'size.d': '세로', make: '바닥 만들기',
  'size.hint': '새 바닥은 비어 있어요. 4에서 120칸까지 돼요.',
  power: '날씨 세기',
  grid: '격자',
  openExample: '예제 열기',
  'example.demo': '처음 동네',
  'example.small-town': '작은 마을',
  'example.island': '섬마을',
  reports: '부품 검사 결과',
  sceneFile: '장면 파일 (JSON)',
  copy: '복사', openPasted: '붙여 넣은 장면 열기',
  langButton: 'English',
  'toast.place': p => `바닥을 누르면 ${p}을(를) 놓아요`,
  'toast.erase': '누른 부품, 버스, 길 한 칸만 지워요',
  'toast.road': '시작점과 끝점을 차례로 누르면 길이 생겨요',
  'toast.hill': '바닥을 누를 때마다 언덕이 1씩 올라가요',
  'toast.terrain': '숫자를 정하고 바닥을 누르면 산이 생겨요',
  'toast.mountainRemove': '지울 산을 눌러 주세요',
  'toast.mountainAdded': n => `산을 놓았어요 (모두 ${n}개)`,
  'toast.mountainRemoved': '그 산을 지웠어요',
  'toast.mountainsCleared': '산을 모두 지웠어요',
  'toast.seaMade': '바다를 바꿨어요',
  'toast.seaCleared': (p, r, b) => `바꿨어요. 물에 잠긴 부품 ${p}개, 길 ${r}개, 버스 ${b}대를 뺐어요`,
  'toast.water': '바닥을 누르면 물이 놓여요',
  'toast.waterRemove': '물을 누르면 다시 땅이 돼요',
  'toast.waterSkipped': n => `부품이나 길이 있는 ${n}칸은 비켜 갔어요`,
  'toast.flat': '바닥을 평평하게 했어요',
  'toast.broken': '부품이 검사를 통과하지 못해 회색 상자로 놓았어요',
  'toast.busRuns': '버스가 길을 따라 달려요',
  'toast.nothing': '여기에는 지울 게 없어요',
  'toast.roadCell': '길 한 칸을 지웠어요',
  'toast.roadSegment': '교차로 사이 길을 지웠어요',
  'toast.roadMade': '길을 만들었어요',
  'toast.made': (w, d) => `${w}×${d} 바닥을 만들었어요`,
  'toast.example': name => `예제를 열었어요: ${name}`,
  'toast.skipped': n => `놓을 수 없는 부품 ${n}개는 뺐어요`,
  'toast.copied': '장면 파일을 복사했어요',
  'toast.copyManual': '글자를 길게 눌러 복사해 주세요',
  'toast.opened': '붙여 넣은 장면을 열었어요',
  'toast.openFail': m => `장면 파일을 읽지 못했어요: ${m}`,
  'report.pass': '통과', 'report.fail': '실패',
  'report.broken': n => `회색 상자로 바뀐 부품 ${n}개: `,
  'count.none': '부품 0개',
  count: (label, n, unit) => `${label} ${n}${unit}`,
  'count.roads': n => `길 ${n}`,
  'count.hills': n => `언덕 ${n}`,
  'count.mountains': n => `산 ${n}`,
  'count.broken': n => `회색 상자 ${n}`,
  // engine reasons (by code)
  'reason.occupied': '자리가 겹치거나 바닥 밖이에요',
  'reason.onRoad': '길 위에는 놓을 수 없어요',
  'reason.noGround': '바닥을 눌러 주세요',
  'reason.badRoad': '길을 만들 수 없어요',
  'reason.roadBlocked': '길이 지나갈 자리에 부품이 있어요',
  'reason.maxRoads': '길은 64개까지예요',
  'reason.notMover': '다니는 부품이 아니에요',
  'reason.needRoad': '길 위에 놓아 주세요',
  'reason.buildFailed': '부품을 만들지 못했어요',
  'reason.tapRoad': '길을 눌러 주세요',
  'reason.maxMovers': '다니는 것은 40대까지예요',
  'reason.failedChecks': '부품이 검사를 통과하지 못했어요',
  'reason.hillMax': '이 언덕은 더 못 올려요',
  'reason.maxHills': '언덕은 64개까지예요',
  'reason.noHill': '여기에는 내릴 언덕이 없어요',
  'reason.onWater': '물 위에는 만들 수 없어요',
  'reason.maxMountains': '산은 16개까지예요',
  'reason.noMountain': '여기에는 지울 산이 없어요',
  'reason.waterBlocked': '부품이나 길이 있어서 물을 놓을 수 없어요',
  'reason.maxWater': '물은 4000칸까지예요',
  'reason.noWater': '여기에는 지울 물이 없어요',
  // validator check labels (by id); details stay in English
  'check.forbidden': '금지된 것 없음',
  'check.exports': 'meta와 build를 내보냄',
  'check.onlyAllowed': '정해진 것만 내보냄',
  'check.meta': 'meta 형식',
  'check.ref': '이름@버전 일치',
  'check.fits': '칸 안에 들어감',
  'check.height': '높이 제한',
  'check.floating': '떠 있는 조각 없음',
  'check.budget': '삼각형 예산',
  'check.react': '신호 반응',
  'check.builds': '여러 번 만들기',
  'check.sandbox': '격리 실행',
  'check.time': '걸린 시간',
  'check.read': '파일 읽기',
  'check.load': '모듈 불러오기',
};

const UNITS_KO = { 'tree-basic@1': '그루', 'house-basic@1': '채', 'streetlamp@1': '개', 'traffic-light@1': '개', 'bus-basic@1': '대' };
const DICTS = { en, ko };

export function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && DICTS[q]) return q;
  try { const s = localStorage.getItem(LANG_KEY); if (s && DICTS[s]) return s; } catch { /* no storage */ }
  return /^ko\b/i.test(navigator.language || '') ? 'ko' : 'en';
}

export function createI18n(lang = pickLang()) {
  let cur = lang;
  const listeners = [];
  // t(key, ...args): text in the current language, falling back to English, then to the key
  function t(key, ...args) {
    const v = DICTS[cur][key] ?? en[key];
    if (typeof v === 'function') return v(...args);
    return v ?? key;
  }
  function unit(ref) { return cur === 'ko' ? (UNITS_KO[ref] || '개') : ''; }
  // An engine result's reason in the current language (English text comes from the engine)
  function reason(res) { return (res.code && DICTS[cur]['reason.' + res.code]) || res.reason; }
  function checkLabel(c) { return (c.id && DICTS[cur]['check.' + c.id]) || c.label; }
  function apply(root = document) {
    document.documentElement.lang = cur;
    document.title = t('title');
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  }
  function set(lang2) {
    if (!DICTS[lang2]) return;
    cur = lang2;
    try { localStorage.setItem(LANG_KEY, cur); } catch { /* no storage */ }
    apply();
    listeners.forEach(f => f(cur));
  }
  return { t, unit, reason, checkLabel, apply, set, onChange: f => listeners.push(f), get lang() { return cur; } };
}
