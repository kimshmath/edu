/* ═══════════════════════════════════════════════════════════════
   hero — arches over a river of time
   Every beat, bar and group of 2, 4, 8, 16, 32 bars of the mazurka is a semicircle standing on the time axis
   (a geodesic of the half-plane). Its feet stand at the performed times, so its width is the time that span took.
   The picture flows at the speed of the performance; arches light up as "now" enters them.
   ═══════════════════════════════════════════════════════════════ */
const Hero = {
  build() {
    this.sec = $('#hero'); this.art = $('#hero-art'); this.cv = $('#hero-canvas'); this.ctx = this.cv.getContext('2d'); this.btn = $('#start-btn');
    this.wcv = $('#hero-water'); this.wctx = this.wcv.getContext('2d'); this.glow = $('#hero-glow');
    this.X = MAZ.recs.map(r => r.X);
    this.N = MAZ.nb + 1;                                   // 417 beat lengths once the last beat's end is added
    this.cur = 0; this.nxt = 0; this.mix = 0; this.hold = 0;
    this.lam = REDUCED ? 1 : 0;                            // 0 = strict time, 1 = the performance
    this.s = 36; this.mode = 'idle'; this.clock = 0; this.last = 0;
    this.px = 0; this.k = 0; this.kT = 0; this.flash = 0; this.beat = -1; this.vis = true; this.env = 1;
    const sp = [];
    for (let L = 6, g = 32; g >= 2; L--, g /= 2)
      for (let st = 4 % g; st + g <= 139; st += g) sp.push({ a: 3 * st, b: 3 * (st + g), L, kids: [3 * st, 3 * (st + g / 2), 3 * (st + g)] });
    for (let j = 0; j < 139; j++) sp.push({ a: 3 * j, b: 3 * j + 3, L: 1, kids: [3 * j, 3 * j + 1, 3 * j + 2, 3 * j + 3] });
    for (let k = 0; k < this.N; k++) sp.push({ a: k, b: k + 1, L: 0, kids: null });
    this.spans = sp;                                       // largest first, so small arches are drawn on top
    this.xs = new Float64Array(this.N + 1); this.D = new Float64Array(this.N + 1);
    this.who();
    this.size();
    const tick = t => this.frame(t);
    this.tick = tick;
    this.btn.addEventListener('click', () => this.toggle());
    this.sec.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { this.px = at(this.cv, e)[0]; this.kT = 0.42; this.wake(); } });
    this.sec.addEventListener('pointerleave', () => { this.kT = 0; });
    this.sec.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !e.target.closest('button')) { this.px = at(this.cv, e)[0]; this.k = 0.62; this.kT = 0; this.wake(); } });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(e => {
        this.vis = e.isIntersecting;
        if (this.mode !== 'idle' && e.intersectionRatio < 0.12) this.stop();
        if (this.vis) this.wake();
      }), { threshold: [0, 0.12, 0.5] }).observe(this.sec);
    }
    requestAnimationFrame(() => { this.art.classList.add('ready'); this.wake(); this.draw(); });
  },
  who(i) { const r = MAZ.recs[i === undefined ? this.cur : i]; setBi('.hero-who', r.ko, r.en); },
  wake() { if (!REDUCED || this.mode !== 'idle' || Math.abs(this.k - this.kT) > 0.004) addTick(this.tick); },
  /* two canvases: the scene above the waterline, and the water, which only ever shows the scene folded down */
  size() {
    const w = Math.max(200, this.sec.clientWidth), h = Math.max(300, this.sec.clientHeight);
    const c = $('.content', this.sec).getBoundingClientRect(), s = this.sec.getBoundingClientRect();
    const y0 = Math.round(clamp(c.bottom - s.top + 44, 0.66 * h, h - 104));       // the waterline, just under the text
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * y0))));    // the scene stays under about 2.6 megapixels
    const wd = Math.min(dpr, 1.25), cv = this.cv, wc = this.wcv;
    const W = Math.round(w * dpr), H = Math.round((y0 + 2) * dpr), W2 = Math.round(w * wd), H2 = Math.round((h - y0) * wd);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (wc.width !== W2 || wc.height !== H2) { wc.width = W2; wc.height = H2; }
    cv.style.top = '0px'; cv.style.height = (y0 + 2) + 'px'; wc.style.top = y0 + 'px'; wc.style.height = (h - y0) + 'px';
    this.art.style.setProperty('--y0', y0 + 'px');
    this.w = w; this.h = h; this.dpr = dpr; this.wd = wd; this.y0 = y0;
    this.pps = clamp(w / 23, 26, 58);                                           // pixels per second of performed time
  },
  toggle() {
    if (this.mode !== 'idle') { this.stop(); return; }
    if (!Piano.init()) return;
    stopSound();
    if (this.mix > 0.5) this.cur = this.nxt;
    this.mix = 0; this.hold = 0; this.lam = 1; this.who();
    this.btn.classList.add('playing'); this.btn.setAttribute('aria-pressed', 'true');
    this.mode = 'rewind'; this.rew = { from: this.s, t: 0, dur: clamp(0.5 + this.s / 260, 0.6, 1.5) };
    this.wake();
  },
  begin() {
    this.mode = 'play'; this.s = 0;
    this.player = new Player(MAZ.notes(this.X[this.cur], 0, 139), { gain: 0.95, onend: () => this.ended() }).start(0);
    if (!this.player) this.ended();
  },
  stop() { if (this.mode === 'play' && this.player) this.player.stop(); else this.ended(); },
  ended() {
    this.mode = 'idle'; this.player = null; this.hold = 0;
    this.btn.classList.remove('playing'); this.btn.setAttribute('aria-pressed', 'false');
    this.wake();
  },

  frame(t) {
    const dt = Math.min(0.05, this.last ? (t - this.last) / 1000 : 0.016);
    this.last = t; this.clock += dt;
    if (!this.vis && this.mode === 'idle') { delTick(this.tick); this.last = 0; return; }
    if (this.lam < 1) this.lam = ease((this.clock - 1.5) / 3.4);
    this.k += (this.kT - this.k) * (1 - Math.exp(-dt / 0.22));
    this.flash *= Math.exp(-dt / 0.28);
    if (this.mode === 'idle') {
      if (!REDUCED) {
        this.hold += dt;
        if (this.mix === 0 && this.hold > 21) { this.nxt = (this.cur + 1) % this.X.length; this.mix = 1e-4; $$('.hero-who').forEach(e => e.classList.add('swap')); setTimeout(() => { this.who(this.mix > 0 ? this.nxt : this.cur); $$('.hero-who').forEach(e => e.classList.remove('swap')); }, 650); }
        if (this.mix > 0) { this.mix += dt / 5; if (this.mix >= 1) { this.cur = this.nxt; this.mix = 0; this.hold = 0; } }
        const k = Math.min(this.N - 1, Math.floor(this.s));
        this.map();
        this.s += dt / Math.max(0.05, this.D[k + 1] - this.D[k]);
        if (this.s >= this.N - 0.5) this.s = 0;
      }
    } else if (this.mode === 'rewind') {
      this.rew.t += dt;
      const u = Math.min(1, this.rew.t / this.rew.dur);
      this.s = this.rew.from * (1 - ease(u));
      if (u >= 1) this.begin();
    } else if (this.player) {
      this.s = posAt(this.X[this.cur], Math.max(0, this.player.time()));
    }
    const b = Math.floor(this.s);
    if (b !== this.beat) { this.beat = b; if (this.mode !== 'rewind') this.flash = b % 3 === 0 ? 1 : 0.6; }
    this.draw();
    if (REDUCED && this.mode === 'idle' && Math.abs(this.k - this.kT) < 0.004) { delTick(this.tick); this.last = 0; }
  },

  /* the time map that is drawn: a blend of two recordings, and of strict time with the performance */
  map() {
    const A = this.X[this.cur], B = this.X[this.nxt], m = ease(this.mix), N = this.N, D = this.D, lam = this.lam;
    const tot = A[N] * (1 - m) + B[N] * m;
    for (let k = 0; k <= N; k++) { const p = A[k] * (1 - m) + B[k] * m; D[k] = lam * p + (1 - lam) * k * tot / N; }
  },
  draw() {
    const ctx = this.ctx, w = this.w, h = this.h, dpr = this.dpr, y0 = this.y0, N = this.N, xs = this.xs, D = this.D, s = this.s;
    this.map();
    const cx = w * (0.3 + 0.2 * ease(s / 24)), now = timeAt(D, s), pps = this.pps, sig = Math.max(90, w * 0.11), kw = this.k * sig, px = this.px;
    for (let k = 0; k <= N; k++) { const x = cx + (D[k] - now) * pps; xs[k] = x + kw * Math.tanh((x - px) / sig); }
    const xn = cx + kw * Math.tanh((cx - px) / sig);
    const env = this.mode === 'idle' ? clamp(Math.min(s / 3, (N - 0.5 - s) / 5), 0, 1) : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, y0 + 2);

    let g;
    this.glow.style.transform = 'translate(' + xn.toFixed(1) + 'px,' + y0 + 'px)';      // warmth around the present (the night air itself is CSS)
    this.glow.style.opacity = env.toFixed(3);

    const SC = [0.36, 0.3, 0.26, 0.22, 0.19, 0.17, 0.15], LW = [0.9, 1.1, 1.2, 1.35, 1.5, 1.6, 1.7], LA = [0.55, 0.8, 0.9, 0.95, 1, 0.95, 0.85], FA = [0.85, 1, 0.95, 0.75, 0.5, 0.32, 0.2], TAU = [0.55, 1.3, 2.2, 3.5, 5, 7, 9];
    const vis = [];
    for (const sp of this.spans) {
      const xa = xs[sp.a], xb = xs[sp.b];
      if (xb < -2 || xa > w + 2) continue;
      let S;
      if (sp.L >= 2) { const xm = xs[sp.kids[1]]; S = Math.log((xb - xm) / (xm - xa)); }
      else if (sp.L === 1) { const xm = 0.5 * (xs[sp.a + 1] + xs[sp.a + 2]); S = Math.log((xb - xm) / (xm - xa)); }
      else { const j = 3 * Math.floor(sp.a / 3), e = Math.min(j + 3, N); S = Math.log((e - j) * (xb - xa) / (xs[e] - xs[j])); }
      const tt = Math.tanh(S / SC[sp.L]), inside = s >= sp.a && s < sp.b;
      const state = inside ? 1.25 + 1.1 * Math.exp(-(s - sp.a) / TAU[sp.L]) : sp.b <= s ? 1 : 0.62;
      const fade = ease(clamp((Math.min(xb, w) - Math.max(xa, 0)) / Math.min(xb - xa, 0.3 * w), 0, 1));
      vis.push({ sp, xa, xb, tt, inside, state, fade, col: shearLine(tt), cx: 0.5 * (xa + xb), r: 0.5 * (xb - xa) });
    }
    /* glass: the region between an arch and the arches standing inside it, tinted by its shear, lighter at the crown */
    ctx.globalCompositeOperation = 'source-over';
    for (const v of vis) {
      const sp = v.sp, a = FA[sp.L] * (0.012 + 0.2 * Math.abs(v.tt)) * Math.min(1.7, v.state) * v.fade * env;
      if (a < 0.006 || sp.L >= 5) continue;                          // the two largest levels are lines only
      const hue = shearHue(v.tt);
      if (sp.L === 4) ctx.fillStyle = css3(hue, 0.6 * a);
      else {
        g = ctx.createLinearGradient(0, y0 - Math.min(v.r, y0), 0, y0);
        g.addColorStop(0, css3(hue, a)); g.addColorStop(1, css3(hue, 0.28 * a));
        ctx.fillStyle = g;
      }
      ctx.beginPath();
      ctx.arc(v.cx, y0, v.r, Math.PI, 0, false);
      if (sp.kids) for (let i = sp.kids.length - 1; i >= 1; i--) { const x1 = xs[sp.kids[i]], x0 = xs[sp.kids[i - 1]]; ctx.arc(0.5 * (x0 + x1), y0, 0.5 * (x1 - x0), 0, Math.PI, true); }
      ctx.closePath(); ctx.fill();
    }
    /* the arches: a soft halo, then the line */
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const v of vis) {
      const L = v.sp.L, m = Math.abs(v.tt);
      const a = LA[L] * (0.34 + 0.6 * m) * Math.min(2.2, v.state) * v.fade * env;
      if (L >= 1) {
        ctx.strokeStyle = css3(v.col, Math.min(0.3, (v.inside ? 0.085 * v.state : 0.03 + 0.06 * m) * v.fade * env)); ctx.lineWidth = LW[L] + (v.inside ? 6 : 4);
        ctx.beginPath(); ctx.arc(v.cx, y0, v.r, Math.PI, 0, false); ctx.stroke();
      }
      ctx.strokeStyle = css3(v.col, Math.min(1, a)); ctx.lineWidth = LW[L] + (v.inside ? 0.7 : 0);
      ctx.beginPath(); ctx.arc(v.cx, y0, v.r, Math.PI, 0, false); ctx.stroke();
    }
    /* a bead rides every arch that holds the present: low at the ends of a span, high in its middle */
    let ytop = y0 - 40;
    for (const v of vis) {
      if (!v.inside || v.sp.L === 0) continue;
      const dxn = xn - v.cx, q = v.r * v.r - dxn * dxn;
      if (q <= 0) continue;
      const yb = y0 - Math.sqrt(q);
      if (yb < -20) continue;
      ytop = Math.min(ytop, yb);
      g = ctx.createRadialGradient(xn, yb, 0, xn, yb, 13);
      g.addColorStop(0, css3(v.col, 0.55 * env)); g.addColorStop(1, css3(v.col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(xn, yb, 13, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,250,236,' + 0.95 * env + ')'; ctx.beginPath(); ctx.arc(xn, yb, 2.3, 0, 6.2832); ctx.fill();
    }
    /* the notes of the score, as dust hanging under the arches; a note flares as it is played */
    const kL = Math.max(0, this.find(xs, -8) - 1), kR = Math.min(N, this.find(xs, w + 8) + 1);
    const S = MAZ.S, P = MAZ.P, H = MAZ.H, hs = Math.min(0.34 * y0, 250) / 68;
    for (let i = MAZ.first[Math.floor(kL / 3)], e = MAZ.first[Math.min(139, Math.ceil(kR / 3))]; i < e; i++) {
      const sv = S[i], k = Math.floor(sv), x = xs[k] + (xs[Math.min(N, k + 1)] - xs[k]) * (sv - k);
      if (x < -4 || x > w + 4) continue;
      const y = y0 - 14 - (P[i] - 30) * hs, ds = s - sv, hot = ds >= 0 && ds < 2.5 ? Math.exp(-ds / 0.7) : 0;
      const edge = ease(clamp(Math.min(x, w - x) / (0.12 * w), 0, 1));
      const a = ((ds >= 0 ? 0.34 : 0.15) + 0.66 * hot) * edge * env * (H[i] ? 0.7 : 1);
      ctx.fillStyle = H[i] ? 'rgba(150,196,255,' + a + ')' : 'rgba(255,226,160,' + a + ')';
      const rr = (H[i] ? 1.0 : 1.3) + 1.7 * hot;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.fill();
      if (hot > 0.25) { ctx.fillStyle = 'rgba(255,236,190,' + 0.12 * hot + ')'; ctx.beginPath(); ctx.arc(x, y, rr + 5 * hot, 0, 6.2832); ctx.fill(); }
    }
    /* feet on the waterline */
    for (let k = kL; k <= kR; k++) {
      const x = xs[k]; if (x < -2 || x > w + 2) continue;
      const bar = k % 3 === 0;
      ctx.fillStyle = 'rgba(200,216,255,' + (bar ? 0.6 : 0.3) * env * (k <= s ? 1 : 0.6) + ')';
      ctx.beginPath(); ctx.arc(x, y0, bar ? 1.5 : 0.9, 0, 6.2832); ctx.fill();
    }
    /* now */
    ytop = Math.max(8, ytop);
    g = ctx.createLinearGradient(0, ytop, 0, y0);
    g.addColorStop(0, 'rgba(255,244,214,0.05)'); g.addColorStop(1, 'rgba(255,244,214,' + (0.3 + 0.4 * this.flash) * env + ')');
    ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xn, ytop); ctx.lineTo(xn, y0); ctx.stroke();
    g = ctx.createRadialGradient(xn, y0, 0, xn, y0, 26 + 30 * this.flash);
    g.addColorStop(0, 'rgba(255,232,170,' + (0.5 + 0.5 * this.flash) * env + ')'); g.addColorStop(1, 'rgba(255,232,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(xn, y0, 26 + 30 * this.flash, Math.PI, 0); ctx.fill();
    /* the waterline */
    g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(150,180,255,0)'); g.addColorStop(0.2, 'rgba(150,180,255,0.4)'); g.addColorStop(0.8, 'rgba(150,180,255,0.4)'); g.addColorStop(1, 'rgba(150,180,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(w, y0); ctx.stroke();

    /* the water: the scene folded down in thin strips that sway */
    const m = this.wctx, wd = this.wd, W = this.cv.width, c = this.clock, rh = h - y0, step = 2, sh = Math.max(1, Math.round(step * dpr));
    m.setTransform(wd, 0, 0, wd, 0, 0);
    m.globalAlpha = 1; m.clearRect(0, 0, w, rh);
    for (let y = 1; y < rh; y += step) {
      const f = y / rh, src = y0 - 1 - y * 1.2;
      if (src < step) break;
      const dx = (1 + 11 * f) * Math.sin(y * 0.2 - c * 1.6 + 2.2 * Math.sin(y * 0.031 + c * 0.5)) * (1 + 1.6 * this.flash * (1 - f));
      m.globalAlpha = 0.62 * Math.pow(1 - f, 1.4) * (0.78 + 0.22 * Math.sin(y * 0.55 + c * 2.1));
      m.drawImage(this.cv, 0, Math.round((src - step) * dpr), W, sh, dx, y, w, step);
    }
    m.globalAlpha = 1;
    /* a ripple leaves the point where the beat fell */
    if (this.flash > 0.03) {
      const q = 1 - this.flash;
      m.strokeStyle = 'rgba(255,236,190,' + 0.42 * this.flash * env + ')'; m.lineWidth = 1;
      m.beginPath(); m.ellipse(xn, 5 + 16 * q, 10 + 90 * q, 2 + 9 * q, 0, 0, 6.2832); m.stroke();
    }
  },
  /* first index k with xs[k] >= x (xs is increasing) */
  find(xs, x) { let lo = 0, hi = this.N; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m + 1; else hi = m; } return lo; },
};
