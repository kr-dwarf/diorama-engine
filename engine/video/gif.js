// A small GIF encoder for the video recorder: RGBA frames in, an animated GIF out.
// Each frame gets its own 256-color palette (median cut over 15-bit colors), and the GIF loops forever.
// No browser code, so tests run it too.

function bytesOut() {
  let buf = new Uint8Array(1 << 16), n = 0;
  const grow = k => { if (n + k <= buf.length) return; let m = buf.length * 2; while (m < n + k) m *= 2; const b = new Uint8Array(m); b.set(buf.subarray(0, n)); buf = b; };
  return {
    byte(v) { grow(1); buf[n++] = v & 255; },
    word(v) { grow(2); buf[n++] = v & 255; buf[n++] = (v >> 8) & 255; },
    bytes(a) { grow(a.length); buf.set(a, n); n += a.length; },
    str(s) { for (let i = 0; i < s.length; i++) this.byte(s.charCodeAt(i)); },
    done() { return buf.slice(0, n); },
  };
}

// Median cut: returns { palette: Uint8Array(256*3), index: Uint8Array(w*h) }
export function quantize(rgba, w, h) {
  const n = w * h;
  const hist = new Uint32Array(32768);
  const key = new Uint16Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const k = ((rgba[p] >> 3) << 10) | ((rgba[p + 1] >> 3) << 5) | (rgba[p + 2] >> 3);
    key[i] = k; hist[k]++;
  }
  const used = [];
  for (let k = 0; k < 32768; k++) if (hist[k]) used.push(k);
  const ch = (k, c) => (c === 0 ? k >> 10 : c === 1 ? (k >> 5) & 31 : k & 31);
  const boxOf = (lo, hi) => {
    let mn = [31, 31, 31], mx = [0, 0, 0], count = 0;
    for (let i = lo; i < hi; i++) { const k = used[i]; count += hist[k]; for (let c = 0; c < 3; c++) { const v = ch(k, c); if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v; } }
    const r = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
    const axis = r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2;
    return { lo, hi, count, axis, range: r[axis] };
  };
  const boxes = [boxOf(0, used.length)];
  while (boxes.length < 256) {
    let bi = -1, best = -1;
    for (let i = 0; i < boxes.length; i++) { const b = boxes[i]; if (b.hi - b.lo > 1 && b.range > 0) { const s = b.range * Math.sqrt(b.count); if (s > best) { best = s; bi = i; } } }
    if (bi < 0) break;
    const b = boxes[bi];
    const part = used.slice(b.lo, b.hi).sort((x, y) => ch(x, b.axis) - ch(y, b.axis) || x - y);
    for (let i = 0; i < part.length; i++) used[b.lo + i] = part[i];
    let half = b.count / 2, acc = 0, cut = b.lo + 1;
    for (let i = b.lo; i < b.hi - 1; i++) { acc += hist[used[i]]; if (acc >= half) { cut = i + 1; break; } }
    boxes.splice(bi, 1, boxOf(b.lo, cut), boxOf(cut, b.hi));
  }
  const palette = new Uint8Array(256 * 3);
  const look = new Uint8Array(32768);
  boxes.forEach((b, bi) => {
    let r = 0, g = 0, bl = 0, c = 0;
    for (let i = b.lo; i < b.hi; i++) { const k = used[i], m = hist[k]; r += ch(k, 0) * m; g += ch(k, 1) * m; bl += ch(k, 2) * m; c += m; look[k] = bi; }
    const f = v => Math.min(255, Math.round(((v / Math.max(1, c)) * 255) / 31));
    palette[bi * 3] = f(r); palette[bi * 3 + 1] = f(g); palette[bi * 3 + 2] = f(bl);
  });
  const index = new Uint8Array(n);
  for (let i = 0; i < n; i++) index[i] = look[key[i]];
  return { palette, index, colors: boxes.length };
}

// GIF's LZW with 8-bit pixels, written in sub-blocks of up to 255 bytes
export function lzw(index, out) {
  const MIN = 8, CLEAR = 256, END = 257;
  out.byte(MIN);
  let block = new Uint8Array(255), bn = 0, acc = 0, bits = 0;
  const flushByte = b => { block[bn++] = b; if (bn === 255) { out.byte(255); out.bytes(block); bn = 0; } };
  let size = MIN + 1;
  const emit = code => { acc |= code << bits; bits += size; while (bits >= 8) { flushByte(acc & 255); acc >>>= 8; bits -= 8; } };
  let dict = new Map(), next = END + 1;
  emit(CLEAR);
  let cur = index.length ? index[0] : 0;
  for (let i = 1; i < index.length; i++) {
    const k = index[i], key = cur * 256 + k;
    const hit = dict.get(key);
    if (hit !== undefined) { cur = hit; continue; }
    emit(cur);
    if (next < 4096) {
      dict.set(key, next++);
      if (next > (1 << size) && size < 12) size++;
    } else {
      emit(CLEAR); dict = new Map(); next = END + 1; size = MIN + 1;
    }
    cur = k;
  }
  if (index.length) emit(cur);
  emit(END);
  if (bits > 0) flushByte(acc & 255);
  if (bn) { out.byte(bn); out.bytes(block.subarray(0, bn)); }
  out.byte(0);
}

export function createGifEncoder(width, height, { fps = 15 } = {}) {
  const w = width | 0, h = height | 0;
  if (w < 1 || h < 1 || w > 4096 || h > 4096) throw new Error('GIF size must be 1 to 4096');
  const out = bytesOut();
  out.str('GIF89a'); out.word(w); out.word(h);
  out.byte(0x70); // no global color table, 8-bit color resolution
  out.byte(0); out.byte(0);
  // Loop forever (NETSCAPE2.0)
  out.byte(0x21); out.byte(0xff); out.byte(11); out.str('NETSCAPE2.0'); out.byte(3); out.byte(1); out.word(0); out.byte(0);
  let frames = 0, err = 0;
  const ideal = 100 / fps;
  return {
    get frames() { return frames; },
    addFrame(rgba) {
      if (!rgba || rgba.length < w * h * 4) throw new Error('frame has the wrong size');
      // Delays are in hundredths of a second; carry the rounding so the total time stays right
      const want = ideal + err, delay = Math.max(2, Math.round(want));
      err = want - delay;
      const { palette, index } = quantize(rgba, w, h);
      out.byte(0x21); out.byte(0xf9); out.byte(4); out.byte(0x04); out.word(delay); out.byte(0); out.byte(0);
      out.byte(0x2c); out.word(0); out.word(0); out.word(w); out.word(h);
      out.byte(0x87); // local color table, 256 entries
      out.bytes(palette);
      lzw(index, out);
      frames++;
    },
    finish() { out.byte(0x3b); return out.done(); },
  };
}
