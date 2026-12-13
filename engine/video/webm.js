// A small WebM writer for the video recorder: encoded VP8 or VP9 frames in (from the browser's VideoEncoder),
// one .webm file out, with a seek table and cue points so players can jump around in it.
// No browser code, so tests run it too.

const enc = new TextEncoder();
function sizeVint(n) {
  let len = 1;
  while (len < 8 && n >= 2 ** (7 * len) - 1) len++;
  const out = new Uint8Array(len);
  let v = n;
  for (let i = len - 1; i >= 0; i--) { out[i] = v % 256; v = Math.floor(v / 256); }
  out[0] |= 1 << (8 - len);
  return out;
}
function idBytes(id) { const b = []; while (id > 0) { b.unshift(id & 255); id = Math.floor(id / 256); } return Uint8Array.from(b); }
function uint(v, width) {
  let len = width || 1;
  if (!width) while (len < 8 && v >= 2 ** (8 * len)) len++;
  const out = new Uint8Array(len);
  for (let i = len - 1; i >= 0; i--) { out[i] = v % 256; v = Math.floor(v / 256); }
  return out;
}
function cat(parts) {
  let n = 0; for (const p of parts) n += p.length;
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const el = (id, body) => cat([idBytes(id), sizeVint(body.length), body]);
const elUint = (id, v, width) => el(id, uint(v, width));
const elStr = (id, s) => el(id, enc.encode(s));
const elF64 = (id, v) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return el(id, b); };

export const IDS = {
  EBML: 0x1a45dfa3, Segment: 0x18538067, SeekHead: 0x114d9b74, Seek: 0x4dbb, SeekID: 0x53ab, SeekPosition: 0x53ac,
  Info: 0x1549a966, TimecodeScale: 0x2ad7b1, Duration: 0x4489, MuxingApp: 0x4d80, WritingApp: 0x5741,
  Tracks: 0x1654ae6b, TrackEntry: 0xae, TrackNumber: 0xd7, TrackUID: 0x73c5, TrackType: 0x83, CodecID: 0x86,
  FlagLacing: 0x9c, DefaultDuration: 0x23e383, Video: 0xe0, PixelWidth: 0xb0, PixelHeight: 0xba,
  Cluster: 0x1f43b675, Timecode: 0xe7, SimpleBlock: 0xa3,
  Cues: 0x1c53bb6b, CuePoint: 0xbb, CueTime: 0xb3, CueTrackPositions: 0xb7, CueTrack: 0xf7, CueClusterPosition: 0xf1,
};

export function createWebmWriter({ width, height, codec = 'V_VP9', fps = 30 } = {}) {
  if (!['V_VP8', 'V_VP9'].includes(codec)) throw new Error('codec must be V_VP8 or V_VP9');
  const clusters = []; // { time, blocks: [Uint8Array] }
  let cur = null, lastMs = 0, count = 0;
  return {
    get frames() { return count; },
    // data: the encoded frame; timeUs: its time in microseconds; key: whether it is a key frame
    add(data, timeUs, key) {
      const ms = Math.max(0, Math.round(timeUs / 1000));
      if (ms < lastMs) throw new Error('frames must come in time order');
      lastMs = ms;
      if (!cur || (key && ms - cur.time >= 1000) || ms - cur.time > 30000) { cur = { time: ms, blocks: [] }; clusters.push(cur); }
      const head = new Uint8Array(4);
      head[0] = 0x81; // track 1
      new DataView(head.buffer).setInt16(1, ms - cur.time);
      head[3] = key ? 0x80 : 0;
      cur.blocks.push(el(IDS.SimpleBlock, cat([head, data])));
      count++;
    },
    finish() {
      const durMs = count ? lastMs + 1000 / fps : 0;
      const header = el(IDS.EBML, cat([
        elUint(0x4286, 1), elUint(0x42f7, 1), elUint(0x42f2, 4), elUint(0x42f3, 8),
        elStr(0x4282, 'webm'), elUint(0x4287, 4), elUint(0x4285, 2),
      ]));
      const info = el(IDS.Info, cat([elUint(IDS.TimecodeScale, 1000000), elF64(IDS.Duration, durMs), elStr(IDS.MuxingApp, 'diorama-engine'), elStr(IDS.WritingApp, 'diorama-engine')]));
      const tracks = el(IDS.Tracks, el(IDS.TrackEntry, cat([
        elUint(IDS.TrackNumber, 1), elUint(IDS.TrackUID, 1), elUint(IDS.TrackType, 1), elStr(IDS.CodecID, codec), elUint(IDS.FlagLacing, 0),
        elUint(IDS.DefaultDuration, Math.round(1e9 / fps)),
        el(IDS.Video, cat([elUint(IDS.PixelWidth, width), elUint(IDS.PixelHeight, height)])),
      ])));
      const clusterBytes = clusters.map(c => el(IDS.Cluster, cat([elUint(IDS.Timecode, c.time), ...c.blocks])));
      // The seek table has a fixed size (8-byte positions), so the offsets can be worked out before it is written
      const seekHead = pos => el(IDS.SeekHead, cat([
        [IDS.Info, pos.info], [IDS.Tracks, pos.tracks], [IDS.Cues, pos.cues],
      ].map(([id, p]) => el(IDS.Seek, cat([el(IDS.SeekID, idBytes(id)), elUint(IDS.SeekPosition, p, 8)])))));
      const shLen = seekHead({ info: 0, tracks: 0, cues: 0 }).length;
      const pos = { info: shLen, tracks: shLen + info.length };
      let o = pos.tracks + tracks.length;
      const clusterPos = clusterBytes.map(b => { const p = o; o += b.length; return p; });
      pos.cues = o;
      const cues = el(IDS.Cues, cat(clusters.map((c, i) => el(IDS.CuePoint, cat([
        elUint(IDS.CueTime, c.time), el(IDS.CueTrackPositions, cat([elUint(IDS.CueTrack, 1), elUint(IDS.CueClusterPosition, clusterPos[i], 8)])),
      ])))));
      const body = cat([seekHead(pos), info, tracks, ...clusterBytes, cues]);
      return cat([header, idBytes(IDS.Segment), sizeVint(body.length), body]);
    },
  };
}

// Reads the element tree back (tests use it to check the file)
export function readEbml(bytes, start = 0, end = bytes.length) {
  const out = [];
  let o = start;
  const vint = (keep) => {
    const b = bytes[o]; let len = 1;
    while (len <= 8 && !(b & (0x80 >> (len - 1)))) len++;
    let v = keep ? b : b & (0xff >> len);
    for (let i = 1; i < len; i++) v = v * 256 + bytes[o + i];
    o += len;
    return v;
  };
  while (o < end) {
    const at = o, id = vint(true), size = vint(false), body = o;
    out.push({ id, at, body, size });
    o = body + size;
  }
  return out;
}
