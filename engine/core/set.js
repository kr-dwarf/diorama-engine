// Architecture sets (0.33): a few parts and roads laid out together, placed as one thing and undone in one step.
// A set is plain JSON (sets/<name>/set.json), listed in sets/index.json. It only names parts that already exist,
// so adding a set needs no change to the engine: the parts are checked on their own, as always.
//
// Layout, in the set's own cells, x to the right and z toward the front, with the set's corner at [0, 0]:
//   size:  [width, depth] of the whole set
//   items: { ref, at: [x, z] (the part's corner, after its own turn), rotate (0, 90, 180 or 270), params }
//   roads: { from: [x, z], to: [x, z], width } (straight, along x or z), the same as roads in a scene
// The whole set turns as one: every part and road keeps its place relative to the others.
export const SET_FORMAT = 'diorama-set';
export const SET_VERSION = 1;
export const SET_MAX_SIDE = 24;
export const SET_MAX_ITEMS = 64;
export const SET_MAX_ROADS = 8;
const REF = /^[a-z0-9-]+@\d+$/;
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const both = (v, max) => {
  const o = v && typeof v === 'object' ? v : {};
  const en = text(o.en, max), ko = text(o.ko, max);
  return { en: en || ko, ko: ko || en };
};
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const point = (v, w, d) => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && Number.isFinite(n)) && v[0] >= 0 && v[0] <= w && v[1] >= 0 && v[1] <= d;

// Settings a set may give a part: plain numbers, strings and true/false, and a colors object of the same
function cleanParams(p) {
  const out = {};
  if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
  for (const [k, v] of Object.entries(p).slice(0, 16)) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(k)) continue;
    if ((typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 40)) out[k] = v;
    else if (k === 'colors' && v && typeof v === 'object' && !Array.isArray(v)) {
      const c = {};
      for (const [ck, cv] of Object.entries(v).slice(0, 8)) if (/^[a-z][a-zA-Z0-9]{0,23}$/.test(ck) && typeof cv === 'string' && /^#[0-9a-fA-F]{6}$/.test(cv)) c[ck] = cv;
      out.colors = c;
    }
  }
  return out;
}

// Checks a set file and returns it cleaned. Throws with a plain message if it cannot be used.
// Whether the parts fit inside the set without overlapping is checked when the set is placed (it needs the parts' sizes).
export function normalizeSet(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('a set is a JSON object');
  if (raw.format !== SET_FORMAT) throw new Error(`format must be "${SET_FORMAT}"`);
  if (raw.version !== SET_VERSION) throw new Error(`version must be ${SET_VERSION}`);
  if (typeof raw.name !== 'string' || !/^[a-z0-9-]{1,32}$/.test(raw.name)) throw new Error('name: lowercase letters, digits and -');
  const size = raw.size;
  if (!Array.isArray(size) || size.length !== 2 || !size.every(n => whole(n, 1, SET_MAX_SIDE))) throw new Error(`size: [width, depth], whole numbers from 1 to ${SET_MAX_SIDE}`);
  const [w, d] = size;
  if (!Array.isArray(raw.items) || !raw.items.length) throw new Error('items: a list of at least one part');
  if (raw.items.length > SET_MAX_ITEMS) throw new Error(`items: at most ${SET_MAX_ITEMS}`);
  const items = raw.items.map((it, i) => {
    if (!it || typeof it.ref !== 'string' || !REF.test(it.ref)) throw new Error(`items[${i}].ref: a part as name@version`);
    if (!Array.isArray(it.at) || it.at.length !== 2 || !whole(it.at[0], 0, w - 1) || !whole(it.at[1], 0, d - 1)) throw new Error(`items[${i}].at: a cell inside the set`);
    const rotate = it.rotate === undefined ? 0 : it.rotate;
    if (![0, 90, 180, 270].includes(rotate)) throw new Error(`items[${i}].rotate: 0, 90, 180 or 270`);
    return { ref: it.ref, at: [it.at[0], it.at[1]], rotate, params: cleanParams(it.params) };
  });
  const roadsIn = raw.roads === undefined ? [] : raw.roads;
  if (!Array.isArray(roadsIn) || roadsIn.length > SET_MAX_ROADS) throw new Error(`roads: a list of at most ${SET_MAX_ROADS}`);
  const roads = roadsIn.map((r, i) => {
    if (!r || !point(r.from, w, d) || !point(r.to, w, d)) throw new Error(`roads[${i}]: from and to inside the set`);
    if (r.from[0] !== r.to[0] && r.from[1] !== r.to[1]) throw new Error(`roads[${i}]: straight, along x or along z`);
    const width = r.width === undefined ? 2 : r.width;
    if (!whole(width, 1, 3)) throw new Error(`roads[${i}].width: 1, 2 or 3`);
    return { from: [...r.from], to: [...r.to], width };
  });
  return {
    format: SET_FORMAT, version: SET_VERSION, name: raw.name,
    title: both(raw.title, 40), about: both(raw.about, 300), era: text(raw.era, 40),
    size: [w, d], items, roads,
  };
}

// A point of the set's own cells, after the set is turned by rotate degrees about its middle and its corner put at `at`
export function setPoint(set, rotate, at, x, z) {
  const [w, d] = set.size;
  const r = (rotate || 0) * Math.PI / 180, c = Math.round(Math.cos(r)), s = Math.round(Math.sin(r));
  const W = rotate % 180 === 0 ? w : d, D = rotate % 180 === 0 ? d : w;
  const rx = x - w / 2, rz = z - d / 2;
  return [at[0] + W / 2 + rx * c - rz * s, at[1] + D / 2 + rx * s + rz * c];
}
// The set's size on the ground after turning
export function setSize(set, rotate) { return rotate % 180 === 0 ? [...set.size] : [set.size[1], set.size[0]]; }
