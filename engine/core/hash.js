// SHA-256 of a part file's text, as lowercase hex. Used to pin a scene to the exact part files it was made with.
// Returns null where the browser offers no hashing (pages served over plain http from another machine).
// Line endings count as \n (0.25): a copy whose lines end in \r\n, as git on Windows often makes, hashes the same.
export const lf = text => String(text).replace(/\r\n?/g, '\n');
export async function sha256Hex(text) {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) return null;
  const buf = await subtle.digest('SHA-256', new TextEncoder().encode(lf(text)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
