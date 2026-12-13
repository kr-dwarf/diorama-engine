// 부품: 신호등 (traffic-light@1)
// 1×1칸. 교차로 모서리에 두면 엔진이 그 교차로를 신호등 교차로로 본다.
// 가로형 등 두 개: 하나는 +z 쪽을, 하나는 +x 쪽을 본다. 왼쪽부터 빨강, 노랑, 초록.
// 'traffic' 신호는 부품 기준 방향으로 온다: z는 +z 쪽 등이 보여 줄 색, x는 +x 쪽 등이 보여 줄 색.
export const meta = {
  name: 'traffic-light',
  version: 1,
  footprint: [1, 1],
  maxHeight: 3,
  budget: 600,
  params: {
    height: { type: 'number', min: 2.2, max: 2.8, default: 2.5 },
  },
  listens: ['traffic'],
};

const ORDER = ['red', 'yellow', 'green'];
const LIT = { red: '#ff4a3a', yellow: '#ffb72e', green: '#3fe07a' };

function head(ctx, faceX) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.2), mat('metal'));
  box.castShadow = true;
  g.add(box);
  const lamps = {};
  ORDER.forEach((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: '#2b2f33', emissive: '#000000', roughness: 0.5, flatShading: true });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10).rotateX(Math.PI / 2), m);
    lamp.position.set(-0.21 + i * 0.21, 0, 0.11);
    g.add(lamp);
    lamps[c] = m;
  });
  // 차양: 등 위에 얇은 판
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.02, 0.08), mat('metal'));
  visor.position.set(0, 0.11, 0.13);
  g.add(visor);
  // +x를 보게 하려면 y축으로 90도 돌린다 (그러면 왼쪽이 +z, 오른쪽이 -z)
  if (faceX) g.rotation.y = Math.PI / 2;
  return { g, lamps };
}

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const h = params.height;
  const root = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), mat('#b9b4aa'));
  base.position.y = 0.05;
  root.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 8), mat('metal'));
  pole.position.y = h / 2;
  pole.castShadow = true;
  root.add(pole);
  const z = head(ctx, false);
  z.g.position.set(0, h - 0.12, 0.15);
  root.add(z.g);
  const x = head(ctx, true);
  x.g.position.set(0.15, h - 0.42, 0);
  root.add(x.g);
  root.userData.lamps = { z: z.lamps, x: x.lamps };
  show(root, 'z', 'red');
  show(root, 'x', 'red');
  return root;
}

function show(obj, side, state) {
  const lamps = obj.userData.lamps[side];
  for (const c of ORDER) {
    const on = c === state;
    lamps[c].color.set(on ? LIT[c] : '#2b2f33');
    lamps[c].emissive.set(on ? LIT[c] : '#000000');
    lamps[c].emissiveIntensity = on ? 1.4 : 0;
  }
}

export function react(obj, state) {
  const t = state.traffic;
  if (!t) return;
  if (ORDER.includes(t.z)) show(obj, 'z', t.z);
  if (ORDER.includes(t.x)) show(obj, 'x', t.x);
}
