import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';
import { checkScript, createDirector, presetScript, frameCount, stepsAt, SIZES } from '../../engine/video/script.js';
import { runScript } from '../../engine/video/run.js';
import { createGifEncoder, quantize } from '../../engine/video/gif.js';
import { createWebmWriter, readEbml, IDS } from '../../engine/video/webm.js';
import { packShare, unpackShare, checkCamera } from '../../engine/video/share.js';

const harborWorld = e => ({ w: e.ground.width, d: e.ground.depth, movers: e.moversState().map(m => m.id).concat(e.peopleState().map(p => p.id)) });

test('scripts: defaults, problems and warnings', () => {
  const ok = checkScript({ duration: 5, shots: [{ camera: { type: 'orbit' } }] }, { w: 40, d: 30 });
  assert.equal(ok.ok, true);
  assert.equal(ok.script.fps, 30);
  assert.equal(ok.script.size, '1280x720');
  assert.equal(ok.script.source, 'live');
  assert.equal(frameCount(ok.script), 150);

  const bad = checkScript({ fps: 7, size: '999x1', duration: 500, shots: [{ at: 0, camera: { type: 'spin' } }], cues: [{ at: 2, weather: 'hail' }, { at: 1 }] }, { w: 40, d: 30 });
  assert.equal(bad.ok, false);
  const codes = bad.problems.map(p => p.code).sort();
  for (const c of ['fps', 'size', 'duration', 'cameraType', 'weather', 'emptyCue']) assert.ok(codes.includes(c), `missing ${c} in ${codes}`);

  const warn = checkScript({ shots: [{ camera: { type: 'follow', target: 'nobody-here' } }] }, { w: 40, d: 30, movers: ['bus-1'] });
  assert.equal(warn.ok, true);
  assert.equal(warn.warnings[0].code, 'noTarget');

  const noRep = checkScript({ source: 'replay' }, { hasReplay: false });
  assert.equal(noRep.ok, false);
  assert.equal(checkScript('nope').ok, false);
  assert.equal(stepsAt({ fps: 24 }, 1).whole, 2);
  assert.ok(Math.abs(stepsAt({ fps: 24 }, 1).frac - 0.5) < 1e-9);
  assert.deepEqual(SIZES['1080x1920'], [1080, 1920]);
});

test('every ready-made script passes its own check on the harbor', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('harbor'));
  const world = { ...harborWorld(e), hasReplay: true };
  const listed = [...e.moversState(), ...e.peopleState().map(p => ({ id: p.id, travel: 'foot' }))];
  for (const name of ['tour', 'follow', 'dayToNight', 'timelapse']) {
    const r = checkScript(presetScript(name, { w: world.w, d: world.d, movers: listed }), world);
    assert.equal(r.ok, true, `${name}: ${JSON.stringify(r.problems)}`);
    assert.equal(r.warnings.length, 0, `${name}: ${JSON.stringify(r.warnings)}`);
  }
});

test('the director: orbit, fly, blends, frames in order and the same path every time', () => {
  const { script } = checkScript({
    duration: 4, fps: 12,
    shots: [
      { at: 0, ease: 'linear', camera: { type: 'orbit', target: [20, 15], radius: 10, height: 5, from: 0, to: 90 } },
      { at: 2, blend: 1, camera: { type: 'fly', from: { pos: [0, 5, 0], look: [20, 0, 15] }, to: { pos: [40, 5, 30], look: [20, 0, 15] } } },
    ],
  }, { w: 40, d: 30 });
  const world = { w: 40, d: 30, heightAt: () => 0 };
  const path = () => { const d = createDirector(script, world); return Array.from({ length: d.total }, (_, i) => d.frame(i)); };
  const a = path(), b = path();
  assert.deepEqual(a, b);
  assert.equal(a.length, 48);
  assert.deepEqual(a[0].pos, [20, 5, 25]); // angle 0: straight south of the target
  assert.deepEqual(a[0].look, [20, 0, 15]);
  // Halfway into the blend the camera is between the orbit's last spot and the fly path
  const end = a[23].pos, fly = [10, 5, 7.5];
  const mid = a[30].pos;
  for (let j = 0; j < 3; j++) assert.ok(mid[j] >= Math.min(end[j], fly[j]) - 3 && mid[j] <= Math.max(end[j], fly[j]) + 3);
  assert.deepEqual(a[47].look, [20, 0, 15]);
  const d = createDirector(script, world);
  assert.throws(() => d.frame(3), /order/);
});

test('a live video runs the world at the fixed step, applies cues on time and follows a bus', async () => {
  const run = async () => {
    const e = makeEngine();
    await e.loadScene(readScene('harbor'));
    const bus = e.moversState().find(m => m.part.startsWith('bus'));
    const raw = {
      duration: 3, fps: 20, start: { time: 9, play: true, speed: 600, weather: 'clear' },
      shots: [{ at: 0, camera: { type: 'follow', target: bus.id, distance: 5, height: 2 } }],
      cues: [{ at: 1.5, weather: 'rain' }],
    };
    const { ok, script, problems } = checkScript(raw, harborWorld(e));
    assert.equal(ok, true, JSON.stringify(problems));
    const before = e.stepCount;
    const seen = [];
    const res = await runScript(e, script, { onFrame: (px, i, total, cam) => { seen.push({ px, i, total, weather: e.weather.type, cam, at: e.track(bus.id) }); } });
    return { e, res, seen, before, bus };
  };
  const one = await run();
  assert.equal(one.res.frames, 60);
  assert.equal(one.seen[0].px, null); // no WebGL in tests
  assert.equal(one.e.stepCount - one.before, 177); // frame 59 is at 2.95 s
  assert.equal(one.seen[29].weather, 'clear');
  assert.equal(one.seen[30].weather, 'rain');
  assert.equal(one.e.recording, false);
  // The camera stays close behind the bus
  for (const f of one.seen.slice(10)) {
    const dx = f.cam.look[0] - f.at.x, dz = f.cam.look[2] - f.at.z;
    assert.ok(Math.hypot(dx, dz) < 4, `camera look ${f.cam.look} far from bus ${f.at.x},${f.at.z}`);
  }
  // The same scene and script give the same world and the same camera
  const two = await run();
  assert.deepEqual(two.e.moversState(), one.e.moversState());
  assert.deepEqual(two.seen.map(f => f.cam), one.seen.map(f => f.cam));
  // The recording went into the replay log like any other edit
  const ops = one.e.replayLog().events.map(ev => ev.op);
  assert.ok(ops.includes('weather') && ops.includes('play'));
});

test('a replay video builds the scene again over the length of the video', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.7', ground: { width: 20, depth: 16 }, parts: [], movers: [] });
  e.clock.play(true);
  for (let i = 0; i < 6; i++) {
    e.step(30);
    const r = await e.place('tree-basic@1', { gx: 2 + i * 2, gz: 4 }, {}, 0);
    assert.equal(r.ok, true);
  }
  e.step(30);
  const log = e.replayLog();
  const { script } = checkScript(presetScript('timelapse', { w: 20, d: 16 }), { w: 20, d: 16, hasReplay: true });
  const counts = [];
  const res = await runScript(e, { ...script, duration: 2, fps: 10 }, { replayLog: log, onFrame: () => counts.push(e.count) });
  assert.equal(res.frames, 20);
  assert.equal(counts[0], 0);
  assert.equal(counts[counts.length - 1], 6);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] >= counts[i - 1]);
  assert.equal(e.stepCount, log.steps);
});

test('the camera in cells round-trips, and track finds movers and parts', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('harbor'));
  const v = { pos: [10, 12, 40], look: [20, 0, 15], fov: 40 };
  assert.equal(e.setView(v), true);
  const back = e.view();
  for (let j = 0; j < 3; j++) { assert.ok(Math.abs(back.pos[j] - v.pos[j]) < 0.01); assert.ok(Math.abs(back.look[j] - v.look[j]) < 0.01); }
  assert.equal(back.fov, 40);
  e.step(60);
  const m = e.moversState()[0];
  const t = e.track(m.id);
  assert.ok(t && Number.isFinite(t.x) && Number.isFinite(t.heading));
  assert.ok(Math.hypot(t.x - m.pos.x, t.z - m.pos.z) < 1.5, `track ${t.x},${t.z} vs pose ${m.pos.x},${m.pos.z}`);
  const part = readScene('harbor').parts[0];
  assert.ok(e.track(part.id));
  assert.equal(e.track('no-such-thing'), null);
});

// A small GIF reader, enough to check the encoder
function readGif(bytes) {
  let o = 6;
  const word = () => { const v = bytes[o] | (bytes[o + 1] << 8); o += 2; return v; };
  const w = word(), h = word(), flags = bytes[o++]; o += 2;
  if (flags & 0x80) o += 3 * (2 << (flags & 7));
  const frames = [];
  let delay = 0;
  while (o < bytes.length) {
    const b = bytes[o++];
    if (b === 0x3b) break;
    if (b === 0x21) {
      const label = bytes[o++];
      if (label === 0xf9) { o++; o++; delay = bytes[o] | (bytes[o + 1] << 8); o += 3; o++; continue; }
      while (bytes[o]) o += bytes[o] + 1;
      o++;
      continue;
    }
    assert.equal(b, 0x2c);
    o += 8;
    const f = bytes[o++];
    const pal = bytes.slice(o, o + 3 * (2 << (f & 7)));
    o += pal.length;
    const min = bytes[o++];
    const data = [];
    while (bytes[o]) { const n = bytes[o++]; for (let i = 0; i < n; i++) data.push(bytes[o + i]); o += n; }
    o++;
    // LZW decode
    const clear = 1 << min, end = clear + 1;
    let size = min + 1, dict = [], prev = null, bit = 0;
    const reset = () => { dict = []; for (let i = 0; i < clear; i++) dict[i] = [i]; dict[clear] = []; dict[end] = []; size = min + 1; prev = null; };
    reset();
    const out = [];
    for (;;) {
      let code = 0;
      for (let i = 0; i < size; i++) { const byte = data[(bit + i) >> 3]; if (byte === undefined) throw new Error('ran out'); code |= ((byte >> ((bit + i) & 7)) & 1) << i; }
      bit += size;
      if (code === clear) { reset(); continue; }
      if (code === end) break;
      let entry;
      if (code < dict.length) entry = dict[code];
      else if (code === dict.length && prev) entry = [...prev, prev[0]];
      else throw new Error(`bad code ${code}`);
      out.push(...entry);
      if (prev) { dict.push([...prev, entry[0]]); if (dict.length === (1 << size) && size < 12) size++; }
      prev = entry;
    }
    frames.push({ delay, pal, idx: out });
  }
  return { w, h, frames };
}

test('GIF: frames come back with their colors, and long runs of noise survive the code table filling up', () => {
  const w = 64, h = 48;
  const frameA = new Uint8Array(w * h * 4), frameB = new Uint8Array(w * h * 4);
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32;
  for (let i = 0; i < w * h; i++) {
    // A: 4 flat colors (exact); B: noise from 200 colors on 8-step levels
    const q = (i % w < w / 2 ? 0 : 1) + (Math.floor(i / w) < h / 2 ? 0 : 2);
    const ca = [[255, 0, 0], [0, 128, 255], [40, 200, 40], [248, 248, 248]][q];
    frameA.set([...ca, 255], i * 4);
    const k = Math.floor(rnd() * 200);
    frameB.set([(k % 10) * 24, Math.floor(k / 10) * 8, 120, 255], i * 4);
  }
  const g = createGifEncoder(w, h, { fps: 15 });
  g.addFrame(frameA); g.addFrame(frameB); g.addFrame(frameA);
  const bytes = g.finish();
  assert.equal(String.fromCharCode(...bytes.slice(0, 6)), 'GIF89a');
  const gif = readGif(bytes);
  assert.equal(gif.w, w); assert.equal(gif.h, h);
  assert.equal(gif.frames.length, 3);
  assert.deepEqual(gif.frames.map(f => f.delay), [7, 6, 7]); // 1/15 s each, rounding carried over
  for (const [n, src] of [[0, frameA], [1, frameB], [2, frameA]]) {
    const f = gif.frames[n];
    assert.equal(f.idx.length, w * h);
    let worst = 0;
    for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(f.pal[f.idx[i] * 3 + c] - src[i * 4 + c]));
    assert.ok(worst <= 8, `frame ${n} is off by ${worst}`);
  }
  const q = quantize(frameA, w, h);
  assert.equal(q.colors, 4);
});

test('WebM: a file the reader can walk, with key frames, cue points and times in order', () => {
  const mux = createWebmWriter({ width: 320, height: 180, codec: 'V_VP9', fps: 30 });
  for (let i = 0; i < 90; i++) mux.add(new Uint8Array([i, i, i, 1, 2, 3]), Math.round((i * 1e6) / 30), i % 30 === 0);
  const bytes = mux.finish();
  const top = readEbml(bytes);
  assert.deepEqual(top.map(t => t.id), [IDS.EBML, IDS.Segment]);
  const head = readEbml(bytes, top[0].body, top[0].body + top[0].size);
  const docType = head.find(x => x.id === 0x4282);
  assert.equal(new TextDecoder().decode(bytes.slice(docType.body, docType.body + docType.size)), 'webm');
  const seg = top[1];
  const kids = readEbml(bytes, seg.body, seg.body + seg.size);
  assert.deepEqual([...new Set(kids.map(k => k.id))], [IDS.SeekHead, IDS.Info, IDS.Tracks, IDS.Cluster, IDS.Cues]);
  const clusters = kids.filter(k => k.id === IDS.Cluster);
  assert.equal(clusters.length, 3);
  let blocks = 0, keys = 0, last = -1;
  for (const c of clusters) {
    const inner = readEbml(bytes, c.body, c.body + c.size);
    const tc = inner.find(x => x.id === IDS.Timecode);
    let base = 0; for (let i = 0; i < tc.size; i++) base = base * 256 + bytes[tc.body + i];
    for (const b of inner.filter(x => x.id === IDS.SimpleBlock)) {
      const rel = new DataView(bytes.buffer, bytes.byteOffset + b.body + 1, 2).getInt16(0);
      const t = base + rel;
      assert.ok(t >= last); last = t;
      if (bytes[b.body + 3] & 0x80) keys++;
      blocks++;
    }
  }
  assert.equal(blocks, 90); assert.equal(keys, 3);
  assert.equal(last, 2967);
  // Each cue points at a cluster
  const cues = readEbml(bytes, kids.find(k => k.id === IDS.Cues).body, kids.find(k => k.id === IDS.Cues).body + kids.find(k => k.id === IDS.Cues).size);
  assert.equal(cues.length, 3);
  for (const cp of cues) {
    const tp = readEbml(bytes, cp.body, cp.body + cp.size).find(x => x.id === IDS.CueTrackPositions);
    const pos = readEbml(bytes, tp.body, tp.body + tp.size).find(x => x.id === IDS.CueClusterPosition);
    let v = 0; for (let i = 0; i < pos.size; i++) v = v * 256 + bytes[pos.body + i];
    assert.equal(readEbml(bytes, seg.body + v, seg.body + v + 4 + 8)[0].id, IDS.Cluster);
  }
  assert.throws(() => mux.add(new Uint8Array(1), 0, true), /order/);
});

test('share links: a scene and its camera round-trip, and bad links are turned away', async () => {
  const scene = readScene('harbor');
  const cam = { pos: [10, 20, 30], look: [20, 0, 15], fov: 40 };
  const data = await packShare(scene, cam);
  assert.match(data, /^[A-Za-z0-9_-]+$/);
  assert.ok(data.length < JSON.stringify(scene).length / 2, 'the link is packed');
  const back = await unpackShare(`https://example.test/index.html#s=${data}`);
  assert.equal(back.ok, true);
  assert.deepEqual(back.scene, scene);
  assert.deepEqual(back.camera, cam);
  const e = makeEngine();
  const r = await e.loadScene(back.scene);
  assert.equal(r.skipped, 0);

  assert.equal((await unpackShare('#s=!!')).code, 'notLink');
  assert.equal((await unpackShare('#s=AAAAAAAA')).code, 'unreadable');
  // A link that would unpack to more than 4 MB is not opened
  const huge = await packShare({ pad: 'x'.repeat(5 * 1024 * 1024) });
  assert.equal((await unpackShare(huge)).code, 'tooBig');
  const other = await packShare(scene);
  assert.equal((await unpackShare(other)).camera, null);
  assert.equal(checkCamera({ pos: [1, 2], look: [1, 2, 3] }), null);
  assert.equal(checkCamera({ pos: [1, 2, 3], look: [1, 2, 3], fov: 500 }).fov, 90);
});
