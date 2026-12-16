/* Every sound is synthesised live with Web Audio; no audio files. */
window.RB_AUDIO = (() => {
  let ac = null, out = null, verb = null, nb = null, on = true;
  try { on = localStorage.getItem('rb-sound') !== 'off'; } catch (e) { }
  const R = Math.random, rr = (a, b) => a + R() * (b - a);

  const init = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => { }); return ac; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { ac = new C(); } catch (e) { return null; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    out = ac.createGain(); out.gain.value = .75;
    out.connect(comp); comp.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const ch = nb.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = R() * 2 - 1;
    // tiny wet room so squelches sound like they happen inside something
    const len = ac.sampleRate * .5 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb = ac.createConvolver(); verb.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = .22;
    verb.connect(wet); wet.connect(out);
    return ac;
  };
  const bus = (dry = 1, w = 1) => {
    const g = ac.createGain(); g.gain.value = dry; g.connect(out);
    if (w) { const s = ac.createGain(); s.gain.value = w; g.connect(s); s.connect(verb); }
    return g;
  };
  const env = (p, t, a, peak, d) => {
    p.setValueAtTime(.0001, t);
    p.exponentialRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(.0001, t + a + d);
  };
  const osc = (type, f0, f1, t, dur, peak, a, dest) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + dur);
    env(g.gain, t, a, peak, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + dur + .05);
    return o;
  };
  const nz = (t, dur, peak, type, f0, f1, q, a, dest, f2) => {
    const s = ac.createBufferSource(); s.buffer = nb;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    if (f2) { fl.frequency.exponentialRampToValueAtTime(f1, t + (a + dur) * .45); fl.frequency.exponentialRampToValueAtTime(f2, t + a + dur); }
    else if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + a + dur);
    const g = ac.createGain(); env(g.gain, t, a, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(t, R() * 1.4); s.stop(t + a + dur + .05);
  };

  const S = {
    squelch(v = 1) {
      const t = ac.currentTime + .005, d = bus();
      nz(t, rr(.16, .28), .6 * v, 'bandpass', rr(1300, 2400), rr(150, 280), rr(5, 12), .004, d);
      nz(t + .01, .12, .3 * v, 'lowpass', 900, 220, 1, .002, d);
      osc('sine', rr(190, 260), rr(48, 70), t, .18, .55 * v, .003, d);
      const n = 2 + (R() * 3 | 0);
      for (let i = 0; i < n; i++) {
        const tt = t + rr(.03, .2), fq = rr(320, 820);
        osc('sine', fq, fq * rr(1.8, 2.7), tt, rr(.03, .06), .13 * v, .002, d);
      }
    },
    heart(v = 1) {
      const t = ac.currentTime + .005, d = bus(1, .5);
      osc('sine', 96, 44, t, .14, .8 * v, .004, d);
      nz(t, .08, .3 * v, 'lowpass', 260, 120, 1, .003, d);
      osc('sine', 112, 50, t + .17, .12, .6 * v, .004, d);
      nz(t + .17, .06, .2 * v, 'lowpass', 260, 120, 1, .003, d);
    },
    breath() {
      const t = ac.currentTime + .005, d = bus(1, .4);
      nz(t, .45, .16, 'bandpass', 500, 1700, .8, .22, d);
      nz(t + .62, .5, .11, 'bandpass', 1600, 450, .8, .05, d);
    },
    muscle() {
      const t = ac.currentTime + .005, d = bus(1, .6);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(d);
      const o = osc('triangle', rr(120, 150), rr(68, 84), t, .3, .5, .005, lp);
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = rr(16, 24); lg.gain.value = 7; l.connect(lg); lg.connect(o.frequency);
      l.start(t); l.stop(t + .4);
      nz(t, .05, .45, 'lowpass', 1600, 400, 1, .002, d);
      nz(t + .02, .22, .14, 'bandpass', 420, 260, 9, .03, d);
      this.squelch(.3);
    },
    bone() {
      const t = ac.currentTime + .005, d = bus(1, .8);
      const hit = (tt, v) => {
        nz(tt, .05, .65 * v, 'bandpass', rr(1700, 2400), 0, 14, .001, d);
        osc('sine', rr(680, 920), rr(480, 600), tt, .08, .35 * v, .001, d);
        osc('triangle', rr(230, 300), 190, tt, .12, .25 * v, .002, d);
      };
      hit(t, 1);
      if (R() < .6) hit(t + rr(.07, .11), .5);
    },
    skin() {
      const t = ac.currentTime + .005, d = bus(1, .3);
      nz(t, .07, .5, 'lowpass', 1300, 300, 1, .002, d);
      osc('sine', 175, 110, t, .09, .35, .003, d);
      nz(t, .04, .05, 'highpass', 4500, 0, .7, .002, d);
    },
    tick() {
      const t = ac.currentTime + .002;
      osc('sine', 2300, 0, t, .018, .045, .001, bus(1, 0));
    },
    layer(i) {
      const t = ac.currentTime + .005, d = bus(1, .5);
      nz(t, .36, .22, 'bandpass', 280, 2600, 1.1, .1, d, 480);
      osc('triangle', [660, 523, 440, 349][i] || 440, 0, t + .05, .35, .16, .004, d);
    },
    flip() {
      const t = ac.currentTime + .005, d = bus(1, .5);
      nz(t, .3, .2, 'bandpass', 2200, 500, 1.2, .05, d);
      osc('triangle', 392, 0, t + .04, .18, .12, .004, d);
      osc('triangle', 523, 0, t + .14, .25, .12, .004, d);
    },
    pop() {
      const t = ac.currentTime + .005;
      osc('sine', 620, 240, t, .09, .14, .003, bus(1, .3));
    },
    pace(i) {
      const t = ac.currentTime + .005;
      osc('triangle', [294, 392, 494, 587][i], 0, t, .14, .14, .003, bus(1, .3));
    }
  };
  const play = (k, ...a) => {
    if (!on || !init() || !S[k]) return;
    try { S[k](...a); } catch (e) { }
  };
  return {
    play, unlock: () => { if (on) init(); },
    isOn: () => on,
    set(v) { on = v; try { localStorage.setItem('rb-sound', v ? 'on' : 'off'); } catch (e) { } if (v) init(); }
  };
})();
