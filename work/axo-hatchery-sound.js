// Short procedural reveal effects. Form order matches the Arena's ten coats.
// Frequencies in Hz at the start, inflection and tail, duration, flutter, voice.
const chirrups = [
  [390, 824, 528, .21, 17, 'sine'],     // AXO bubbles
  [762, 1170, 685, .12, 27, 'sine'],    // Runner
  [397, 768, 432, .29, 8, 'triangle'],  // Cat
  [310, 624, 245, .16, 16, 'triangle'], // Shiba
  [170, 270, 162, .25, 30, 'triangle'], // Frog
  [584, 923, 460, .18, 19, 'sine'],     // Penguin
  [208, 309, 188, .31, 7, 'sine'],      // Capy
  [471, 961, 526, .22, 34, 'triangle'], // Bandit
  [227, 399, 157, .18, 12, 'triangle'], // Chad
  [231, 719, 386, .32, 20, 'sine']      // Ape
];

// The same envelope drives a pitched resonance or a swept band of air.
function design(name, index, rarity, emit) {
  switch (name) {
    case 'charge':
      // Rising pressure, two detuned glass edges, then a short vacuum.
      emit('air', 0, 1.49, 240, 760, 4700, .35, 1.34);
      emit('sine', 0, 1.48, 49, 94, 210, .115, 1.31);
      emit('sine', .11, 1.35, 474, 729, 1550, .050, 1.21, -.56);
      emit('sine', .14, 1.32, 481, 737, 1563, .043, 1.18, .56);
      emit('air', .84, .64, 1900, 4100, 6600, .095, .55, .28);
      break;
    case 'crack':
      // An uneven fracture across the shell, then loose chips hitting it.
      emit('triangle', 0, .10, 663, 273, 146, .19, .002);
      for (const [at, hz, pan] of [[0, 2910, -.2], [.026, 4880, .25], [.074, 2010, .44], [.138, 3730, -.52]]) {
        emit('air', at, .091, hz, hz * .87, hz * .43, .52 - at * 2, .001, pan);
        emit('sine', at, .067, hz * .49, hz * .43, hz * .4, .081 - at * .34, .001, pan);
      }
      break;
    case 'burst':
      // Low impact, a warm expanding shell resonance and a wide vapor tail.
      emit('sine', 0, .47, 186, 61, 43, .43, .006);
      emit('triangle', .016, .54, 374, 151, 110, .18, .011);
      emit('air', 0, .60, 4900, 702, 205, .53, .01, -.22);
      emit('air', .04, 1.04, 440, 2460, 6120, .24, .24, .34);
      emit('sine', .036, 1.06, 405, 488, 481, .102, .084, -.27);
      emit('sine', .057, .97, 854, 984, 971, .061, .104, .4);
      emit('sine', .079, .86, 1910, 1984, 1952, .028, .072, -.49);
      break;
    case 'evolve':
      // Launch, stereo turbine, then the new shell locks into place.
      emit('sine', 0, .58, 124, 54, 38, .32, .012);
      emit('air', 0, 1.18, 330, 1430, 6080, .32, .78);
      emit('triangle', .01, .96, 112, 228, 990, .11, .77, -.45);
      emit('sine', .09, .88, 241, 487, 2012, .064, .69, .45);
      emit('air', .85, .62, 5500, 1820, 820, .33, .009, .16);
      emit('sine', .85, .62, 248, 127, 82, .21, .012);
      emit('sine', .87, .62, 1184, 1170, 1138, .082, .008, -.3);
      break;
    case 'pet': {
      const [from, bend, end, len, flutter, voice] = chirrups[index] || chirrups[0];
      emit(voice, 0, len, from, bend, end, .156, .012, 0, flutter);
      emit('sine', .012, len * .92, from * 2, bend * 2, end * 2, .042, .014, -.14, flutter);
      emit('air', .016, len, 1080, 2610, 975, .072, .029, .21);
      break;
    }
    case 'trait': {
      const hz = [782, 862, 947][index] || 782;
      const rank = rarity === 'Rare' ? 2 : rarity === 'Uncommon' ? 1 : 0;
      emit('air', 0, .089, 4300, 1650, 910, .23, .003);
      emit('sine', 0, .19, hz * .8, hz, hz * .94, .106, .005);
      if (rank) emit('sine', .014, .26, hz * 2.19, hz * 2.16, hz * 2.1, .049, .007, -.39);
      if (rank === 2) emit('air', .009, .39, 3700, 5910, 4110, .13, .097, .44);
      break;
    }
    case 'finish':
      emit('sine', 0, .57, 1491, 1420, 1393, .066, .013, -.39);
      emit('sine', .036, .58, 3044, 2982, 2948, .033, .018, .4);
      emit('air', 0, .55, 2150, 4830, 6330, .08, .117);
  }
}

export function createRevealSound() {
  let muted = false, level = .78, ctx, master, noise, gate, resume, generation = 0;
  const active = new Set();
  function readPrefs(){try {
    muted = localStorage.getItem('axo-pet-muted') === '1';
    const value = localStorage.getItem('axo-arena-effects');
    if (value !== null && Number.isFinite(+value)) level = Math.min(1, Math.max(0, +value / 100));
  } catch {}}
  readPrefs();
  const hidden = () => globalThis.document?.hidden === true;
  function unlock() {
    readPrefs();
    if (muted || !level || hidden()) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        const engine = new Audio({latencyHint: 'interactive'});
        const gain = engine.createGain(), limiter = engine.createDynamicsCompressor();
        gain.gain.value = level * .65;
        limiter.threshold.value = -11;
        limiter.ratio.value = 8;
        limiter.attack.value = .002;
        limiter.release.value = .13;
        gain.connect(limiter).connect(engine.destination);
        ctx = engine;
        master = gain;
        gate = noise = null;
      }
      if (ctx.state !== 'running') resume = ctx.resume().catch(() => {});
    } catch {}
  }
  function stop() {
    generation++;
    const time = ctx?.currentTime || 0;
    // Fade this sequence only. A replay may start on the very next frame.
    if (gate) {
      gate.gain.setValueAtTime(1, time);
      gate.gain.linearRampToValueAtTime(0, time + .007);
      gate = null;
    }
    for (const node of active) try { node.stop(time + .008); } catch {}
    active.clear();
  }
  function setMuted(value) {
    muted = !!value;
    try { localStorage.setItem('axo-pet-muted', muted ? '1' : '0'); } catch {}
    if (muted) stop(); else unlock();
    globalThis.dispatchEvent?.(new CustomEvent('axo-pet-muted',{detail:muted}));
  }
  function visibility() { if (hidden()) stop(); }

  function layer(start, wave, delay, span, from, bend, end, amount, attack, pan = 0, flutter = 0) {
    if (active.size >= 32) return;
    if (!gate) {
      gate = ctx.createGain();
      gate.connect(master);
    }
    const t = start + delay, gain = ctx.createGain();
    let source, filter, pitch, stereo;
    if (wave === 'air') {
      if (!noise) {
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 2), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      source = ctx.createBufferSource();
      source.buffer = noise;
      filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.14;
      source.connect(filter).connect(gain);
      pitch = filter.frequency;
    } else {
      source = ctx.createOscillator();
      source.type = wave;
      source.connect(gain);
      pitch = source.frequency;
    }
    pitch.setValueAtTime(from, t);
    pitch.exponentialRampToValueAtTime(bend, t + span * .37);
    pitch.exponentialRampToValueAtTime(end, t + span);
    const env = gain.gain;
    env.setValueAtTime(0, t);
    env.linearRampToValueAtTime(amount, t + attack);
    if (flutter) {
      for (let step = 1; step / (2 * flutter) < span * .76; step++)
        env.linearRampToValueAtTime(amount * (step % 2 ? .54 : .97), t + step / (2 * flutter));
    } else if (attack < span * .22) {
      env.exponentialRampToValueAtTime(amount * .25, t + span * .43);
    }
    env.exponentialRampToValueAtTime(.0001, t + span);
    if (pan && ctx.createStereoPanner) {
      stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      gain.connect(stereo).connect(gate);
    } else gain.connect(gate);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      filter?.disconnect();
      stereo?.disconnect();
      gain.disconnect();
      if (!active.size) globalThis.document?.removeEventListener('visibilitychange', visibility);
    };
    source.start(t);
    source.stop(t + span + .003);
    active.add(source);
    if (active.size === 1) globalThis.document?.addEventListener('visibilitychange', visibility);
  }
  function cue(name, index = 0, rarity = 'Common') {
    if (!ctx || muted || !level || hidden()) return;
    const ticket = generation, at = performance.now();
    const play = () => {
      if (ticket !== generation || muted || hidden() || ctx.state !== 'running' || performance.now() - at > 160) return;
      const start = ctx.currentTime + .004;
      try { design(name, Number.isInteger(index) ? index : 0, rarity, (...args) => layer(start, ...args)); } catch {}
    };
    if (ctx.state === 'running') play();
    else if (resume) void resume.then(play);
  }
  return {unlock, cue, stop, setMuted, get muted() { return muted; }};
}
