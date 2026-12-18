// Part packs (0.14): a named set of parts from one era or style, as plain JSON (packs/<name>/pack.json).
// The page shows one pack's parts at a time, and the pack's era and style go into the AI request for new parts.
// A pack only lists parts; every part is still checked on its own before it is used.
export const PACK_FORMAT = 'diorama-pack';
export const PACK_VERSION = 1;
const REF = /^[a-z0-9-]+@\d+$/;
// Limits (0.51: about and style were raised and are cut at the end of a sentence, never in the middle of one).
// A pack or index past a limit still loads; packWarnings says what was left out, and the shared pack test fails on it.
// 0.62: a pack may list 96 parts (was 64) and the index 32 packs (was 16), so packs can keep growing.
export const PACK_LIMITS = { parts: 96, title: 40, name: 40, era: 40, about: 600, style: 800, packs: 32, sets: 64 };
// Text cut to max characters: at the last sentence end that fits, else the last space, else hard
export function clip(v, max) {
  if (typeof v !== 'string') return '';
  if (v.length <= max) return v;
  const cut = v.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('다. '), cut.lastIndexOf('요. '));
  if (end > max * 0.5) return cut.slice(0, end + 1);
  const sp = cut.lastIndexOf(' ');
  return sp > max * 0.5 ? cut.slice(0, sp) : cut;
}
const text = (v, max) => clip(v, max);
const both = (v, max) => {
  const o = v && typeof v === 'object' ? v : {};
  const en = text(o.en, max), ko = text(o.ko, max);
  return { en: en || ko, ko: ko || en };
};

// What normalizePack would cut or leave out of a pack, as plain sentences (empty when nothing is)
export function packWarnings(raw) {
  const out = [], L = PACK_LIMITS;
  if (!raw || typeof raw !== 'object') return out;
  const long = (label, v, max) => { if (typeof v === 'string' && v.length > max) out.push(`${label} is ${v.length} characters; only ${max} are kept`); };
  if (Array.isArray(raw.parts) && raw.parts.length > L.parts) out.push(`${raw.parts.length} parts; only the first ${L.parts} are shown`);
  for (const lang of ['en', 'ko']) {
    long(`title.${lang}`, raw.title && raw.title[lang], L.title);
    long(`about.${lang}`, raw.about && raw.about[lang], L.about);
  }
  long('era', raw.era, L.era);
  long('style', raw.style, L.style);
  for (const p of Array.isArray(raw.parts) ? raw.parts : []) for (const lang of ['en', 'ko']) long(`${p && p.ref} name.${lang}`, p && p.names && p.names[lang], L.name);
  return out;
}

// What an index (packs/index.json or sets/index.json) would leave out
export function indexWarnings(list, max, what) {
  return Array.isArray(list) && list.length > max ? [`${list.length} ${what}; only the first ${max} are loaded`] : [];
}

// Checks a pack file and returns it cleaned. Throws with a plain message if it cannot be used.
export function normalizePack(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('a pack is a JSON object');
  if (raw.format !== PACK_FORMAT) throw new Error(`format must be "${PACK_FORMAT}"`);
  if (raw.version !== PACK_VERSION) throw new Error(`version must be ${PACK_VERSION}`);
  if (typeof raw.name !== 'string' || !/^[a-z0-9-]{1,32}$/.test(raw.name)) throw new Error('name: lowercase letters, digits and -');
  if (!Array.isArray(raw.parts) || !raw.parts.length) throw new Error('parts: a list of at least one part');
  const seen = new Set();
  const parts = [];
  for (const p of raw.parts.slice(0, PACK_LIMITS.parts)) {
    const ref = typeof p === 'string' ? p : p && p.ref;
    if (typeof ref !== 'string' || !REF.test(ref) || seen.has(ref)) throw new Error(`parts: "${ref}" is not a name@version or is listed twice`);
    seen.add(ref);
    const names = p && typeof p === 'object' && p.names ? both(p.names, PACK_LIMITS.name) : null;
    parts.push(names && names.en ? { ref, names } : { ref });
  }
  return {
    format: PACK_FORMAT, version: PACK_VERSION, name: raw.name,
    title: both(raw.title, PACK_LIMITS.title), era: text(raw.era, PACK_LIMITS.era), about: both(raw.about, PACK_LIMITS.about), style: text(raw.style, PACK_LIMITS.style),
    parts,
  };
}

// Random settings for a part, from its meta: whole numbers when min, max and default are whole.
export function randomParams(meta, rnd = Math.random) {
  const out = {};
  for (const [k, p] of Object.entries((meta && meta.params) || {})) {
    if (!p || typeof p.min !== 'number' || typeof p.max !== 'number') continue;
    const whole = [p.min, p.max, p.default].every(Number.isInteger);
    const v = p.min + rnd() * (p.max - p.min);
    out[k] = whole ? Math.min(p.max, Math.floor(p.min + rnd() * (p.max - p.min + 1))) : Math.round(v * 10) / 10;
  }
  return out;
}
