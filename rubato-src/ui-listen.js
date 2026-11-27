/* ═══════════════════════════════════════════════════════════════
   01 — the same sixteen bars in score time and in performed time
   ═══════════════════════════════════════════════════════════════ */
const Zip = {
  K0: 12, K1: 60,                                     // bars 5–20 of the mazurka, as beat indices
  init() {
    this.cv = $('#c-zip');
    this.list = [MAZ.metro].concat(MAZ.recs, [MAZ.mean]);
    this.sel = 1;
    const box = $('#zip-who');
    this.list.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === this.sel ? ' active' : ''); b.innerHTML = bi(p.ko, p.en);
      b.addEventListener('click', () => { pick(b); this.choose(i); });
      box.appendChild(b);
    });
    this.u = this.shape(this.list[this.sel]); this.from = this.u; this.to = this.u;
    playBtn($('#zip-play'), done => this.play(done));
    this.tick = () => this.draw();
    this.stats();
    widgets.push(this);
    this.draw();
  },
  /* where each beat of the excerpt falls, as a fraction of the excerpt's performed length */
  shape(p) {
    const X = p.X, a = X[this.K0], d = X[this.K1] - a, u = new Float64Array(this.K1 - this.K0 + 1);
    for (let k = this.K0; k <= this.K1; k++) u[k - this.K0] = (X[k] - a) / d;
    return u;
  },
  choose(i) {
    const wasPlaying = this.player && !this.player.dead;
    this.sel = i; this.from = this.u.slice(); this.to = this.shape(this.list[i]);
    tween(520, q => { for (let k = 0; k < this.u.length; k++) this.u[k] = lerp(this.from[k], this.to[k], q); this.draw(); });
    this.stats();
    if (wasPlaying) { const btn = $('#zip-play'); stopSound(); if (this.play(() => btn.classList.remove('playing'))) btn.classList.add('playing'); }
  },
  stats() {
    const X = this.list[this.sel].X, d = X[this.K1] - X[this.K0];
    let lo = 1e9, hi = 0;
    for (let k = this.K0; k < this.K1; k++) { const b = X[k + 1] - X[k]; lo = Math.min(lo, b); hi = Math.max(hi, b); }
    $('#zip-dur').innerHTML = d.toFixed(1) + ' <small>' + bi('초', 's') + '</small>';
    $('#zip-ratio').innerHTML = (hi / lo).toFixed(1) + ' <small>' + bi('배', '×') + '</small>';
    $('#zip-bpm').innerHTML = '♩ = ' + Math.round(60 * (this.K1 - this.K0) / d);
  },
  play(done) {
    const p = this.list[this.sel], X = p.X;
    this.pX = X;
    this.player = new Player(MAZ.notes(X, this.K0 / 3, this.K1 / 3), { dur: X[this.K1] - X[this.K0] + 1.1, onend: () => { delTick(this.tick); done(); this.draw(); } }).start(0);
    if (this.player) addTick(this.tick);
    return this.player;
  },
  draw() {
    const sm = small(), rollH = sm ? 60 : 76, gap = sm ? 70 : 84;
    const H = 36 + rollH + 10 + gap + 10 + rollH + 24;
    const { ctx, w } = fit(this.cv, H);
    const xl = 12, xr = w - 12, W = xr - xl, n = this.K1 - this.K0, u = this.u;
    const yA = 36, yA2 = yA + rollH, yT = yA2 + 10, yB = yT + gap, yP = yB + 10, yP2 = yP + rollH;
    const xs = k => xl + W * k / n, xp = k => xl + W * u[k];
    const pos = s => { const k = Math.min(n - 1, Math.max(0, Math.floor(s))); return xl + W * (u[k] + (u[k + 1] - u[k]) * (s - k)); };
    /* lanes */
    ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(xl, yA, W, rollH); ctx.fillRect(xl, yP, W, rollH);
    /* ribbon: one trapezoid per beat, coloured by how long the beat was held */
    for (let k = 0; k < n; k++) {
      const t = Math.tanh(Math.log((u[k + 1] - u[k]) * n) / 0.55);
      ctx.fillStyle = css3(shearFill(t), 0.92);
      ctx.beginPath(); ctx.moveTo(xs(k), yT); ctx.lineTo(xs(k + 1), yT); ctx.lineTo(xp(k + 1), yB); ctx.lineTo(xp(k), yB); ctx.closePath(); ctx.fill();
    }
    for (let k = 0; k <= n; k++) {
      const bar = k % 3 === 0;
      ctx.strokeStyle = 'rgba(255,255,255,' + (bar ? 0.5 : 0.16) + ')'; ctx.lineWidth = bar ? 1.1 : 0.8;
      ctx.beginPath(); ctx.moveTo(xs(k), yT); ctx.lineTo(xp(k), yB); ctx.stroke();
      if (bar) {
        ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xs(k), yA - (k % (sm ? 12 : 6) ? 0 : 4)); ctx.lineTo(xs(k), yT); ctx.moveTo(xp(k), yB); ctx.lineTo(xp(k), yP2); ctx.stroke();
      }
    }
    /* the notes, twice */
    const S = MAZ.S, D = MAZ.D, P = MAZ.P, Hd = MAZ.H, nh = sm ? 2 : 2.6;
    /* while it plays, the notes still to come are dimmed */
    const playing = this.player && !this.player.dead;
    const sNow = playing ? posAt(this.pX, this.pX[this.K0] + clamp(this.player.time(), 0, this.pX[this.K1] - this.pX[this.K0])) - this.K0 : 1e9;
    for (let i = MAZ.first[this.K0 / 3]; i < MAZ.first[this.K1 / 3]; i++) {
      const s0 = S[i] - this.K0, s1 = Math.min(n, s0 + D[i]), yy = (rollH - 6) * (1 - (P[i] - 32) / 55) + 2;
      const a0 = xl + W * s0 / n, a1 = xl + W * s1 / n, b0 = pos(s0), b1 = pos(s1), q = s0 <= sNow ? 1 : 0.4;
      ctx.fillStyle = Hd[i] ? 'rgba(150,196,255,' + 0.42 * q + ')' : 'rgba(255,226,160,' + 0.5 * q + ')';
      ctx.fillRect(a0, yA + yy, Math.max(1.5, a1 - a0 - 1), nh);
      ctx.fillStyle = Hd[i] ? 'rgba(150,196,255,' + 0.85 * q + ')' : 'rgba(255,226,160,' + 0.98 * q + ')';
      ctx.fillRect(b0, yP + yy, Math.max(1.5, b1 - b0 - 1), nh);
    }
    /* labels */
    txt(ctx, L('악보의 시간', 'Score time'), xl, 14, { s: 10.5, c: '#b4c0da' });
    for (let k = 0; k < n; k += sm ? 12 : 6) txt(ctx, L('', 'bar ') + (5 + k / 3) + L('마디', ''), xs(k), yA - 6, { s: 9, c: COL.muted });
    const p = this.list[this.sel], dur = p.X[this.K1] - p.X[this.K0];
    txt(ctx, L('연주의 시간 · ', 'Performed time · ') + L(p.ko, p.en), xl, yP2 + 16, { s: 10.5, c: '#b4c0da' });
    for (let sec = 5; sec < dur; sec += 5) {
      const x = xl + W * sec / dur;
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, yP2); ctx.lineTo(x, yP2 + 4); ctx.stroke();
      if (x > xl + (sm ? 150 : 250) && x < xr - 16) txt(ctx, sec + L('초', ' s'), x, yP2 + 16, { s: 9, c: COL.muted, a: 'center' });
    }
    /* playhead: even in performed time, uneven in score time */
    if (this.player && !this.player.dead) {
      const tau = clamp(this.player.time(), 0, this.pX[this.K1] - this.pX[this.K0]);
      const s = posAt(this.pX, this.pX[this.K0] + tau) - this.K0, x1 = xl + W * tau / (this.pX[this.K1] - this.pX[this.K0]), x0 = xl + W * s / n;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, yA); ctx.lineTo(x0, yT); ctx.lineTo(x1, yB); ctx.lineTo(x1, yP2); ctx.stroke();
    }
  },
};
