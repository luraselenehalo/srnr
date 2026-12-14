// Ambient sound made in the browser with Web Audio: no sound files, so the page still works
// offline from a single HTML file. Wind all day, birds by day, crickets in the evening and at
// night, and footsteps while walking. Indoors everything is muffled.
// Browsers only allow sound after a click or key press, so the context is created on the first one.

export function createAudio() {
  let ctx = null, on = true, master, muffle, wind, timer = 0, lastStep = 0, state = { time: 'day', inside: false };
  const supported = typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);

  function noiseBuffer(seconds) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function start() {
    if (ctx || !supported || !on) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.gain.value = 0.55;
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 16000;
    muffle.connect(master); master.connect(ctx.destination);

    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    wind = ctx.createGain(); wind.gain.value = 0.05;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 0.09; depth.gain.value = 0.03; lfo.connect(depth); depth.connect(wind.gain);
    src.connect(lp); lp.connect(wind); wind.connect(muffle);
    src.start(); lfo.start();
    schedule();
  }

  function tone(freqs, dur, gain, pan, type = 'sine') {
    const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + 0.02;
    o.type = type;
    o.frequency.setValueAtTime(freqs[0], t0);
    freqs.slice(1).forEach((f, i) => o.frequency.linearRampToValueAtTime(f, t0 + (dur * (i + 1)) / (freqs.length - 1)));
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.2); g.gain.linearRampToValueAtTime(0, t0 + dur);
    let out = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    o.connect(g); out.connect(muffle);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function schedule() {
    if (!ctx) return;
    clearTimeout(timer);
    const day = state.time === 'day' || state.time === 'morning', dusk = state.time === 'evening';
    if (on && ctx.state === 'running') {
      const pan = Math.random() * 1.6 - 0.8;
      if (day || (dusk && Math.random() < 0.4)) {
        // a bird: a few quick upward chirps
        const base = 2300 + Math.random() * 1800, n = 2 + ((Math.random() * 4) | 0);
        for (let i = 0; i < n; i++) setTimeout(() => ctx && on && tone([base, base * 1.35, base * 1.1], 0.09, 0.035, pan), i * 130);
      }
      if (!day) {
        // crickets: a short buzzing trill
        for (let i = 0; i < 5; i++) setTimeout(() => ctx && on && tone([4300, 4300], 0.035, 0.012, pan, 'triangle'), i * 55);
      }
    }
    timer = setTimeout(schedule, (day ? 700 : 450) + Math.random() * (day ? 2600 : 900));
  }

  function footstep(inside) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.08);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = inside ? 900 : 380; bp.Q.value = 0.8;
    const g = ctx.createGain(), t0 = ctx.currentTime;
    g.gain.setValueAtTime(inside ? 0.16 : 0.11, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0);
  }

  if (supported) {
    const wake = () => { start(); if (ctx && ctx.state === 'suspended' && on) ctx.resume(); };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('pointerup', wake); // phones only allow sound from the end of a touch
    window.addEventListener('click', wake);
    window.addEventListener('keydown', wake);
  }

  return {
    supported,
    get on() { return on; },
    toggle() {
      on = !on;
      if (on) { start(); ctx?.resume(); schedule(); } else ctx?.suspend();
      return on;
    },
    // walked: total metres walked so far; a step sounds every 0.75 m
    update({ time, inside, walked }) {
      state = { time, inside };
      if (!ctx || !on || ctx.state !== 'running') { lastStep = walked; return; }
      muffle.frequency.setTargetAtTime(inside ? 900 : 16000, ctx.currentTime, 0.15);
      if (walked - lastStep > 0.75) { lastStep = walked; footstep(inside); }
    },
  };
}
