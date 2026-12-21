// 0.75: weather and time. In rain people without an umbrella hurry, and those on the way to a bench, the water or a
// sight think again; those already there leave. Snow and fog slow everyone down. The season sets the daylight: in
// winter people want to be home an hour sooner, in spring and autumn a little sooner, and benches, fishing and sights
// end earlier in the evening. Each season has its own outings: spring benches, sights and flowers, autumn sights,
// winter shops and home. Summer and clear weather are the measure, so they are exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';
import { DUSK, weatherPace } from '../../engine/systems/people.js';

async function town(name, season, weather = 'clear', hour = 7) {
  const e = makeEngine(); await e.loadScene(readScene(name));
  e.setSeason(season); e.setWeather(weather);
  e.clock.setDay(2); e.clock.set(hour); e.clock.setSpeed(120); e.clock.play(true);
  return e;
}
const OUTDOOR = ['sit', 'fish', 'visit'];

test('0.75: the season sets when people want to be home; summer is as before', async () => {
  assert.equal(DUSK.summer, 19.5);
  const backs = {};
  for (const s of ['summer', 'spring', 'autumn', 'winter']) {
    const e = await town('world-square', s);
    backs[s] = e.peopleState().map(p => p.day.back);
  }
  backs.summer.forEach((b, i) => {
    assert.ok(Math.abs(backs.winter[i] - (b - 1)) < 1e-9, 'winter an hour sooner');
    assert.ok(Math.abs(backs.autumn[i] - (b - 0.5)) < 1e-9, 'autumn half an hour sooner');
    assert.ok(Math.abs(backs.spring[i] - (b - 0.4)) < 1e-9, 'spring a little sooner');
  });
  // In clear weather nobody walks faster or slower
  for (const w of ['clear', 'cloudy']) assert.equal(weatherPace({ umbrella: false }, { weather: w, intensity: 1 }), 1);
  // Light rain is no rain
  assert.equal(weatherPace({ umbrella: false }, { weather: 'rain', intensity: 0.1 }), 1);
});

test('0.75: in rain those without an umbrella hurry, and nobody stays on a bench or goes to one', async () => {
  const e = await town('world-square', 'summer', 'clear', 10.5);
  e.step(1200);
  e.setWeather('rain'); e.setWeatherIntensity(0.8);
  let hurried = 0, wrong = 0;
  for (let k = 0; k < 20; k++) {
    e.step(300);
    for (const p of e.peopleState()) { if (p.hurry) hurried++; if (p.hurry && p.umbrella) wrong++; }
  }
  const ps = e.peopleState();
  assert.ok(hurried > 0, 'some hurry');
  assert.equal(wrong, 0, 'nobody with an umbrella hurries');
  assert.ok(ps.reduce((s, p) => s + p.replans + p.rainedOff, 0) >= 1, 'someone gave up a bench, the water or a sight');
  const out = ps.filter(p => p.goal && OUTDOOR.includes(p.goal.act));
  assert.equal(out.length, 0, out.map(p => `${p.id}:${p.goal.act}:${p.state}`).join(' '));
  // In snow and fog people go slower, and nobody hurries
  assert.equal(weatherPace({ umbrella: false }, { weather: 'snow', intensity: 0.8 }), 0.8);
  assert.equal(weatherPace({ umbrella: false }, { weather: 'fog', intensity: 0.8 }), 0.9);
  e.setWeather('snow');
  e.step(600);
  assert.ok(!e.peopleState().some(p => p.hurry), 'nobody hurries in snow');
});

test('0.75: on winter evenings more people are home and fewer sit out; spring brings more flowers', async () => {
  const day = async (name, season) => {
    const e = await town(name, season);
    let home = 0, n = 0, sitLate = 0;
    const flowers = new Set();
    for (let k = 0; k < 66; k++) {
      e.step(600);
      const h = e.clock.time, ps = e.peopleState();
      if (h > 18 && h < 19.5) { home += ps.filter(p => p.goal && p.goal.act === 'home' && p.state === 'inside').length / ps.length; n++; }
      if (h > 18.2 && h < 22) sitLate += ps.filter(p => p.goal && p.goal.act === 'sit' && p.state === 'do').length;
      for (const p of ps) if (p.carry === 'flowers') flowers.add(`${p.id}:${p.trips}`);
      for (const p of ps) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
    }
    return { home: home / n, sitLate, flowers: flowers.size };
  };
  const summer = await day('world-square', 'summer'), winter = await day('world-square', 'winter');
  assert.ok(winter.home > summer.home, `home ${winter.home} vs ${summer.home}`);
  assert.ok(winter.sitLate < summer.sitLate, `late on benches ${winter.sitLate} vs ${summer.sitLate}`);
  const spring = await day('world-square', 'spring');
  const s2 = await day('city-1980s', 'summer'), p2 = await day('city-1980s', 'spring');
  assert.ok(spring.flowers + p2.flowers > summer.flowers + s2.flowers, `flowers ${spring.flowers + p2.flowers} vs ${summer.flowers + s2.flowers}`);
});

test('0.75: the same start in winter rain gives the same day', async () => {
  const run = async () => {
    const e = await town('world-square', 'winter', 'rain', 9);
    e.setWeatherIntensity(0.7);
    e.step(3000);
    return e.peopleState().map(p => `${p.id}:${p.x.toFixed(3)},${p.z.toFixed(3)}:${p.state}:${p.replans}:${p.rainedOff}`).join(' ');
  };
  assert.equal(await run(), await run());
});
