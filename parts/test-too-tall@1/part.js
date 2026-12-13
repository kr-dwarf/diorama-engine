// Test part: a tower built to fail the checks on purpose (test-too-tall@1)
// meta says height 3 at most, but it builds a tower of height 5.
// It shows the validator stopping it and the scene placing a gray box instead.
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
