// Render the real graph offline in Chrome. No device input or speaker output.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const source = await readFile(new URL('./axo-hatchery-sound.js', import.meta.url), 'utf8');
const browser = await chromium.launch({channel: process.env.AXO_CHROME_CHANNEL || 'chrome', headless: true});
try {
  const page = await browser.newPage();
  await page.route('http://127.0.0.1/**', request => request.fulfill(
    request.request().url().endsWith('.js') ? {contentType: 'text/javascript', body: source}
      : {contentType: 'text/html', body: '<title>Reveal FX</title>'}
  ));
  await page.goto('http://127.0.0.1/');
  const results = await page.evaluate(async () => {
    const {createRevealSound} = await import('/sound.js');
    let rendering;
    const rate = 32000;
    window.AudioContext = class extends OfflineAudioContext {
      constructor() { super(2, 1.65 * rate, rate); rendering = this; }
      get state() { return 'running'; }
    };
    const locked = createRevealSound();
    locked.cue('burst');
    if (rendering) throw Error('Audio created before a gesture');
    locked.setMuted(true);
    const muted = createRevealSound();
    muted.unlock();
    if (!muted.muted || rendering) throw Error('Mute did not persist');
    const render = async (name, index, rarity) => {
      const fx = createRevealSound();
      fx.setMuted(false);
      if (name === 'skip' || name === 'replay') {
        fx.cue('charge');
        fx.stop();
        if (name === 'replay') fx.cue('burst');
      } else fx.cue(name, index, rarity);
      const buffer = await rendering.startRendering();
      const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
      let peak = 0, last = 0, early = 0, late = 0, crossings = 0;
      for (let i = 0; i < left.length; i++) {
        const sample = Math.max(Math.abs(left[i]), Math.abs(right[i]));
        peak = Math.max(sample, peak);
        if (sample > .0003) last = i / rate;
        if (i < rate * .2) early += sample;
        if (i > rate * 1.1) late += sample;
        if (left[i] > .006 && left[i - 1] <= .006) crossings++;
      }
      return {peak, last, early, late, crossings};
    };
    const cues = {};
    for (const name of ['charge', 'crack', 'burst', 'evolve', 'finish', 'skip', 'replay'])
      cues[name] = await render(name);
    cues.pets = [];
    for (let i = 0; i < 10; i++) cues.pets.push(await render('pet', i));
    cues.traits = [];
    for (const rarity of ['Common', 'Uncommon', 'Rare']) cues.traits.push(await render('trait', 0, rarity));
    window.AudioContext = window.webkitAudioContext = undefined;
    const silent = createRevealSound();
    silent.unlock();
    silent.cue('charge');
    silent.stop();
    return cues;
  });
  const {pets, traits, skip, ...others} = results;
  for (const sound of [...pets, ...traits, ...Object.values(others)]) {
    assert.ok(sound.peak > .01 && sound.peak < .95);
    assert.ok(sound.last > .075 && sound.last < 1.55);
  }
  assert.ok(skip.last < .02);
  assert.ok(results.charge.late > results.charge.early * 3);
  assert.ok(results.crack.last < .29);
  assert.ok(results.burst.last > .73 && results.evolve.last > 1.21);
  assert.equal(new Set(pets.map(p => p.last + '/' + p.crossings)).size, 10);
  assert.ok(traits[2].last > traits[1].last && traits[1].last > traits[0].last);
  console.log('PASS Hatchery reveal sound, 10 pet calls, 3 trait tiers, mute, cancellation and replay');
} finally { await browser.close(); }
