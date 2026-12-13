// Signal bus: systems broadcast their state; parts and the UI only listen.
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
