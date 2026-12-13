// 부품: 기본 집 (house-basic@1)
// 2×2칸, 1~2층. 저녁과 밤, 그리고 비나 안개로 어두운 날에는 창문에 불이 켜진다.
// 겨울이나 눈 오는 날에는 지붕에 눈이 쌓인다.
export const meta = {
  name: 'house-basic',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3,
  budget: 600,
  params: {
    floors: { type: 'number', min: 1, max: 2, default: 1 },
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['roofRed', 'roofBlue', 'roofGreen'];

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const floors = Math.round(params.floors);
  const house = new THREE.Group();
  const W = 1.6, D = 1.4, FH = 0.9;
  const bodyH = floors * FH;

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, D), mat(rng() < 0.5 ? 'wall' : 'wallWarm'));
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // 박공지붕: 삼각기둥을 옆으로 눕힌다
  const roofH = 0.7;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 - 0.12, 0);
  shape.lineTo(W / 2 + 0.12, 0);
  shape.lineTo(0, roofH);
  shape.lineTo(-W / 2 - 0.12, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: D + 0.2, bevelEnabled: false });
  roofGeo.translate(0, 0, -(D + 0.2) / 2);
  const roof = new THREE.Mesh(roofGeo, mat(ROOFS[Math.round(params.roof) % ROOFS.length]));
  roof.position.y = bodyH;
  roof.castShadow = true;
  house.add(roof);

  // 지붕 위 눈: 지붕과 같은 모양을 살짝 크게(앞뒤는 조금 짧게) 만들어 위에 덮고, 평소에는 숨긴다.
  // 앞뒤 박공 끝에는 원래 지붕 색이 조금 보인다.
  const snowCap = new THREE.Mesh(roofGeo, mat('#f4f7f8'));
  snowCap.scale.set(1.03, 1.06, 0.97);
  snowCap.position.y = bodyH + 0.03;
  snowCap.visible = false;
  house.add(snowCap);

  // 문
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.04), mat('door'));
  door.position.set(-0.4, 0.275, D / 2 + 0.01);
  house.add(door);

  // 창문: 낮에는 어둡고 밤에는 켜진다. 재질은 함께 쓰므로 복제해서 쓴다.
  const winMat = mat('glass').clone();
  const glow = new THREE.Color(ctx.palette.colors.glassLit);
  const winGeo = new THREE.BoxGeometry(0.3, 0.3, 0.04);
  for (let f = 0; f < floors; f++) {
    const y = f * FH + 0.5;
    const front = new THREE.Mesh(winGeo, winMat);
    front.position.set(0.35, y, D / 2 + 0.01);
    house.add(front);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(winGeo, winMat);
      side.rotation.y = Math.PI / 2;
      side.position.set(sx * (W / 2 + 0.01), y, 0);
      house.add(side);
    }
  }
  house.userData.win = winMat;
  house.userData.glow = glow;
  house.userData.lightsOn = rng() < 0.85; // 어떤 집은 밤에도 불을 안 켠다
  house.userData.snowCap = snowCap;
  house.userData.phase = 'day';
  house.userData.season = 'summer';
  house.userData.weather = 'clear';
  return house;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase === 'dusk' || u.phase === 'night';
  const gloomy = u.weather === 'rain' || u.weather === 'fog';
  const on = u.lightsOn && (dark || gloomy);
  const m = u.win;
  m.emissive.copy(on ? u.glow : m.color.clone().setScalar(0));
  m.emissiveIntensity = on ? (dark ? 1.4 : 0.8) : 0;
  u.snowCap.visible = u.season === 'winter' || u.weather === 'snow';
}
