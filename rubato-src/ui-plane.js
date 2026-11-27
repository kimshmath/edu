/* ═══════════════════════════════════════════════════════════════
   02 — a span of the score is a point of the half-plane; its shear is measured in the performance
   03 — the shear maps of two recordings, mirrored; agreement by span length
   ═══════════════════════════════════════════════════════════════ */
/* "bar 9, beat 2" for a score position in beats */
function where(s, en) {
  const bar = Math.floor(s / 3 + 1e-9) + 1, beat = Math.round((s - 3 * (bar - 1) + 1) * 10) / 10;
  return en ? 'bar ' + bar + ', beat ' + beat : bar + '마디 ' + beat + '박';
}
/* a length in beats, said in bars when it is a whole number of bars */
function howLong(a, en) {
  if (a >= 3 && Math.abs(a / 3 - Math.round(a / 3)) < 1e-9) { const m = Math.round(a / 3); return en ? m + (m === 1 ? ' bar' : ' bars') : m + '마디'; }
  return en ? a + (a === 1 ? ' beat' : ' beats') : a + '박';
}
/* paint a field of shears into an off-screen canvas: val(col, row) → t in [−1, 1] or NaN; row 0 is drawn at the bottom */
function paintField(off, cols, rows, val) {
  off.width = cols; off.height = rows;
  const c = off.getContext('2d'), img = c.createImageData(cols, rows), d = img.data;
  for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) {
    const t = val(x, r), o = ((rows - 1 - r) * cols + x) * 4;
    if (t !== t) { d[o + 3] = 0; continue; }
    const q = shearFill(t);
    d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}

const Plane = {
  init() {
    this.cv = $('#c-plane');
    this.list = MAZ.recs.concat([MAZ.mean]);
    this.sel = 0; this.b = 30; this.a = 6; this.paint = false; this.sweep = 0; this.off = document.createElement('canvas');
    const box = $('#pl-who');
    this.list.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === this.sel ? ' active' : ''); b.innerHTML = bi(p.ko, p.en);
      b.addEventListener('click', () => { pick(b); this.sel = i; this.field = null; stopSound(); this.update(); });
      box.appendChild(b);
    });
    const sl = $('#pl-a');
    sl.addEventListener('input', () => { this.a = +sl.value / 2; this.clampB(); stopSound(); this.update(); });
    const cv = this.cv;
    let down = false;
    const move = e => {
      const g = this.geo, [x, y] = at(cv, e);
      let b = g.k0 + (x - g.mx) / g.ppb, a = this.a;
      if (y < g.y1 - 2) a = clamp(Math.round(2 * (g.y1 - y) / g.ppb) / 2, 0.5, 12);
      this.a = a; this.b = Math.round(2 * b) / 2; this.clampB(); sl.value = String(2 * this.a);
      this.update();
    };
    /* a mouse drags at once; a finger must tap, or drag sideways, so that scrolling the page past the picture changes nothing */
    let start = null, drag = false;
    cv.addEventListener('pointerdown', e => {
      down = true; start = at(cv, e); drag = e.pointerType === 'mouse';
      if (drag) { try { cv.setPointerCapture(e.pointerId); } catch (er) {} stopSound(); move(e); }
    });
    cv.addEventListener('pointermove', e => {
      if (!down) return;
      if (!drag) { const q = at(cv, e); if (Math.abs(q[0] - start[0]) < 8) return; drag = true; stopSound(); }
      move(e);
    });
    cv.addEventListener('pointerup', e => { if (down && !drag) { stopSound(); move(e); } down = false; });
    cv.addEventListener('pointercancel', () => { down = false; });
    cv.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[e.key];
      if (!d) return;
      e.preventDefault(); this.b += d[0]; this.a = clamp(this.a + d[1], 0.5, 12); this.clampB(); sl.value = String(2 * this.a); stopSound(); this.update();
    });
    const pb = $('#pl-paint');
    pb.addEventListener('click', () => {
      this.paint = !this.paint; pb.classList.toggle('active', this.paint); pb.setAttribute('aria-pressed', String(this.paint));
      if (this.paint) { this.sweep = 0; tween(1300, q => { this.sweep = q; this.draw(); }); } else this.draw();
    });
    playBtn($('#pl-play'), done => this.play(done));
    this.tick = () => this.draw();
    widgets.push(this);
    this.update();
  },
  win() { return small() ? [12, 36] : [12, 60]; },           // bars 5–12 on a phone, 5–20 otherwise
  clampB() { const [k0, k1] = this.win(); this.a = Math.min(this.a, (k1 - k0) / 2); this.b = clamp(this.b, k0 + this.a, k1 - this.a); },
  relabel() { this.update(true); },
  refresh() { this.field = null; this.clampB(); this.update(); },
  update(noDraw) {
    const X = this.list[this.sel].X, b = this.b, a = this.a;
    const d1 = timeAt(X, b) - timeAt(X, b - a), d2 = timeAt(X, b + a) - timeAt(X, b), S = Math.log(d2 / d1);
    this.S = S;
    $('#pl-a-val').innerHTML = bi(howLong(2 * a), howLong(2 * a, 1));
    $('#pl-first').innerHTML = d1.toFixed(2) + ' <small>' + bi('초', 's') + '</small>';
    $('#pl-second').innerHTML = d2.toFixed(2) + ' <small>' + bi('초', 's') + '</small>';
    const pc = Math.round(Math.abs(Math.exp(S) - 1) * 100);
    $('#pl-shear').innerHTML = signed(S) + ' <small>' + (pc === 0 ? bi('고름', 'even') : S > 0 ? bi('뒤가 ' + pc + '% 길다', '2nd half ' + pc + '% longer') : bi('뒤가 ' + pc + '% 짧다', '2nd half ' + pc + '% shorter')) + '</small>';
    $('#pl-info').innerHTML = bi('구간: ' + where(b - a) + ' → ' + where(b + a) + ' · 평면의 점 (b, a) = (' + where(b) + ', ' + howLong(a) + ')',
      'Span: ' + where(b - a, 1) + ' → ' + where(b + a, 1) + ' · point (b, a) = (' + where(b, 1) + ', ' + howLong(a, 1) + ')');
    if (!noDraw) this.draw();
  },
  play(done) {
    const X = this.list[this.sel].X, s0 = this.b - this.a, s1 = this.b + this.a;
    this.pl = { X, s0, s1 };
    this.player = new Player(MAZ.notes(X, 0, 0, s0, s1), { dur: timeAt(X, s1) - timeAt(X, s0) + 0.9, onend: () => { delTick(this.tick); done(); this.draw(); } }).start(0);
    if (this.player) addTick(this.tick);
    return this.player;
  },
  draw() {
    const [k0, k1] = this.win(), nbt = k1 - k0, X = this.list[this.sel].X;
    const w0 = Math.max(40, Math.round(this.cv.clientWidth)), mx = 14, ppb = (w0 - 2 * mx) / nbt, Ht = Math.round(12 * ppb + 12), gap = 56;
    const { ctx, w } = fit(this.cv, 12 + Ht + gap + Ht + 12);
    const y1 = 12 + Ht, y2 = y1 + gap, W = w - 2 * mx;
    this.geo = { mx, ppb, y1, k0 };
    const xs = s => mx + (s - k0) * ppb, t0 = X[k0], tw = X[k1] - X[k0], xp = s => mx + W * (timeAt(X, s) - t0) / tw;
    /* every point of the upper plane, coloured by its shear */
    if (this.paint) {
      const cols = Math.ceil(W / 2), rows = Math.ceil(12 * ppb / 2);
      if (!this.field || this.field !== this.sel + ':' + cols + ':' + rows) {
        paintField(this.off, cols, rows, (x, r) => { const a = (r + 0.5) * 2 / ppb, b = k0 + (x + 0.5) * 2 / ppb; return a < 0.5 ? NaN : Math.tanh(shear(X, b, a) / 0.42); });
        this.field = this.sel + ':' + cols + ':' + rows;
      }
      ctx.save(); ctx.beginPath(); ctx.rect(mx, y1 - 12 * ppb, W * this.sweep, 12 * ppb); ctx.clip();
      ctx.globalAlpha = 0.9; ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, mx, y1 - rows * 2, cols * 2, rows * 2);
      ctx.restore();
    }
    /* the lattice of beats, bars and groups of 2, 4, 8 bars: even above, as it was played below */
    ctx.lineWidth = 1;
    for (const g of [24, 12, 6, 3, 1]) {
      for (let k = k0; k + g <= k1; k += g) {
        const x0 = xs(k), x1 = xs(k + g), p0 = xp(k), p1 = xp(k + g), mid = xp(k + g / 2);
        ctx.strokeStyle = 'rgba(186,202,246,' + (g === 1 ? 0.14 : 0.26) + ')';
        ctx.beginPath(); ctx.arc(0.5 * (x0 + x1), y1, 0.5 * (x1 - x0), Math.PI, 0, false); ctx.stroke();
        const t = Math.tanh(Math.log((p1 - mid) / (mid - p0)) / 0.3);
        ctx.strokeStyle = css3(shearLine(t), g === 1 ? 0.2 : 0.3 + 0.36 * Math.abs(t));
        ctx.beginPath(); ctx.arc(0.5 * (p0 + p1), y2, 0.5 * (p1 - p0), Math.PI, 0, true); ctx.stroke();
      }
    }
    /* the two time axes and the threads between them */
    for (let k = k0; k <= k1; k++) {
      const bar = k % 3 === 0;
      ctx.strokeStyle = 'rgba(255,255,255,' + (bar ? 0.26 : 0.09) + ')'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xs(k), y1); ctx.lineTo(xp(k), y2); ctx.stroke();
      ctx.fillStyle = 'rgba(200,216,255,' + (bar ? 0.8 : 0.4) + ')';
      ctx.beginPath(); ctx.arc(xs(k), y1, bar ? 1.6 : 1, 0, 6.2832); ctx.arc(xp(k), y2, bar ? 1.6 : 1, 0, 6.2832); ctx.fill();
      if (bar && k < k1 && (!small() || (k - k0) % 6 === 0)) txt(ctx, String(k / 3 + 1), xs(k) + 3, y1 + 12, { s: 9, c: COL.muted });
    }
    ctx.strokeStyle = 'rgba(160,185,255,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(mx, y1); ctx.lineTo(w - mx, y1); ctx.moveTo(mx, y2); ctx.lineTo(w - mx, y2); ctx.stroke();
    const lab = (t, x, y, al) => { ctx.font = '400 9.5px ' + MONO; const tw = ctx.measureText(t).width + 10; ctx.fillStyle = 'rgba(11,17,38,0.78)'; ctx.fillRect(al === 'right' ? x - tw + 5 : x - 5, y - 11, tw, 15); txt(ctx, t, x, y, { s: 9.5, c: '#b4c0da', a: al }); };
    lab(L('악보의 시간 · 숫자는 마디', 'Score time · numbers are bars'), mx + 4, 22, 'left');
    lab(L('연주의 시간', 'Performed time'), mx + 4, y2 + Ht - 4, 'left');
    /* the span: an ideal triangle above, the same triangle as performed below */
    const b = this.b, a = this.a, S = this.S, col = shearLine(Math.tanh(S / 0.3));
    const l = xs(b - a), m = xs(b), r = xs(b + a), pl = xp(b - a), pm = xp(b), pr = xp(b + a);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3;
    for (const [u, v] of [[l, pl], [m, pm], [r, pr]]) { ctx.beginPath(); ctx.moveTo(u, y1); ctx.lineTo(v, y2); ctx.stroke(); }
    const tri = (x0, xm, x1, y, dn) => {
      ctx.beginPath();
      ctx.arc(0.5 * (x0 + x1), y, 0.5 * (x1 - x0), Math.PI, 0, dn);
      ctx.arc(0.5 * (xm + x1), y, 0.5 * (x1 - xm), 0, Math.PI, !dn);
      ctx.arc(0.5 * (x0 + xm), y, 0.5 * (xm - x0), 0, Math.PI, !dn);
      ctx.closePath();
    };
    ctx.fillStyle = css3(col, 0.22); ctx.strokeStyle = css3(col, 1); ctx.lineWidth = 2;
    tri(l, m, r, y1, false); ctx.fill(); ctx.stroke();
    tri(pl, pm, pr, y2, true); ctx.fill(); ctx.stroke();
    /* where the middle would fall if the span were played evenly */
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0.5 * (pl + pr), y2); ctx.lineTo(0.5 * (pl + pr), y2 + 0.5 * (pr - pl)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(m, y1); ctx.lineTo(m, y1 - a * ppb); ctx.stroke();
    ctx.setLineDash([]);
    /* durations of the two halves, under the performed triangle */
    const d1 = timeAt(X, b) - timeAt(X, b - a), d2 = timeAt(X, b + a) - timeAt(X, b), yd = Math.min(y2 + 0.5 * (pr - pl) + 17, y2 + Ht - 2);
    const s1 = d1.toFixed(2) + L('초', ' s'), s2 = d2.toFixed(2) + L('초', ' s');
    ctx.font = '500 10.5px ' + MONO;
    const w1 = ctx.measureText(s1).width, w2 = ctx.measureText(s2).width, xm2 = clamp(pm, mx + w1 + 12, w - mx - w2 - 12);
    ctx.fillStyle = 'rgba(11,17,38,0.8)'; ctx.fillRect(xm2 - w1 - 12, yd - 12, w1 + w2 + 24, 17);
    txt(ctx, s1, xm2 - 6, yd, { s: 10.5, w: 500, c: '#fff', a: 'right' }); txt(ctx, s2, xm2 + 6, yd, { s: 10.5, w: 500, c: '#fff' });
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(xm2, yd - 11); ctx.lineTo(xm2, yd + 3); ctx.stroke();
    /* the point (b, a) */
    const py = y1 - a * ppb;
    ctx.fillStyle = css3(col, 0.25); ctx.beginPath(); ctx.arc(m, py, 13, 0, 6.2832); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(m, py, 6.5, 0, 6.2832); ctx.fill(); ctx.stroke();
    txt(ctx, '(b, a)', m + 12, Math.max(12, py - 9), { s: 10, c: '#fff' });
    /* playhead along performed time */
    if (this.player && !this.player.dead && this.pl) {
      const p = this.pl, tau = clamp(this.player.time(), 0, timeAt(p.X, p.s1) - timeAt(p.X, p.s0)), s = posAt(p.X, timeAt(p.X, p.s0) + tau);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(xs(s), y1 - 8); ctx.lineTo(xs(s), y1); ctx.lineTo(xp(s), y2); ctx.lineTo(xp(s), y2 + 8); ctx.stroke();
    }
  },
};
const Maps = {
  SP: [1, 3, 6, 12], AMAX: 48, ROWS: 60,
  init() {
    this.cv = $('#c-maps');
    this.listA = MAZ.recs; this.listB = MAZ.recs.concat([MAZ.mean]);
    this.a = 0; this.b = 4; this.hov = null; this.offA = document.createElement('canvas'); this.offB = document.createElement('canvas');
    const chips = (box, list, cur, set) => list.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === cur ? ' active' : ''); b.innerHTML = bi(p.ko, p.en);
      b.addEventListener('click', () => { pick(b); set(i); this.key = null; this.stats(); this.draw(); });
      box.appendChild(b);
    });
    chips($('#mp-a'), this.listA, this.a, i => { this.a = i; });
    chips($('#mp-b'), this.listB, this.b, i => { this.b = i; });
    /* the typical size of the shear at each span length, from the mean of all recordings: one colour scale per row */
    const R = this.ROWS, T = MAZ.mean.T, n = MAZ.nb;
    this.av = new Float64Array(R); this.sd = new Float64Array(R);
    for (let r = 0; r < R; r++) {
      const a = Math.exp((r + 0.5) / R * Math.log(this.AMAX)), v = [];
      for (let b = a; b <= n - a; b += 1) v.push(shear(T, b, a));
      this.av[r] = a; this.sd[r] = Math.sqrt(rvar(v)) || 0.1;
    }
    const cv = this.cv;
    const hov = e => { const [x, y] = at(cv, e); this.hov = [x, y]; this.draw(); };
    cv.addEventListener('pointermove', hov); cv.addEventListener('pointerdown', hov);
    cv.addEventListener('pointerleave', () => { this.hov = null; this.draw(); });
    widgets.push(this);
    this.stats(); this.draw();
  },
  refresh() { this.key = null; this.draw(); },
  stats() {
    const A = this.listA[this.a].T, B = this.listB[this.b].T;
    for (const m of this.SP) {
      const rho = A === B ? 1 : spearman(shearSeries(A, m), shearSeries(B, m));
      $('#mp-r' + m).textContent = fmt(rho);
      $('#mp-m' + m).style.width = Math.max(0, rho) * 100 + '%';
    }
  },
  draw() {
    const sm = small(), Hm = sm ? 124 : 158, band = 34, ml = sm ? 42 : 56, mr = 8;
    const { ctx, w } = fit(this.cv, 8 + Hm + band + Hm + 8);
    const W = w - ml - mr, n = MAZ.nb, R = this.ROWS, yA = 8, yB = 8 + Hm + band, lnA = Math.log(this.AMAX);
    const A = this.listA[this.a], B = this.listB[this.b];
    const cols = Math.max(60, Math.round(W)), key = this.a + ':' + this.b + ':' + cols;
    if (this.key !== key) {
      const mk = (off, T) => paintField(off, cols, R, (x, r) => {
        const a = this.av[r], b = (x + 0.5) / cols * n;
        return b - a < 0 || b + a > n ? NaN : Math.tanh(shear(T, b, a) / (3.4 * this.sd[r]));
      });
      mk(this.offA, A.T); mk(this.offB, B.T);
      this.key = key;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.offA, ml, yA, W, Hm);
    ctx.save(); ctx.translate(0, yB + Hm); ctx.scale(1, -1); ctx.drawImage(this.offB, ml, 0, W, Hm); ctx.restore();
    /* the time axis between the two maps */
    const xb = bar => ml + W * (3 * (bar - 1)) / n, ym = yA + Hm + band / 2;
    ctx.strokeStyle = 'rgba(160,185,255,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ml, yA + Hm + 0.5); ctx.lineTo(ml + W, yA + Hm + 0.5); ctx.moveTo(ml, yB - 0.5); ctx.lineTo(ml + W, yB - 0.5); ctx.stroke();
    for (let bar = 20; bar <= 120; bar += 20) {
      const x = xb(bar);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x, yA + Hm); ctx.lineTo(x, yA + Hm + 4); ctx.moveTo(x, yB); ctx.lineTo(x, yB - 4); ctx.stroke();
      if (sm || !((bar > 3 && bar < 34) || (bar > 98 && bar < 130))) txt(ctx, String(bar), x, ym + 3.5, { s: 9, c: COL.muted, a: 'center' });
    }
    /* the first theme and its return */
    for (const [b0, b1, ko, en] of [[5, 29, '첫 주제', 'first theme'], [101, 125, '돌아온 첫 주제', 'first theme returns']]) {
      const x0 = xb(b0), x1 = xb(b1);
      ctx.strokeStyle = rgba(COL.gold, 0.8); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x0, ym - 9); ctx.lineTo(x0, ym - 12); ctx.lineTo(x1, ym - 12); ctx.lineTo(x1, ym - 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, ym + 9); ctx.lineTo(x0, ym + 12); ctx.lineTo(x1, ym + 12); ctx.lineTo(x1, ym + 9); ctx.stroke();
      if (!sm) { ctx.fillStyle = '#0d1530'; const s = L(ko, en); ctx.font = '400 9px ' + MONO; const tw = ctx.measureText(s).width + 8; ctx.fillRect(0.5 * (x0 + x1) - tw / 2, ym - 6, tw, 12); txt(ctx, s, 0.5 * (x0 + x1), ym + 3.5, { s: 9, c: COL.gold, a: 'center' }); }
    }
    txt(ctx, L('마디', 'bar'), ml - 6, ym + 3.5, { s: 9, c: COL.muted, a: 'right' });
    /* rows: the length of each of the two halves that are compared */
    for (const a of [1, 3, 12, 48]) {
      const f = Math.log(a) / lnA, y1 = yA + Hm - f * Hm, y2 = yB + f * Hm;
      const s = a === 1 ? L('1박', '1 beat') : L(a / 3 + '마디', a / 3 + (a === 3 ? ' bar' : ' bars'));
      txt(ctx, s, ml - 6, clamp(y1 + 3, yA + 9, yA + Hm - 2), { s: sm ? 8.5 : 9, c: COL.muted, a: 'right' });
      txt(ctx, s, ml - 6, clamp(y2 + 3, yB + 9, yB + Hm - 2), { s: sm ? 8.5 : 9, c: COL.muted, a: 'right' });
    }
    const badge = (s, x, y, c) => { ctx.font = '500 10px ' + MONO; const tw = ctx.measureText(s).width + 12; ctx.fillStyle = 'rgba(8,13,26,0.82)'; ctx.fillRect(x, y - 12, tw, 17); txt(ctx, s, x + 6, y, { s: 10, w: 500, c }); };
    badge(L(A.ko, A.en), ml + 6, yA + 16, COL.gold);
    badge(L(B.ko, B.en), ml + 6, yB + Hm - 8, COL.sky);
    /* read the two shears under the pointer */
    const info = $('#mp-info');
    if (this.hov) {
      const [hx, hy] = this.hov;
      let f = hy < yA + Hm ? (yA + Hm - hy) / Hm : hy > yB ? (hy - yB) / Hm : -1;
      const b = clamp((hx - ml) / W, 0, 1) * n;
      if (f >= 0 && f <= 1 && hx >= ml) {
        const a = Math.exp(f * lnA), ok = b - a >= 0 && b + a <= n;
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(hx, yA); ctx.lineTo(hx, yB + Hm); ctx.stroke();
        for (const y of [yA + Hm - f * Hm, yB + f * Hm]) { ctx.beginPath(); ctx.arc(hx, y, 4, 0, 6.2832); ctx.stroke(); }
        const al = a < 2.5 ? (Math.round(a * 10) / 10) + L('박', a < 1.05 ? ' beat' : ' beats') : (Math.round(a / 3 * 10) / 10) + L('마디', ' bars');
        info.innerHTML = ok
          ? bi('<b>' + (Math.floor(b / 3) + 1) + '마디</b> 근처, 절반의 길이 ' + al + ' — 위 ' + signed(shear(A.T, b, a)) + ' · 아래 ' + signed(shear(B.T, b, a)),
            'Near <b>bar ' + (Math.floor(b / 3) + 1) + '</b>, half-length ' + al + ' — top ' + signed(shear(A.T, b, a)) + ' · bottom ' + signed(shear(B.T, b, a)))
          : bi('이 구간은 곡의 끝을 넘어갑니다.', 'This span runs past the end of the piece.');
        return;
      }
    }
    info.innerHTML = bi('색의 세기는 줄마다 그 길이에서 쏠림이 보통 얼마나 큰지에 맞추었습니다. 귀퉁이의 빈 곳은 구간이 곡 밖으로 나가는 자리입니다.',
      'Colour strength is scaled row by row to the usual size of the shear at that length. The empty corners are spans that would run off the piece.');
  },
};

/* agreement between two performers of the same piece, by span length (research logs: twolayer.txt, opera.txt) */
const Agree = {
  X: [1, 2, 4, 8],
  S: [
    { ko: '반지 (지휘자)', en: 'Ring (conductors)', c: COL.coral, v: [0.49, 0.65, 0.78, 0.83] },
    { ko: '연주회용 피아노곡', en: 'Concert piano works', c: COL.gold, v: [0.57, 0.65, 0.71, 0.75] },
    { ko: '베토벤 소나타', en: 'Beethoven sonatas', c: COL.sky, v: [0.56, 0.63, 0.70, 0.75] },
    { ko: '마주르카', en: 'Mazurkas', c: COL.purple, v: [0.61, 0.67, 0.67, 0.64] },
  ],
  init() {
    this.cv = $('#c-agree'); this.hov = -1;
    $('#ag-key').innerHTML = this.S.map(s => '<span style="color:' + s.c + '"><span class="dot"></span>' + bi(s.ko, s.en) + '</span>').join('');
    const cv = this.cv;
    const hov = e => { const [x] = at(cv, e), g = this.geo; this.hov = clamp(Math.round((x - g.x0) / g.dx), 0, 3); this.draw(); };
    cv.addEventListener('pointermove', hov); cv.addEventListener('pointerdown', hov);
    cv.addEventListener('pointerleave', () => { this.hov = -1; this.draw(); });
    widgets.push(this);
    this.draw();
  },
  draw() {
    const sm = small(), { ctx, w, h } = fit(this.cv, sm ? 220 : 250);
    const ml = 40, mr = sm ? 20 : 26, mt = 30, mb = 34, x0 = ml + 18, dx = (w - mr - 18 - x0) / 3, lo = 0.4, hi = 0.9;
    const Y = v => mt + (h - mt - mb) * (1 - (v - lo) / (hi - lo)), Xp = i => x0 + i * dx;
    this.geo = { x0, dx };
    for (let v = 0.4; v < 0.91; v += 0.1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ml, Y(v)); ctx.lineTo(w - mr, Y(v)); ctx.stroke();
      txt(ctx, v.toFixed(1), ml - 8, Y(v) + 3.5, { s: 9.5, c: COL.muted, a: 'right' });
    }
    this.X.forEach((m, i) => txt(ctx, L(m + '마디', m + (m === 1 ? ' bar' : ' bars')), Xp(i), h - mb + 18, { s: 10, c: i === this.hov ? '#fff' : '#b4c0da', a: 'center' }));
    txt(ctx, L('구간의 길이', 'span length'), w - mr, h - 5, { s: 9, c: COL.muted, a: 'right' });
    txt(ctx, L('↑ 일치도 (순위 상관)', '↑ agreement (rank correlation)'), 10, 14, { s: 9.5, c: '#b4c0da' });
    if (this.hov >= 0) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(Xp(this.hov), mt); ctx.lineTo(Xp(this.hov), h - mb); ctx.stroke(); }
    for (const s of this.S) {
      ctx.strokeStyle = s.c; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      ctx.beginPath(); s.v.forEach((v, i) => (i ? ctx.lineTo(Xp(i), Y(v)) : ctx.moveTo(Xp(i), Y(v)))); ctx.stroke();
    }
    for (const s of this.S) s.v.forEach((v, i) => {
      ctx.fillStyle = s.c; ctx.strokeStyle = '#0f1834'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(Xp(i), Y(v), i === this.hov ? 5.5 : 4.5, 0, 6.2832); ctx.fill(); ctx.stroke();
    });
    const i = this.hov;
    $('#ag-info').innerHTML = i < 0
      ? bi('점 위에 손가락이나 마우스를 올리면 값을 읽을 수 있습니다.', 'Point at the chart to read the values.')
      : bi('<b>' + this.X[i] + '마디</b> — ' + this.S.map(s => s.ko + ' ' + s.v[i].toFixed(2)).join(' · '), '<b>' + this.X[i] + (i ? ' bars' : ' bar') + '</b> — ' + this.S.map(s => s.en + ' ' + s.v[i].toFixed(2)).join(' · '));
  },
};
