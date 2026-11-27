/* ═══════════════════════════════════════════════════════════════
   05 — the exponent of a piece, measured twice · 06 — sonata form · 07 — the score
   ═══════════════════════════════════════════════════════════════ */
/* a scatter of points {x, y, name, g}; one hue, with optional emphasis of a group */
class Scatter {
  constructor(cv, o) {
    this.cv = cv; this.o = o || {}; this.pts = []; this.hov = -1; this.hi = null;
    const hov = e => {
      const [x, y] = at(cv, e);
      let best = -1, bd = 20 * 20;
      this.pts.forEach((p, i) => { const d = (p.sx - x) * (p.sx - x) + (p.sy - y) * (p.sy - y); if (d < bd) { bd = d; best = i; } });
      if (best !== this.hov) { this.hov = best; this.draw(); if (this.o.onhover) this.o.onhover(best < 0 ? null : this.pts[best]); }
    };
    cv.addEventListener('pointermove', hov); cv.addEventListener('pointerdown', hov);
    cv.addEventListener('pointerleave', () => { if (this.hov >= 0) { this.hov = -1; this.draw(); if (this.o.onhover) this.o.onhover(null); } });
    widgets.push(this);
  }
  /* rows: [x, y, name, (Korean name)]; o: { xl, yl: [ko, en], diag, fit, groups } */
  set(rows, o) {
    Object.assign(this.o, o || {});
    this.pts = rows.map(r => ({ x: r.x, y: r.y, y0: r.y, name: r.name, ko: r.ko, g: r.g }));
    const xs = this.pts.map(p => p.x), ys = this.pts.map(p => p.y);
    let lo, hi;
    if (this.o.diag) { lo = Math.min.apply(null, xs.concat(ys)); hi = Math.max.apply(null, xs.concat(ys)); this.rx = this.ry = this.nice(lo, hi); }
    else { this.rx = this.nice(Math.min.apply(null, xs), Math.max.apply(null, xs)); this.ry = this.nice(Math.min.apply(null, ys), Math.max.apply(null, ys)); }
    this.line = this.o.fit ? linfit(xs, ys) : null;
    this.hov = -1;
    this.draw();
  }
  nice(lo, hi) { return [Math.floor(lo * 2 - 0.3) / 2, Math.ceil(hi * 2 + 0.3) / 2]; }
  rho() { return spearman(this.pts.map(p => p.x), this.pts.map(p => p.y)); }
  draw() {
    if (!this.pts.length) return;
    const sm = small(), w0 = Math.max(40, Math.round(this.cv.clientWidth));
    const { ctx, w, h } = fit(this.cv, this.o.h ? this.o.h(w0, sm) : Math.min(sm ? w0 * 0.92 : w0 * 0.6, 470));
    const ml = 40, mr = 14, mt = 26, mb = 40, rx = this.rx, ry = this.ry;
    const X = v => ml + (w - ml - mr) * (v - rx[0]) / (rx[1] - rx[0]), Y = v => h - mb - (h - mt - mb) * (v - ry[0]) / (ry[1] - ry[0]);
    const stepOf = r => (r[1] - r[0] > 2.6 && (sm || w < 380) ? 1 : 0.5);
    ctx.lineWidth = 1;
    for (let v = Math.ceil(rx[0] / stepOf(rx)) * stepOf(rx); v <= rx[1] + 1e-9; v += stepOf(rx)) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (Math.abs(v) < 1e-9 ? 0.16 : 0.06) + ')'; ctx.beginPath(); ctx.moveTo(X(v), mt); ctx.lineTo(X(v), h - mb); ctx.stroke();
      txt(ctx, fmt(v, 1), X(v), h - mb + 15, { s: 9.5, c: COL.muted, a: 'center' });
    }
    for (let v = Math.ceil(ry[0] / stepOf(ry)) * stepOf(ry); v <= ry[1] + 1e-9; v += stepOf(ry)) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (Math.abs(v) < 1e-9 ? 0.16 : 0.06) + ')'; ctx.beginPath(); ctx.moveTo(ml, Y(v)); ctx.lineTo(w - mr, Y(v)); ctx.stroke();
      txt(ctx, fmt(v, 1), ml - 7, Y(v) + 3.5, { s: 9.5, c: COL.muted, a: 'right' });
    }
    if (this.o.diag) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(X(rx[0]), Y(rx[0])); ctx.lineTo(X(rx[1]), Y(rx[1])); ctx.stroke(); ctx.setLineDash([]);
    }
    if (this.line) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(X(rx[0]), Y(this.line[0] + this.line[1] * rx[0])); ctx.lineTo(X(rx[1]), Y(this.line[0] + this.line[1] * rx[1])); ctx.stroke();
    }
    if (this.o.xl) txt(ctx, L(this.o.xl[0], this.o.xl[1]) + ' →', w - mr, h - 8, { s: 9.5, c: '#b4c0da', a: 'right' });
    if (this.o.yl) txt(ctx, '↑ ' + L(this.o.yl[0], this.o.yl[1]), 8, 14, { s: 9.5, c: '#b4c0da' });
    const on = p => this.hi === null || p.g === this.hi;
    const dot = (p, i) => {
      p.sx = X(p.x); p.sy = Y(p.y);
      const lit = on(p), r = i === this.hov ? 6.5 : lit ? 4.6 : 3.4;
      ctx.fillStyle = i === this.hov ? '#fff' : lit ? rgba(COL.gold, 0.9) : 'rgba(110,128,176,0.5)';
      ctx.strokeStyle = i === this.hov ? COL.gold : '#0f1834'; ctx.lineWidth = lit || i === this.hov ? 2 : 1;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, 6.2832); ctx.fill(); ctx.stroke();
    };
    this.pts.forEach((p, i) => { if (!on(p)) dot(p, i); });
    this.pts.forEach((p, i) => { if (on(p) && i !== this.hov) dot(p, i); });
    if (this.hov >= 0) {
      const p = this.pts[this.hov]; dot(p, this.hov);
      tag(ctx, [LANG === 'ko' && p.ko ? p.ko : p.name, fmt(p.x) + ' · ' + fmt(p.y)], p.sx, p.sy, w, h);
    }
  }
  /* pair every x with the y of another point (seeded), or restore */
  shuffle(on, seed, done) {
    const n = this.pts.length, from = this.pts.map(p => p.y), to = this.pts.map(p => p.y0);
    if (on) {
      const rnd = mulberry32(seed), idx = Array.from({ length: n }, (v, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
      for (let i = 0; i < n; i++) to[i] = this.pts[idx[i]].y0;
    }
    tween(650, q => { this.pts.forEach((p, i) => { p.y = lerp(from[i], to[i], q); }); this.draw(); }, done);
  }
}
const rowsOf = v => v.map(a => ({ x: a[0], y: a[1], name: a[2], ko: a[3] }));

const Law = {
  SETS: {
    pianists: { xl: ['ASAP 자료의 피아니스트들', 'pianists of the ASAP corpus'], yl: ['BPSD 자료의 녹음 11종', 'the 11 recorded versions of the BPSD corpus'],
      d: ['베토벤 소나타 1악장 16곡입니다. 두 축은 서로 다른 사람들의 서로 다른 녹음이고, 박을 표시한 방식도 다릅니다.', 'Sixteen Beethoven first movements. The two axes come from different people, different recordings and different ways of marking the beats.'] },
    gen: { xl: ['1970년까지의 녹음', 'recordings up to 1970'], yl: ['1990년 이후의 녹음', 'recordings from 1990 on'],
      d: ['쇼팽 마주르카 36곡입니다. 앞 세대에 속한 피아니스트는 뒤 세대에서 뺐습니다.', 'Thirty-six Chopin mazurkas. Pianists of the earlier group are left out of the later one.'] },
    cond: { xl: ['1952–68년의 지휘자 7명', '7 conductors, 1952–68'], yl: ['1987–2011년의 지휘자 7명', '7 conductors, 1987–2011'],
      d: ['바그너 〈니벨룽의 반지〉의 36개 장면입니다. 한 세대의 지휘자들이 만든 값과 다음 세대의 값을 비교합니다.', 'Thirty-six scenes of Wagner\'s Ring: the values of one generation of conductors against those of the next.'] },
    halves: { xl: ['곡의 앞 절반', 'first half of the piece'], yl: ['곡의 뒤 절반', 'second half of the piece'],
      d: ['128마디가 넘는 피아노곡 71곡입니다. 같은 연주자들이 치는 같은 곡의 앞쪽과 뒤쪽을 따로 쟀습니다.', 'Seventy-one piano pieces longer than 128 bars: the front and the back of the same piece, by the same performers, measured separately.'] },
  },
  init() {
    this.sc = new Scatter($('#c-law'), { diag: true, onhover: () => {} });
    this.btn = $('#lw-shuffle'); this.n = 0;
    $$('#lw-tabs .chip').forEach(c => c.addEventListener('click', () => { pick(c); this.show(c.dataset.k); }));
    this.btn.addEventListener('click', () => {
      const on = !this.btn.classList.contains('playing');
      this.btn.classList.toggle('playing', on); this.btn.setAttribute('aria-pressed', String(on));
      this.sc.shuffle(on, 17 + (this.n++), () => this.stat());
      this.note(on);
    });
    this.show('pianists');
  },
  show(k) {
    this.k = k; const s = this.SETS[k];
    this.btn.classList.remove('playing'); this.btn.setAttribute('aria-pressed', 'false');
    this.sc.set(rowsOf(DATA.sc[k]), { xl: s.xl, yl: s.yl });
    $('#lw-desc').innerHTML = bi(s.d[0], s.d[1]);
    this.stat(); this.note(false);
  },
  stat() { $('#lw-rho').textContent = fmt(this.sc.rho()); $('#lw-n').textContent = String(this.sc.pts.length); },
  note(on) {
    $('#lw-info').innerHTML = on
      ? bi('가로의 값은 그대로 두고 세로의 값을 다른 곡의 것으로 바꾸었습니다. 누를 때마다 다르게 섞입니다.', 'Each value across now meets the value of some other piece. Every press shuffles differently.')
      : bi('점선은 두 값이 같은 자리입니다. 점 위에 손가락이나 마우스를 올리면 곡의 이름이 보입니다.', 'The dashed line is where the two values are equal. Point at a dot to see the piece.');
  },
};

const Sonata = {
  NAME: { I: ['서주', 'Intro'], E: ['제시부', 'Exposition'], E2: ['제시부 반복', 'Repeat'], D: ['발전부', 'Development'], R: ['재현부', 'Recapitulation'], C: ['코다', 'Coda'] },
  SHORT: { I: ['서주', 'Intro'], E: ['제시', 'Exp.'], E2: ['반복', 'Rep.'], D: ['발전', 'Dev.'], R: ['재현', 'Recap.'], C: ['코다', 'Coda'] },
  init() {
    this.cv = $('#c-sonata'); this.sel = 0; this.hov = -1;
    const box = $('#sn-tabs');
    DATA.son.forEach((m, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === 0 ? ' active' : ''); b.innerHTML = bi(m.ko, m.en);
      b.addEventListener('click', () => { pick(b); this.sel = i; this.hov = -1; this.draw(); });
      box.appendChild(b);
    });
    const cv = this.cv;
    const hov = e => {
      const [x] = at(cv, e), g = this.geo, bar = (x - g.ml) / g.W * g.n;
      const k = DATA.son[this.sel].sec.findIndex(s => bar >= s[0] && bar < s[1]);
      if (k !== this.hov) { this.hov = k; this.draw(); }
    };
    cv.addEventListener('pointermove', hov); cv.addEventListener('pointerdown', hov);
    cv.addEventListener('pointerleave', () => { this.hov = -1; this.draw(); });
    widgets.push(this);
    this.draw();
    /* the two scatters over all movements */
    const er = new Scatter($('#c-er'), { diag: true, h: (w, sm) => Math.min(w * 0.9, 330), xl: ['제시부', 'exposition'], yl: ['재현부', 'recapitulation'], onhover: p => this.note(p) });
    const ed = new Scatter($('#c-ed'), { diag: true, h: (w, sm) => Math.min(w * 0.9, 330), xl: ['제시부', 'exposition'], yl: ['발전부', 'development'], onhover: p => this.note(p) });
    er.set(rowsOf(DATA.sc.er)); ed.set(rowsOf(DATA.sc.ed));
    /* same axes in both pictures, so the clouds can be compared */
    const lo = Math.min(er.rx[0], ed.rx[0]), hi = Math.max(er.rx[1], ed.rx[1]);
    er.rx = er.ry = ed.rx = ed.ry = [lo, hi]; er.draw(); ed.draw();
    $$('.er-rho').forEach(e => { e.textContent = fmt(er.rho()); });
    $$('.ed-rho').forEach(e => { e.textContent = fmt(ed.rho()); });
    this.note(null);
  },
  note(p) {
    $('#so-info').innerHTML = p ? '<b>' + p.name + '</b> — ' + fmt(p.x) + ' · ' + fmt(p.y)
      : bi('점선 가까이에 모일수록 두 구역의 지수가 같다는 뜻입니다. 재현부와의 비교는 26개 악장, 발전부와의 비교는 20개 악장입니다.', 'The closer the dots lie to the dashed line, the more alike the exponents of the two regions. The recapitulation is compared in 26 movements, the development in 20.');
  },
  colour(c) { return c === 'D' ? COL.sky : c === 'I' || c === 'C' ? '#7f90bb' : COL.gold; },
  draw() {
    const sm = small(), m = DATA.son[this.sel], n = m.s.length;
    const hT = sm ? 92 : 110, hB = sm ? 104 : 120;
    const { ctx, w } = fit(this.cv, 18 + hT + 16 + hB + 30);
    const ml = 10, W = w - 20, yT = 18, yB = yT + hT + 16, base = yB + hB;
    this.geo = { ml, W, n };
    const X = b => ml + W * b / n;
    /* section bands */
    m.sec.forEach((s, k) => {
      const c = this.colour(s[2]), x0 = X(s[0]), x1 = X(Math.min(s[1], k + 1 < m.sec.length ? m.sec[k + 1][0] : s[1]));
      ctx.fillStyle = rgba(c, k === this.hov ? 0.26 : 0.15); ctx.fillRect(x0 + 1, yT, x1 - x0 - 2, hT);
      ctx.fillStyle = rgba(c, 0.9); ctx.fillRect(x0 + 1, yT, x1 - x0 - 2, 2);
    });
    /* the tempo curve shared by the performers: log bar length, longer bars drawn higher */
    const v = m.s.map(q => q / 1000), sorted = v.slice().sort((a, b) => a - b), lo = sorted[Math.floor(0.02 * n)], hi = sorted[Math.floor(0.98 * n)];
    const Yc = q => yT + hT - 8 - (hT - 18) * clamp((q - lo) / (hi - lo), -0.08, 1.08);
    ctx.beginPath(); v.forEach((q, i) => (i ? ctx.lineTo(X(i + 0.5), Yc(q)) : ctx.moveTo(X(i + 0.5), Yc(q))));
    ctx.strokeStyle = 'rgba(224,230,240,0.85)'; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.stroke();
    txt(ctx, L('느리게 ↑', 'slower ↑'), ml + 4, yT - 5, { s: 9, c: COL.muted });
    txt(ctx, L('마디 1', 'bar 1'), ml + 2, base + 26, { s: 9, c: COL.muted });
    txt(ctx, L(n + '마디', 'bar ' + n), ml + W, base + 26, { s: 9, c: COL.muted, a: 'right' });
    /* the exponent of each region */
    const top = 2.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ml, base + 0.5); ctx.lineTo(ml + W, base + 0.5); ctx.stroke();
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(ml, base - hB / top); ctx.lineTo(ml + W, base - hB / top); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, 'β = 1', ml + W - 2, base - hB / top - 4, { s: 9, c: COL.muted, a: 'right' });
    m.sec.forEach((s, k) => {
      const c = this.colour(s[2]), x0 = X(s[0]), x1 = X(Math.min(s[1], k + 1 < m.sec.length ? m.sec[k + 1][0] : s[1])), wd = x1 - x0;
      const nm = wd > (sm ? 62 : 96) ? this.NAME[s[2]] : this.SHORT[s[2]];
      if (wd > 26) txt(ctx, L(nm[0], nm[1]), 0.5 * (x0 + x1), base + 14, { s: sm ? 8.5 : 9.5, c: k === this.hov ? '#fff' : '#b4c0da', a: 'center' });
      if (s[3] === null) return;
      const hh = hB * Math.max(0.02, s[3]) / top;
      ctx.fillStyle = rgba(c, k === this.hov ? 1 : 0.82);
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0 + 3, base - hh, wd - 6, hh, [4, 4, 0, 0]); else ctx.rect(x0 + 3, base - hh, wd - 6, hh); ctx.fill();
      if (wd > 30) txt(ctx, fmt(s[3]), 0.5 * (x0 + x1), base - hh - 5, { s: 10.5, c: '#fff', a: 'center', w: 500 });
    });
    const info = $('#sn-info');
    if (this.hov >= 0) {
      const s = m.sec[this.hov], nm = this.NAME[s[2]];
      info.innerHTML = bi('<b>' + nm[0] + '</b> · ' + (s[0] + 1) + '–' + s[1] + '마디' + (s[3] === null ? ' · 지수를 재기에는 너무 짧습니다' : ' · β = ' + fmt(s[3])),
        '<b>' + nm[1] + '</b> · bars ' + (s[0] + 1) + '–' + s[1] + (s[3] === null ? ' · too short for an exponent' : ' · β = ' + fmt(s[3])));
    } else {
      const g = c => m.sec.filter(s => s[2] === c && s[3] !== null).map(s => fmt(s[3]))[0];
      const e = g('E'), r = g('R'), d = g('D');
      info.innerHTML = bi('<b>' + m.ko + '</b> — 제시부 ' + e + ' · 재현부 ' + r + ' · 발전부 ' + d, '<b>' + m.en + '</b> — exposition ' + e + ' · recapitulation ' + r + ' · development ' + d);
    }
  },
};

const ScoreDemo = {
  G: [['전체', 'All'], ['바흐', 'Bach'], ['마주르카', 'Mazurkas'], ['낭만 피아노', 'Romantic piano'], ['고전 소나타', 'Classical sonatas'], ['베토벤 1악장', 'Beethoven first mvts'], ['겨울 나그네', 'Winterreise'], ['반지', 'Ring']],
  init() {
    const rows = DATA.score.map(a => ({ x: a[0], y: a[1], g: a[2], name: a[3], ko: a[4] }));
    this.sc = new Scatter($('#c-score'), { fit: true, xl: ['악보의 짜임새 지수', 'texture exponent of the score'], yl: ['루바토의 β (공유된 층)', 'β of the rubato (shared layer)'], onhover: p => this.note(p) });
    this.sc.set(rows);
    const box = $('#sc-groups');
    this.G.forEach((g, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === 0 ? ' active' : ''); b.innerHTML = bi(g[0], g[1]);
      b.addEventListener('click', () => { pick(b); this.sc.hi = i === 0 ? null : i - 1; this.sc.draw(); this.stat(i); });
      box.appendChild(b);
    });
    $('#sc-rho').textContent = fmt(this.sc.rho());
    this.stat(0); this.note(null);
  },
  stat(i) {
    const n = i === 0 ? this.sc.pts.length : this.sc.pts.filter(p => p.g === i - 1).length;
    $('#sc-n').innerHTML = bi(this.G[i][0], this.G[i][1]) + ' <small>· ' + n + '</small>';
  },
  note(p) {
    $('#sc-info').innerHTML = p ? '<b>' + (LANG === 'ko' && p.ko ? p.ko : p.name) + '</b> — ' + bi('짜임새 ', 'texture ') + fmt(p.x) + ' · β ' + fmt(p.y)
      : bi('흰 선은 195개 점 전체에 맞춘 최소제곱 직선입니다.', 'The white line is the least-squares fit to all 195 dots.');
  },
};
