// My scenes (0.80): scenes kept under a name in this browser, and the scene before the last one that replaced it.
// The page passes its storage (localStorage, or a stand-in in tests), so nothing here touches the page itself.

export const SLOTS_KEY = 'diorama-engine-slots';
export const PREV_KEY = 'diorama-engine-prev';
export const SLOT_MAX = 8;
export const NAME_MAX = 40;

const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, NAME_MAX);

export function createSlots(storage, { key = SLOTS_KEY, max = SLOT_MAX } = {}) {
  function read() {
    try {
      const l = JSON.parse(storage.getItem(key) || '[]');
      return Array.isArray(l) ? l.filter(s => s && typeof s.name === 'string' && typeof s.text === 'string') : [];
    } catch { return []; }
  }
  function write(list) {
    try { storage.setItem(key, JSON.stringify(list)); return { ok: true }; }
    catch { return { ok: false, code: 'noRoom', reason: 'the browser has no room left for saved scenes' }; }
  }
  return {
    // Names and times, newest first
    list() { return read().map(s => ({ name: s.name, at: s.at || null, size: s.text.length })); },
    get(name) { const s = read().find(x => x.name === cleanName(name)); return s ? s.text : null; },
    // Saving under a name that is there already keeps the new scene in its place
    save(name, text, now = new Date()) {
      const n = cleanName(name);
      if (!n) return { ok: false, code: 'noName', reason: 'give the scene a name' };
      if (typeof text !== 'string' || !text) return { ok: false, code: 'noScene', reason: 'no scene to save' };
      const list = read();
      const had = list.some(s => s.name === n);
      if (!had && list.length >= max) return { ok: false, code: 'slotsFull', reason: `at most ${max} saved scenes`, max };
      const next = [{ name: n, at: now.toISOString(), text }, ...list.filter(s => s.name !== n)];
      const w = write(next);
      return w.ok ? { ok: true, name: n, replaced: had } : w;
    },
    remove(name) {
      const n = cleanName(name);
      const list = read();
      if (!list.some(s => s.name === n)) return { ok: false, code: 'noSlot', reason: 'no scene with that name' };
      return { ...write(list.filter(s => s.name !== n)), name: n };
    },
  };
}

// The scene before: kept when an example, a new ground, a file or a saved scene replaces what was there
export function keepPrevious(storage, text, key = PREV_KEY) {
  if (typeof text !== 'string' || !text) return false;
  try { storage.setItem(key, text); return true; } catch { return false; }
}
export function readPrevious(storage, key = PREV_KEY) {
  try { return storage.getItem(key) || null; } catch { return null; }
}

// A file name for a scene: its name in plain letters and the day, e.g. "my-town-2026-12-18.scene.json"
export function sceneFileName(name, now = new Date()) {
  const base = String(name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'diorama';
  return `${base}-${now.toISOString().slice(0, 10)}.scene.json`;
}

// Road drawing that keeps going (0.80): after a road is made, its end is the next road's start, until the
// same point is tapped again, Esc is pressed or "Stop joining" is pressed.
export function sameCell(a, b) {
  return !!(a && b) && Math.floor(a.gx) === Math.floor(b.gx) && Math.floor(a.gz) === Math.floor(b.gz);
}

// Cells crossed going from a to b (grid points), in order, without the first: so a fast drag paints every cell
// on its way and not only where the pointer was seen.
export function cellsBetween(a, b) {
  const x0 = Math.floor(a.gx), z0 = Math.floor(a.gz), x1 = Math.floor(b.gx), z1 = Math.floor(b.gz);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  const out = [];
  for (let i = 1; i <= n; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / n), z = Math.round(z0 + (z1 - z0) * i / n);
    const last = out[out.length - 1];
    if (!last || last.x !== x || last.z !== z) out.push({ x, z });
  }
  return out;
}
