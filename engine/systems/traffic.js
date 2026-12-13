// 신호 시스템: 모든 교차로가 같은 순서로 바뀐다.
// z 방향 초록 → 노랑 → 모두 빨강 → x 방향 초록 → 노랑 → 모두 빨강 → 처음으로.
// 'traffic'을 { x, z } 로 방송한다. x는 x 방향(가로)으로 다니는 차의 신호, z는 z 방향(세로).
// 부품에게는 엔진이 부품이 돌아간 만큼 바꿔서(부품 기준 x, z로) 전한다.
export function createTraffic(bus, cfg = {}) {
  const green = Math.min(60, Math.max(3, Number(cfg.green) || 8));
  const YELLOW = 2, ALLRED = 2;
  const steps = [
    [{ x: 'red', z: 'green' }, green],
    [{ x: 'red', z: 'yellow' }, YELLOW],
    [{ x: 'red', z: 'red' }, ALLRED],
    [{ x: 'green', z: 'red' }, green],
    [{ x: 'yellow', z: 'red' }, YELLOW],
    [{ x: 'red', z: 'red' }, ALLRED],
  ];
  let i = 0, left = steps[0][1];
  return {
    get state() { return steps[i][0]; },
    tick(dt) {
      left -= dt;
      let changed = false;
      while (left <= 0) { i = (i + 1) % steps.length; left += steps[i][1]; changed = true; }
      if (changed) bus.emit('traffic', { ...steps[i][0] });
    },
    publish() { bus.emit('traffic', { ...steps[i][0] }); },
    toJSON() { return { green }; },
  };
}
