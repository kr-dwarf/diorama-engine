// Share links: a scene and where its camera stands, packed into the part of a link after "#".
// That part never goes to a server; the page reads it and opens the scene. Packing uses the browser's own
// deflate (CompressionStream), so links stay short; opening a link reads at most MAX_UNPACKED bytes.

export const SHARE_FORMAT = 'diorama-share';
export const SHARE_VERSION = 1;
export const SHARE_KEY = 's';
export const MAX_UNPACKED = 4 * 1024 * 1024;
export const LONG_LINK = 8000;

const toB64url = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = str => {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function pipe(bytes, stream, limit = Infinity) {
  const w = stream.writable.getWriter();
  w.write(bytes).catch(() => {});
  w.close().catch(() => {});
  const r = stream.readable.getReader();
  const parts = []; let n = 0;
  for (;;) {
    const { value, done } = await r.read();
    if (done) break;
    n += value.length;
    if (n > limit) { r.cancel().catch(() => {}); throw new Error('too big'); }
    parts.push(value);
  }
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const finite = v => typeof v === 'number' && Number.isFinite(v);
// A camera is { pos: [x, y, z], look: [x, y, z], fov } in grid cells.
export function checkCamera(c) {
  if (!c || typeof c !== 'object') return null;
  const p3 = v => Array.isArray(v) && v.length === 3 && v.every(finite) ? v.map(x => Math.round(Math.max(-5000, Math.min(5000, x)) * 1000) / 1000) : null;
  const pos = p3(c.pos), look = p3(c.look);
  if (!pos || !look) return null;
  const fov = finite(c.fov) ? Math.max(15, Math.min(90, c.fov)) : 35;
  return { pos, look, fov };
}

export async function packShare(scene, camera) {
  const body = { format: SHARE_FORMAT, version: SHARE_VERSION, scene };
  const cam = checkCamera(camera);
  if (cam) body.camera = cam;
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  return toB64url(await pipe(bytes, new CompressionStream('deflate-raw')));
}

// Takes the text after "#s=" (or a whole link) and gives back { ok, scene, camera } or { ok: false, code }.
export async function unpackShare(text) {
  let data = String(text || '');
  const m = data.match(/[#&]s=([A-Za-z0-9_-]+)/);
  if (m) data = m[1];
  if (!/^[A-Za-z0-9_-]{4,}$/.test(data)) return { ok: false, code: 'notLink' };
  let json;
  try {
    const raw = await pipe(fromB64url(data), new DecompressionStream('deflate-raw'), MAX_UNPACKED);
    json = JSON.parse(new TextDecoder().decode(raw));
  } catch (e) {
    return { ok: false, code: e && e.message === 'too big' ? 'tooBig' : 'unreadable' };
  }
  if (!json || json.format !== SHARE_FORMAT || !json.scene || typeof json.scene !== 'object') return { ok: false, code: 'notShare' };
  if (json.version !== SHARE_VERSION) return { ok: false, code: 'version' };
  return { ok: true, scene: json.scene, camera: checkCamera(json.camera) };
}
