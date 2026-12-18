// The browser side of video mode: plays a script on the engine and turns the frames into a file.
// WebM goes through the browser's own VideoEncoder (VP9, or VP8) and the small writer in webm.js, so every
// frame lands at its exact time however slow the machine is. Browsers without VideoEncoder fall back to
// MediaRecorder, which records in real time. GIFs are made here with gif.js.
import { runScript } from './run.js';
import { createGifEncoder } from './gif.js';
import { createWebmWriter } from './webm.js';
import { sizeOf, GIF_MAX_SIDE, GIF_MAX_SECONDS } from './script.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
export const canEncode = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
export const canRecord = () => canEncode() || (typeof MediaRecorder === 'function' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype);

function fail(code, reason) { const e = new Error(reason); e.code = code; return e; }

async function pickCodec(width, height, fps) {
  const bitrate = Math.min(16e6, Math.max(1e6, Math.round(width * height * fps * 0.12)));
  // 0.55: the encoder in software first. Some graphics cards' own VP9 encoders give broken, flickering blocks;
  // the video is made frame by frame, not live, so the slower software encoder costs only a little waiting.
  const level = width * height * fps > 2228224 * 30 ? '41' : '40';
  for (const hw of ['prefer-software', undefined]) {
    for (const [codec, id] of [[`vp09.00.${level}.08`, 'V_VP9'], ['vp8', 'V_VP8']]) {
      const config = { codec, width, height, bitrate, framerate: fps, latencyMode: 'quality', ...(hw ? { hardwareAcceleration: hw } : {}) };
      try { if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, id }; } catch { /* try the next */ }
    }
  }
  return null;
}

// GIFs are kept small: at most GIF_MAX_SIDE pixels on the long side and 15 frames a second
export function gifPlan(script) {
  const [w, h] = sizeOf(script);
  const k = Math.min(1, GIF_MAX_SIDE / Math.max(w, h));
  const even = v => Math.max(2, Math.round(v / 2) * 2);
  return { width: even(w * k), height: even(h * k), fps: Math.min(script.fps, 15) };
}

// opts: { format: 'webm' | 'gif', replayLog, signal, onProgress(done, total) }
// Gives back { blob, ext, frames, seconds, how } or throws an error with a code.
export async function recordVideo(engine, script, opts = {}) {
  const format = opts.format === 'gif' ? 'gif' : 'webm';
  const progress = (i, n) => { if (opts.onProgress) opts.onProgress(i, n); };
  if (format === 'gif') {
    if (script.duration > GIF_MAX_SECONDS) throw fail('gifTooLong', `a GIF can be at most ${GIF_MAX_SECONDS} seconds`);
    const plan = gifPlan(script);
    const s = { ...script, fps: plan.fps };
    const gif = createGifEncoder(plan.width, plan.height, { fps: plan.fps });
    const res = await runScript(engine, s, {
      width: plan.width, height: plan.height, replayLog: opts.replayLog, signal: opts.signal,
      onFrame: async (px, i, n) => { if (px) gif.addFrame(px); progress(i + 1, n); await sleep(0); },
    });
    if (!gif.frames) throw fail('noFrames', 'no frames were drawn');
    return { blob: new Blob([gif.finish()], { type: 'image/gif' }), ext: 'gif', frames: res.frames, seconds: res.seconds, how: 'gif' };
  }

  const [w, h] = sizeOf(script);
  const fps = script.fps;
  const codec = canEncode() ? await pickCodec(w, h, fps) : null;
  if (codec) {
    const mux = createWebmWriter({ width: w, height: h, codec: codec.id, fps });
    let broken = null;
    const encoder = new VideoEncoder({
      output: chunk => { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); mux.add(b, chunk.timestamp, chunk.type === 'key'); },
      error: e => { broken = e; },
    });
    encoder.configure(codec.config);
    const every = Math.max(1, fps); // a key frame every second
    try {
      const res = await runScript(engine, script, {
        replayLog: opts.replayLog, signal: opts.signal,
        onFrame: async (px, i, n) => {
          if (broken) throw broken;
          if (!px) return;
          const frame = new VideoFrame(px, { format: 'RGBA', codedWidth: w, codedHeight: h, timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
          encoder.encode(frame, { keyFrame: i % every === 0 });
          frame.close();
          while (encoder.encodeQueueSize > 4) await sleep(4);
          progress(i + 1, n);
          await sleep(0);
        },
      });
      await encoder.flush();
      if (broken) throw broken;
      if (!mux.frames) throw fail('noFrames', 'no frames were drawn');
      return { blob: new Blob([mux.finish()], { type: 'video/webm' }), ext: 'webm', frames: res.frames, seconds: res.seconds, how: codec.id === 'V_VP9' ? 'vp9' : 'vp8' };
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }
  }

  // Fallback: MediaRecorder on a hidden canvas, one frame each 1/fps of a real second
  if (!canRecord()) throw fail('noRecorder', 'this browser cannot make videos');
  const types = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'];
  const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
  if (!type) throw fail('noRecorder', 'this browser cannot make videos');
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const stream = cv.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const chunks = [];
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round(w * h * fps * 0.12) });
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.start(1000);
  let res;
  try {
    res = await runScript(engine, script, {
      replayLog: opts.replayLog, signal: opts.signal,
      onFrame: async (px, i, n) => {
        const t0 = performance.now();
        if (px) { g.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), 0, 0); if (track.requestFrame) track.requestFrame(); }
        progress(i + 1, n);
        await sleep(Math.max(0, 1000 / fps - (performance.now() - t0)));
      },
    });
  } finally {
    await new Promise(r => { rec.onstop = r; if (rec.state !== 'inactive') rec.stop(); else r(); });
    track.stop();
  }
  const mp4 = type.startsWith('video/mp4');
  return { blob: new Blob(chunks, { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', frames: res.frames, seconds: res.seconds, how: 'realtime' };
}
