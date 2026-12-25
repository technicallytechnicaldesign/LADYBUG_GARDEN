// Every sound is made here with Web Audio; nothing is downloaded.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
const hz = (semi, base = 523.25) => base * Math.pow(2, semi / 12);

export class Sfx {
  constructor() { this.ctx = null; this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = (this.ctx = new C());
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.ambience();
  }

  suspend() { this.ctx?.suspend(); }
  resume() { this.ctx?.resume(); }

  get now() { return this.ctx.currentTime; }

  // A soft bell: sine plus two quiet inharmonic partials.
  bell(freq, when = 0, dur = 1.6, vol = 0.2, pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now + when;
    const out = ctx.createGain();
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; out.connect(p).connect(this.master); } else out.connect(this.master);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [mul, v] of [[1, 1], [2.76, 0.18], [5.4, 0.06]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq * mul;
      g.gain.value = v;
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  // Landing: a three-note rising chime that climbs higher with every spot.
  chime(step) {
    const s = Math.min(step, PENTA.length - 3);
    for (let i = 0; i < 3; i++) this.bell(hz(PENTA[s + i]), i * 0.11, 1.4, 0.18, (i - 1) * 0.3);
  }

  // A new spot appears.
  pop(when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(380, t);
    o.frequency.exponentialRampToValueAtTime(1100, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.2);
  }

  // A spot leaves: the pop played backwards.
  unpop(when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.17);
  }

  // Tap: a fluttery whirr and a little "wee".
  flap() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < 6; i++) {
      g.gain.linearRampToValueAtTime(0.22, t + i * 0.05 + 0.01);
      g.gain.linearRampToValueAtTime(0.02, t + i * 0.05 + 0.04);
    }
    g.gain.linearRampToValueAtTime(0.0001, t + 0.34);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + 0.36);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(600, t);
    o.frequency.exponentialRampToValueAtTime(1300, t + 0.22);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.08, t + 0.03);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(og).connect(this.master);
    o.start(t); o.stop(t + 0.3);
  }

  // Seven spots: a happy little tune with a bass.
  party() {
    if (!this.ctx) return;
    const tune = [0, 4, 7, 12, 7, 12, 16, 19, 16, 12, 14, 16, 24];
    const beat = 0.17;
    tune.forEach((n, i) => this.bell(hz(n), i * beat, 0.9, 0.17, Math.sin(i) * 0.4));
    [0, 7, 5, 0].forEach((n, i) => this.bell(hz(n, 130.81), i * beat * 3.25, 1.4, 0.16));
    for (let i = 0; i < 14; i++) this.bell(hz(PENTA[8 + (i % 4)], 1046.5), 2.3 + i * 0.09, 0.6, 0.06, Math.random() * 2 - 1);
  }

  whoosh() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(3000, t + 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + 1.3);
  }

  // Bunny: a springy boing.
  boing(when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(560, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.45);
    lfo.frequency.value = 22; lg.gain.value = 35;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(this.master);
    o.start(t); lfo.start(t); o.stop(t + 0.52); lfo.stop(t + 0.52);
  }

  // Frog: ribbit, louder the closer she is.
  ribbit(vol = 0.2) {
    if (!this.ctx || vol < 0.01) return;
    const ctx = this.ctx;
    for (let k = 0; k < 2; k++) {
      const t = this.now + k * 0.2;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(150, t);
      o.frequency.linearRampToValueAtTime(240, t + 0.06);
      o.frequency.linearRampToValueAtTime(140, t + 0.13);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 750; f.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.015);
      g.gain.setValueAtTime(vol * 0.5, t + 0.1);
      g.gain.linearRampToValueAtTime(0, t + 0.14);
      const am = ctx.createOscillator(), ag = ctx.createGain();
      am.frequency.value = 40; ag.gain.value = vol * 0.45;
      am.connect(ag).connect(g.gain);
      o.connect(f).connect(g).connect(this.master);
      o.start(t); am.start(t); o.stop(t + 0.15); am.stop(t + 0.15);
    }
  }

  splash() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + 0.42);
  }

  // Rainbow and golden flower: a sparkly run up the scale.
  magic(when = 0) {
    for (let i = 0; i < 10; i++) this.bell(hz(PENTA[i]), when + i * 0.07, 1.3, 0.1, i / 9 - 0.5);
  }

  // Crow: a short, friendly "krah".
  caw(when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now + when;
    const o = ctx.createOscillator(), am = ctx.createOscillator(), ag = ctx.createGain();
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(430, t); o.frequency.linearRampToValueAtTime(520, t + 0.07); o.frequency.linearRampToValueAtTime(360, t + 0.3);
    f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 1.6;
    am.frequency.value = 62; ag.gain.value = 0.045; am.connect(ag).connect(g.gain); // a little gravel in the voice
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.03); g.gain.setValueAtTime(0.1, t + 0.18); g.gain.linearRampToValueAtTime(0, t + 0.32);
    ag.gain.setValueAtTime(0.045, t + 0.2); ag.gain.linearRampToValueAtTime(0, t + 0.31);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); am.start(t); o.stop(t + 0.33); am.stop(t + 0.33);
  }

  // Shooting star: a few high, quick bells falling away.
  twinkle() {
    for (let i = 0; i < 6; i++) this.bell(hz(PENTA[9 - i], 1046.5), i * 0.09, 0.9, 0.05, 0.5 - i * 0.2);
  }

  // The cloud whale: two long, low, friendly notes.
  whale() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    [[0, 196, 294], [1.7, 262, 175]].forEach(([w, a, b]) => {
      const t = this.now + w, o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain();
      o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + 1.3);
      v.frequency.value = 5; vg.gain.value = 4; v.connect(vg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      o.connect(g).connect(this.master); o.start(t); v.start(t); o.stop(t + 1.75); v.stop(t + 1.75);
    });
  }

  // Which day it is decides what the garden sounds like. May be called before the sound has started.
  setDay(day) {
    this.day = day;
    this.rainGain?.gain.setTargetAtTime(day === 'rain' ? 0.075 : 0, this.now, 1.5);
  }

  cricket() {
    const ctx = this.ctx, f = 3900 + Math.random() * 700, pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
      const t = this.now + i * 0.085, o = ctx.createOscillator(), g = ctx.createGain();
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.011, t + 0.012); g.gain.linearRampToValueAtTime(0, t + 0.05);
      o.connect(g);
      if (p) { p.pan.value = pan; g.connect(p).connect(this.master); } else g.connect(this.master);
      o.start(t); o.stop(t + 0.06);
    }
  }

  // Soft wind and the odd bird, crickets at night, rain on the leaves.
  ambience() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.045;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.07; lg.gain.value = 0.025;
    lfo.connect(lg).connect(g.gain);
    src.connect(lp).connect(g).connect(this.master);
    src.start(); lfo.start();
    const rs = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rl = ctx.createBiquadFilter();
    rs.buffer = this.noise; rs.loop = true; rs.playbackRate.value = 0.83;
    rf.type = 'highpass'; rf.frequency.value = 900; rl.type = 'lowpass'; rl.frequency.value = 5200;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
    rs.connect(rf).connect(rl).connect(this.rainGain).connect(this.master);
    rs.start();
    this.setDay(this.day);
    const chirp = () => {
      if (this.ctx.state === 'running' && this.day === 'night') this.cricket();
      else if (this.ctx.state === 'running' && this.day !== 'rain' && this.day !== 'snow') {
        const n = 2 + Math.floor(Math.random() * 3);
        const base = 2400 + Math.random() * 1400;
        const pan = Math.random() * 1.6 - 0.8;
        for (let i = 0; i < n; i++) {
          const t = this.now + i * 0.13;
          const o = ctx.createOscillator(), og = ctx.createGain();
          const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          o.frequency.setValueAtTime(base, t);
          o.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.05);
          o.frequency.exponentialRampToValueAtTime(base * 1.1, t + 0.09);
          og.gain.setValueAtTime(0.0001, t);
          og.gain.exponentialRampToValueAtTime(0.025, t + 0.01);
          og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
          o.connect(og);
          if (p) { p.pan.value = pan; og.connect(p).connect(this.master); } else og.connect(this.master);
          o.start(t); o.stop(t + 0.12);
        }
      }
      setTimeout(chirp, (this.day === 'night' ? 700 : 3000) + Math.random() * (this.day === 'night' ? 1500 : 6000));
    };
    setTimeout(chirp, 2000);
  }
}

// Say the colour word: Danish first if the device has a Danish voice, then English.
export function sayColour(colour) {
  if (!('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voices = synth.getVoices();
  const say = (text, lang) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    if (v) u.voice = v;
    u.rate = 0.85; u.pitch = 1.25; u.volume = 1;
    synth.speak(u);
  };
  const hasDa = voices.some((v) => v.lang && v.lang.toLowerCase().startsWith('da'));
  if (hasDa) say(colour.da, 'da-DK');
  if (colour.en !== colour.da || !hasDa) say(colour.en, 'en-GB');
}
