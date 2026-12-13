// 부품: 기본 집 (house-basic@1)
// 2×2칸, 1~2층. 저녁과 밤에는 창문에 불이 켜진다.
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
  listens: ['dayPhase'],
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
  return house;
}

export function react(obj, state) {
  if (!state.dayPhase) return;
  const on = obj.userData.lightsOn && (state.dayPhase === 'dusk' || state.dayPhase === 'night');
  const m = obj.userData.win;
  m.emissive.copy(on ? obj.userData.glow : m.color.clone().setScalar(0));
  m.emissiveIntensity = on ? 1.4 : 0;
}
