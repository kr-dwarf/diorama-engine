// Part packs (0.14): a named set of parts from one era or style, as plain JSON (packs/<name>/pack.json).
// The page shows one pack's parts at a time, and the pack's era and style go into the AI request for new parts.
// A pack only lists parts; every part is still checked on its own before it is used.
export const PACK_FORMAT = 'diorama-pack';
export const PACK_VERSION = 1;
const REF = /^[a-z0-9-]+@\d+$/;
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const both = (v, max) => {
  const o = v && typeof v === 'object' ? v : {};
  const en = text(o.en, max), ko = text(o.ko, max);
  return { en: en || ko, ko: ko || en };
};

// Checks a pack file and returns it cleaned. Throws with a plain message if it cannot be used.
export function normalizePack(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('a pack is a JSON object');
  if (raw.format !== PACK_FORMAT) throw new Error(`format must be "${PACK_FORMAT}"`);
  if (raw.version !== PACK_VERSION) throw new Error(`version must be ${PACK_VERSION}`);
  if (typeof raw.name !== 'string' || !/^[a-z0-9-]{1,32}$/.test(raw.name)) throw new Error('name: lowercase letters, digits and -');
  if (!Array.isArray(raw.parts) || !raw.parts.length) throw new Error('parts: a list of at least one part');
  const seen = new Set();
  const parts = [];
  for (const p of raw.parts.slice(0, 64)) {
    const ref = typeof p === 'string' ? p : p && p.ref;
    if (typeof ref !== 'string' || !REF.test(ref) || seen.has(ref)) throw new Error(`parts: "${ref}" is not a name@version or is listed twice`);
    seen.add(ref);
    const names = p && typeof p === 'object' && p.names ? both(p.names, 40) : null;
    parts.push(names && names.en ? { ref, names } : { ref });
  }
  return {
    format: PACK_FORMAT, version: PACK_VERSION, name: raw.name,
    title: both(raw.title, 40), era: text(raw.era, 40), about: both(raw.about, 300), style: text(raw.style, 400),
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
