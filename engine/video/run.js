// Plays a checked video script on an engine, frame by frame, at the world's fixed step.
// The browser recorder hands each frame's pixels to an encoder; tests run the same loop without pixels.
import { createDirector, frameCount, stepsAt, sizeOf } from './script.js';

const STEPS_PER_SECOND = 60;

// Applies one cue or the start settings through the engine's own edits (they go into the replay log too)
export function applySetting(engine, set) {
  const c = engine.clock;
  if (set.season !== undefined) engine.setSeason(set.season);
  if (set.weather !== undefined) engine.setWeather(set.weather);
  if (set.intensity !== undefined) engine.setWeatherIntensity(set.intensity);
  if (c && set.time !== undefined) c.set(set.time);
  if (c && set.speed !== undefined) c.setSpeed(set.speed);
  if (c && set.play !== undefined) c.play(set.play);
}

// engine: the engine; script: a checked script (see checkScript).
// opts: { width, height (default from the script), replayLog (for source "replay"), signal, onFrame(pixels, i, total) }
export async function runScript(engine, script, opts = {}) {
  const [sw, sh] = sizeOf(script);
  const total = frameCount(script);
  let session = null;
  if (script.source === 'replay') {
    if (!opts.replayLog) throw new Error('a replay video needs a replay log');
    session = await engine.replaySession(opts.replayLog);
    if (!session.ok) throw new Error('the replay could not be read');
  }
  const cap = engine.beginCapture({ width: opts.width || sw, height: opts.height || sh });
  let done = 0;
  try {
    if (!session) applySetting(engine, script.start || {});
    const director = createDirector(script, cap.world);
    const startStep = engine.stepCount;
    // A replay video spreads the whole replay over the video: each frame moves the world on by the same number of steps
    const replaySteps = session ? Math.max(session.steps, session.lastStep) : 0;
    for (let i = 0; i < total; i++) {
      if (opts.signal && opts.signal.aborted) break;
      let alpha = 1;
      if (session) {
        await session.advanceTo(Math.round((replaySteps * i) / Math.max(1, total - 1)), cap.runSteps);
      } else {
        for (const cue of director.cuesFor(i)) applySetting(engine, cue);
        // The picture shows the world between the last two steps run, at alpha. Between steps (frac > 0) that means
        // running one step past the frame's time (0.55: before, frames at 24 or 25 fps were drawn by turns half a
        // step early and on time, so moving things went in little jumps)
        const { whole, frac } = stepsAt(script, i);
        const past = frac > 1e-9;
        cap.runTo(startStep + whole + (past ? 1 : 0));
        alpha = past ? frac : 1;
      }
      const cam = director.frame(i);
      const px = cap.draw(cam, 1 / script.fps, alpha);
      done = i + 1;
      if (opts.onFrame) await opts.onFrame(px, i, total, cam);
    }
  } finally {
    cap.end();
  }
  return { frames: done, total, steps: engine.stepCount, seconds: done / script.fps, stepsPerSecond: STEPS_PER_SECOND };
}
