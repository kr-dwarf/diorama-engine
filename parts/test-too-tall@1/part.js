// 시험용 부품: 일부러 검사에서 떨어지게 만든 탑 (test-too-tall@1)
// meta에는 높이 3까지라고 적고 실제로는 5짜리를 만든다.
// 검사기가 이걸 막고, 장면에는 회색 상자로 대신 놓이는지 보는 용도다.
export const meta = {
  name: 'test-too-tall',
  version: 1,
  footprint: [1, 1],
  maxHeight: 3,
  params: {},
  listens: [],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 0.6), mat('wall'));
  tower.position.y = 2.5;
  return tower;
}
