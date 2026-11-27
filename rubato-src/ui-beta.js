/* ═══════════════════════════════════════════════════════════════
   04 — a rubato synthesizer with exponent β; the exponents of real pieces
   ═══════════════════════════════════════════════════════════════ */
/* Bach, Prelude in C major BWV 846, bars 1–16: five notes per bar, played 1 2 3 4 5 3 4 5 twice */
const BACH = [[60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76], [60, 64, 69, 76, 81], [60, 62, 66, 69, 74], [59, 62, 67, 74, 79], [59, 60, 64, 67, 72],
  [57, 60, 64, 67, 72], [50, 57, 62, 66, 72], [55, 59, 62, 67, 71], [55, 58, 64, 67, 73], [53, 57, 62, 69, 74], [53, 56, 62, 65, 71], [52, 55, 60, 67, 72], [52, 53, 57, 60, 65]];

const Beta = {
  N: 256, SIG: 0.15, IOI: 0.158, SP: [1, 2, 4, 8, 16, 32], ROWS: 44, MMAX: 64,
  init() {
    this.cv = $('#c-beta'); this.cvV = $('#c-beta-var'); this.off = document.createElement('canvas');
    this.beta = 1; this.seed = 3;
    /* one colour scale for every β: the size of the shear at β = 1 */
    this.s0 = Math.sqrt(rvar(circShear(Array.from(powerNoise(this.N, 1, this.seed), v => this.SIG * v), 4)));
    const sl = $('#bt-beta');
    const set = (b, fromSlider) => {
      this.beta = b; if (!fromSlider) sl.value = String(b);
      $$('#bt-presets .chip').forEach(c => c.classList.toggle('active', Math.abs(+c.dataset.b - b) < 1e-6));
      this.compute(); this.draw(); this.replay();
    };
    sl.addEventListener('input', () => set(+sl.value, true));
    $$('#bt-presets .chip').forEach(c => c.addEventListener('click', () => set(+c.dataset.b)));
    $('#bt-seed').addEventListener('click', () => { this.seed = this.seed % 97 + 1 + Math.floor(Math.random() * 40); this.compute(); this.draw(); this.replay(); });
    this.btn = $('#bt-play');
    playBtn(this.btn, done => this.play(done, 0));
    this.tick = () => this.draw();
    this.compute();
    widgets.push(this);
    this.draw();
  },
  compute() {
    const N = this.N, z = powerNoise(N, this.beta, this.seed), u = new Float64Array(N);
    for (let i = 0; i < N; i++) u[i] = this.SIG * z[i];
    this.u = u;
    this.T = cumTimes(Array.from(u, v => this.IOI * Math.exp(v)));
    this.est = circBeta(u, this.SP);
    /* shear at every position and half-length (in notes), on three periods of the cumulative times */
    const c = new Float64Array(3 * N + 1);
    for (let i = 0; i < 3 * N; i++) c[i + 1] = c[i] + Math.exp(u[i % N]);
    const cum = x => { const k = Math.floor(x); return c[k] + (c[k + 1] - c[k]) * (x - k); };
    const R = this.ROWS, lm = Math.log(this.MMAX), s0 = this.s0;
    paintField(this.off, N, R, (x, r) => {
      const m = Math.exp((r + 0.5) / R * lm), b = x + N + 0.5, mid = cum(b);
      return Math.tanh(Math.log((cum(b + m) - mid) / (mid - cum(b - m))) / (2.1 * s0));
    });
    $('#bt-beta-val').textContent = 'β = ' + this.beta.toFixed(2);
    $('#bt-set').textContent = this.beta.toFixed(2);
    $('#bt-est').textContent = this.est.beta.toFixed(2);
  },
  notes(from) {
    const T = this.T, out = [], t0 = T[from];
    for (let i = from; i < this.N; i++) {
      const bar = i >> 4, pos = i & 7, idx = [0, 1, 2, 3, 4, 2, 3, 4][pos];
      const hold = pos === 0 ? 8 : pos === 1 ? 7 : 1;
      out.push({ t: T[i] - t0, d: T[Math.min(this.N, i + hold)] - T[i] + 0.04, p: BACH[bar][idx], v: pos === 0 ? 0.8 : pos === 1 ? 0.62 : idx === 4 ? 0.95 : 0.78 });
    }
    return out;
  },
  play(done, from) {
    this.from = from; this.pT = this.T;
    this.player = new Player(this.notes(from), { dur: this.T[this.N] - this.T[from] + 1.3, onend: () => { delTick(this.tick); done(); this.draw(); } }).start(0);
    if (this.player) addTick(this.tick);
    return this.player;
  },
  /* the timing changed while playing: go on from the note that is sounding, a moment after the last change */
  replay() {
    if (!this.player || this.player.dead) return;
    clearTimeout(this.rt);
    this.rt = setTimeout(() => {
      if (!this.player || this.player.dead) return;
      const i = clamp(Math.floor(this.cursor()), 0, this.N - 2), btn = this.btn;
      stopSound();
      if (this.play(() => btn.classList.remove('playing'), i)) btn.classList.add('playing');
    }, 160);
  },
  cursor() { return posAt(this.pT, this.pT[this.from] + Math.max(0, this.player.time())); },
  draw() {
    const sm = small(), N = this.N, u = this.u;
    const hC = sm ? 84 : 98, hF = sm ? 124 : 152, ml = 34, mr = 8;
    const { ctx, w } = fit(this.cv, 10 + hC + 12 + hF + 24);
    const W = w - ml - mr, yC = 10, yF = yC + hC + 12, X = i => ml + W * i / N;
    /* note lengths */
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
    for (let b = 0; b <= 16; b++) { ctx.beginPath(); ctx.moveTo(X(16 * b), yC); ctx.lineTo(X(16 * b), yF + hF); ctx.stroke(); }
    const y0 = yC + hC / 2, ys = (hC / 2 - 4) / 0.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(ml, y0); ctx.lineTo(ml + W, y0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0.5), y0);
    for (let i = 0; i < N; i++) ctx.lineTo(X(i + 0.5), y0 - clamp(u[i], -0.52, 0.52) * ys);
    ctx.lineTo(X(N - 0.5), y0); ctx.closePath(); ctx.fillStyle = rgba(COL.gold, 0.13); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < N; i++) { const y = y0 - clamp(u[i], -0.52, 0.52) * ys; if (i) ctx.lineTo(X(i + 0.5), y); else ctx.moveTo(X(i + 0.5), y); }
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
    txt(ctx, L('길게', 'long'), ml - 6, yC + 9, { s: 9, c: COL.muted, a: 'right' });
    txt(ctx, L('짧게', 'short'), ml - 6, yC + hC - 2, { s: 9, c: COL.muted, a: 'right' });
    /* map of shear */
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.off, ml, yF, W, hF);
    const lm = Math.log(this.MMAX);
    for (const m of [1, 4, 16, 64]) txt(ctx, String(m), ml - 6, clamp(yF + hF - Math.log(m) / lm * hF + 3, yF + 9, yF + hF), { s: 9, c: COL.muted, a: 'right' });
    txt(ctx, L('구간의 길이 (음표 수) ↑', 'span length (notes) ↑'), ml, yF + hF + 15, { s: 9, c: COL.muted });
    txt(ctx, L('16마디', '16 bars'), ml + W, yF + hF + 15, { s: 9, c: COL.muted, a: 'right' });
    if (this.player && !this.player.dead) {
      const x = X(this.cursor());
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, yC); ctx.lineTo(x, yF + hF); ctx.stroke();
    }
    this.drawVar();
  },
  drawVar() {
    const sm = small(), { ctx, w, h } = fit(this.cvV, sm ? 210 : 10 + 98 + 12 + 152 + 24);
    const ml = 14, mr = 14, mt = 18, mb = 34, W = w - ml - mr, H = h - mt - mb, n = this.SP.length;
    const xs = this.SP.map(m => Math.log2(m)), ys = this.est.vars.map(v => Math.log2(v)), my = ys.reduce((a, b) => a + b, 0) / n, mxv = 2.5;
    const X = x => ml + 16 + (W - 32) * x / 5, Y = y => mt + H / 2 - (y - my) * (H / 2 - 6) / 3.4;
    ctx.save(); ctx.beginPath(); ctx.rect(ml, mt - 6, W, H + 12); ctx.clip();
    /* guides: the slopes of β = 0, 1, 2 */
    for (const [b, c] of [[0, COL.sky], [1, '#cfd8ea'], [2, COL.coral]]) {
      ctx.strokeStyle = rgba(c.length === 7 ? c : '#cfd8ea', 0.5); ctx.lineWidth = 1; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(X(0), Y(my + (b - 1) * (0 - mxv))); ctx.lineTo(X(5), Y(my + (b - 1) * (5 - mxv))); ctx.stroke();
    }
    ctx.setLineDash([]);
    const f = this.est.fit;
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(0), Y(f[0])); ctx.lineTo(X(5), Y(f[0] + 5 * f[1])); ctx.stroke();
    for (let i = 0; i < n; i++) { ctx.fillStyle = COL.gold; ctx.strokeStyle = '#0f1834'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(xs[i]), Y(ys[i]), 4.5, 0, 6.2832); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    for (const [b, c, dy] of [[0, COL.sky, 11], [1, '#cfd8ea', -5], [2, COL.coral, -5]]) txt(ctx, 'β=' + b, X(5) + 2, clamp(Y(my + (b - 1) * (5 - mxv)) + dy, mt + 6, mt + H + 2), { s: 9, c, a: 'right' });
    this.SP.forEach((m, i) => txt(ctx, String(m), X(xs[i]), h - mb + 16, { s: 9.5, c: '#b4c0da', a: 'center' }));
    txt(ctx, L('구간의 길이 (음표 수)', 'span length (notes)'), ml + W / 2, h - 6, { s: 9, c: COL.muted, a: 'center' });
    txt(ctx, L('분산 ↑', 'variance ↑'), ml, mt - 6, { s: 9, c: COL.muted });
  },
};

const Strips = {
  /* repertoires in the order of their medians; g is the group index of DATA.score */
  G: [
    { g: 0, ko: '바흐', en: 'Bach' },
    { g: 1, ko: '쇼팽 마주르카', en: 'Chopin mazurkas' },
    { g: 5, ko: '슈베르트 겨울 나그네', en: 'Schubert, Winterreise' },
    { g: 2, ko: '낭만 시대 피아노곡', en: 'Romantic piano works' },
    { g: 4, ko: '베토벤 소나타 1악장', en: 'Beethoven first movements' },
    { g: 6, ko: '바그너 반지', en: 'Wagner, Ring' },
    { g: 3, ko: '고전 시대 소나타', en: 'Classical sonatas' },
  ],
  init() {
    this.cv = $('#c-strips'); this.hov = null;
    this.G.forEach(r => { r.pts = DATA.score.filter(a => a[2] === r.g); r.med = median(r.pts.map(a => a[1])); });
    const cv = this.cv;
    const hov = e => {
      const [x, y] = at(cv, e);
      let best = null, bd = 18 * 18;
      for (const p of this.pos) { const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = p; } }
      if (best !== this.hov) { this.hov = best; this.draw(); }
    };
    cv.addEventListener('pointermove', hov); cv.addEventListener('pointerdown', hov);
    cv.addEventListener('pointerleave', () => { this.hov = null; this.draw(); });
    widgets.push(this);
    this.draw();
  },
  draw() {
    const sm = small(), rowH = sm ? 46 : 38, top = 26, n = this.G.length;
    const { ctx, w, h } = fit(this.cv, top + n * rowH + 30);
    const ml = sm ? 14 : 200, mr = 46, lo = -0.75, hi = 2.95, X = v => ml + (w - ml - mr) * (v - lo) / (hi - lo);
    for (const [v, s, c] of [[0, 'β = 0', COL.muted], [1, L('β = 1 · 스케일 불변', 'β = 1 · scale-free'), '#fff'], [2, L('β = 2 · 떠도는 빠르기', 'β = 2 · drifting tempo'), COL.muted]]) {
      ctx.strokeStyle = v === 1 ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.setLineDash(v === 1 ? [] : [3, 4]);
      ctx.beginPath(); ctx.moveTo(X(v), top - 6); ctx.lineTo(X(v), top + n * rowH); ctx.stroke(); ctx.setLineDash([]);
      txt(ctx, sm ? 'β = ' + v : s, X(v), 13, { s: 9.5, c, a: 'center' });
      txt(ctx, String(v), X(v), top + n * rowH + 16, { s: 9.5, c: COL.muted, a: 'center' });
    }
    this.pos = [];
    this.G.forEach((r, i) => {
      const yc = top + i * rowH + (sm ? rowH * 0.64 : rowH * 0.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.moveTo(ml, yc); ctx.lineTo(w - mr, yc); ctx.stroke();
      const name = L(r.ko, r.en) + ' · ' + r.pts.length;
      if (sm) txt(ctx, name, ml, top + i * rowH + 13, { s: 10, c: '#b4c0da' });
      else txt(ctx, name, ml - 14, yc + 3.5, { s: 10.5, c: '#b4c0da', a: 'right' });
      r.pts.forEach((p, j) => {
        const jit = ((j * 7919 + r.g * 31) % 13 - 6) * (sm ? 1.1 : 1.25), x = X(p[1]), y = yc + jit;
        this.pos.push({ x, y, p });
        ctx.fillStyle = rgba(COL.gold, 0.62); ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 6.2832); ctx.fill();
      });
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(r.med), yc - 11); ctx.lineTo(X(r.med), yc + 11); ctx.stroke();
      txt(ctx, r.med.toFixed(2), w - 6, yc + 3.5, { s: 10.5, c: '#fff', a: 'right', w: 500 });
    });
    const info = $('#st-info');
    if (this.hov) {
      const q = this.hov;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 6.2832); ctx.fill(); ctx.stroke();
      const nm = LANG === 'ko' && q.p[4] ? q.p[4] : q.p[3];
      tag(ctx, [nm, 'β = ' + fmt(q.p[1])], q.x, q.y, w, h);
      info.innerHTML = '<b>' + nm + '</b> — β = ' + fmt(q.p[1]);
    } else info.innerHTML = bi('점 위에 손가락이나 마우스를 올리면 곡의 이름이 보입니다. 오른쪽 숫자는 중앙값, 이름 옆 숫자는 곡의 수입니다.', 'Point at a dot to see the piece. Numbers on the right are medians; the number after each name is the count of pieces.');
  },
};
