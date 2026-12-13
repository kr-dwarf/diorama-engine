// 신호 버스: 시스템이 상태를 방송하고, 부품과 화면은 듣기만 한다.
export function createBus() {
  const subs = new Map();
  const state = {};
  return {
    state,
    on(name, fn) {
      if (!subs.has(name)) subs.set(name, new Set());
      subs.get(name).add(fn);
      return () => subs.get(name).delete(fn);
    },
    emit(name, value) {
      state[name] = value;
      for (const fn of subs.get(name) || []) fn(value, name);
      for (const fn of subs.get('*') || []) fn(value, name);
    },
  };
}
