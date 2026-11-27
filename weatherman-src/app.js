/* ============================================================
   INTERACTIVES
   ============================================================ */
(function () {
  'use strict';
  var KO = '«ko¦en»' === 'ko';
  function $(id) { return document.getElementById(id); }
  var log10 = Math.log10 || function (x) { return Math.log(x) / Math.LN10; };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------- numbers ---------- */
  var MINUS = '−';
  function fx(x, d) { var s = Math.abs(x).toFixed(d); return (x < 0 && Number(s) !== 0 ? MINUS : '') + s; }
  function usd(x, d) {
    if (!isFinite(x)) return (x < 0 ? MINUS : '') + '∞';
    if (d == null) d = 2;
    var s = Math.abs(x).toFixed(d), neg = x < 0 && Number(s) !== 0;
    return KO ? (neg ? MINUS : '') + s + '달러' : (neg ? MINUS : '') + '$' + s;
  }
  function usdSigned(x, d) {
    if (!isFinite(x)) return (x < 0 ? MINUS : '+') + '∞';
    if (d == null) d = 2;
    var s = Math.abs(x).toFixed(d), z = Number(s) === 0;
    var sg = z ? '±' : (x < 0 ? MINUS : '+');
    return KO ? sg + s + '달러' : sg + '$' + s;
  }
  function pctS(v) { return (Math.round(v * 10) / 10) + '%'; }
  function digits(s) {
    if (!isFinite(s)) return '∞';
    if (Math.abs(s - Math.round(s)) < 1e-9) return String(Math.round(s));
    return s < 1 ? s.toFixed(3) : s.toFixed(2);
  }
  var BITS = Math.log(10) / Math.LN2;
  function unitDigits(s) { return digits(s) + (KO ? '자리' : (Math.abs(s - 1) < 1e-9 ? ' digit' : ' digits')); }
  function unitBits(s) { return isFinite(s) ? (s * BITS).toFixed(2) + (KO ? '비트' : ' bits') : '∞'; }
  function H10(P) { return (P <= 0 || P >= 1) ? 0 : -(P * log10(P) + (1 - P) * log10(1 - P)); }
  function KL(P, Q) {
    if (Q <= 0) return P > 0 ? Infinity : 0;
    if (Q >= 1) return P < 1 ? Infinity : 0;
    var a = P > 0 ? P * log10(P / Q) : 0, b = P < 1 ? (1 - P) * log10((1 - P) / (1 - Q)) : 0;
    return a + b;
  }
  function G(P) { return 200 - 100 * H10(P); }                       // honest average pay
  function fPay(P, Q) { // average pay believing P, announcing Q
    var a = P > 0 ? (Q > 0 ? P * log10(Q) : -Infinity) : 0, b = P < 1 ? (Q < 1 ? (1 - P) * log10(1 - Q) : -Infinity) : 0;
    return 200 + 100 * (a + b);
  }
  function josa(word, a, b) { // 은/는, 이/가 …
    var c = word.charCodeAt(word.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return b;
    return ((c - 0xAC00) % 28) ? a : b;
  }

  /* ---------- drawing ---------- */
  var C = { gold: '#bf943d', blue: '#58a0e9', rose: '#e76f8a', green: '#2c8857', violet: '#a086f2', neutral: '#8a8fa6', cream: '#ece8e0', text: '#b8b4ac', muted: '#7b8096', grid: 'rgba(255,255,255,0.06)', axis: 'rgba(255,255,255,0.16)', surface: '#060814' };
  var FONT = '"DM Sans","Noto Sans KR",sans-serif', MONO = '"JetBrains Mono","Noto Sans KR",monospace';
  var plots = [];
  function Plot(canvas, heightFn, draw) {
    var ctx = canvas.getContext('2d'), self = { W: 0, H: 0, dpr: 1, ctx: ctx, canvas: canvas };
    self.render = function () {
      var w = canvas.clientWidth; if (!w) return;
      var h = Math.round(heightFn(w)), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      if (w !== self.W || h !== self.H || dpr !== self.dpr) { self.W = w; self.H = h; self.dpr = dpr; canvas.style.height = h + 'px'; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); draw(ctx, w, h);
    };
    if ('ResizeObserver' in window) new ResizeObserver(function () { self.render(); }).observe(canvas.parentNode);
    else window.addEventListener('resize', self.render);
    plots.push(self); return self;
  }
  function pointer(canvas, cb) {
    var down = false;
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    canvas.addEventListener('pointerdown', function (e) { down = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} cb(pos(e), 'down'); });
    canvas.addEventListener('pointermove', function (e) { if (down) cb(pos(e), 'drag'); else if (e.pointerType === 'mouse') cb(pos(e), 'hover'); });
    function up(e) { if (down) { down = false; cb(pos(e), 'up'); } }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', function () { if (!down) cb(null, 'leave'); });
  }
  function text(ctx, s, x, y, o) {
    o = o || {};
    ctx.font = (o.w || 400) + ' ' + (o.size || 11) + 'px ' + (o.mono ? MONO : FONT);
    ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
    if (o.halo) { ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = C.surface; ctx.strokeText(s, x, y); }
    ctx.fillStyle = o.color || C.text; ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function dot(ctx, x, y, r, fill, ring) {
    ctx.beginPath(); ctx.arc(x, y, r + (ring === false ? 0 : 2), 0, 6.2832); ctx.fillStyle = C.surface; if (ring !== false) ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = fill; ctx.fill();
  }
  function ringDot(ctx, x, y, r, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 6.2832); ctx.fillStyle = C.surface; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke();
  }
  function showTip(tip, wrap, x, y, html) {
    tip.innerHTML = html; tip.classList.add('on');
    var w = tip.offsetWidth, h = tip.offsetHeight, W = wrap.clientWidth;
    var left = x + 14; if (left + w > W - 4) left = x - w - 14; if (left < 4) left = 4;
    var top = y - h - 10; if (top < 4) top = y + 14;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function hideTip(tip) { tip.classList.remove('on'); }
  function seg(el, attr, cb) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      var all = el.querySelectorAll('button'); for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === b);
      cb(b.getAttribute(attr), b);
    });
  }
  function niceStep(range, target) {
    var raw = range / target, mag = Math.pow(10, Math.floor(log10(raw))), n = raw / mag;
    return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
  }

  /* ============================================================
     1 · the pay-table lab
     ============================================================ */
  (function () {
    var cv = $('r1-plot'); if (!cv) return;
    var wrap = cv.parentNode, tip = $('r1-tip');
    var st = { rule: 'lin', p: 70, q: 70 }, NS = 200;
    var RULES = {
      hit: { lo: 0, hi: 100, ticks: [0, 25, 50, 75, 100], f: function (P, q) { return q > 50 ? 100 * P : (q < 50 ? 100 * (1 - P) : 50); } },
      lin: { lo: 0, hi: 100, ticks: [0, 25, 50, 75, 100], f: function (P, q) { return P * q + (1 - P) * (100 - q); } },
      log: { lo: 100, hi: 200, ticks: [100, 125, 150, 175, 200], f: function (P, q) { return fPay(P, q / 100); } }
    };
    var VERDICT = {
      hit: '«‘비’냐 ‘맑음’이냐만 고르면 된다. 51%라고 하든 99%라고 하든 받는 돈이 같으니, 확률은 예보에서 사라진다.¦Just pick a side. Since 51% and 99% pay the same, the probability drops out of the forecast.»',
      lin: '«믿는 쪽으로 끝까지 부풀려라. 51%를 믿으면 100%라고, 49%를 믿으면 0%라고 말하는 것이 최선이다.¦Exaggerate all the way. If you believe 51%, say 100%; if you believe 49%, say 0%.»',
      log: '«믿는 그대로 말하라. 꼭대기는 언제나 정확히 믿음 위에 있고, 0%나 100%에 다가갈수록 곡선은 끝없이 떨어진다.¦Say exactly what you believe. The summit always sits on the belief, and toward 0% or 100% the curve falls without end.»'
    };
    function norm(rule, v) { var R = RULES[rule]; return clamp((v - R.lo) / (R.hi - R.lo), -0.2, 1.06); }
    function curve(rule) { var a = new Float32Array(NS + 1), P = st.p / 100; for (var i = 0; i <= NS; i++) a[i] = norm(rule, RULES[rule].f(P, i * 100 / NS)); return a; }
    var from = null, t = 1, raf = 0;
    function current() { var to = curve(st.rule); if (!from || t >= 1) return to; var e = ease(t), a = new Float32Array(NS + 1); for (var i = 0; i <= NS; i++) a[i] = lerp(from[i], to[i], e); return a; }
    var plot = Plot(cv, function (w) { return clamp(w * 0.56, 250, 380); }, function (ctx, W, H) {
      var L = W < 480 ? 40 : 50, R = 16, T = 30, B = 40, pw = W - L - R, ph = H - T - B, Rr = RULES[st.rule], P = st.p / 100, i;
      function X(q) { return L + q / 100 * pw; }
      function Yn(n) { return T + (1 - n) * ph; }
      var a = t < 1 ? ease(t) : 1;
      // grid + axes
      ctx.lineWidth = 1;
      for (i = 0; i < Rr.ticks.length; i++) {
        var yy = Math.round(Yn((Rr.ticks[i] - Rr.lo) / (Rr.hi - Rr.lo))) + 0.5;
        ctx.strokeStyle = i === 0 ? C.axis : C.grid; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(W - R, yy); ctx.stroke();
        ctx.globalAlpha = a; text(ctx, String(Rr.ticks[i]), L - 8, yy, { mono: true, size: 10, align: 'right', base: 'middle', color: C.muted }); ctx.globalAlpha = 1;
      }
      for (i = 0; i <= 4; i++) text(ctx, (i * 25) + '%', X(i * 25), H - B + 16, { mono: true, size: 10, align: 'center', color: C.muted });
      text(ctx, '«발표한 확률 q¦announced probability q»', L + pw / 2, H - 8, { size: 11, align: 'center', color: C.muted });
      text(ctx, '«평균 수당 (달러)¦average pay ($)»', L, 16, { size: 11, color: C.muted });
      // curve
      ctx.save(); ctx.beginPath(); ctx.rect(L - 2, T - 6, pw + 4, ph + 8); ctx.clip();
      var cur = current();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (st.rule === 'hit' && t >= 1) {
        var yl = Yn(norm('hit', 100 * (1 - P))), yr = Yn(norm('hit', 100 * P));
        ctx.beginPath(); ctx.moveTo(X(0), yl); ctx.lineTo(X(50) - 3, yl); ctx.moveTo(X(50) + 3, yr); ctx.lineTo(X(100), yr); ctx.stroke();
        ctx.setLineDash([2, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(50), yl); ctx.lineTo(X(50), yr); ctx.stroke(); ctx.setLineDash([]);
        // the winning half
        if (st.p !== 50) { ctx.strokeStyle = C.rose; ctx.lineWidth = 5; ctx.globalAlpha = 0.5; ctx.beginPath(); if (st.p > 50) { ctx.moveTo(X(50) + 3, yr); ctx.lineTo(X(100), yr); } else { ctx.moveTo(X(0), yl); ctx.lineTo(X(50) - 3, yl); } ctx.stroke(); ctx.globalAlpha = 1; }
      } else {
        ctx.beginPath(); for (i = 0; i <= NS; i++) { var xx = X(i * 100 / NS), y2 = Yn(cur[i]); if (i === 0) ctx.moveTo(xx, y2); else ctx.lineTo(xx, y2); } ctx.stroke();
      }
      ctx.restore();
      // your announcement
      var fq = Rr.f(P, st.q), nq = norm(st.rule, fq), xq = X(st.q), yq = Yn(Math.max(nq, -0.02));
      ctx.strokeStyle = 'rgba(236,232,224,0.28)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(xq + 0.5, T); ctx.lineTo(xq + 0.5, T + ph); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = a;
      // best announcement (rose) for the linear rule
      if (st.rule === 'lin' && st.p !== 50) {
        var qb = st.p > 50 ? 100 : 0, yb = Yn(norm('lin', Rr.f(P, qb))), xb = X(qb);
        ctx.save(); ctx.translate(xb, yb); ctx.rotate(Math.PI / 4); ctx.fillStyle = C.surface; ctx.fillRect(-7, -7, 14, 14); ctx.fillStyle = C.rose; ctx.fillRect(-5, -5, 10, 10); ctx.restore();
        text(ctx, '«최선¦best» ' + fx(Rr.f(P, qb), 2), xb + (qb ? -10 : 10), yb - 12, { size: 11, w: 500, align: qb ? 'right' : 'left', color: C.cream, halo: true });
      }
      // honest point (gold)
      var fh = Rr.f(P, st.p), xh = X(st.p), yh = Yn(norm(st.rule, fh));
      dot(ctx, xh, yh, 5.5, C.gold);
      var lab = (st.rule === 'log' ? '«정직 = 최선¦honest = best» ' : '«정직¦honest» ') + fx(fh, 2);
      var below = st.rule === 'log' ? false : (st.rule === 'lin' ? st.p > 50 : true);
      text(ctx, lab, clamp(xh, L + 60, W - R - 60), yh + (below ? 22 : -13), { size: 11, w: 500, align: 'center', color: C.cream, halo: true });
      // announcement marker
      if (st.q !== st.p) {
        if (nq > -0.02) ringDot(ctx, xq, yq, 5, C.cream);
        else { text(ctx, '↓ ' + (isFinite(fq) ? fx(fq, 1) : MINUS + '∞'), clamp(xq, L + 24, W - R - 24), T + ph - 8, { mono: true, size: 10, align: 'center', color: C.cream, halo: true }); }
      }
      ctx.globalAlpha = 1;
      plot.geom = { L: L, pw: pw };
    });
    function stats() {
      var Rr = RULES[st.rule], P = st.p / 100, fh = Rr.f(P, st.p), fq = Rr.f(P, st.q), d = fq - fh;
      $('r1-pv').textContent = st.p + '%'; $('r1-qv').textContent = st.q + '%';
      $('r1-s1').textContent = usd(fh); $('r1-s2').textContent = usd(fq);
      $('r1-s3').textContent = st.q === st.p ? usdSigned(0) : usdSigned(d);
      var best;
      if (st.rule === 'log') best = st.p + '%' + '« · 믿는 그대로¦ · exactly the belief»';
      else if (st.p === 50) best = '«아무 숫자나¦any number at all»';
      else if (st.rule === 'lin') best = st.p > 50 ? '100%' : '0%';
      else best = st.p > 50 ? '«50%보다 큰 아무 숫자¦any number above 50%»' : '«50%보다 작은 아무 숫자¦any number below 50%»';
      $('r1-s4').textContent = best;
      $('r1-verdict').textContent = VERDICT[st.rule];
    }
    function tick(ts) { if (!tick.t0) tick.t0 = ts; t = Math.min(1, (ts - tick.t0) / 520); plot.render(); if (t < 1) raf = requestAnimationFrame(tick); else { raf = 0; from = null; } }
    function setRule(r) { if (r === st.rule) return; from = current(); st.rule = r; t = 0; tick.t0 = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); stats(); }
    function refresh() { stats(); if (!raf) plot.render(); }
    seg($('r1-rule'), 'data-rule', setRule);
    $('r1-p').addEventListener('input', function () { st.p = +this.value; refresh(); });
    $('r1-q').addEventListener('input', function () { st.q = +this.value; refresh(); });
    var tipTimer = 0;
    pointer(cv, function (p, kind) {
      clearTimeout(tipTimer);
      if (!p || kind === 'leave') { hideTip(tip); return; }
      if (kind === 'up') { tipTimer = setTimeout(function () { hideTip(tip); }, 1400); return; }
      var g = plot.geom; if (!g) return;
      var q = Math.round(clamp((p.x - g.L) / g.pw, 0, 1) * 100);
      if (kind === 'down' || kind === 'drag') { st.q = q; $('r1-q').value = q; refresh(); }
      var v = RULES[st.rule].f(st.p / 100, q);
      showTip(tip, wrap, p.x, p.y, '<div class="tip-h">«발표¦announce» q = ' + q + '%</div><div class="row"><span>«평균 수당¦average pay»</span><span>' + usd(v) + '</span></div><div class="row"><span>«정직 대비¦vs. honest»</span><span>' + usdSigned(v - RULES[st.rule].f(st.p / 100, st.p)) + '</span></div>');
    });
    stats();
  })();

  /* ============================================================
     2 · the surprise meter
     ============================================================ */
  (function () {
    var ruler = $('sm-ruler'); if (!ruler) return;
    var VALS = [0, 0.1, 0.5], i; for (i = 1; i <= 99; i++) VALS.push(i); VALS.push(99.5, 99.9, 100);
    var st = { idx: 92, rain: true }, SMAX = 3.3, SPAN = 88;
    function leftOf(s) { return isFinite(s) ? Math.min(s, SMAX) / SMAX * SPAN : 100; }
    var marks = [[0, '100%', '200'], [1, '10%', '100'], [2, '1%', '0'], [3, '0.1%', MINUS + '100']];
    for (i = 0; i < marks.length; i++) {
      var l = leftOf(marks[i][0]);
      ruler.insertAdjacentHTML('beforeend', '<div class="ruler-tick" style="left:' + l + '%"></div><div class="ruler-top" style="left:' + l + '%">' + marks[i][1] + '</div><div class="ruler-bot" style="left:' + l + '%">' + (KO ? marks[i][2] : (marks[i][2].charAt(0) === MINUS ? MINUS + '$' + marks[i][2].slice(1) : '$' + marks[i][2])) + '</div>');
    }
    ruler.insertAdjacentHTML('beforeend', '<div class="ruler-gap" style="left:calc(94% - 7px)"></div><div class="ruler-top" style="left:100%;transform:translateX(-100%)">0%</div><div class="ruler-bot" style="left:100%;transform:translateX(-100%)">' + MINUS + '∞</div>');
    function qLabel(q) { return (q % 1 ? q.toFixed(1) : q) + '%'; }
    function payOf(prob) { return prob > 0 ? 200 + 100 * log10(prob / 100) : -Infinity; }
    function update() {
      var q = VALS[st.idx], given = st.rain ? q : Math.round((100 - q) * 10) / 10, s = given > 0 ? log10(100 / given) : Infinity, pay = 200 - 100 * s;
      $('sm-qv').textContent = qLabel(q);
      $('sm-sentence').innerHTML = KO
        ? '‘비 올 확률 <b>' + qLabel(q) + '</b>’라고 발표했고, <b>' + (st.rain ? '비가 왔다' : '맑았다') + '</b>. 실제로 일어난 일에 준 확률은 <b>' + qLabel(given) + '</b>.'
        : 'The announcement was “<b>' + qLabel(q) + '</b> chance of rain,” and <b>' + (st.rain ? 'it rained' : 'it stayed dry') + '</b>. Probability given to what actually happened: <b>' + qLabel(given) + '</b>.';
      var l = leftOf(s); $('sm-knob').style.left = l + '%'; $('sm-fill').style.width = l + '%';
      $('sm-rain').classList.toggle('on', st.rain); $('sm-clear').classList.toggle('on', !st.rain);
      var sr = q > 0 ? log10(100 / q) : Infinity, sc = q < 100 ? log10(100 / (100 - q)) : Infinity;
      $('sm-rain-pay').textContent = usd(200 - 100 * sr); $('sm-clear-pay').textContent = usd(200 - 100 * sc);
      $('sm-rain-sub').textContent = '«놀람¦surprise» ' + unitDigits(sr); $('sm-clear-sub').textContent = '«놀람¦surprise» ' + unitDigits(sc);
      $('sm-s1').textContent = qLabel(given);
      $('sm-s2').textContent = unitDigits(s); $('sm-s2b').textContent = '= ' + unitBits(s);
      $('sm-s3').textContent = usd(pay);
      $('sm-s3b').textContent = !isFinite(pay) ? '«끝없는 벌금 · 크롬웰의 규칙¦a bottomless fine · Cromwell’s rule»' : pay < 0 ? '«예보관이 돈을 낸다¦the forecaster pays»' : '200 ' + MINUS + ' 100 × ' + digits(s);
    }
    $('sm-q').addEventListener('input', function () { st.idx = +this.value; update(); });
    $('sm-rain').addEventListener('click', function () { st.rain = true; update(); });
    $('sm-clear').addEventListener('click', function () { st.rain = false; update(); });
    update();
  })();

  /* ============================================================
     3 · the price of a lie
     ============================================================ */
  (function () {
    var bar = $('lie-bar'); if (!bar) return;
    var st = { p: 90, q: 51 };
    function update() {
      var P = st.p / 100, Q = st.q / 100, H = H10(P), D = KL(P, Q), inf = !isFinite(D), pay = inf ? -Infinity : 200 - 100 * H - 100 * D;
      $('lie-pv').textContent = st.p + '%'; $('lie-qv').textContent = st.q + '%';
      var b1 = $('lie-b1'), b2 = $('lie-b2'), b3 = $('lie-b3');
      bar.classList.toggle('inf', inf);
      var g1 = inf ? 0 : Math.max(pay, 0), g2 = inf ? 200 - 100 * H : 100 * D, g3 = 100 * H;
      b1.style.flexGrow = g1; b2.style.flexGrow = g2; b3.style.flexGrow = g3;
      var bw = bar.clientWidth || 600, fits = function (g) { return g / 200 * bw >= 56; };
      b1.textContent = fits(g1) ? fx(pay, 2) : ''; b2.textContent = inf ? MINUS + '∞' : (fits(g2) ? fx(g2, 2) : ''); b3.textContent = fits(g3) ? fx(g3, 2) : '';
      $('lie-formula').innerHTML = (KO ? '평균 수당' : 'average pay') + ' = 200 ' + MINUS + ' 100 × ( <span class="u" style="border-color:#8a8fa6">H ' + H.toFixed(3) + '</span> + <span class="u" style="border-color:#e76f8a">D ' + (inf ? '∞' : D.toFixed(3)) + '</span> ) = <span class="u" style="border-color:#bf943d">' + usd(pay) + '</span>';
      $('lie-s1').textContent = usd(pay); $('lie-s2').textContent = usd(200 - 100 * H);
      $('lie-s3').textContent = usd(inf ? Infinity : 100 * D); $('lie-s3b').textContent = 'D = ' + (inf ? '∞' : unitDigits(D));
      $('lie-s4').textContent = usd(100 * H); $('lie-s4b').textContent = 'H = ' + unitDigits(H);
      var bs = $('lie-presets').querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', +bs[i].getAttribute('data-p') === st.p && +bs[i].getAttribute('data-q') === st.q);
    }
    $('lie-p').addEventListener('input', function () { st.p = +this.value; update(); });
    $('lie-q').addEventListener('input', function () { st.q = +this.value; update(); });
    $('lie-presets').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.p = +b.getAttribute('data-p'); st.q = +b.getAttribute('data-q'); $('lie-p').value = st.p; $('lie-q').value = st.q; update();
    });
    update();
  })();

  /* ============================================================
     4 · what is the radar worth?
     ============================================================ */
  (function () {
    var svg = $('rd-svg'); if (!svg) return;
    var st = { b: 20, lo: 10, hi: 50 };
    var NAME_A = '«갑¦Al»', NAME_B = '«을¦Bea»';
    function el(tag, attrs, txt) { var s = '<' + tag; for (var k in attrs) s += ' ' + k + '="' + attrs[k] + '"'; return s + (txt == null ? '/>' : '>' + txt + '</' + tag + '>'); }
    function draw() {
      var W = Math.round(svg.getBoundingClientRect().width) || 600, Hh = W < 480 ? 262 : 246, P = st.b / 100, lo = st.lo / 100, hi = st.hi / 100;
      var w = (st.b - st.lo) / (st.hi - st.lo), a = G(P), gl = G(lo), gh = G(hi), avg = (1 - w) * gl + w * gh, gain = avg - a;
      var mn = Math.min(a, gl, gh), mx = Math.max(a, gl, gh), step = niceStep(Math.max(mx - mn, 6), W < 480 ? 3 : 5);
      var x0 = Math.floor((mn - step * 0.45) / step) * step, x1 = Math.ceil((mx + step * 0.45) / step) * step;
      var L = 26, R = 26, pw = W - L - R;
      function X(v) { return L + (v - x0) / (x1 - x0) * pw; }
      var yA = 62, yB = 150, yAx = Hh - 30, h = '', v;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh); svg.setAttribute('height', Hh);
      for (v = x0; v <= x1 + 1e-9; v += step) {
        h += el('line', { x1: X(v), y1: 24, x2: X(v), y2: yAx, stroke: C.grid, 'stroke-width': 1 });
        h += el('text', { x: X(v), y: yAx + 17, 'text-anchor': 'middle', 'font-size': 10, fill: C.muted, 'class': 'num' }, Math.round(v));
      }
      h += el('line', { x1: L, y1: yAx, x2: W - R, y2: yAx, stroke: C.axis, 'stroke-width': 1 });
      h += el('text', { x: W - R, y: 16, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, '«하루 기대 수당 (달러)¦expected pay per day ($)»');
      // gain bracket (green) between Al and Bea's average
      var xa = X(a), xv = X(avg), yg = (yA + yB) / 2;
      h += el('line', { x1: xa, y1: yA, x2: xa, y2: yg + 6, stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 1, 'stroke-dasharray': '2 3' });
      h += el('line', { x1: xv, y1: yg - 6, x2: xv, y2: yB, stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 1, 'stroke-dasharray': '2 3' });
      if (xv - xa > 1.5) {
        h += el('line', { x1: xa, y1: yg, x2: xv, y2: yg, stroke: C.green, 'stroke-width': 4, 'stroke-linecap': 'butt' });
        h += el('line', { x1: xa, y1: yg - 6, x2: xa, y2: yg + 6, stroke: C.green, 'stroke-width': 2 }) + el('line', { x1: xv, y1: yg - 6, x2: xv, y2: yg + 6, stroke: C.green, 'stroke-width': 2 });
      }
      var gx = (xa + xv) / 2, ganchor = gx > W - 120 ? 'end' : gx < 120 ? 'start' : 'middle';
      h += el('text', { x: ganchor === 'middle' ? gx : (ganchor === 'end' ? xv + 4 : xa - 4), y: yg - 10, 'text-anchor': ganchor, 'font-size': 12, 'font-weight': 500, fill: C.cream }, '«정보의 값¦value of information» ' + usdSigned(gain));
      // Al
      h += el('circle', { cx: xa, cy: yA, r: 8, fill: C.surface }) + el('circle', { cx: xa, cy: yA, r: 6, fill: C.neutral });
      var aa = xa > W - 150 ? 'end' : xa < 150 ? 'start' : 'middle';
      h += el('text', { x: xa + (aa === 'end' ? 8 : aa === 'start' ? -8 : 0), y: yA - 14, 'text-anchor': aa, 'font-size': 12, fill: C.cream, 'font-weight': 500 }, NAME_A + ' · «늘¦always» ' + st.b + '% · ' + fx(a, 2));
      // Bea: dumbbell
      var xl = X(gl), xh = X(gh);
      h += el('line', { x1: xl, y1: yB, x2: xh, y2: yB, stroke: C.blue, 'stroke-width': 2, 'stroke-opacity': 0.55 });
      h += el('circle', { cx: xl, cy: yB, r: 7, fill: C.surface }) + el('circle', { cx: xl, cy: yB, r: 5, fill: C.blue });
      h += el('circle', { cx: xh, cy: yB, r: 7, fill: C.surface }) + el('circle', { cx: xh, cy: yB, r: 5, fill: C.blue });
      h += el('rect', { x: xv - 7.5, y: yB - 7.5, width: 15, height: 15, fill: C.surface, transform: 'rotate(45 ' + xv + ' ' + yB + ')' });
      h += el('rect', { x: xv - 5.5, y: yB - 5.5, width: 11, height: 11, fill: C.gold, transform: 'rotate(45 ' + xv + ' ' + yB + ')' });
      // labels under the dumbbell: left one first line, right one second line if they would collide
      var pts = [{ x: xl, t: '«조용한 날¦quiet» ' + st.lo + '% · ' + fx(gl, 2) }, { x: xh, t: '«경보¦alert» ' + st.hi + '% · ' + fx(gh, 2) }];
      pts.sort(function (p, q) { return p.x - q.x; });
      var close = pts[1].x - pts[0].x < (W < 480 ? 250 : 210);
      h += el('text', { x: clamp(pts[0].x, L, W - R), y: yB + 24, 'text-anchor': pts[0].x < 90 ? 'start' : (close ? 'end' : 'middle'), 'font-size': 11, fill: C.text }, pts[0].t);
      h += el('text', { x: clamp(pts[1].x, L, W - R), y: yB + (close ? 41 : 24), 'text-anchor': pts[1].x > W - 90 ? 'end' : (close ? 'start' : 'middle'), 'font-size': 11, fill: C.text }, pts[1].t);
      var va = xv > W - 150 ? 'end' : xv < 150 ? 'start' : 'middle';
      h += el('text', { x: xv + (va === 'end' ? 9 : va === 'start' ? -9 : 0), y: yB - 15, 'text-anchor': va, 'font-size': 12, fill: C.cream, 'font-weight': 500 }, NAME_B + ' · «평균¦average» ' + fx(avg, 2));
      svg.innerHTML = h;
      // read-outs
      $('rd-bv').textContent = st.b + '%'; $('rd-lov').textContent = st.lo + '%'; $('rd-hiv').textContent = st.hi + '%';
      $('rd-s1').textContent = usd(a);
      $('rd-s2').textContent = usd(avg);
      $('rd-s2b').textContent = KO ? '조용한 날 ' + fx(gl, 2) + ' · 경보 ' + fx(gh, 2) : 'quiet ' + fx(gl, 2) + ' · alert ' + fx(gh, 2);
      $('rd-s3').textContent = usdSigned(gain);
      $('rd-s3b').textContent = '100 × I, I = ' + unitDigits(gain / 100) + ' = ' + unitBits(gain / 100);
      $('rd-s4').textContent = (w * 100).toFixed(1) + '%';
      var worse = [];
      if (gh < a - 0.005) worse.push('«경보가 뜬¦alert»'); if (gl < a - 0.005) worse.push('«조용한¦quiet»');
      $('rd-verdict').innerHTML = '<span class="v-tag">«읽는 법¦How to read it»</span>' + (worse.length
        ? (KO ? worse.join('·') + ' 날, 을은 갑보다 더 모른다. 그날의 기대 수당도 갑보다 적다. 그래도 평균은 반드시 갑 이상이다.' : 'On ' + worse.join(' and ') + ' days Bea knows less than Al, and expects less pay that day. Her average still cannot fall below his.')
        : '«이 설정에서는 을이 어느 날에나 갑보다 많이 번다. 경보가 뜬 날의 확률을 50% 쪽으로 옮겨 보라.¦With these settings Bea is ahead of Al on both kinds of day. Move the alert-day probability toward 50% and watch.»');
    }
    function fix(which) {
      if (which === 'b') { st.lo = Math.min(st.lo, st.b - 1); st.hi = Math.max(st.hi, st.b + 1); }
      if (which === 'lo') st.lo = clamp(st.lo, 1, st.b - 1);
      if (which === 'hi') st.hi = clamp(st.hi, st.b + 1, 99);
      $('rd-b').value = st.b; $('rd-lo').value = st.lo; $('rd-hi').value = st.hi; draw();
    }
    $('rd-b').addEventListener('input', function () { st.b = +this.value; fix('b'); });
    $('rd-lo').addEventListener('input', function () { st.lo = +this.value; fix('lo'); });
    $('rd-hi').addEventListener('input', function () { st.hi = +this.value; fix('hi'); });
    if ('ResizeObserver' in window) new ResizeObserver(draw).observe(svg.parentNode); else window.addEventListener('resize', draw);
    draw();
  })();

  /* ============================================================
     the five forecasters and their weather (shared by sections 6 and 10)
     ============================================================ */
  var TYPES = [0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9], WTS = [0.22, 0.2, 0.18, 0.12, 0.1, 0.08, 0.1];
  var FC = [
    { id: 'hon', name: '«정직¦Honest»', short: '«정직¦Honest»', col: C.gold, f: function (P) { return P; } },
    { id: 'hed', name: '«소심¦Hedger»', short: '«소심¦Hedger»', col: C.blue, f: function (P) { return 0.5 + 0.4 * (P - 0.5); } },
    { id: 'brg', name: '«허세¦Braggart»', short: '«허세¦Brag»', col: C.rose, f: function (P) { var a = P * P, b = (1 - P) * (1 - P); return a / (a + b); } },
    { id: 'wet', name: '«웻 바이어스¦Wet-bias»', short: '«웻¦Wet»', col: C.violet, f: function (P) { return P + 0.15 * (1 - P); } },
    { id: 'laz', name: '«게으름¦Lazy»', short: '«게으름¦Lazy»', col: C.neutral, dash: true, f: function () { return 0.3; } }
  ];
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function simulate(N, seed) {
    var r = rng(seed), i, j, k, cum = [], tally = [], rainTot = 0;
    for (j = 0; j < FC.length; j++) { cum.push(new Float64Array(N + 1)); tally.push({}); }
    for (i = 1; i <= N; i++) {
      var u = r(), acc = 0; k = 0; for (; k < TYPES.length - 1; k++) { acc += WTS[k]; if (u < acc) break; }
      var P = TYPES[k], o = r() < P; if (o) rainTot++;
      for (j = 0; j < FC.length; j++) {
        var q = FC[j].f(P); cum[j][i] = cum[j][i - 1] + 200 + 100 * log10(o ? q : 1 - q);
        var key = q.toFixed(6), tl = tally[j][key] || (tally[j][key] = { q: q, n: 0, r: 0 }); tl.n++; if (o) tl.r++;
      }
    }
    var ob = rainTot / N, UNC = H10(ob), rows = [];
    for (j = 0; j < FC.length; j++) {
      var RES = UNC, REL = 0, groups = [];
      for (key in tally[j]) { tl = tally[j][key]; var w = tl.n / N, ok = tl.r / tl.n; RES -= w * H10(ok); REL += w * KL(ok, tl.q); groups.push({ q: tl.q, o: ok, n: tl.n }); }
      groups.sort(function (a, b) { return a.q - b.q; });
      rows.push({ avg: cum[j][N] / N, RES: RES, REL: REL, groups: groups, total: cum[j][N] });
    }
    var best = 0; for (j = 1; j < FC.length; j++) if (rows[j].total > rows[best].total) best = j;
    return { N: N, cum: cum, rows: rows, UNC: UNC, ob: ob, winner: best };
  }

  /* ============================================================
     5 · a season at the races
     ============================================================ */
  (function () {
    var cv = $('ss-plot'); if (!cv) return;
    var wrap = cv.parentNode, tip = $('ss-tip'), relCv = $('ss-rel'), relTip = $('ss-rel-tip');
    var st = { N: 365, seed: 1887, sel: 3, prog: 1 }, sim = null, wins = {}, raf = 0, hoverDay = -1;
    function record(s) { var w = wins[s.N] || (wins[s.N] = { n: 0, k: 0 }); w.n++; if (s.winner === 0) w.k++; }

    var plot = Plot(cv, function (w) { return clamp(w * 0.52, 250, 380); }, function (ctx, W, H) {
      if (!sim) return;
      var N = sim.N, L = W < 480 ? 46 : 54, R = W < 480 ? 58 : 76, T = 28, B = 36, pw = W - L - R, ph = H - T - B, j, i;
      var n = Math.max(1, Math.round(st.prog * N)), mn = 0, mx = 0;
      for (j = 1; j < FC.length; j++) for (i = 0; i <= N; i++) { var d = sim.cum[j][i] - sim.cum[0][i]; if (d < mn) mn = d; if (d > mx) mx = d; }
      var step = niceStep(mx - mn, 5), y0 = Math.floor(mn / step) * step, y1 = Math.max(step, Math.ceil(mx / step) * step);
      if (mx < step * 0.25) y1 = step * 0.5;
      function X(d) { return L + d / N * pw; }
      function Y(v) { return T + (y1 - v) / (y1 - y0) * ph; }
      ctx.lineWidth = 1;
      for (var v = y0; v <= y1 + 1e-9; v += step) {
        var yy = Math.round(Y(v)) + 0.5; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
        text(ctx, (v < 0 ? MINUS : '') + Math.abs(Math.round(v)).toLocaleString('en-US'), L - 8, yy, { mono: true, size: 10, align: 'right', base: 'middle', color: C.muted });
      }
      var xs = niceStep(N, W < 480 ? 3 : 6);
      for (i = 0; i <= N; i += xs) text(ctx, String(i), X(i), H - B + 16, { mono: true, size: 10, align: 'center', color: C.muted });
      text(ctx, '«날¦day»', L + pw / 2, H - 6, { size: 11, align: 'center', color: C.muted });
      text(ctx, '«정직과의 누적 수당 차이 (달러)¦running difference from Honest ($)»', L, 15, { size: 11, color: C.muted });
      // lines (the selected forecaster on top)
      var order = [4, 1, 2, 3, 0].filter(function (k) { return k !== st.sel; }); order.push(st.sel);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      order.forEach(function (j) {
        ctx.beginPath();
        var stride = Math.max(1, Math.floor(n / (pw * 1.5)));
        for (i = 0; i <= n; i += stride) { var x = X(i), y = Y(sim.cum[j][i] - sim.cum[0][i]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        if ((n % stride) !== 0) ctx.lineTo(X(n), Y(sim.cum[j][n] - sim.cum[0][n]));
        ctx.strokeStyle = FC[j].col; ctx.lineWidth = j === st.sel ? 2.6 : (j === 0 ? 2 : 1.7); ctx.setLineDash(FC[j].dash ? [5, 4] : []); ctx.stroke(); ctx.setLineDash([]);
      });
      // direct labels at the line ends
      var ends = FC.map(function (f, j) { return { j: j, y: Y(sim.cum[j][n] - sim.cum[0][n]) }; }).sort(function (a, b) { return a.y - b.y; });
      for (i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
      var over = ends[ends.length - 1].y - (T + ph + 4); if (over > 0) for (i = 0; i < ends.length; i++) ends[i].y -= over;
      for (i = ends.length - 2; i >= 0; i--) if (ends[i + 1].y - ends[i].y < 14) ends[i].y = ends[i + 1].y - 14;
      var xe = X(n);
      ends.forEach(function (e) {
        var f = FC[e.j], yEnd = Y(sim.cum[e.j][n] - sim.cum[0][n]);
        dot(ctx, xe, yEnd, 3, f.col);
        ctx.strokeStyle = f.col; ctx.lineWidth = 2; ctx.setLineDash(f.dash ? [3, 2] : []); ctx.beginPath(); ctx.moveTo(xe + 8, e.y); ctx.lineTo(xe + 17, e.y); ctx.stroke(); ctx.setLineDash([]);
        text(ctx, f.short, xe + 21, e.y, { size: 11, w: e.j === st.sel ? 600 : 400, base: 'middle', color: e.j === st.sel ? C.cream : C.text });
      });
      // crosshair
      if (hoverDay >= 0 && hoverDay <= n) {
        var xh = Math.round(X(hoverDay)) + 0.5; ctx.strokeStyle = 'rgba(236,232,224,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xh, T); ctx.lineTo(xh, T + ph); ctx.stroke();
        for (j = 0; j < FC.length; j++) dot(ctx, X(hoverDay), Y(sim.cum[j][hoverDay] - sim.cum[0][hoverDay]), 3.5, FC[j].col);
      }
      plot.geom = { L: L, pw: pw, N: N, n: n };
    });

    var rel = Plot(relCv, function (w) { return Math.min(w, 290); }, function (ctx, W, H) {
      if (!sim) return;
      var L = 40, R = 14, T = 14, B = 38, pw = W - L - R, ph = H - T - B, i, f = FC[st.sel], gs = sim.rows[st.sel].groups;
      function X(v) { return L + v * pw; } function Y(v) { return T + (1 - v) * ph; }
      ctx.lineWidth = 1;
      for (i = 0; i <= 4; i++) {
        var gv = i / 4, yy = Math.round(Y(gv)) + 0.5, xx = Math.round(X(gv)) + 0.5;
        ctx.strokeStyle = i === 0 ? C.axis : C.grid; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
        ctx.strokeStyle = i === 0 ? C.axis : C.grid; ctx.beginPath(); ctx.moveTo(xx, T); ctx.lineTo(xx, T + ph); ctx.stroke();
        text(ctx, (i * 25) + '', L - 7, yy, { mono: true, size: 10, align: 'right', base: 'middle', color: C.muted });
        text(ctx, (i * 25) + '', xx, T + ph + 15, { mono: true, size: 10, align: 'center', color: C.muted });
      }
      ctx.strokeStyle = 'rgba(236,232,224,0.4)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(1), Y(1)); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(X(0.6), Y(0.6)); ctx.rotate(-Math.atan2(ph, pw)); text(ctx, '«완벽한 보정¦perfect calibration»', 0, -6, { size: 10, align: 'center', color: C.muted }); ctx.restore();
      text(ctx, '«발표한 확률 (%)¦announced (%)»', L + pw / 2, H - 6, { size: 11, align: 'center', color: C.muted });
      ctx.save(); ctx.translate(11, T + ph / 2); ctx.rotate(-Math.PI / 2); text(ctx, '«실제로 비가 온 비율 (%)¦observed (%)»', 0, 0, { size: 11, align: 'center', color: C.muted }); ctx.restore();
      rel.pts = [];
      for (i = 0; i < gs.length; i++) {
        var g = gs[i], r = 3.5 + 7 * Math.sqrt(g.n / sim.N), x = X(g.q), y = Y(g.o);
        ctx.strokeStyle = f.col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Y(g.q)); ctx.stroke(); ctx.globalAlpha = 1;
        dot(ctx, x, y, r, f.col); rel.pts.push({ x: x, y: y, g: g });
      }
    });

    function ledger() {
      var h = '<thead><tr><th>«예보관¦Forecaster»</th><th>«하루 평균¦Daily avg.»</th><th><span class="sw" style="background:' + C.green + '"></span>«정보¦Information»<br>+100·RES</th><th><span class="sw" style="background:' + C.rose + '"></span>«보정 오차¦Calibration»<br>' + MINUS + '100·REL</th></tr></thead><tbody>';
      FC.forEach(function (f, j) {
        var r = sim.rows[j];
        h += '<tr data-j="' + j + '"' + (j === st.sel ? ' class="sel"' : '') + '><td><span class="sw sw-line" style="background:' + f.col + '"></span>' + f.name + '</td><td>' + fx(r.avg, 2) + '</td><td>+' + fx(100 * r.RES, 2) + '</td><td>' + MINUS + fx(100 * r.REL, 2) + '</td></tr>';
      });
      $('ss-ledger').innerHTML = h + '</tbody>';
      $('ss-ledger-title').textContent = KO ? '장부 · ' + sim.N + '일 가운데 비 온 날 ' + (sim.ob * 100).toFixed(1) + '%' : 'The ledger · it rained on ' + (sim.ob * 100).toFixed(1) + '% of ' + sim.N + ' days';
      $('ss-ledger-note').innerHTML = KO
        ? '모두에게 공통: 기후의 불확실성 ' + MINUS + '100·UNC = ' + MINUS + fx(100 * sim.UNC, 2) + '. 어느 줄에서나 200 ' + MINUS + ' ' + fx(100 * sim.UNC, 2) + ' + 정보 ' + MINUS + ' 보정 오차 = 하루 평균. 줄을 누르면 왼쪽 그림이 바뀐다.'
        : 'Common to everyone: the climate’s uncertainty, ' + MINUS + '100·UNC = ' + MINUS + fx(100 * sim.UNC, 2) + '. In every row, 200 ' + MINUS + ' ' + fx(100 * sim.UNC, 2) + ' + information ' + MINUS + ' calibration error = the daily average. Tap a row to change the diagram.';
      $('ss-rel-title').textContent = (KO ? '신뢰도 그림 · ' : 'Reliability diagram · ') + FC[st.sel].name;
      var lg = '';
      FC.forEach(function (f, j) { lg += '<span class="lg" data-j="' + j + '" style="cursor:pointer' + (j === st.sel ? ';color:#ece8e0' : '') + '"><span class="sw sw-line" style="background:' + (f.dash ? 'repeating-linear-gradient(90deg,' + f.col + ' 0 4px,transparent 4px 6px)' : f.col) + '"></span>' + f.name + '</span>'; });
      $('ss-legend').innerHTML = lg;
      // the season in one sentence (Section 7)
      var cmp = st.sel === 0 ? 2 : st.sel, o = FC[cmp].name, d = sim.rows[0].total - sim.rows[cmp].total, ev = $('ss-evidence');
      function times(x) { // 10^x, readable (two significant figures)
        if (x >= 7) return '10<sup>' + x.toFixed(1) + '</sup>';
        var val = Math.pow(10, x); if (val < 100) return val.toFixed(1);
        var m = Math.pow(10, Math.floor(log10(val)) - 1); return (KO ? '약 ' : 'about ') + (Math.round(val / m) * m).toLocaleString('en-US');
      }
      if (d >= 0) ev.innerHTML = KO
        ? '이번 시즌에 정직은 ' + o + '보다 <b>' + usd(d, 0) + '</b>를 더 받았다. 실제로 일어난 날씨는 정직의 예보 아래에서 ' + o + '의 예보 아래보다 <b>' + times(d / 100) + '배</b> 더 그럴듯했다는 뜻이다. 튜링의 단위로 ' + (d / 10).toFixed(0) + '데시반의 증거.'
        : 'This season Honest earned <b>' + usd(d, 0) + '</b> more than ' + o + '. The weather that actually happened was <b>' + times(d / 100) + ' times</b> more probable under Honest’s forecasts than under ' + o + '’s: ' + (d / 10).toFixed(0) + ' decibans of evidence, in Turing’s units.';
      else ev.innerHTML = KO
        ? '이번 시즌에는 ' + o + josa(o, '이', '가') + ' 정직보다 <b>' + usd(-d, 0) + '</b>를 더 받았다. 실제 날씨가 우연히 ' + o + ' 편을 든 것이다. 시즌을 더 길게 잡아 보라.'
        : 'This season ' + o + ' actually earned <b>' + usd(-d, 0) + '</b> more than Honest. The weather happened to side with ' + o + '. Try a longer season.';
      var w = wins[sim.N] || { n: 0, k: 0 }, win = FC[sim.winner].name;
      $('ss-wins').innerHTML = KO
        ? '이번 시즌의 1등은 <b>' + win + '</b>. 지금까지 돌린 ' + sim.N + '일짜리 시즌 ' + w.n + '번 가운데 정직이 1등으로 끝난 것은 <b>' + w.k + '번</b>.'
        : 'This season’s winner: <b>' + win + '</b>. Of the ' + w.n + ' season' + (w.n === 1 ? '' : 's') + ' of ' + sim.N + ' days run so far, Honest finished first in <b>' + w.k + '</b>.';
    }
    function select(j) { st.sel = j; ledger(); plot.render(); rel.render(); }
    function animate(ts) {
      if (!animate.t0) animate.t0 = ts;
      var dur = sim.N >= 1000 ? 3600 : sim.N >= 365 ? 2800 : 1800;
      st.prog = Math.min(1, (ts - animate.t0) / dur); st.prog = st.prog < 1 ? 1 - Math.pow(1 - st.prog, 1.6) : 1;
      plot.render(); if (st.prog < 1) raf = requestAnimationFrame(animate); else raf = 0;
    }
    function run(seed, anim) {
      st.seed = seed; sim = simulate(st.N, seed); record(sim); ledger(); rel.render();
      cancelAnimationFrame(raf); raf = 0; hoverDay = -1; hideTip(tip);
      if (anim && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { st.prog = 0; animate.t0 = 0; raf = requestAnimationFrame(animate); } else { st.prog = 1; plot.render(); }
    }
    seg($('ss-n'), 'data-n', function (n) { st.N = +n; run((Math.random() * 1e9) | 0, true); });
    $('ss-run').addEventListener('click', function () { run((Math.random() * 1e9) | 0, true); });
    $('ss-ledger').addEventListener('click', function (e) { var tr = e.target.closest('tr[data-j]'); if (tr) select(+tr.getAttribute('data-j')); });
    $('ss-legend').addEventListener('click', function (e) { var s = e.target.closest('[data-j]'); if (s) select(+s.getAttribute('data-j')); });
    pointer(cv, function (p, kind) {
      var g = plot.geom;
      if (!p || kind === 'leave' || !g) { hoverDay = -1; hideTip(tip); if (!raf) plot.render(); return; }
      var d = Math.round(clamp((p.x - g.L) / g.pw, 0, 1) * g.N); if (d > g.n) d = g.n; hoverDay = d;
      var h = '<div class="tip-h">' + (KO ? d + '일째' : 'day ' + d) + '</div>';
      FC.forEach(function (f, j) { h += '<div class="row"><span><span class="sw sw-line" style="background:' + f.col + '"></span>' + f.short + '</span><span>' + (j === 0 ? '0' : usdSigned(sim.cum[j][d] - sim.cum[0][d], 0)) + '</span></div>'; });
      showTip(tip, wrap, p.x, p.y, h); if (!raf) plot.render();
      if (kind === 'up') setTimeout(function () { hoverDay = -1; hideTip(tip); if (!raf) plot.render(); }, 1600);
    });
    pointer(relCv, function (p, kind) {
      if (!p || kind === 'leave' || !rel.pts) { hideTip(relTip); return; }
      var best = null, bd = 1e9; rel.pts.forEach(function (q) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } });
      if (!best || bd > 34) { hideTip(relTip); return; }
      showTip(relTip, relCv.parentNode, best.x, best.y, '<div class="row"><span>«발표¦announced»</span><span>' + pctS(best.g.q * 100) + '</span></div><div class="row"><span>«실제¦observed»</span><span>' + pctS(best.g.o * 100) + '</span></div><div class="row"><span>«날 수¦days»</span><span>' + best.g.n + '</span></div>');
      if (kind === 'up') setTimeout(function () { hideTip(relTip); }, 1600);
    });
    // start when the box scrolls into view
    var started = false, box = $('ibox-season');
    function begin() { if (started) return; started = true; run(st.seed, true); }
    sim = simulate(st.N, st.seed); ledger();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e, io) { if (e[0].isIntersecting) { begin(); io.disconnect(); } }, { threshold: 0.25 }).observe(box); else begin();
    st.prog = 0;
  })();

  /* ============================================================
     6 · bowl, tangent, chord
     ============================================================ */
  (function () {
    var cv = $('bw-plot'); if (!cv) return;
    var st = { mode: 'tan', p: 90, q: 51, lo: 10, hi: 50, b: 20, flip: 0, flipTo: 0, rod: 0.62, rodPtr: -1e9, rodShown: -1 };
    var YHI = 205, dragging = null, raf = 0, tStart = 0, visible = false, nowT = 0;
    var GOLD = [246, 200, 108], CREAM = [238, 233, 222], BLUE = [108, 180, 255];
    function mixc(a, b, t) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; }
    function colQ(Q) { if (Q < 0.5) { var t = Q / 0.5; return mixc(GOLD, CREAM, t * t * t); } var u = (1 - Q) / 0.5; return mixc(BLUE, CREAM, u * u * u); }
    function tanAt(Q, P) { return 200 + 100 * (P * log10(Q) + (1 - P) * log10(1 - Q)); }
    var DESC = {
      tan: '«파란 곡선이 그릇이다. 발표값 Q에서 그은 접선의 양 끝이 곧 그날의 수당표다(왼쪽 끝은 맑을 때, 오른쪽 끝은 비 올 때). 믿음 P 자리에서 접선과 그릇 사이의 틈을 보라. 점을 끌어서 옮길 수 있다.¦The blue curve is the bowl. The two ends of the tangent at the announced Q are that day’s pay table: the left end if it stays dry, the right end if it rains. Watch the gap between tangent and bowl at the belief P. The points can be dragged.»',
      chord: '«레이더가 날들을 두 종류로 가른다. 두 점을 잇는 현 위의 높이가 을의 평균 수당이고, 그 바로 아래 그릇의 높이가 갑의 수당이다.¦The radar sorts days into two kinds. The height on the chord joining the two points is Bea’s average pay; the bowl directly beneath is Al’s.»',
      all: '«가능한 발표값마다 접선을 하나씩, 모두 그렸다. 어느 접선도 그릇 위로 올라오지 못한다. 이제 ‘뒤집기’를 눌러 보라.¦One tangent for every possible announcement, all at once. None of them rises above the bowl. Now press “Flip it.”»'
    };
    function boxesHit(a, b) { return a.x0 < b.x1 + 4 && b.x0 < a.x1 + 4 && a.y0 < b.y1 + 2 && b.y0 < a.y1 + 2; }
    function placeLabels(ctx, labs, x0, x1, y1) {
      var done = [];
      labs.forEach(function (l) {
        var o = l.o || {}; ctx.font = (o.w || 400) + ' ' + (o.size || 11) + 'px ' + FONT;
        var w = ctx.measureText(l.t).width, al = o.align || 'center', lx = al === 'center' ? l.x - w / 2 : al === 'right' ? l.x - w : l.x;
        lx = clamp(lx, x0 + 3, x1 - w - 3);
        var y = Math.min(l.y, y1 - 5), b, k, hit;
        for (k = 0; k < 5; k++) {
          b = { x0: lx, x1: lx + w, y0: y - 11, y1: y + 3 }; hit = false;
          for (var j = 0; j < done.length; j++) if (boxesHit(b, done[j])) { hit = true; break; }
          if (!hit) break; y += (l.up ? -15 : 15);
        }
        done.push(b); o.align = 'left'; o.halo = true; text(ctx, l.t, lx, y, o);
      });
    }
    function pill(ctx, word, val, x, y, alignRight, T, yMax, off) {
      var s = (off ? '↓' : '') + val; ctx.font = '500 10px ' + MONO; var w = ctx.measureText(s).width + 10, h = 17;
      var py = clamp(y, T + 9, yMax - 9), px = alignRight ? x - w : x;
      ctx.fillStyle = C.surface; ctx.strokeStyle = 'rgba(236,232,224,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(px, py - h / 2, w, h, 4); else ctx.rect(px, py - h / 2, w, h); ctx.fill(); ctx.stroke();
      text(ctx, s, px + w / 2, py + 0.5, { mono: true, size: 10, w: 500, align: 'center', base: 'middle', color: C.cream });
      text(ctx, word, px + w / 2, py - h / 2 - 5 < T + 4 ? py + h / 2 + 12 : py - h / 2 - 5, { size: 10, align: 'center', color: C.text, halo: true });
    }
    var plot = Plot(cv, function (w) { return clamp(w * 0.6, 290, 430); }, function (ctx, W, H) {
      var L = W < 480 ? 46 : 54, R = W < 480 ? 50 : 58, T = 28, B = 40, pw = W - L - R, ph = H - T - B, i, cy = T + ph / 2;
      var sc = st.mode === 'all' ? Math.cos(Math.PI * st.flip) : 1;
      // the vertical range follows what is being shown, so the bowl fills the picture
      var YLO = 95;
      if (st.mode === 'tan') YLO = clamp(Math.min(tanAt(st.q / 100, 0), tanAt(st.q / 100, 1), tanAt(st.q / 100, st.p / 100)) - 7, 40, 162);
      else if (st.mode === 'chord') YLO = clamp(Math.min(G(st.lo / 100), G(st.hi / 100), G(st.b / 100)) - 9, 40, 162);
      var tstep = YHI - YLO > 110 ? 50 : YHI - YLO > 55 ? 25 : 10;
      function X(P) { return L + P * pw; }
      function Y0(v) { return T + (YHI - v) / (YHI - YLO) * ph; }
      function Y(v) { return cy + (Y0(v) - cy) * sc; }
      var flipped = st.mode === 'all' && st.flip > 0.5, axA = st.mode === 'all' ? Math.abs(sc) : 1;
      ctx.lineWidth = 1;
      var pillY = st.mode === 'tan' ? clamp(Y0(tanAt(st.q / 100, 0)), T + 9, T + ph - 9) : -99;
      for (var gv = Math.ceil(YLO / tstep) * tstep; gv <= 200; gv += tstep) {
        var yy = Math.round(Y(gv)) + 0.5;
        ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
        if (yy > pillY - 32 && yy < pillY + 16) continue;
        ctx.globalAlpha = axA; text(ctx, flipped ? fx((200 - gv) / 100, 2) : String(gv), L - 8, yy, { mono: true, size: 10, align: 'right', base: 'middle', color: C.muted }); ctx.globalAlpha = 1;
      }
      for (i = 0; i <= 4; i++) text(ctx, (i * 25) + '%', X(i / 4), H - B + 16, { mono: true, size: 10, align: 'center', color: C.muted });
      ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(L + 0.5, T); ctx.lineTo(L + 0.5, T + ph); ctx.moveTo(L + pw - 0.5, T); ctx.lineTo(L + pw - 0.5, T + ph); ctx.stroke();
      text(ctx, '«믿음 P (비 올 확률)¦belief P (chance of rain)»', L + pw / 2, H - 8, { size: 11, align: 'center', color: C.muted });
      ctx.globalAlpha = axA; text(ctx, flipped ? '«평균 놀람 (자리)¦average surprise (digits)»' : '«평균 수당 (달러)¦average pay ($)»', L, 16, { size: 11, color: C.muted }); ctx.globalAlpha = 1;

      ctx.save(); ctx.beginPath(); ctx.rect(L, T - 4, pw, ph + 8); ctx.clip();
      function bowl(w, col) {
        ctx.beginPath();
        for (i = 0; i <= 160; i++) { var P = clamp(0.5 - 0.5 * Math.cos(Math.PI * i / 160), 1e-6, 1 - 1e-6), x = X(P), y = Y(G(P)); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke();
      }
      function line(Q, col, w, alpha) { ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(0), Y(tanAt(Q, 0))); ctx.lineTo(X(1), Y(tanAt(Q, 1))); ctx.stroke(); ctx.globalAlpha = 1; }
      function guide(P) { ctx.strokeStyle = 'rgba(236,232,224,0.22)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(Math.round(X(P)) + 0.5, T); ctx.lineTo(Math.round(X(P)) + 0.5, T + ph); ctx.stroke(); ctx.setLineDash([]); }

      if (st.mode === 'all') {
        ctx.globalCompositeOperation = 'lighter';
        var NT = W < 480 ? 44 : 60;
        for (i = 0; i < NT; i++) { var Qi = 0.5 - 0.5 * Math.cos(Math.PI * (0.03 + 0.94 * (i + 0.5) / NT)); line(Qi, colQ(Qi), 1, 0.36); }
        ctx.globalCompositeOperation = 'source-over';
        bowl(2.2, C.blue); line(st.rod, C.cream, 1.6, 0.95);
        ctx.restore();
        var xr = X(st.rod), yr = Y(G(st.rod)); dot(ctx, xr, yr, 4.5, C.cream);
        text(ctx, Math.round(st.rod * 100) + '%', clamp(xr, L + 16, L + pw - 16), yr + (sc >= 0 ? -12 : 20), { mono: true, size: 11, align: 'center', color: C.cream, halo: true });
        var cap = flipped ? '«우산 H(P) · 접선은 모두 우산 위에¦The umbrella H(P) · every tangent lies above»' : '«그릇 G(P) · 접선은 모두 그릇 아래에¦The bowl G(P) · every tangent lies below»';
        ctx.globalAlpha = axA * axA; text(ctx, cap, L + pw / 2, flipped ? T + ph - 12 : T + ph - 12, { size: 12, w: 500, align: 'center', color: C.cream, halo: true }); ctx.globalAlpha = 1;
        plot.geom = { L: L, pw: pw };
        return;
      }

      bowl(2.2, C.blue);
      if (st.mode === 'tan') {
        var P = st.p / 100, Q = st.q / 100, vL = tanAt(Q, 0), vR = tanAt(Q, 1), gP = G(P), tP = tanAt(Q, P), gap = gP - tP;
        line(Q, C.cream, 1.6, 0.9); guide(P);
        if (gap > 0.02) { ctx.strokeStyle = C.rose; ctx.lineWidth = 4; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(X(P), Y(gP) + 2); ctx.lineTo(X(P), Math.min(Y(tP), T + ph + 4) - 2); ctx.stroke(); }
        ctx.restore();
        dot(ctx, X(Q), Y(G(Q)), 5.5, C.blue);
        if (tP >= YLO - 1 && gap > 0.02) dot(ctx, X(P), Y(tP), 4, C.cream);
        dot(ctx, X(P), Y(gP), 5.5, C.gold);
        pill(ctx, '«맑으면¦if dry»', fx(vL, 1), L - 5, Y0(vL), true, T, T + ph, vL < YLO);
        pill(ctx, '«비 오면¦if rain»', fx(vR, 1), L + pw + 5, Y0(vR), false, T, T + ph, vR < YLO);
        var dir = Q <= P ? 1 : -1, labs = [];
        labs.push({ t: '«정직하면¦honest:» ' + fx(gP, 2), x: X(P), y: Y(gP) - 12, up: true, o: { size: 11, color: C.text } });
        if (gap > 0.02) labs.push({ t: '«거짓말의 값¦price of the lie» ' + fx(gap, 2), x: X(P) + dir * 5, y: Math.min(Y(tP), T + ph - 20) + 21, o: { size: 12, w: 500, color: C.cream, align: dir > 0 ? 'left' : 'right' } });
        labs.push({ t: '«발표¦say» ' + st.q + '%', x: X(Q) - dir * 5, y: Y(G(Q)) + 21, o: { size: 11, color: C.text, align: dir > 0 ? 'right' : 'left' } });
        placeLabels(ctx, labs, L, L + pw, T + ph);
        plot.handles = [{ k: 'p', x: X(P), y: Y(gP) }, { k: 'q', x: X(Q), y: Y(G(Q)) }];
      } else {
        var lo = st.lo / 100, hi = st.hi / 100, b = st.b / 100, w = (b - lo) / (hi - lo), gl = G(lo), gh = G(hi), cb = (1 - w) * gl + w * gh, gb = G(b);
        ctx.strokeStyle = C.cream; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(X(lo), Y(gl)); ctx.lineTo(X(hi), Y(gh)); ctx.stroke(); ctx.globalAlpha = 1;
        guide(b);
        if (cb - gb > 0.02) { ctx.strokeStyle = C.green; ctx.lineWidth = 4; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(X(b), Y(cb) + 2); ctx.lineTo(X(b), Y(gb) - 2); ctx.stroke(); }
        ctx.restore();
        dot(ctx, X(lo), Y(gl), 5.5, C.blue); dot(ctx, X(hi), Y(gh), 5.5, C.blue);
        dot(ctx, X(b), Y(cb), 4, C.cream); dot(ctx, X(b), Y(gb), 5.5, C.gold);
        var l2 = [];
        l2.push({ t: '«정보의 값¦value of information» ' + fx(cb - gb, 2), x: X(b), y: Y(cb) - 13, up: true, o: { size: 12, w: 500, color: C.cream } });
        l2.push({ t: '«갑¦Al» ' + fx(gb, 2), x: X(b), y: Y(gb) + 21, o: { size: 11, color: C.text } });
        l2.push({ t: '«조용한 날¦quiet» ' + st.lo + '%', x: X(lo) - 6, y: Y(gl) + 21, o: { size: 11, color: C.text, align: 'right' } });
        l2.push({ t: '«경보¦alert» ' + st.hi + '%', x: X(hi) + 6, y: Y(gh) + 21, o: { size: 11, color: C.text, align: 'left' } });
        placeLabels(ctx, l2, L, L + pw, T + ph);
        plot.handles = [{ k: 'b', x: X(b), y: Y(gb) }, { k: 'lo', x: X(lo), y: Y(gl) }, { k: 'hi', x: X(hi), y: Y(gh) }];
      }
      plot.geom = { L: L, pw: pw };
    });

    function card(sw, label, val, sub) { return '<div class="stat"><div class="stat-label">' + (sw ? '<span class="sw" style="background:' + sw + '"></span>' : '') + label + '</div><div class="stat-value">' + val + '</div>' + (sub ? '<div class="stat-sub">' + sub + '</div>' : '') + '</div>'; }
    function stats() {
      var h = '';
      if (st.mode === 'tan') {
        var P = st.p / 100, Q = st.q / 100, gP = G(P), tP = tanAt(Q, P), gap = Math.max(0, gP - tP);
        $('bw-pv').textContent = st.p + '%'; $('bw-qv').textContent = st.q + '%';
        h = card(C.gold, '«정직하면¦If honest»', usd(gP)) + card(C.cream, '«발표대로면¦As announced»', usd(tP))
          + card(C.rose, '«거짓말의 값¦Price of the lie»', usd(gap), '100 × D, D = ' + unitDigits(gap / 100))
          + card(null, '«이 접선의 수당표¦This tangent’s pay table»', '<span style="font-size:.84rem">' + (KO ? '비 ' + fx(tanAt(Q, 1), 2) + ' · 맑음 ' + fx(tanAt(Q, 0), 2) : 'rain ' + fx(tanAt(Q, 1), 2) + ' · dry ' + fx(tanAt(Q, 0), 2)) + '</span>');
      } else if (st.mode === 'chord') {
        var lo = st.lo / 100, hi = st.hi / 100, b = st.b / 100, w = (b - lo) / (hi - lo), cb = (1 - w) * G(lo) + w * G(hi), gb = G(b);
        $('bw-lov').textContent = st.lo + '%'; $('bw-hiv').textContent = st.hi + '%'; $('bw-bv').textContent = st.b + '%';
        h = card(C.gold, '«갑 (안 본다)¦Al (no radar)»', usd(gb)) + card(C.cream, '«을의 평균¦Bea, on average»', usd(cb))
          + card(C.green, '«정보의 값¦Value of information»', usdSigned(cb - gb), '100 × I, I = ' + unitBits((cb - gb) / 100))
          + card(null, '«경보가 뜨는 날의 비율¦Share of alert days»', (w * 100).toFixed(1) + '%');
      } else {
        h = card(C.cream, '«흰 접선의 발표값¦The white tangent announces»', Math.round(st.rod * 100) + '%') + card(null, '«왼쪽 끝 · 맑으면¦Left end · if dry»', usd(tanAt(st.rod, 0))) + card(null, '«오른쪽 끝 · 비 오면¦Right end · if rain»', usd(tanAt(st.rod, 1)));
        st.rodShown = Math.round(st.rod * 100);
      }
      $('bw-stats').innerHTML = h;
    }
    function fixChord(which) {
      if (which === 'b') { st.b = clamp(st.b, 2, 98); st.lo = Math.min(st.lo, st.b - 1); st.hi = Math.max(st.hi, st.b + 1); }
      if (which === 'lo') st.lo = clamp(st.lo, 1, st.b - 1);
      if (which === 'hi') st.hi = clamp(st.hi, st.b + 1, 99);
      $('bw-lo').value = st.lo; $('bw-hi').value = st.hi; $('bw-b').value = st.b;
    }
    function refresh() { stats(); plot.render(); }
    function loop(ts) {
      raf = 0; if (st.mode !== 'all' || !visible) return;
      if (!tStart) tStart = ts; nowT = (ts - tStart) / 1000;
      if (nowT - st.rodPtr > 3) { var target = 0.5 + 0.36 * Math.sin(nowT * 0.5); st.rod += (target - st.rod) * 0.04; }
      st.flip += (st.flipTo - st.flip) * 0.085; if (Math.abs(st.flipTo - st.flip) < 0.002) st.flip = st.flipTo;
      if (Math.round(st.rod * 100) !== st.rodShown) stats();
      plot.render(); raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf && st.mode === 'all' && visible) raf = requestAnimationFrame(loop); }
    function setMode(m) {
      st.mode = m; $('bw-desc').textContent = DESC[m];
      $('bw-ctl-tan').style.display = m === 'tan' ? '' : 'none'; $('bw-ctl-chord').style.display = m === 'chord' ? '' : 'none'; $('bw-flip').style.display = m === 'all' ? '' : 'none';
      if (m !== 'all') { st.flip = 0; st.flipTo = 0; }
      refresh(); kick();
    }
    seg($('bw-mode'), 'data-mode', setMode);
    $('bw-flip').addEventListener('click', function () { st.flipTo = st.flipTo ? 0 : 1; kick(); });
    $('bw-p').addEventListener('input', function () { st.p = +this.value; refresh(); });
    $('bw-q').addEventListener('input', function () { st.q = +this.value; refresh(); });
    $('bw-lo').addEventListener('input', function () { st.lo = +this.value; fixChord('lo'); refresh(); });
    $('bw-hi').addEventListener('input', function () { st.hi = +this.value; fixChord('hi'); refresh(); });
    $('bw-b').addEventListener('input', function () { st.b = +this.value; fixChord('b'); refresh(); });
    pointer(cv, function (p, kind) {
      var g = plot.geom; if (!g || !p) { if (kind !== 'drag') dragging = null; return; }
      var val = Math.round(clamp((p.x - g.L) / g.pw, 0.01, 0.99) * 100);
      if (st.mode === 'all') { if (kind !== 'leave' && kind !== 'up') { st.rod = val / 100; st.rodPtr = nowT; if (!raf) refresh(); } return; }
      if (kind === 'down') {
        var best = null, bd = 1e9; (plot.handles || []).forEach(function (h) { var d = Math.abs(h.x - p.x) + 0.35 * Math.abs(h.y - p.y); if (d < bd) { bd = d; best = h.k; } });
        dragging = best;
      }
      if (kind === 'up') { dragging = null; return; }
      if ((kind === 'down' || kind === 'drag') && dragging) {
        if (dragging === 'p') { st.p = val; $('bw-p').value = val; }
        else if (dragging === 'q') { st.q = val; $('bw-q').value = val; }
        else { st[dragging] = val; fixChord(dragging); }
        refresh();
      }
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; kick(); }, { threshold: 0.05 }).observe(cv); else visible = true;
    setMode('tan');
  })();

  /* ============================================================
     7 · on things that did not happen
     ============================================================ */
  (function () {
    var ta = $('tri-a'); if (!ta) return;
    var st = { x: 10, o: 0 }, NAMES = ['«비¦rain»', '«맑음¦sun»', '«눈¦snow»'], CLS = ['t-rain', 't-clear', 't-snow'];
    function bar(el, v) {
      if (!el.firstChild) el.innerHTML = '<div class="t-rain"></div><div class="t-clear"></div><div class="t-snow"></div>';
      for (var i = 0; i < 3; i++) { var d = el.children[i]; d.style.flexGrow = v[i]; d.textContent = v[i] / 100 * (el.clientWidth || 500) >= 38 ? v[i] + '%' : ''; d.classList.toggle('hit', i === st.o); }
    }
    function logPay(p) { return p > 0 ? 200 + 100 * log10(p / 100) : -Infinity; }
    function brier(v) { var s = 0; for (var i = 0; i < 3; i++) { var d = v[i] / 100 - (i === st.o ? 1 : 0); s += d * d; } return s; }
    function update() {
      var A = [50, 25, 25], B = [50, st.x, 50 - st.x], la = logPay(A[st.o]), lb = logPay(B[st.o]), same = Math.abs(la - lb) < 1e-9 || (la === lb);
      $('tri-xv').textContent = st.x + '%';
      bar(ta, A); bar($('tri-b'), B);
      $('tri-table').innerHTML = '<tr><th></th><th>«실제 날씨에 준 확률¦Given to what happened»</th><th>«로그 수당¦Log pay»</th><th>«브라이어 벌점¦Brier penalty»</th></tr>'
        + '<tr><td>A</td><td>' + A[st.o] + '%</td><td' + (same ? ' class="same"' : '') + '>' + usd(la) + '</td><td>' + brier(A).toFixed(3) + '</td></tr>'
        + '<tr><td>B</td><td>' + B[st.o] + '%</td><td' + (same ? ' class="same"' : '') + '>' + usd(lb) + '</td><td>' + brier(B).toFixed(3) + '</td></tr>';
      var v;
      if (st.x === 25) v = '«지금은 두 예보가 완전히 같다. B의 나눔을 바꿔 보라.¦Right now the two forecasts are identical. Change B’s split.»';
      else if (st.o === 0) v = '«둘 다 비에 50%를 주었으므로 로그 수당은 한 푼도 다르지 않다. 브라이어 벌점은 일어나지도 않은 맑음과 눈에 대해 어떻게 말했느냐에 따라 달라진다.¦Both gave rain 50%, so the log pay does not differ by a cent. The Brier penalty still moves with what was said about sun and snow, which never happened.»';
      else v = KO ? '이번에는 실제로 일어난 일에 준 확률부터 다르다(A ' + A[st.o] + '%, B ' + B[st.o] + '%). 로그 수당은 오직 이 숫자 하나로 정해진다.' : 'This time the probabilities given to what happened differ (A ' + A[st.o] + '%, B ' + B[st.o] + '%). The log pay is fixed by that one number and nothing else.';
      $('tri-verdict').innerHTML = '<span class="v-tag">«읽는 법¦How to read it»</span>' + v;
    }
    $('tri-x').addEventListener('input', function () { st.x = +this.value; update(); });
    $('tri-out').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; st.o = +b.getAttribute('data-o');
      var all = this.querySelectorAll('button'); for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === b);
      update();
    });
    update();
  })();

  /* ============================================================
     shared helpers for the Bayesian sections
     ============================================================ */
  function svgEl(tag, attrs, txt) { var s = '<' + tag; for (var k in attrs) s += ' ' + k + '="' + attrs[k] + '"'; return s + (txt == null ? '/>' : '>' + txt + '</' + tag + '>'); }
  function dbOf(p) { return 10 * log10(p / (1 - p)); }                  // belief in decibans
  function probOf(d) { return 1 / (1 + Math.pow(10, -d / 10)); }
  function sdb(x, d) { var s = Math.abs(x).toFixed(d == null ? 1 : d); return (Number(s) === 0 ? '±' : (x < 0 ? MINUS : '+')) + s; }
  function pct1(v) { // a probability as a percentage, honest at the extremes
    if (v > 0.9995) return '>99.9%'; if (v < 0.0005) return '<0.1%';   // never exactly 0% or 100%: Cromwell's rule
    return (v * 100).toFixed(1) + '%';
  }
  function oddsStr(o) {
    function f(x) { if (x >= 99.5) return Math.round(x).toLocaleString('en-US'); if (x >= 9.95) return String(Math.round(x)); var s = x.toFixed(1); return s.slice(-2) === '.0' ? s.slice(0, -2) : s; }
    return o >= 1 ? f(o) + '« 대 ¦ to »1' : '1« 대 ¦ to »' + f(1 / o);
  }
  function money0(x) { return (x < 0 ? MINUS : '+') + Math.abs(Math.round(x)).toLocaleString('en-US'); }
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ============================================================
     9 · the evidence scale
     ============================================================ */
  (function () {
    var svg = $('sc-svg'); if (!svg) return;
    // weights in decibans are the made-up data; a and b are the (rounded) chances of seeing the clue before rain / before dry weather
    var CLUES = [
      { n: '«기압이 뚝 떨어졌다¦The barometer is falling fast»', s: '«기압 급강하¦barometer»', w: 7, a: 70, b: 14, r: '5' },
      { n: '«서쪽 하늘에 먹구름¦Dark clouds in the west»', s: '«먹구름¦dark clouds»', w: 6, a: 60, b: 15, r: '4' },
      { n: '«달무리가 졌다¦A halo around the moon»', s: '«달무리¦moon halo»', w: 4, a: 50, b: 20, r: '2.5' },
      { n: '«제비가 낮게 난다¦Swallows are flying low»', s: '«낮게 나는 제비¦low swallows»', w: 3, a: 40, b: 20, r: '2' },
      { n: '«할머니 무릎이 쑤신다¦Grandma’s knee aches»', s: '«할머니 무릎¦Grandma’s knee»', w: 1, a: 50, b: 40, r: '1.25' },
      { n: '«저녁노을이 곱다¦A red sky at sunset»', s: '«저녁노을¦red sunset»', w: -3, a: 20, b: 40, r: '0.5' },
      { n: '«아침 안개가 짙다¦Thick morning fog»', s: '«아침 안개¦morning fog»', w: -4, a: 10, b: 25, r: '0.4' }
    ];
    var st = { p: 20, on: [0, 1], last: 0 }, box = $('sc-clues'), h = '';
    CLUES.forEach(function (c, i) { h += '<button type="button" class="clue" data-i="' + i + '" aria-pressed="false"><span>' + c.n + '</span><span class="clue-w">' + sdb(c.w, 0) + '</span></button>'; });
    box.innerHTML = h;
    var UNIT = '«데시반¦ decibans»';
    function factor(x) { return x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2); }
    function draw() {
      var W = Math.round(svg.getBoundingClientRect().width) || 600, small = W < 480;
      var L = small ? 18 : 30, R = L, pw = W - L - R, D = 35, rowH = 24, i;
      function X(d) { return L + (clamp(d, -D, D) + D) / (2 * D) * pw; }
      function side(x) { return x > W / 2 ? 'end' : 'start'; }
      var prior = dbOf(st.p / 100), run = prior, rows = st.on.length;
      var y0 = 48, yR = y0 + 20, yE = yR + rows * rowH + 14, yA = yE + 32, H = yA + 62, s = '';
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H);
      s += svgEl('text', { x: L, y: 19, 'font-size': 11, fill: C.muted }, '← «맑음 쪽¦toward dry»');
      s += svgEl('text', { x: W - R, y: 19, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, '«비 쪽¦toward rain» →');
      for (i = -30; i <= 30; i += 10) s += svgEl('line', { x1: X(i), y1: 30, x2: X(i), y2: yA, stroke: i === 0 ? C.axis : C.grid, 'stroke-width': 1 });
      // where we start
      var xp = X(prior), a0 = side(xp);
      s += svgEl('circle', { cx: xp, cy: y0, r: 5, fill: C.surface, stroke: C.neutral, 'stroke-width': 2 });
      s += svgEl('text', { x: xp + (a0 === 'end' ? -12 : 12), y: y0 + 4, 'text-anchor': a0, 'font-size': 12, fill: C.text }, '«옛 믿음¦old belief» <tspan class="num" fill="' + C.cream + '">' + st.p + '%</tspan>');
      // the walk: one row per clue, in the order they were put on the scale
      var py = y0 + 7;
      st.on.forEach(function (ci, r) {
        var c = CLUES[ci], x1 = X(run), x2 = X(run + c.w), y = yR + r * rowH + 12, dir = c.w > 0 ? 1 : -1, hx = x2 - dir * 8;
        s += svgEl('line', { x1: x1, y1: py, x2: x1, y2: y, stroke: 'rgba(236,232,224,0.32)', 'stroke-width': 1, 'stroke-dasharray': '2 3' });
        if ((hx - x1) * dir > 0) s += svgEl('line', { x1: x1, y1: y, x2: hx + dir, y2: y, stroke: C.green, 'stroke-width': 3 });
        s += svgEl('path', { d: 'M' + x2.toFixed(1) + ' ' + y + 'L' + hx.toFixed(1) + ' ' + (y - 5.5) + 'L' + hx.toFixed(1) + ' ' + (y + 5.5) + 'Z', fill: C.green });
        var est = (KO ? c.s.length * 11.5 : c.s.length * 6.4) + 30, lx, anc, lo = Math.min(x1, hx), hi = Math.max(x1, hx);
        if (dir > 0) { if (x2 + 9 + est <= W - 4) { lx = x2 + 9; anc = 'start'; } else { lx = lo - 9; anc = 'end'; } }
        else { if (x2 - 9 - est >= 4) { lx = x2 - 9; anc = 'end'; } else { lx = hi + 9; anc = 'start'; } }
        s += svgEl('text', { x: lx.toFixed(1), y: y + 4, 'text-anchor': anc, 'font-size': 11.5, fill: C.text }, c.s + ' <tspan class="num" fill="' + C.cream + '">' + sdb(c.w, 0) + '</tspan>');
        run += c.w; py = y;
      });
      // where we land
      var xq = X(run), a1 = side(xq), post = probOf(run);
      s += svgEl('line', { x1: xq, y1: py, x2: xq, y2: yA, stroke: 'rgba(236,232,224,0.32)', 'stroke-width': 1, 'stroke-dasharray': '2 3' });
      s += svgEl('circle', { cx: xq, cy: yE, r: 7.5, fill: C.surface }) + svgEl('circle', { cx: xq, cy: yE, r: 5.5, fill: C.gold });
      s += svgEl('text', { x: xq + (a1 === 'end' ? -13 : 13), y: yE + 4.5, 'text-anchor': a1, 'font-size': 13, 'font-weight': 600, fill: C.cream }, '«새 믿음¦new belief» <tspan class="num">' + pct1(post) + '</tspan>');
      // the scale itself: decibans above, probability below
      s += svgEl('line', { x1: X(-D), y1: yA, x2: X(D), y2: yA, stroke: 'rgba(255,255,255,0.3)', 'stroke-width': 1 });
      var PL = ['0.1%', '1%', '9%', '50%', '91%', '99%', '99.9%'];
      for (i = -30; i <= 30; i += 10) {
        s += svgEl('line', { x1: X(i), y1: yA, x2: X(i), y2: yA + 5, stroke: 'rgba(255,255,255,0.3)', 'stroke-width': 1 });
        s += svgEl('text', { x: X(i), y: yA + 19, 'text-anchor': 'middle', 'font-size': 10, fill: C.muted, 'class': 'num' }, (i > 0 ? '+' : i < 0 ? MINUS : '') + Math.abs(i));
        s += svgEl('text', { x: X(i), y: yA + 34, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.text, 'class': 'num' }, PL[(i + 30) / 10]);
      }
      s += svgEl('circle', { cx: xp, cy: yA, r: 4, fill: C.surface, stroke: C.neutral, 'stroke-width': 2 });
      s += svgEl('circle', { cx: xq, cy: yA, r: 6.5, fill: C.surface }) + svgEl('circle', { cx: xq, cy: yA, r: 4.5, fill: C.gold });
      s += svgEl('text', { x: L, y: yA + 52, 'font-size': 10, fill: C.muted }, '«눈금의 윗줄은 데시반, 아랫줄은 확률¦scale: decibans on the upper line, probability on the lower»');
      svg.innerHTML = s;
      // read-outs
      var ev = run - prior, o0 = Math.pow(10, prior / 10), o1 = Math.pow(10, run / 10);
      $('sc-pv').textContent = st.p + '%';
      $('sc-s1').textContent = st.p + '%';
      $('sc-s1b').textContent = sdb(prior) + UNIT + ' · «오즈¦odds» ' + oddsStr(o0);
      $('sc-s2').textContent = sdb(ev, 0) + (KO ? '데시반' : (Math.abs(ev) === 1 ? ' deciban' : ' decibans'));
      $('sc-s2b').textContent = ev === 0 ? '«오즈는 그대로¦odds unchanged»' : '«오즈가 약¦odds ×» ' + factor(Math.pow(10, ev / 10)) + '«배¦, roughly»';
      $('sc-s3').textContent = pct1(post);
      $('sc-s3b').textContent = sdb(run) + UNIT + ' · «오즈¦odds» ' + oddsStr(o1);
      var v;
      if (!rows) v = '«단서가 없으면 믿음은 평소 확률 그대로다. 단서를 눌러 저울에 올려 보라.¦With no clues the belief stays at the long-run rate. Tap a clue to put it on the scale.»';
      else {
        v = '<b>' + sdb(prior) + ' ' + st.on.map(function (ci) { return sdb(CLUES[ci].w, 0); }).join(' ') + ' = ' + sdb(run) + '</b>' + UNIT + '. «오즈는¦Odds:» ' + oddsStr(o0) + ' → ' + oddsStr(o1) + '.';
        if (st.p < 50 && post > 0.5) v += ' «‘아마 안 온다’가 ‘아마 온다’로 뒤집혔다.¦“Probably dry” has flipped to “probably rain.”»';
        else if (st.p > 50 && post < 0.5) v += ' «‘아마 온다’가 ‘아마 안 온다’로 뒤집혔다.¦“Probably rain” has flipped to “probably dry.”»';
        if (st.on.indexOf(0) >= 0 && st.on.indexOf(1) >= 0) v += ' «(먹구름과 기압은 사실 같은 저기압의 소식이다. 아래 셋째 항목을 보라.)¦(Clouds and barometer are really news of the same low; see the third point below.)»';
      }
      $('sc-verdict').innerHTML = '<span class="v-tag">«셈¦The sum»</span>' + v;
      var c = CLUES[st.last];
      $('sc-note').innerHTML = KO
        ? '‘' + c.n + '’: 비가 오려 할 때는 ' + c.a + '%, 맑으려 할 때는 ' + c.b + '%쯤 눈에 띄는 단서라고 하자. 두 확률의 비가 약 ' + c.r + '이므로 무게는 ' + sdb(c.w, 0) + '데시반.'
        : '“' + c.n + '”: say this clue turns up about ' + c.a + '% of the time before rain and ' + c.b + '% of the time before dry weather. The ratio is about ' + c.r + ', so it weighs ' + sdb(c.w, 0) + (Math.abs(c.w) === 1 ? ' deciban.' : ' decibans.');
      var bs = box.querySelectorAll('.clue');
      for (i = 0; i < bs.length; i++) { var on = st.on.indexOf(i) >= 0; bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-pressed', on ? 'true' : 'false'); }
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.clue'); if (!b) return;
      var i = +b.getAttribute('data-i'), k = st.on.indexOf(i);
      if (k >= 0) st.on.splice(k, 1); else st.on.push(i);
      st.last = i; draw();
    });
    $('sc-p').addEventListener('input', function () { st.p = +this.value; draw(); });
    if ('ResizeObserver' in window) new ResizeObserver(draw).observe(svg.parentNode); else window.addEventListener('resize', draw);
    draw();
  })();

  /* ============================================================
     10a · the Bayesian referee
     ============================================================ */
  (function () {
    var cv = $('rf-plot'); if (!cv) return;
    var wrap = cv.parentNode, tip = $('rf-tip');
    var st = { N: 365, seed: 1887, w0: 0.2, prog: 1 }, sim = null, B = null, raf = 0, hoverDay = -1;
    var ORDER = [0, 3, 2, 1, 4], LAZY = '#5d6178';   // stacking order, bottom to top (no two look-alike neighbours)
    function band(j) { return j === 4 ? LAZY : FC[j].col; }
    function compute() {
      var N = sim.N, K = FC.length, w = [], i, j, post = [], gap = new Float64Array(N + 1), half = 0, fooled = 0, by = 0;
      for (j = 0; j < K; j++) { w.push(j === 0 ? st.w0 : (1 - st.w0) / (K - 1)); post.push(new Float64Array(N + 1)); }
      for (i = 0; i <= N; i++) {
        var a = [], m = -Infinity, s = 0;
        for (j = 0; j < K; j++) { a[j] = log10(w[j]) + (sim.cum[j][i] - 200 * i) / 100; if (a[j] > m) m = a[j]; }
        for (j = 0; j < K; j++) s += Math.pow(10, a[j] - m);
        var lp = m + log10(s);                        // log of the probability the referee gave to the weather so far
        for (j = 0; j < K; j++) post[j][i] = Math.pow(10, a[j] - lp);
        gap[i] = 100 * lp - (sim.cum[0][i] - 200 * i); // referee's total pay minus Honest's
        if (post[0][i] <= 0.5) half = i + 1;          // the day from which trust in Honest stays above one half
        var top = 0; for (j = 1; j < K; j++) if (post[j][i] > post[top][i]) top = j;
        if (top !== 0 && i > 0) { fooled = i; by = top; }
      }
      B = { w: w, post: post, gap: gap, bound: 100 * log10(st.w0), half: half, fooled: fooled, by: by };
    }
    var lg = ''; ORDER.forEach(function (j) { lg += '<span class="lg"><span class="sw" style="background:' + band(j) + '"></span>' + FC[j].name + '</span>'; });
    $('rf-legend').innerHTML = lg;

    var plot = Plot(cv, function (w) { return clamp(w * 0.74, 390, 500); }, function (ctx, W, H) {
      if (!sim || !B) return;
      var N = sim.N, small = W < 480, L = small ? 44 : 54, R = small ? 54 : 72, pw = W - L - R, i, x, y, yy;
      var T1 = 30, h1 = Math.round((H - 30 - 48 - 40) * 0.42), T2 = T1 + h1 + 48, h2 = H - T2 - 40;
      var n = Math.max(1, Math.round(st.prog * N));
      function X(d) { return L + d / N * pw; }
      function Y1(v) { return T1 + (1 - v) * h1; }
      // ---------- top panel: whom the referee trusts ----------
      text(ctx, '«심판이 각 예보관을 믿는 정도¦how much the referee trusts each forecaster»', L, 17, { size: 11, color: C.muted });
      ctx.lineWidth = 1;
      [0, 0.5, 1].forEach(function (v) {
        yy = Math.round(Y1(v)) + 0.5; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
        text(ctx, (v * 100) + '%', L - 8, yy, { mono: true, size: 10, align: 'right', base: 'middle', color: C.muted });
      });
      var stride = Math.max(1, Math.floor(n / (pw * 1.5))), days = [];
      for (i = 0; i <= n; i += stride) days.push(i);
      if (days[days.length - 1] !== n) days.push(n);
      var M = days.length, lower = new Float64Array(M), upper = new Float64Array(M);
      ORDER.forEach(function (j, b) {
        for (i = 0; i < M; i++) upper[i] = Math.min(1, lower[i] + B.post[j][days[i]]);
        ctx.beginPath();
        for (i = 0; i < M; i++) { x = X(days[i]); y = Y1(upper[i]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        for (i = M - 1; i >= 0; i--) ctx.lineTo(X(days[i]), Y1(lower[i]));
        ctx.closePath(); ctx.fillStyle = band(j); ctx.fill();
        if (b < ORDER.length - 1) { // a 2px gap of surface between neighbouring bands
          ctx.beginPath();
          for (i = 0; i < M; i++) { x = X(days[i]); y = Y1(upper[i]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
          ctx.strokeStyle = C.surface; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
        }
        for (i = 0; i < M; i++) lower[i] = upper[i];
      });
      var dl = Math.round(n * 0.86), hb = B.post[0][dl] * h1;   // direct label inside Honest's band, when there is room
      if (hb > 20 && X(n) - L > 130) text(ctx, FC[0].name + ' ' + pct1(B.post[0][dl]), X(n) - 12, Y1(B.post[0][dl] / 2), { size: 11, w: 600, align: 'right', base: 'middle', color: C.surface });
      // ---------- bottom panel: the referee's pay against Honest's ----------
      text(ctx, '«심판의 누적 수당 − 정직의 누적 수당 (달러)¦the referee’s total pay minus Honest’s ($)»', L, T2 - 13, { size: 11, color: C.muted });
      var mn = B.bound, mx = 0;
      for (i = 0; i <= N; i++) { if (B.gap[i] < mn) mn = B.gap[i]; if (B.gap[i] > mx) mx = B.gap[i]; }
      var span = mx - mn, lo = mn - span * 0.16, hi = mx + span * 0.12, step = niceStep(hi - lo, 4);
      function Y2(v) { return T2 + (hi - v) / (hi - lo) * h2; }
      ctx.lineWidth = 1;
      for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
        yy = Math.round(Y2(v)) + 0.5; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
        text(ctx, (v < -1e-9 ? MINUS : '') + Math.abs(Math.round(v)), L - 8, yy, { mono: true, size: 10, align: 'right', base: 'middle', color: C.muted });
      }
      var xs = niceStep(N, small ? 3 : 6);
      for (i = 0; i <= N; i += xs) text(ctx, String(i), X(i), T2 + h2 + 16, { mono: true, size: 10, align: 'center', color: C.muted });
      text(ctx, '«날¦day»', L + pw / 2, H - 6, { size: 11, align: 'center', color: C.muted });
      // Honest's own level (zero) and the limit of Theorem 4
      yy = Math.round(Y2(0)) + 0.5; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
      var yb = Math.round(Y2(B.bound)) + 0.5, yBot = T2 + h2;
      ctx.fillStyle = 'rgba(236,232,224,0.06)'; ctx.fillRect(L, yb, pw, yBot - yb);        // the zone Theorem 4 forbids
      ctx.strokeStyle = 'rgba(236,232,224,0.62)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(L, yb); ctx.lineTo(L + pw, yb); ctx.stroke(); ctx.setLineDash([]);
      var zl = '«정리 4: 이 아래로는 내려가지 않는다¦Theorem 4: never below this line»  ' + fx(B.bound, 2);
      ctx.font = '400 10.5px ' + FONT; if (ctx.measureText(zl).width > pw - 16) zl = '«이 아래로는 못 내려간다¦never below»  ' + fx(B.bound, 2);
      text(ctx, zl, L + 8, (yb + yBot) / 2 + 0.5, { size: 10.5, base: 'middle', color: C.text });
      // the referee
      ctx.beginPath();
      for (i = 0; i < M; i++) { x = X(days[i]); y = Y2(B.gap[days[i]]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.strokeStyle = C.cream; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
      dot(ctx, X(n), Y2(B.gap[n]), 3.5, C.cream);
      // direct labels in the right margin
      var ends = [{ y: Y2(0), t: FC[0].name, c: C.text, w: 400 }, { y: Y2(B.gap[n]), t: '«심판¦referee»', c: C.cream, w: 600 }, { y: yb, t: '«한계¦limit»', c: C.muted, w: 400 }];
      ends.sort(function (p, q) { return p.y - q.y; });
      for (i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
      var over = ends[ends.length - 1].y - (T2 + h2 + 2); if (over > 0) for (i = 0; i < ends.length; i++) ends[i].y -= over;
      for (i = ends.length - 2; i >= 0; i--) if (ends[i + 1].y - ends[i].y < 14) ends[i].y = ends[i + 1].y - 14;
      ends.forEach(function (e) { text(ctx, e.t, L + pw + 9, e.y, { size: 11, w: e.w, base: 'middle', color: e.c }); });
      // crosshair
      if (hoverDay >= 0 && hoverDay <= n) {
        var xh = Math.round(X(hoverDay)) + 0.5; ctx.strokeStyle = 'rgba(236,232,224,0.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xh, T1); ctx.lineTo(xh, T1 + h1); ctx.moveTo(xh, T2); ctx.lineTo(xh, T2 + h2); ctx.stroke();
        dot(ctx, X(hoverDay), Y2(B.gap[hoverDay]), 4, C.cream);
      }
      plot.geom = { L: L, pw: pw, N: N, n: n };
    });

    function readout() {
      var N = sim.N, g = B.gap[N], lim = -B.bound;
      $('rf-s1').textContent = g < 0 ? usd(-g) : usd(0);
      var share = Math.min(100, -g / lim * 100), shareS = share > 99.95 ? '100' : share.toFixed(1);
      $('rf-s1b').textContent = g < 0 ? (KO ? '정직보다 덜 받은 돈 · 한계의 ' + shareS + '%' : 'pay behind Honest · ' + shareS + '% of the limit') : (KO ? '오히려 정직보다 ' + usd(g) + ' 더 받았다' : 'in fact ' + usd(g) + ' ahead of Honest');
      $('rf-s2').textContent = usd(lim);
      $('rf-s2b').textContent = st.w0 === 0.2 ? '100 × log 5' : st.w0 === 0.01 ? '100 × log 100' : st.w0 === 0.001 ? '100 × log 1000' : '100 × log (1/0.6)';
      $('rf-s3').textContent = pct1(B.post[0][N]);
      $('rf-s4').textContent = B.half > N ? '«아직¦not yet»' : B.half === 0 ? '«처음부터¦from the start»' : (KO ? B.half + '일째' : 'day ' + B.half);
      var others = [1, 2, 3, 4].map(function (j) { return FC[j].name + ' ' + money0(sim.cum[j][N] - sim.cum[0][N]); }).join(' · ');
      var who = FC[B.by].name, v;
      if (g >= 0) v = KO
        ? '이번 시즌에는 심판이 정직보다 오히려 <b>' + usd(g) + '</b> 더 받았다. 운 좋은 예보관을 따라간 덕이다. 운이 다해도 ' + usd(lim) + ' 넘게 뒤질 일은 없다.'
        : 'This season the referee actually finished <b>' + usd(g) + '</b> ahead of Honest, by following a forecaster on a lucky run. When the luck ends, it still cannot fall more than ' + usd(lim) + ' behind.';
      else v = KO
        ? '누가 정직한지 모른 채 시작한 값이 ' + N + '일 동안 <b>' + usd(-g) + '</b>. 며칠을 더 가도 ' + usd(lim) + '를 넘지 못한다.'
        : 'Not knowing who was honest cost <b>' + usd(-g) + '</b> over ' + N + ' days, and it can never exceed ' + usd(lim) + ' however long the season runs.';
      if (B.fooled >= N) v += KO
        ? ' 마지막 날에도 심판은 ' + who + josa(who, '을', '를') + ' 가장 믿고 있다. ' + N + '일로는 정직을 가려내기에 모자랐다는 뜻이다.'
        : ' On the last day the referee still trusts ' + who + ' most: ' + N + ' days were not enough to pick out Honest.';
      else if (B.fooled >= 15) v += KO
        ? ' 심판은 ' + B.fooled + '일째까지도 ' + who + josa(who, '을', '를') + ' 가장 믿었다. 운 좋은 거짓말쟁이에게 한동안 속고도 치른 값이 이만큼이다.'
        : ' As late as day ' + B.fooled + ' the referee still trusted ' + who + ' most. Even after being taken in by a lucky liar for a while, this is all it paid.';
      v += KO ? ' 같은 시즌에 다른 예보관들이 정직보다 더 받은 돈(달러): ' + others + '.' : ' What the others earned relative to Honest over the same season ($): ' + others + '.';
      $('rf-verdict').innerHTML = '<span class="v-tag">«읽는 법¦How to read it»</span>' + v;
    }
    function animate(ts) {
      if (!animate.t0) animate.t0 = ts;
      var p = Math.min(1, (ts - animate.t0) / (sim.N >= 1000 ? 3200 : 2400));
      st.prog = p < 1 ? 1 - Math.pow(1 - p, 1.6) : 1; plot.render(); raf = p < 1 ? requestAnimationFrame(animate) : 0;
    }
    function show(anim) {
      compute(); readout(); cancelAnimationFrame(raf); raf = 0; hoverDay = -1; hideTip(tip);
      if (anim && !REDUCED) { st.prog = 0; animate.t0 = 0; raf = requestAnimationFrame(animate); } else { st.prog = 1; plot.render(); }
    }
    function run(seed, anim) { st.seed = seed; sim = simulate(st.N, seed); show(anim); }
    seg($('rf-n'), 'data-n', function (n) { st.N = +n; run((Math.random() * 1e9) | 0, true); });
    $('rf-run').addEventListener('click', function () { run((Math.random() * 1e9) | 0, true); });
    seg($('rf-prior'), 'data-w', function (w) { st.w0 = +w; show(true); });
    pointer(cv, function (p, kind) {
      var g = plot.geom;
      if (!p || kind === 'leave' || !g) { hoverDay = -1; hideTip(tip); if (!raf) plot.render(); return; }
      var d = Math.round(clamp((p.x - g.L) / g.pw, 0, 1) * g.N); if (d > g.n) d = g.n; hoverDay = d;
      var h = '<div class="tip-h">' + (KO ? d + '일째' : 'day ' + d) + '</div>';
      ORDER.forEach(function (j) { h += '<div class="row"><span><span class="sw" style="background:' + band(j) + '"></span>' + FC[j].short + '</span><span>' + pct1(B.post[j][d]) + '</span></div>'; });
      h += '<div class="row" style="margin-top:.25rem;border-top:1px solid rgba(255,255,255,.12);padding-top:.25rem"><span>«심판 − 정직¦referee − Honest»</span><span>' + usdSigned(B.gap[d], 2) + '</span></div>';
      showTip(tip, wrap, p.x, p.y, h); if (!raf) plot.render();
      if (kind === 'up') setTimeout(function () { hoverDay = -1; hideTip(tip); if (!raf) plot.render(); }, 1800);
    });
    var started = false, box = $('ibox-referee');
    sim = simulate(st.N, st.seed); compute(); readout(); st.prog = REDUCED ? 1 : 0;
    function begin() { if (started) return; started = true; show(true); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e, io) { if (e[0].isIntersecting) { begin(); io.disconnect(); } }, { threshold: 0.2 }).observe(box); else begin();
  })();

  /* ============================================================
     10b · a new town (Laplace's rule of succession)
     ============================================================ */
  (function () {
    var cv = $('lp-plot'); if (!cv) return;
    var st = { n: 10, k: 0 }, NMAX = 60, nEl = $('lp-n'), kEl = $('lp-k'), hover = -1, tip = $('lp-tip'), wrap = cv.parentNode;
    function pay(q) { return q > 0 ? 200 + 100 * log10(q) : -Infinity; }
    function dens(n, k) { // the belief curve theta^k (1-theta)^(n-k), scaled to its peak
      var mode = n === 0 ? 0.5 : k / n, lm = (k > 0 ? k * Math.log(mode) : 0) + (n - k > 0 ? (n - k) * Math.log(1 - mode) : 0);
      return function (t) {
        if (n === 0) return 1;
        var a = k > 0 ? (t > 0 ? k * Math.log(t) : -Infinity) : 0, b = n - k > 0 ? (t < 1 ? (n - k) * Math.log(1 - t) : -Infinity) : 0;
        return Math.exp(a + b - lm);
      };
    }
    function below(x) { // probability that the town's rain rate is at most x, by the trapezoid rule
      var f = dens(st.n, st.k), M = 2400, tot = 0, part = 0, prev = f(0), i, cur, a, t0;
      for (i = 1; i <= M; i++) { cur = f(i / M); a = (prev + cur) / 2; tot += a; t0 = (i - 1) / M; if (i / M <= x) part += a; else if (t0 < x) part += a * (x - t0) * M; prev = cur; }
      return part / tot;
    }
    var plot = Plot(cv, function (w) { return clamp(w * 0.5, 230, 320); }, function (ctx, W, H) {
      var L = 30, R = 16, T = 46, Bm = 40, pw = W - L - R, ph = H - T - Bm, i, n = st.n, k = st.k, NS = 320;
      function X(t) { return L + t * pw; } function Y(v) { return T + (1 - 0.94 * v) * ph; }
      ctx.lineWidth = 1;
      for (i = 0; i <= 4; i++) {
        var xx = Math.round(X(i / 4)) + 0.5; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(xx, T); ctx.lineTo(xx, T + ph); ctx.stroke();
        text(ctx, (i * 25) + '%', xx, T + ph + 16, { mono: true, size: 10, align: 'center', color: C.muted });
      }
      ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(L, Math.round(T + ph) + 0.5); ctx.lineTo(L + pw, Math.round(T + ph) + 0.5); ctx.stroke();
      text(ctx, '«이 도시에 비가 오는 날의 비율¦share of days on which it rains in this town»', L + pw / 2, H - 6, { size: 11, align: 'center', color: C.muted });
      ctx.save(); ctx.translate(13, T + ph / 2); ctx.rotate(-Math.PI / 2); text(ctx, '«믿음의 크기¦strength of belief»', 0, 0, { size: 11, align: 'center', color: C.muted }); ctx.restore();
      var f = dens(n, k);
      ctx.beginPath(); ctx.moveTo(X(0), Y(0));
      for (i = 0; i <= NS; i++) ctx.lineTo(X(i / NS), Y(f(i / NS)));
      ctx.lineTo(X(1), Y(0)); ctx.closePath(); ctx.fillStyle = 'rgba(88,160,233,0.2)'; ctx.fill();
      if (hover >= 0) { // the part of the belief lying below the pointer
        ctx.beginPath(); ctx.moveTo(X(0), Y(0));
        for (i = 0; i <= NS && i / NS < hover; i++) ctx.lineTo(X(i / NS), Y(f(i / NS)));
        ctx.lineTo(X(hover), Y(f(hover))); ctx.lineTo(X(hover), Y(0)); ctx.closePath(); ctx.fillStyle = 'rgba(88,160,233,0.34)'; ctx.fill();
      }
      ctx.beginPath(); for (i = 0; i <= NS; i++) { var px = X(i / NS), py = Y(f(i / NS)); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      // the two forecasts
      var lap = (k + 1) / (n + 2), xl = X(lap);
      ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xl, T - 8); ctx.lineTo(xl, T + ph); ctx.stroke();
      dot(ctx, xl, T + ph, 4.5, C.gold);
      function lab(x, yy, s, bold) { var al = x < 96 ? 'left' : x > W - 96 ? 'right' : 'center'; text(ctx, s, x + (al === 'left' ? -4 : al === 'right' ? 4 : 0), yy, { size: 11.5, w: bold ? 600 : 400, align: al, color: bold ? C.cream : C.text, halo: true }); }
      lab(xl, 16, '«라플라스¦Laplace» ' + pctS(lap * 100), true);
      if (n > 0) {
        var fr = k / n, xf = X(fr);
        ctx.strokeStyle = C.rose; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(xf, T - 8); ctx.lineTo(xf, T + ph); ctx.stroke(); ctx.setLineDash([]);
        ringDot(ctx, xf, T + ph, 4.5, C.rose);
        lab(xf, 32, '«빈도¦frequency» ' + pctS(fr * 100), false);
      }
      if (hover >= 0) {
        var xh = Math.round(X(hover)) + 0.5; ctx.strokeStyle = 'rgba(236,232,224,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xh, T); ctx.lineTo(xh, T + ph); ctx.stroke();
        dot(ctx, X(hover), Y(f(hover)), 4, C.blue);
      }
      plot.geom = { L: L, pw: pw };
    });
    pointer(cv, function (p, kind) {
      var g = plot.geom;
      if (!p || kind === 'leave' || !g) { hover = -1; hideTip(tip); plot.render(); return; }
      hover = clamp((p.x - g.L) / g.pw, 0, 1);
      var b = below(hover), x = pctS(hover * 100);
      showTip(tip, wrap, p.x, p.y, '<div class="tip-h">«비 오는 날의 비율이¦the town’s rain rate is»</div><div class="row"><span>' + (KO ? x + '보다 낮을 확률' : 'below ' + x) + '</span><span>' + pct1(b) + '</span></div><div class="row"><span>' + (KO ? x + '보다 높을 확률' : 'above ' + x) + '</span><span>' + pct1(1 - b) + '</span></div>');
      plot.render();
      if (kind === 'up') setTimeout(function () { hover = -1; hideTip(tip); plot.render(); }, 2200);
    });
    function update() {
      var n = st.n, k = st.k, lap = (k + 1) / (n + 2), fr = n > 0 ? k / n : NaN;
      nEl.value = n; kEl.max = Math.max(n, 1); kEl.value = k; kEl.disabled = n === 0;
      $('lp-nv').textContent = n; $('lp-kv').textContent = k;
      $('lp-add-dry').disabled = $('lp-add-rain').disabled = n >= NMAX;
      $('lp-s1').textContent = pctS(lap * 100); $('lp-s1b').textContent = '(k+1)/(n+2) = ' + (k + 1) + '/' + (n + 2);
      $('lp-s2').textContent = n > 0 ? pctS(fr * 100) : '—'; $('lp-s2b').textContent = n > 0 ? 'k/n = ' + k + '/' + n : '«0 ÷ 0, 할 말이 없다¦0 ÷ 0: nothing to say»';
      function other(q) { return '«빈도 예보관¦frequency»: ' + (n > 0 ? usd(pay(q)) + (q === 0 ? '« (파산)¦ (ruin)»' : '') : '—'); }
      $('lp-s3').textContent = usd(pay(lap)); $('lp-s3b').textContent = other(fr);
      $('lp-s4').textContent = usd(pay(1 - lap)); $('lp-s4b').textContent = other(1 - fr);
      var v;
      if (n === 0) v = '«아무것도 보지 못한 첫날. 라플라스는 1/2이라 하고, 빈도 예보관은 할 말이 없다.¦Day one, with nothing seen. Laplace says 1/2; the frequency forecaster has nothing to say.»';
      else if (k === 0) v = KO
        ? (n === 1 ? '하루 맑았다.' : n + '일 내리 맑았다.') + ' 빈도 예보관은 0%라 하고 맑은 날마다 ' + usd(200 - pay(1 - lap)) + '를 더 받지만, 비가 오는 첫날 모든 것을 잃는다. 라플라스는 1/' + (n + 2) + '을 남겨 둔다.'
        : (n === 1 ? 'One dry day so far.' : n + ' dry days in a row.') + ' The frequency forecaster says 0% and earns ' + usd(200 - pay(1 - lap)) + ' more on every dry day, then loses everything the first time it rains. Laplace keeps 1/' + (n + 2) + ' in reserve.';
      else if (k === n) v = KO
        ? (n === 1 ? '하루 비가 왔다.' : n + '일 내리 비가 왔다.') + ' 빈도 예보관은 100%라 하고, 맑은 첫날 모든 것을 잃는다. 라플라스는 맑을 가능성 1/' + (n + 2) + '을 남겨 둔다.'
        : (n === 1 ? 'One rainy day so far.' : n + ' rainy days in a row.') + ' The frequency forecaster says 100% and loses everything on the first dry day. Laplace keeps 1/' + (n + 2) + ' in reserve for a dry one.';
      else v = KO
        ? '본 대로라면 ' + k + '/' + n + ', 라플라스는 ' + (k + 1) + '/' + (n + 2) + '. 두 예보의 차이는 ' + (Math.abs(lap - fr) * 100).toFixed(1) + '%포인트이고, 지켜본 날이 늘수록 줄어든다. 둘이 크게 갈리는 것은 처음 며칠과, 아직 한 번도 못 본 일을 말할 때다.'
        : 'What has been seen says ' + k + '/' + n + '; Laplace says ' + (k + 1) + '/' + (n + 2) + '. The two differ by ' + (Math.abs(lap - fr) * 100).toFixed(1) + ' percentage points, and less with every day watched. They part ways in the first few days, and whenever something has not been seen yet.';
      $('lp-verdict').innerHTML = '<span class="v-tag">«읽는 법¦How to read it»</span>' + v;
      plot.render();
    }
    function set(n, k) { st.n = clamp(n, 0, NMAX); st.k = clamp(k, 0, st.n); update(); }
    nEl.addEventListener('input', function () { set(+this.value, st.k); });
    kEl.addEventListener('input', function () { set(st.n, +this.value); });
    $('lp-add-dry').addEventListener('click', function () { set(st.n + 1, st.k); });
    $('lp-add-rain').addEventListener('click', function () { if (st.n < NMAX) set(st.n + 1, st.k + 1); });
    $('lp-presets').addEventListener('click', function (e) { var b = e.target.closest('button[data-n]'); if (b) set(+b.getAttribute('data-n'), +b.getAttribute('data-k')); });
    update();
  })();

  /* ============================================================
     11 · be the next-word forecaster
     ============================================================ */
  (function () {
    var wordsEl = $('gm-words'); if (!wordsEl) return;
    // a: index of the word that actually came (-1: drawn at random when revealed)
    var ITEMS = «[
      { pre: '비 온 뒤에 땅이 ', post: '.', o: ['굳어진다', '젖는다', '꺼진다', '갈라진다'], a: 0, note: '속담 그대로다. 이런 자리라면 높게 불러도 좋다.' },
      { pre: '낮말은 새가 듣고 밤말은 ', post: '가 듣는다.', o: ['쥐', '고양이', '부엉이', '개'], a: 0, note: '이것도 속담 그대로. 근거가 있는 확신은 보상받는다.' },
      { pre: '마른하늘에 ', post: '.', o: ['날벼락', '번개', '소나기', '무지개'], a: 0, note: '‘마른하늘에 날벼락.’ 예보관에게는 악몽 같은 속담이다.' },
      { pre: '카드를 한 장 뽑았더니 무늬는 ', post: '였다.', o: ['스페이드', '하트', '다이아몬드', '클로버'], a: -1, note: '카드에는 속담이 없다. 무엇을 골랐든 정직한 예보는 25%다.' },
      { pre: '하늘이 무너져도 솟아날 ', post: '이 있다.', o: ['구멍', '길', '방법', '기둥'], a: 0, note: '속담 그대로다.' },
      { pre: '티끌 모아 ', post: '.', o: ['태산', '티끌', '먼지', '재산'], a: 1, note: '속담은 ‘태산’이지만 이 글은 요즘 흔한 농담, ‘티끌 모아 티끌’이었다. 글은 속담을 비틀기도 한다. 언어 모델이 100%라고 말하지 않는 까닭이다.' }
    ]¦[
      { pre: 'Every cloud has a silver ', post: '.', o: ['lining', 'spoon', 'bullet', 'edge'], a: 0, note: 'The proverb, word for word. In a spot like this a high number is justified.' },
      { pre: 'The early bird catches the ', post: '.', o: ['worm', 'train', 'cold', 'fish'], a: 0, note: 'Another proverb. Confidence with good grounds gets paid.' },
      { pre: 'It never rains but it ', post: '.', o: ['pours', 'shines', 'stops', 'snows'], a: 0, note: '“It never rains but it pours.” A forecaster’s nightmare of a proverb.' },
      { pre: 'I drew a card, and its suit was ', post: '.', o: ['spades', 'hearts', 'diamonds', 'clubs'], a: -1, note: 'Cards have no proverbs. Whatever you picked, the honest forecast was 25%.' },
      { pre: 'Red sky at night, sailor’s ', post: '.', o: ['delight', 'warning', 'fright', 'supper'], a: 0, note: 'The proverb again (“warning” belongs to the red sky in the morning).' },
      { pre: 'Where there’s a will, there’s a ', post: '.', o: ['way', 'relative', 'lawyer', 'loophole'], a: 1, note: 'The proverb says “way,” but this text was the old joke: where there’s a will, there’s a relative. Writers do twist proverbs, which is why a language model never says 100%.' }
    ]»;
    var TOTAL = ITEMS.length, BASE = 200 + 100 * log10(0.25), st;
    function shuffle(n) { var a = [], i, j, t; for (i = 0; i < n; i++) a.push(i); for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function fresh() { st = { i: 0, pick: -1, conf: 70, shown: false, truth: -1, ps: [], res: [], fb: '', order: ITEMS.map(function (it) { return shuffle(it.o.length); }) }; }
    function pOf(opt) { if (st.pick < 0) return 0.25; var c = st.conf / 100; return opt === st.pick ? c : (1 - c) / 3; }
    function payOf(p) { return p > 0 ? 200 + 100 * log10(p) : -Infinity; }
    function totals() {
      var t = 0, s = 0, i; for (i = 0; i < st.ps.length; i++) { t += payOf(st.ps[i]); s += st.ps[i] > 0 ? log10(1 / st.ps[i]) : Infinity; }
      return { n: st.ps.length, pay: t, avg: st.ps.length ? s / st.ps.length : NaN };
    }
    function feedback() {
      var it = ITEMS[st.i], hit = st.pick === st.truth, p = st.ps[st.ps.length - 1], s = p > 0 ? log10(1 / p) : Infinity, word = it.o[st.truth], c = st.conf / 100, h;
      h = '<span class="v-tag">' + (st.conf === 25 ? '«고르게 걸었다¦Evenly spread»' : hit ? '«맞았다¦A hit»' : '«빗나갔다¦A miss»') + '</span>';
      if (p > 0) h += KO
        ? '실제로 나온 말은 <b>' + word + '</b>. 여기에 준 확률이 ' + pctS(p * 100) + '이므로 놀람은 ' + unitDigits(s) + ', 수당은 <b>' + usd(payOf(p)) + '</b>. '
        : 'The word that came was <b>' + word + '</b>. You had given it ' + pctS(p * 100) + ', so your surprise is ' + unitDigits(s) + ' and your pay <b>' + usd(payOf(p)) + '</b>. ';
      else h += KO
        ? '실제로 나온 말은 <b>' + word + '</b>. 여기에 0%를 주었으므로 놀람은 무한대, 수당은 <b>' + MINUS + '∞</b>. 파산이다. '
        : 'The word that came was <b>' + word + '</b>. You had given it 0%, so the surprise is infinite and the pay <b>' + MINUS + '∞</b>. Ruin. ';
      h += it.note;
      if (it.a < 0 && st.conf > 25 && st.conf < 100) {
        var e = 200 + 100 * (0.25 * log10(c) + 0.75 * log10((1 - c) / 3));
        h += KO ? ' ' + st.conf + '%를 걸 때의 기대 수당은 ' + usd(e) + ', 25%였다면 ' + usd(BASE) + '다.' : ' At ' + st.conf + '% your expected pay was ' + usd(e) + '; at 25% it would have been ' + usd(BASE) + '.';
      }
      if (st.i === TOTAL - 1) {
        var t = totals(), d = t.pay - TOTAL * BASE, ppl = Math.pow(10, t.avg);
        h += '<br><br><span class="v-tag">«성적표¦Report card»</span>';
        if (!isFinite(t.pay)) h += KO
          ? '100%를 걸고 빗나간 문제가 있어서 합계는 <b>' + MINUS + '∞</b>, 파산이다. 크롬웰의 규칙: 0%와 100%는 예보가 아니다.'
          : 'You put 100% on a miss, so the total is <b>' + MINUS + '∞</b>: ruin. Cromwell’s rule: 0% and 100% are not forecasts.';
        else h += KO
          ? '여섯 문제의 수당은 모두 <b>' + usd(t.pay) + '</b>. 네 단어에 늘 25%씩만 주는 예보관(' + usd(TOTAL * BASE) + ')보다 ' + usd(Math.abs(d)) + (d >= 0 ? ' 더 벌었다.' : ' 덜 벌었다. 빗나간 확신 한 번이 맞힌 확신 여러 번을 지운다.') + ' 평균 놀람은 ' + unitDigits(t.avg) + ', 퍼플렉시티는 ' + ppl.toFixed(2) + '. 매번 선택지 ' + ppl.toFixed(1) + '개를 놓고 똑같이 망설인 셈이다.'
          : 'Your pay for the six questions comes to <b>' + usd(t.pay) + '</b>, ' + usd(Math.abs(d)) + (d >= 0 ? ' more' : ' less') + ' than a forecaster who always gives the four words 25% each (' + usd(TOTAL * BASE) + ').' + (d >= 0 ? '' : ' One confident miss wipes out several confident hits.') + ' Average surprise ' + unitDigits(t.avg) + ', perplexity ' + ppl.toFixed(2) + ': as if you had hesitated equally among ' + ppl.toFixed(1) + ' choices every time.';
      }
      return h;
    }
    function render() {
      var it = ITEMS[st.i], i, h = '', c = st.conf / 100;
      for (i = 0; i < TOTAL; i++) h += '<span class="gp-dot' + (i < st.res.length ? (st.res[i] ? ' ok' : ' no') : (i === st.i ? ' cur' : '')) + '"></span>';
      $('gm-progress').innerHTML = h + '<span class="gp-text">' + (KO ? '문제 ' + (st.i + 1) + ' / ' + TOTAL : 'Question ' + (st.i + 1) + ' of ' + TOTAL) + '</span>';
      var blank = st.shown ? it.o[st.truth] : (st.pick >= 0 ? it.o[st.pick] : '&nbsp;');
      $('gm-sentence').innerHTML = it.pre + '<span class="lm-blank' + (st.shown && st.pick !== st.truth ? ' miss' : '') + '">' + blank + '</span>' + it.post;
      h = '';
      st.order[st.i].forEach(function (o) {
        var cls = 'game-word', mark = '';
        if (st.shown) { if (o === st.truth) { cls += ' right'; mark = '✓ '; } else if (o === st.pick) { cls += ' wrong'; mark = '✗ '; } }
        else if (o === st.pick) cls += ' on';
        h += '<button type="button" class="' + cls + '" data-o="' + o + '"' + (st.shown ? ' disabled' : '') + ' aria-pressed="' + (o === st.pick ? 'true' : 'false') + '"><span>' + mark + it.o[o] + '</span><span class="gw-p">' + pctS(pOf(o) * 100) + '</span></button>';
      });
      wordsEl.innerHTML = h;
      var sl = $('gm-c'); sl.value = st.conf; sl.disabled = st.shown; $('gm-cv').textContent = st.conf + '%';
      $('gm-win').textContent = usd(payOf(c)); $('gm-lose').textContent = usd(payOf((1 - c) / 3)) + (c >= 1 ? '« (파산)¦ (ruin)»' : '');
      var go = $('gm-go'), nx = $('gm-next'), rs = $('gm-reset'), last = st.i === TOTAL - 1;
      go.style.display = st.shown ? 'none' : ''; go.disabled = st.pick < 0;
      nx.style.display = st.shown && !last ? '' : 'none'; rs.style.display = st.shown && last ? '' : 'none';
      var fb = $('gm-feedback');
      if (st.shown) { fb.style.display = ''; fb.innerHTML = st.fb; }
      else if (st.pick < 0) { fb.style.display = ''; fb.innerHTML = '<span class="v-tag">«할 일¦Your move»</span>«빈칸에 올 단어를 먼저 골라라. 그다음 얼마나 자신 있는지를 정하면 된다.¦First pick the word for the blank, then decide how sure you are.»'; }
      else { fb.style.display = ''; fb.innerHTML = '<span class="v-tag">«할 일¦Your move»</span>«자신 있는 만큼 확률을 정하고 ‘공개’를 눌러라. 틀렸을 때 받을 돈도 함께 보라.¦Set the probability to match how sure you are, then press Reveal. Keep an eye on what you get if you are wrong.»'; }
      var t = totals();
      $('gm-s1').textContent = t.n ? usd(t.pay) : '—';
      $('gm-s1b').textContent = t.n ? (KO ? '늘 25%였다면 ' + usd(t.n * BASE) : 'always 25% would give ' + usd(t.n * BASE)) : '«문제마다 최대 200달러¦up to $200 a question»';
      $('gm-s2').textContent = t.n ? unitDigits(t.avg) : '—'; $('gm-s2b').textContent = t.n ? '= ' + unitBits(t.avg) : '';
      $('gm-s3').textContent = t.n ? (isFinite(t.avg) ? Math.pow(10, t.avg).toFixed(2) : '∞') : '—';
      $('gm-s3b').textContent = '«4이면 아무것도 모르는 것¦4 means knowing nothing»';
    }
    wordsEl.addEventListener('click', function (e) { var b = e.target.closest('.game-word'); if (!b || st.shown) return; st.pick = +b.getAttribute('data-o'); render(); });
    $('gm-c').addEventListener('input', function () { if (st.shown) return; st.conf = +this.value; render(); });
    $('gm-go').addEventListener('click', function () {
      if (st.shown || st.pick < 0) return;
      var it = ITEMS[st.i]; st.truth = it.a >= 0 ? it.a : Math.floor(Math.random() * it.o.length);
      st.ps.push(pOf(st.truth)); st.res.push(st.pick === st.truth); st.shown = true; st.fb = feedback(); render();
    });
    $('gm-next').addEventListener('click', function () { if (!st.shown || st.i >= TOTAL - 1) return; st.i++; st.pick = -1; st.shown = false; st.truth = -1; st.fb = ''; render(); });
    $('gm-reset').addEventListener('click', function () { fresh(); render(); });
    fresh(); render();
  })();

  /* ============================================================
     12 · the temperature dial
     ============================================================ */
  (function () {
    var list = $('lm-list'); if (!list) return;
    var PRE = '«하늘이 잔뜩 흐려지더니, 이내 ¦The sky went dark, and soon the »', POST = '« 내리기 시작했다.¦ began to fall.»';
    var WORDS = «[['비가', 62], ['눈이', 20], ['소나기가', 9], ['우박이', 4], ['어둠이', 3], ['개구리가', 2]]¦[['rain', 62], ['snow', 20], ['hail', 8], ['sleet', 5], ['night', 3], ['frogs', 2]]»;
    var p = WORDS.map(function (w) { return w[1] / 100; }), st = { v: 0 }, draw = rng(20261127), h, i;
    h = '<div class="lm-row lm-head"><span>«단어¦word»</span><span>«속마음¦belief»</span><span></span><span>«발표¦announced»</span></div>';
    WORDS.forEach(function (w) { h += '<div class="lm-row"><span class="lm-word">' + w[0] + '</span><span class="lm-bel">' + w[1] + '%</span><span class="lm-track"><span class="lm-fill"></span><span class="lm-tick" style="left:' + w[1] + '%"></span></span><span class="lm-pct"></span></div>'; });
    list.innerHTML = h;
    var fills = list.querySelectorAll('.lm-fill'), pcts = list.querySelectorAll('.lm-pct');
    function temp() { return Math.pow(2, st.v / 10); }
    function announced() { var t = temp(), a = p.map(function (x) { return Math.pow(x, 1 / t); }), s = 0; a.forEach(function (x) { s += x; }); return a.map(function (x) { return x / s; }); }
    function ent(q) { var s = 0; for (var i = 0; i < p.length; i++) s -= p[i] * log10(q[i]); return s; }   // average surprise when p is true and q is announced
    function blank(w) { $('lm-sentence').innerHTML = PRE + '<span class="lm-blank">' + w + '</span>' + POST; }
    function update() {
      var t = temp(), q = announced(), H = ent(p), Hq = ent(q), cost = 100 * (Hq - H), same = Math.abs(t - 1) < 0.005;
      $('lm-tv').textContent = t.toFixed(2);
      for (i = 0; i < p.length; i++) { fills[i].style.width = (q[i] * 100).toFixed(2) + '%'; pcts[i].textContent = pct1(q[i]); }
      $('lm-s1').textContent = usd(200 - 100 * Hq);
      $('lm-s1b').textContent = same ? '«이 온도가 최고다¦this temperature is the best»' : (KO ? '온도 1에서는 ' + usd(200 - 100 * H) : 'at temperature 1: ' + usd(200 - 100 * H));
      $('lm-s2').textContent = usd(Math.max(0, cost));
      $('lm-s2b').textContent = '«단어 하나마다¦per word»' + (same ? '' : ', 100 × ' + digits(Math.max(0, Hq - H)) + '«자리¦ digits»');
      $('lm-s3').textContent = Math.pow(10, Hq).toFixed(2);
      $('lm-s3b').textContent = same ? '10^' + H.toFixed(3) : (KO ? '온도 1에서는 ' + Math.pow(10, H).toFixed(2) : 'at temperature 1: ' + Math.pow(10, H).toFixed(2));
      var v, top = WORDS[0][0], rare = WORDS[WORDS.length - 1][0];
      if (same) v = '«속마음 그대로 발표한다. 흰 금과 파란 막대의 끝이 정확히 겹치고, 평균 수당은 여기서 가장 크다.¦It announces exactly what it believes. Each blue bar ends on its white tick, and the average pay is at its highest.»';
      else if (t < 1) v = (KO
        ? '확신을 부풀렸다. ‘' + top + '’에 속마음은 ' + WORDS[0][1] + '%인데 발표는 ' + pct1(q[0]) + '. 그 값이 단어 하나에 평균 ' + usd(cost) + '다. 문장은 무난해지고 예보는 허세가 된다.'
        : 'Confidence inflated: it believes “' + top + '” at ' + WORDS[0][1] + '% and announces ' + pct1(q[0]) + '. On average that costs ' + usd(cost) + ' a word. The prose gets safer and the forecast turns into a boast.')
        + (Math.abs(t - 0.5) < 0.005 ? ' «6절의 허세가 꼭 이 온도였다.¦This is exactly Braggart’s temperature from Section 6.»' : '');
      else v = KO
        ? '고르게 폈다. ‘' + rare + '’에 속마음은 ' + WORDS[WORDS.length - 1][1] + '%인데 발표는 ' + pct1(q[q.length - 1]) + '. 그 값이 단어 하나에 평균 ' + usd(cost) + '다. 문장은 다채로워지고 예보는 소심해진다.'
        : 'Flattened: it believes “' + rare + '” at ' + WORDS[WORDS.length - 1][1] + '% and announces ' + pct1(q[q.length - 1]) + '. On average that costs ' + usd(cost) + ' a word. The prose gets livelier and the forecast turns timid.';
      $('lm-verdict').innerHTML = '<span class="v-tag">«읽는 법¦How to read it»</span>' + v;
    }
    function sample() {
      var q = announced(), out = '', last = 0, k, u, acc, j;
      for (k = 0; k < 12; k++) { u = draw(); acc = 0; for (j = 0; j < q.length - 1; j++) { acc += q[j]; if (u < acc) break; } last = j; out += '<span class="lm-chip' + (p[j] <= 0.04 ? ' rare' : '') + '">' + WORDS[j][0] + '</span>'; }
      $('lm-samples').innerHTML = out; blank(WORDS[last][0]);
      $('lm-sample-note').textContent = (KO ? '온도 ' + temp().toFixed(2) + '에서 뽑은 열두 단어' : 'twelve words drawn at temperature ' + temp().toFixed(2));
    }
    $('lm-t').addEventListener('input', function () { st.v = +this.value; update(); });
    $('lm-sample').addEventListener('click', sample);
    update(); sample();
  })();

  /* ============================================================
     page plumbing
     ============================================================ */
  function renderAll() { for (var i = 0; i < plots.length; i++) plots[i].render(); }
  renderAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderAll);
  if ('IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); ro.unobserve(e.target); } }); }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { ro.observe(el); });
  } else document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('visible'); });
  function math() {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(document.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false, strict: 'ignore' });
  }
  if (document.readyState === 'complete') math(); else window.addEventListener('DOMContentLoaded', math);
})();
