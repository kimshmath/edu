/* ═══════════════════════════════════════════════════════════════
   UI — shared helpers, colours, the piano
   ═══════════════════════════════════════════════════════════════ */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const root = document.documentElement;
let LANG = root.getAttribute('data-lang') === 'en' ? 'en' : 'ko';
const L = (ko, en) => (LANG === 'ko' ? ko : en);
const bi = (ko, en) => '<span lang="ko">' + ko + '</span><span lang="en">' + en + '</span>';
/* write a text that differs by language into elements that sit inside the two language spans */
function setBi(sel, ko, en) { $$(sel).forEach(el => { const p = el.closest('[lang]'); el.textContent = p && p.getAttribute('lang') === 'en' ? en : ko; }); }
const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const COL = { bg: '#080d1a', gold: '#f0b429', sky: '#38bdf8', purple: '#a78bfa', coral: '#fb7185', mint: '#34d399', text: '#e0e6f0', muted: '#7b8db5', soft: '#93a4c9' };
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
const SANS = '"DM Sans", "Noto Sans KR", system-ui, sans-serif';

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function fmt(v, d) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d === undefined ? 2 : d); }
function signed(v, d) { return (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d === undefined ? 2 : d); }

/* ─── the colour of a shear: sky = pressing on (S < 0), gold = lingering (S > 0), pale = even ─── */
const C_NEU = [186, 202, 246], C_GOLD = [240, 180, 41], C_SKY = [56, 189, 248], C_CORAL = [251, 113, 133], C_PURPLE = [167, 139, 250], C_DARK = [10, 16, 36];
const C_PGOLD = [255, 218, 132], C_PSKY = [146, 214, 255];
function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
/* for lines on the dark ground: pale → gold → coral, or pale → sky → violet. t in [−1, 1] */
function shearLine(t) {
  const m = Math.abs(t), w = t >= 0;
  if (m < 0.28) return mix3(C_NEU, w ? C_PGOLD : C_PSKY, m / 0.28);
  if (m < 0.64) return mix3(w ? C_PGOLD : C_PSKY, w ? C_GOLD : C_SKY, (m - 0.28) / 0.36);
  return mix3(w ? C_GOLD : C_SKY, w ? C_CORAL : C_PURPLE, Math.min(1, (m - 0.64) / 0.36) * 0.8);
}
/* the pure hue of a shear, for translucent fills whose strength is carried by alpha */
function shearHue(t) {
  const m = Math.abs(t), w = t >= 0;
  return m < 0.64 ? (w ? C_GOLD : C_SKY) : mix3(w ? C_GOLD : C_SKY, w ? C_CORAL : C_PURPLE, Math.min(1, (m - 0.64) / 0.36) * 0.8);
}
/* for maps: dark → one hue per sign, a strict two-hue diverging scale */
function shearFill(t) {
  return mix3(C_DARK, t >= 0 ? C_GOLD : C_SKY, Math.min(1, Math.abs(t)));
}
const css3 = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';

/* size a canvas to its CSS box (height given in CSS px) and return a context in CSS units */
function fit(cv, hCss) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const h = Math.round(hCss);
  if (cv.style.height !== h + 'px') cv.style.height = h + 'px';
  const w = Math.max(40, Math.round(cv.clientWidth));
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h, dpr };
}
function txt(ctx, s, x, y, o) {
  o = o || {};
  ctx.font = (o.w || 400) + ' ' + (o.s || 10) + 'px ' + (o.f || MONO);
  ctx.fillStyle = o.c || COL.soft;
  ctx.textAlign = o.a || 'left';
  ctx.textBaseline = o.b || 'alphabetic';
  ctx.fillText(s, x, y);
}
/* a small label box that stays inside the canvas */
function tag(ctx, lines, x, y, w, h) {
  ctx.font = '400 10.5px ' + MONO;
  const tw = Math.max.apply(null, lines.map(s => ctx.measureText(s).width)) + 14, th = lines.length * 15 + 9;
  let bx = x + 12, by = y - th - 10;
  if (bx + tw > w - 4) bx = x - tw - 12;
  if (bx < 4) bx = 4;
  if (by < 4) by = y + 12;
  if (by + th > h - 4) by = h - th - 4;
  ctx.fillStyle = 'rgba(8,13,26,0.94)'; ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, tw, th, 6); else ctx.rect(bx, by, tw, th);
  ctx.fill(); ctx.stroke();
  lines.forEach((s, i) => txt(ctx, s, bx + 7, by + 16 + i * 15, { s: 10.5, c: i ? '#b4c0da' : '#fff' }));
}
function pick(btn) { $$('.chip', btn.parentNode).forEach(b => b.classList.toggle('active', b === btn)); }
function small() { return window.innerWidth < 620; }
/* pointer position in a canvas's CSS pixels */
function at(cv, e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

/* widgets register here: draw() repaints, relabel() rewrites text that depends on the language */
const widgets = [];
function redrawAll() { for (const w of widgets) { try { if (w.relabel) w.relabel(); w.draw(); } catch (e) { console.error(e); } } }

function whenSeen(el, fn, margin) {
  if (!('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin || '300px 0px' });
  io.observe(el);
}

/* one animation loop for whatever is currently moving */
const ticks = new Set();
let looping = false;
function frame(t) { ticks.forEach(f => { try { f(t); } catch (e) { console.error(e); ticks.delete(f); } }); if (ticks.size) requestAnimationFrame(frame); else looping = false; }
function addTick(f) { ticks.add(f); if (!looping) { looping = true; requestAnimationFrame(frame); } }
function delTick(f) { ticks.delete(f); }
/* run fn(u) with u from 0 to 1 over ms milliseconds */
function tween(ms, fn, done) {
  if (REDUCED || ms <= 0) { fn(1); if (done) done(); return; }
  let t0 = 0;
  const step = t => { if (!t0) t0 = t; const u = Math.min(1, (t - t0) / ms); fn(ease(u)); if (u >= 1) { delTick(step); if (done) done(); } };
  addTick(step);
}

/* ═══ sound: a small synthesized piano; one thing plays at a time ═══ */
const Piano = {
  ctx: null, out: null, waves: new WeakMap(),
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      // Safari 16.4+: a "playback" session is not silenced by the iPhone's ring/silent switch
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      this.ctx = new AC();
      this.wire(this.ctx, this.ctx.destination);
    }
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {   // 'suspended', or Safari's 'interrupted'
      try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    return this.ctx;
  },
  /* master chain: voices → out → low-pass → compressor → destination, with a little room */
  wire(ctx, dest) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5600; lp.Q.value = 0.4;
    const out = ctx.createGain(); out.gain.value = 0.8;
    out.connect(lp); lp.connect(comp); comp.connect(dest);
    try {
      const sr = ctx.sampleRate, len = Math.floor(sr * 2.4), ir = ctx.createBuffer(2, len, sr);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c), rnd = mulberry32(11 + 7 * c);
        let z = 0;
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          z += 0.35 * ((rnd() * 2 - 1) - z);                                   // darkened noise
          d[i] = z * Math.exp(-t / 0.5) * (1 - Math.exp(-t / 0.015));
        }
      }
      for (let c = 0; c < 2; c++) {                                              // unit energy, so the wet level below means what it says
        const d = ir.getChannelData(c);
        let e = 0;
        for (let i = 0; i < len; i++) e += d[i] * d[i];
        const k = 1 / Math.sqrt(e);
        for (let i = 0; i < len; i++) d[i] *= k;
      }
      const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = ir;
      const wet = ctx.createGain(); wet.gain.value = 0.22;
      out.connect(conv); conv.connect(wet); wet.connect(comp);
    } catch (e) {}
    if (ctx === this.ctx) this.out = out;
    return out;
  },
  /* harmonic recipe by register: the bass is rich in overtones, the treble nearly pure */
  wave(ctx, midi) {
    const reg = midi < 45 ? 0 : midi < 58 ? 1 : midi < 72 ? 2 : midi < 84 ? 3 : 4;
    let set = this.waves.get(ctx);
    if (!set) this.waves.set(ctx, (set = []));
    if (set[reg]) return set[reg];
    const H = [22, 16, 11, 7, 4][reg], p = [1.0, 1.25, 1.6, 2.0, 2.5][reg];
    const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
    for (let k = 1; k <= H; k++) im[k] = Math.pow(k, -p) * (k % 2 ? 1 : 0.8);
    return (set[reg] = ctx.createPeriodicWave(re, im));
  },
  /* one note: struck at time t (s), key released after dur seconds */
  voice(ctx, dest, midi, t, dur, vel) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.setPeriodicWave(this.wave(ctx, midi)); o.frequency.value = f;
    const peak = 0.17 * vel * (midi < 48 ? 1.2 : midi > 80 ? 0.72 : 1);
    const tau = clamp(1.7 * Math.pow(2, -(midi - 36) / 17), 0.22, 1.9);      // strings ring longer in the bass
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.setTargetAtTime(0, t + 0.005, tau);
    const off = t + Math.max(0.05, dur);
    g.gain.setTargetAtTime(0, off, 0.09);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(off + 0.7);
    o.onended = () => { try { g.disconnect(); } catch (e) {} };
  },
};

/* a list of notes [{t, d, p, v}] (seconds from the start, sorted by t), scheduled a little ahead of the clock */
let NOW = null;
function stopSound() { if (NOW) NOW.stop(); }
class Player {
  constructor(notes, o) { this.notes = notes; this.o = o || {}; this.dead = true; }
  start(offset) {
    stopSound();
    const ctx = Piano.init();
    if (!ctx) return null;
    this.ctx = ctx; this.off = offset || 0;
    this.bus = ctx.createGain(); this.bus.gain.value = this.o.gain || 1; this.bus.connect(Piano.out);
    this.t0 = ctx.currentTime + 0.09 - this.off;
    this.i = 0;
    while (this.i < this.notes.length && this.notes[this.i].t < this.off - 1e-6) this.i++;
    this.dur = this.o.dur || (this.notes.length ? this.notes[this.notes.length - 1].t + 1.2 : 0);
    this.lat = ctx.outputLatency || ctx.baseLatency || 0;
    this.dead = false; NOW = this;
    this.pump();
    this.timer = setInterval(() => this.pump(), 40);
    return this;
  }
  pump() {
    if (this.dead) return;
    const ctx = this.ctx, horizon = ctx.currentTime + 0.32;
    while (this.i < this.notes.length && this.t0 + this.notes[this.i].t < horizon) {
      const n = this.notes[this.i++];
      Piano.voice(ctx, this.bus, n.p, Math.max(ctx.currentTime + 0.005, this.t0 + n.t), n.d, n.v);
    }
    if (ctx.currentTime > this.t0 + this.dur) this.finish();
  }
  /* seconds since the start of the note list, as heard */
  time() { return this.ctx.currentTime - this.t0 - this.lat; }
  stop() {
    if (this.dead) return;
    const t = this.ctx.currentTime, b = this.bus;
    b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + 0.07);
    setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 400);
    this.finish();
  }
  finish() {
    if (this.dead) return;
    this.dead = true; clearInterval(this.timer);
    if (NOW === this) NOW = null;
    if (this.o.onend) this.o.onend();
  }
}
/* a play/stop button. make(done) starts a Player and returns it */
function playBtn(btn, make) {
  btn.addEventListener('click', () => {
    if (btn.classList.contains('playing')) { stopSound(); return; }
    const p = make(() => btn.classList.remove('playing'));
    if (p) btn.classList.add('playing');
  });
}

/* ═══ the mazurka: notes and recordings ═══ */
const MAZ = (function () {
  const M = DATA.maz, nb = M.n * M.bpb - 1;                   // 139 bars × 3 beats: 417 measured beat times, 416 beat lengths
  /* T: the measured beat times (for statistics). X: the same with the end of the last beat added (for drawing and playing) */
  const withEnd = T => { const X = new Float64Array(T.length + 1); X.set(T); X[T.length] = 2 * T[T.length - 1] - T[T.length - 2]; return X; };
  const perf = (ko, en, T) => ({ ko, en, T, X: withEnd(T) });
  const recs = M.recs.map(r => perf(r.ko, r.en, Float64Array.from(r.b, v => v / 1000)));
  const mean = perf(M.nrec + '개 녹음의 평균', 'Mean of ' + M.nrec + ' recordings', cumTimes(M.mean, 0.001));
  const metro = perf('메트로놈', 'Metronome', Float64Array.from({ length: nb + 1 }, (v, k) => k * mean.T[nb] / nb));
  /* flat note arrays: score position (beats), length (beats), pitch, hand, bar */
  const S = [], D = [], P = [], H = [], first = new Int32Array(M.n + 1);
  M.notes.forEach((bar, j) => {
    first[j] = S.length;
    for (let i = 0; i < bar.length; i += 4) { S.push(3 * j + bar[i] / 60); D.push(bar[i + 1] / 60); P.push(bar[i + 2]); H.push(bar[i + 3]); }
  });
  first[M.n] = S.length;
  /* notes of bars [b0, b1) or of the score positions [s0, s1), timed by the beat times T; t = 0 at the start */
  function notes(T, b0, b1, s0, s1) {
    const lo = s0 === undefined ? 3 * b0 : s0, hi = s1 === undefined ? 3 * b1 : s1, t0 = timeAt(T, lo), out = [];
    for (let i = first[Math.max(0, Math.floor(lo / 3))]; i < S.length && S[i] < hi; i++) {
      if (S[i] < lo - 1e-9) continue;
      const bar = Math.floor(S[i] / 3), onBeat = S[i] - 3 * bar;
      let end = S[i] + D[i];
      if (H[i] === 1 && onBeat < 0.01) end = Math.max(end, 3 * bar + 2.7);        // the bass note is held through the bar, as with the pedal
      const t = timeAt(T, S[i]) - t0, d = timeAt(T, Math.min(end, hi + 0.5)) - timeAt(T, S[i]) + 0.05;
      let top = H[i] === 0;
      if (top) for (let j = i + 1; j < S.length && S[j] === S[i]; j++) if (H[j] === 0 && P[j] > P[i]) { top = false; break; }
      out.push({ t, d, p: P[i], v: H[i] === 0 ? (top ? 1 : 0.62) : (onBeat < 0.01 ? 0.7 : 0.42) });
    }
    return out.sort((a, b) => a.t - b.t);
  }
  return { M, nb, recs, mean, metro, S, D, P, H, first, notes };
})();
