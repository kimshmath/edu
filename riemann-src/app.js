/* ============================================================
   INTERACTIVES
   ============================================================ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var MINUS = '−', TAU = Math.PI * 2;
  var log10 = Math.log10 || function (x) { return Math.log(x) / Math.LN10; };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function signed(n) { return n > 0 ? '+' + num(n) : n < 0 ? MINUS + num(-n) : '0'; }
  function fx(x, d) { var s = Math.abs(x).toFixed(d); return (x < 0 && Number(s) !== 0 ? MINUS : '') + s; }
  function sgnClass(v) { return v > 0 ? 'sgn-pos' : v < 0 ? 'sgn-neg' : 'sgn-zero'; }
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /* large counts, the Korean way: 303,963,552,392 -> "약 3,040억" */
  function koBig(n) {
    if (n < 1e7) return num(n);
    if (n < 1e8) return '약 ' + num(n / 1e4) + '만';
    var v = n / 1e8;
    return '약 ' + (v < 100 ? (Math.round(v * 10) / 10).toLocaleString('en-US') : num(v)) + '억';
  }
  function koTick(n) { return (n >= 1e4 && n % 1e4 === 0) ? num(n / 1e4) + '만' : num(n); }
  /* a length given in millimetres, in the unit that reads best */
  function physical(mm) {
    if (!(mm > 0)) return { v: '0', u: 'mm' };
    var u = mm >= 1 ? ['mm', 1] : mm >= 1e-3 ? ['µm', 1e3] : mm >= 1e-8 ? ['nm', 1e6] : ['pm', 1e9], x = mm * u[1];
    return { v: x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x >= 1 ? x.toFixed(2) : x.toPrecision(3), u: u[0] };
  }
  /* 6.57 × 10^-6 as HTML */
  function sci(x) {
    if (!x) return '0';
    if (x >= 0.001) return Number(x.toPrecision(3)).toString();
    var p = x.toExponential(2).split('e');
    return Number(p[0]) + ' × 10<sup>' + String(Number(p[1])).replace('-', MINUS) + '</sup>';
  }

  /* ---------- number theory: mu, M(N) = sum of mu, K(N) = sum of phi, up to a million ---------- */
  var NT = null;
  function tables() {
    if (NT) return NT;
    var N = 1000000, mu = new Int8Array(N + 1), phi = new Int32Array(N + 1), pr = new Int32Array(80000), np = 0, i, j, p, x;
    mu[1] = 1; phi[1] = 1;
    for (i = 2; i <= N; i++) {                                           // linear sieve
      if (!phi[i]) { pr[np++] = i; mu[i] = -1; phi[i] = i - 1; }
      for (j = 0; j < np; j++) {
        p = pr[j]; x = i * p; if (x > N) break;
        if (i % p === 0) { mu[x] = 0; phi[x] = phi[i] * p; break; }
        mu[x] = -mu[i]; phi[x] = phi[i] * (p - 1);
      }
    }
    var M = new Int32Array(N + 1), K = new Float64Array(N + 1);
    for (i = 1; i <= N; i++) { M[i] = M[i - 1] + mu[i]; K[i] = K[i - 1] + phi[i]; }
    NT = { N: N, mu: mu, M: M, K: K };
    return NT;
  }
  window.__rh = { tables: tables }; /*@test*/

  /* ---------- drawing ---------- */
  var C = { gold: '#bf943d', gold2: '#e2bd6a', blue: '#58a0e9', rose: '#e76f8a', violet: '#a086f2', neutral: '#8a8fa6', cream: '#ece8e0', text: '#b8b4ac', muted: '#7b8096', grid: 'rgba(255,255,255,0.06)', axis: 'rgba(255,255,255,0.16)', surface: '#060814' };
  var FONT = '"DM Sans","Noto Sans KR",sans-serif', MONO = '"JetBrains Mono","Noto Sans KR",monospace';
  var plots = [];
  function Plot(canvas, heightFn, draw) {
    var ctx = canvas.getContext('2d'), self = { W: 0, H: 0, dpr: 1, ctx: ctx, canvas: canvas, live: false };
    self.render = function () {
      if (!self.live) return;
      var w = canvas.clientWidth; if (!w) return;
      var h = Math.round(heightFn(w)), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      if (w !== self.W || h !== self.H || dpr !== self.dpr) { self.W = w; self.H = h; self.dpr = dpr; canvas.style.height = h + 'px'; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); draw(ctx, w, h);
    };
    canvas.style.height = Math.round(heightFn(canvas.clientWidth || 600)) + 'px';
    if ('ResizeObserver' in window) new ResizeObserver(function () { self.render(); }).observe(canvas.parentNode);
    else window.addEventListener('resize', self.render);
    // the tables behind a plot are only computed once the plot is about to scroll into view
    function go() { if (self.live) return; self.live = true; self.render(); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e, io) { if (e[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '900px 0px' }).observe(canvas); else go();
    self.wake = go;
    plots.push(self); return self;
  }
  function pointer(canvas, cb) {
    var down = false;
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    canvas.addEventListener('pointerdown', function (e) { if (e.button) return; down = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} cb(pos(e), 'down'); });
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
  /* "10" with a raised exponent, right-aligned at x */
  function pow10(ctx, e, x, y, color) {
    if (e === 0) { text(ctx, '1', x, y, { align: 'right', mono: true, size: 10.5, color: color }); return; }
    var es = String(e).replace('-', MINUS);
    ctx.font = '400 8px ' + MONO; var we = ctx.measureText(es).width;
    text(ctx, es, x, y - 4.5, { align: 'right', mono: true, size: 8, color: color });
    text(ctx, '10', x - we - 1, y, { align: 'right', mono: true, size: 10.5, color: color });
  }
  function dot(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r + 2, 0, TAU); ctx.fillStyle = C.surface; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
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
  function rng(seed) {                                                   // mulberry32, 32 random bits at a time
    var a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  }

  /* ============================================================
     01 · the plate
     Weights of 10 g sit on the rim at the reduced fractions a/q,
     q = 1, 2, 3, ...; the coral point is the centre of mass.
     All positions are in units of the radius.
     ============================================================ */
  var plateB = function () { return 0; };                                // plate mass / one weight
  (function () {
    var svg = $('plateSvg'); if (!svg) return;
    var CX = 320, CY = 194, RAD = 145, MAXQ = 24, R_MM = 150, W_G = 10;
    var weights = [], groups = [null], end = [0], sums = [{ x: 0, y: 0 }], q, a;
    for (q = 1; q <= MAXQ; q++) {
      var grp = [];
      for (a = 1; a <= q; a++) {
        if (gcd(a, q) !== 1) continue;
        var th = TAU * a / q, w = { a: a, q: q, x: Math.cos(th), y: Math.sin(th) };
        grp.push(w); weights.push(w);
        var pv = sums[sums.length - 1]; sums.push({ x: pv.x + w.x, y: pv.y + w.y });
      }
      groups.push(grp); end.push(weights.length);
      // a finished denominator: mirror pairs cancel vertically and the horizontal sum is an integer
      sums[weights.length] = { x: Math.round(sums[weights.length].x), y: 0 };
    }
    // the weights are taken to be far heavier than the plate, so the plate's own mass is left out:
    // the first weight throws G all the way to the rim, and every later one pulls it back in
    var st = { count: end[4] + 2, grams: 0, timer: 0, trail: true };
    plateB = function () { return st.grams / W_G; };
    function denom() { return weights[Math.max(0, st.count - 1)].q; }
    function centreAt(n) { var m = n + plateB(); return m ? { x: sums[n].x / m, y: sums[n].y / m } : { x: 0, y: 0 }; }
    function P(x, y, r) { r = r == null ? RAD : r; return [CX + r * x, CY - r * y]; }
    function f2(v) { return v.toFixed(2); }
    function pt(p) { return f2(p[0]) + ',' + f2(p[1]); }

    /* ---------- the still parts ---------- */
    var RING = 'M0,-9A9,9 0 1 1 0,9A9,9 0 1 1 0,-9ZM0,-2.6A2.6,2.6 0 1 0 0,2.6A2.6,2.6 0 1 0 0,-2.6Z';
    function washer(id, grad, edge) {
      return '<g id="' + id + '"><path d="' + RING + '" fill="#01020a" fill-rule="evenodd" transform="translate(.5 1.7)" opacity=".6"/>' +
        '<path d="' + RING + '" fill="url(#' + grad + ')" fill-rule="evenodd" stroke="' + edge + '" stroke-width=".7"/>' +
        '<circle r="7.7" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".55"/>' +
        '<path d="M-7.2 -2.6A7.7 7.7 0 0 1 -.4 -7.7" fill="none" stroke="#fff" stroke-opacity=".8" stroke-linecap="round" stroke-width=".9"/></g>';
    }
    function ticks() {
      var s = '', k;
      for (k = 0; k < 120; k++) {
        var t = TAU * k / 120, c = Math.cos(t), sn = Math.sin(t), major = k % 10 === 0, mid = k % 5 === 0, r2 = major ? 127.5 : mid ? 132 : 135;
        s += '<line x1="' + f2(CX + 139 * c) + '" y1="' + f2(CY - 139 * sn) + '" x2="' + f2(CX + r2 * c) + '" y2="' + f2(CY - r2 * sn) + '" stroke-opacity="' + (major ? 0.5 : mid ? 0.3 : 0.16) + '"/>';
      }
      return s;
    }
    svg.innerHTML =
      '<defs>' +
      '<radialGradient id="pl-halo" cx=".5" cy=".5" r=".5"><stop offset=".74" stop-color="#c9a84c" stop-opacity=".16"/><stop offset=".86" stop-color="#c9a84c" stop-opacity=".05"/><stop offset="1" stop-color="#c9a84c" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="pl-rim" x1="14%" y1="2%" x2="82%" y2="98%"><stop stop-color="#f3e7bd"/><stop offset=".2" stop-color="#b9ab82"/><stop offset=".46" stop-color="#5a5a6c"/><stop offset=".7" stop-color="#9c9072"/><stop offset="1" stop-color="#34364e"/></linearGradient>' +
      '<linearGradient id="pl-face" x1="14%" y1="6%" x2="84%" y2="96%"><stop stop-color="#232b55"/><stop offset=".42" stop-color="#171d41"/><stop offset="1" stop-color="#0c102b"/></linearGradient>' +
      '<radialGradient id="pl-sheen" cx=".32" cy=".2" r=".85"><stop stop-color="#aebcff" stop-opacity=".2"/><stop offset=".5" stop-color="#aebcff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></radialGradient>' +
      '<linearGradient id="pl-brass" x1="14%" y1="0%" x2="86%" y2="100%"><stop stop-color="#fff3c9"/><stop offset=".3" stop-color="#e6c170"/><stop offset=".64" stop-color="#b48d36"/><stop offset="1" stop-color="#6f551f"/></linearGradient>' +
      '<linearGradient id="pl-azure" x1="14%" y1="0%" x2="86%" y2="100%"><stop stop-color="#e3f1ff"/><stop offset=".3" stop-color="#93c6ff"/><stop offset=".66" stop-color="#4a92e4"/><stop offset="1" stop-color="#265a9f"/></linearGradient>' +
      '<pattern id="pl-brush" patternUnits="userSpaceOnUse" width="34" height="11" patternTransform="rotate(-24)"><path d="M0 1.4h23m3 0h8M3 7.6h31" fill="none" stroke="#fff" stroke-opacity=".05" stroke-width=".5"/><path d="M0 4.4h15m6 0h13" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".5"/></pattern>' +
      '<filter id="pl-blur" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="6"/></filter>' +
      '<filter id="pl-glow" x="-120%" y="-120%" width="340%" height="340%"><feGaussianBlur stdDeviation="3.2"/></filter>' +
      '<marker id="pl-tip" viewBox="0 0 6 6" refX="4.6" refY="3" markerWidth="4.8" markerHeight="4.8" orient="auto"><path d="M0 .6 5.5 3 0 5.4Z" fill="#8fc2ff"/></marker>' +
      washer('pl-w', 'pl-brass', '#463712') + washer('pl-wn', 'pl-azure', '#1c3f73') +
      '</defs>' +
      '<g pointer-events="none">' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="190" fill="url(#pl-halo)"/>' +
      '<circle cx="' + (CX + 1) + '" cy="' + (CY + 7) + '" r="147" fill="#000" opacity=".55" filter="url(#pl-blur)"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="148.2" fill="url(#pl-rim)"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="145.6" fill="url(#pl-face)" stroke="#05060f" stroke-width=".8"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="145" fill="url(#pl-brush)"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="145" fill="url(#pl-sheen)"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="141.6" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width=".8"/>' +
      '<g fill="none" stroke="#c8cdea" stroke-width=".7"><circle cx="' + CX + '" cy="' + CY + '" r="48.33" stroke-opacity=".12"/><circle cx="' + CX + '" cy="' + CY + '" r="96.67" stroke-opacity=".12"/>' +
      '<path d="M222 96 418 292M222 292 418 96" stroke-dasharray="2.2 4.4" stroke-opacity=".12"/></g>' +
      '<path d="M' + (CX - 139) + ' ' + CY + 'h278M' + CX + ' ' + (CY - 139) + 'v278" fill="none" stroke="#dfe3f5" stroke-width=".8" stroke-opacity=".3"/>' +
      '<g stroke="#e9e4d2" stroke-width=".9">' + ticks() + '</g>' +
      '</g>' +
      '<g data-l="guide" pointer-events="none"></g><g data-l="trail" pointer-events="none"></g>' +
      '<path data-l="disp" fill="none" stroke="#f08ba2" stroke-dasharray="2.6 2.6" stroke-width="1.2" stroke-opacity=".85" pointer-events="none"/>' +
      '<path d="M' + (CX - 6.5) + ' ' + CY + 'h13M' + CX + ' ' + (CY - 6.5) + 'v13" fill="none" stroke="#ece8e0" stroke-opacity=".75" stroke-linecap="round" stroke-width="1.4" pointer-events="none"/>' +
      '<g data-l="weights"></g><g data-l="labels" pointer-events="none"></g>' +
      '<g data-l="marker" pointer-events="none"><circle r="11" fill="#e76f8a" opacity=".5" filter="url(#pl-glow)"/><circle r="4.7" fill="#ee7d96" stroke="#fff" stroke-width="1.5"/><g data-l="callout"></g></g>';
    function L(name) { return svg.querySelector('[data-l="' + name + '"]'); }
    var gWeights = L('weights'), gLabels = L('labels'), gTrail = L('trail'), gGuide = L('guide'), pDisp = L('disp'), gMarker = L('marker'), gCall = L('callout');
    var loupe = $('loupe'), loupeSvg = $('loupe-svg');
    function fit() { var v = svg.clientWidth > 0 && svg.clientWidth < 520 ? '112 0 416 390' : '96 0 548 390'; if (svg.getAttribute('viewBox') !== v) svg.setAttribute('viewBox', v); }
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(svg);
    fit();

    /* ---------- the moving parts ---------- */
    var prevKey = '', prevCount = 0, prevCentre = null, motion = null;
    function drawWeights(n) {
      var last = n ? weights[n - 1] : null, key = n + '', s = '', i;
      if (key === prevKey) return;
      var sc = Math.min(1, Math.max(0.3, 3.75 / Math.sqrt(Math.max(1, n))));
      for (i = 0; i < n - 1; i++) {
        var w = weights[i];
        s += '<g transform="translate(' + pt(P(w.x, w.y)) + ') scale(' + sc.toFixed(3) + ')"><title>' + w.a + '/' + w.q + '</title><use href="#pl-w"/></g>';
      }
      if (last) {
        var s2 = Math.max(0.6, sc * 1.08);
        s += '<g transform="translate(' + pt(P(last.x, last.y)) + ') scale(' + s2.toFixed(3) + ')"><title>' + last.a + '/' + last.q + ' · 방금 붙인 추</title>' +
          '<circle r="13" fill="#58a0e9" opacity=".55" filter="url(#pl-glow)"/>';
        if (n === prevCount + 1 && !mqReduce.matches)
          s += '<circle r="11" stroke="#8fc2ff" stroke-width="1.5" fill="none" opacity="0"><animate attributeName="r" from="11" to="23" dur=".5s" begin="indefinite"/><animate attributeName="opacity" from=".8" to="0" dur=".5s" begin="indefinite"/></circle>';
        s += '<use href="#pl-wn"/></g>';
      }
      gWeights.innerHTML = s;
      var an = gWeights.querySelectorAll('animate');
      for (i = 0; i < an.length; i++) if (an[i].beginElement) { try { an[i].beginElement(); } catch (_) {} }
      prevKey = key; prevCount = n;
    }
    function drawLabels(n) {
      var last = n ? weights[n - 1] : null, chosen = [], seen = {}, i, s = '', boxes = [];
      function add(w, hot) { var k = w.a + '/' + w.q; if (seen[k]) return; seen[k] = 1; chosen.push({ w: w, k: k, hot: hot }); }
      if (last) add(last, true);
      [[1, 1], [1, 4], [1, 2], [3, 4]].forEach(function (f) { var t = TAU * f[0] / f[1]; add({ a: f[0], q: f[1], x: Math.cos(t), y: Math.sin(t) }, false); });
      if (n <= 15) for (i = 0; i < n; i++) add(weights[i], false);
      chosen.forEach(function (c) {
        var x = c.w.x, y = c.w.y, p = P(x, y, 167), anchor = Math.abs(x) < 0.19 ? 'middle' : x > 0 ? 'start' : 'end';
        var wd = c.k.length * 7.9, x0 = p[0] - (anchor === 'middle' ? wd / 2 : anchor === 'end' ? wd : 0), box = [x0 - 1, p[1] - 9, x0 + wd + 1, p[1] + 9];
        for (var j = 0; j < boxes.length; j++) { var b = boxes[j]; if (box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]) return; }
        boxes.push(box);
        s += '<line x1="' + f2(CX + x * 154) + '" y1="' + f2(CY - y * 154) + '" x2="' + f2(CX + x * 160) + '" y2="' + f2(CY - y * 160) + '" stroke="' + (c.hot ? '#8fc2ff' : '#b8b4ac') + '" stroke-opacity=".6"/>' +
          '<text x="' + f2(p[0]) + '" y="' + f2(p[1] + 4.8) + '" text-anchor="' + anchor + '" font-style="italic" font-size="15" fill="' + (c.hot ? '#a9d0ff' : '#d8d3c8') + '">' + c.k + '</text>';
      });
      gLabels.innerHTML = s;
    }
    function drawGuide(n) {
      var last = n ? weights[n - 1] : null;
      if (!last || n === end[last.q]) { gGuide.innerHTML = ''; return; }
      var turn = last.a / last.q, e = P(last.x, last.y), ae = P(last.x, last.y, 32);
      gGuide.innerHTML = '<path d="M' + CX + ',' + CY + 'L' + pt(e) + '" fill="none" stroke="#8fc2ff" stroke-opacity=".5" stroke-dasharray="3 3" stroke-width="1.1"/>' +
        '<path d="M' + (CX + 32) + ',' + CY + 'A32 32 0 ' + (turn > 0.5 ? 1 : 0) + ' 0 ' + pt(ae) + '" fill="none" stroke="#8fc2ff" stroke-opacity=".9" stroke-width="1.3" marker-end="url(#pl-tip)"/>';
    }
    function trailPoints(n) { var t = [], i; for (i = plateB() ? 0 : 1; i <= n; i++) t.push(centreAt(i)); return t; }
    function drawTrail(tr) {
      if (!st.trail || tr.length < 2) { gTrail.innerHTML = ''; return; }
      var s = '', i; for (i = 0; i < tr.length; i++) s += (i ? ' ' : '') + pt(P(tr[i].x, tr[i].y));
      gTrail.innerHTML = '<polyline points="' + s + '" fill="none" stroke="#f08ba2" stroke-opacity=".62" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.35"/>';
    }
    function drawLoupe(n, g, tr) {
      var act = Math.hypot(g.x, g.y) * RAD;
      if (!n || Math.hypot(g.x, g.y) >= 0.24) { loupe.hidden = true; return; }
      var zooms = [64, 32, 16, 8, 4, 2, 1.25], zoom = 8, i;
      if (act >= 1e-8) { zoom = 1.25; for (i = 0; i < zooms.length; i++) if (act * zooms[i] <= 40) { zoom = zooms[i]; break; } }
      var k = RAD * zoom, mx = g.x * k, my = -g.y * k, s = '';
      s += '<defs><clipPath id="lp-clip"><circle r="47"/></clipPath></defs>' +
        '<g fill="none" stroke="#c8cdea" stroke-opacity=".3" stroke-width=".7"><circle r="31" stroke-dasharray="2 3"/><path d="M-47 0h94M0 -47v94M-23 -2v4M23 -2v4M-2 -23h4M-2 23h4"/></g>';
      if (st.trail && tr.length > 1) {
        var pl = ''; for (i = Math.max(0, tr.length - 60); i < tr.length; i++) pl += f2(tr[i].x * k) + ',' + f2(-tr[i].y * k) + ' ';
        s += '<polyline clip-path="url(#lp-clip)" points="' + pl + '" fill="none" stroke="#f08ba2" stroke-opacity=".5" stroke-linejoin="round" stroke-width=".9"/>';
      }
      s += '<path d="M0 0L' + f2(mx) + ' ' + f2(my) + '" stroke="#f08ba2" stroke-width="1" stroke-dasharray="2 2"/>' +
        '<path d="M-5 0h10M0 -5v10" stroke="#ece8e0" stroke-opacity=".8" stroke-width="1.2"/>' +
        '<circle cx="' + f2(mx) + '" cy="' + f2(my) + '" r="3.8" fill="#ee7d96" stroke="#fff" stroke-width="1.2"/>';
      loupeSvg.innerHTML = s;
      $('loupe-zoom').textContent = '×' + zoom;
      $('loupe-xy').textContent = '(' + fx(g.x * R_MM, 2) + ', ' + fx(g.y * R_MM, 2) + ') mm';
      loupe.hidden = false;
    }
    function moveMarker(g, n, has) {
      var p = P(g.x, g.y), was = prevCentre;
      prevCentre = { x: p[0], y: p[1], n: n, has: has };
      if (motion) { motion.cancel(); motion = null; }
      gMarker.setAttribute('transform', 'translate(' + pt(p) + ')');
      gMarker.setAttribute('visibility', has ? 'visible' : 'hidden');
      pDisp.setAttribute('d', has ? 'M' + CX + ',' + CY + 'L' + pt(p) : '');
      var zero = Math.hypot(g.x, g.y) < 1e-9, side = g.x > 0.72 || (g.x < -0.045 && g.x > -0.72) ? -1 : 1, up = g.y > 0.72 ? 1 : -1;
      gCall.innerHTML = '<path d="M' + (5 * side) + ' ' + (5 * up) + 'l' + (8 * side) + ' ' + (8 * up) + 'h' + (6 * side) + '" fill="none" stroke="#f08ba2" stroke-width=".9"/>' +
        '<text x="' + (22 * side) + '" y="' + (13 * up + 4) + '" text-anchor="' + (side < 0 ? 'end' : 'start') + '" font-weight="600" font-size="15.5" font-style="italic" fill="#ffc0cd">' + (zero ? 'G = O' : 'G') + '</text>';
      if (!was || !was.has || !has || Math.abs(n - was.n) !== 1 || Math.hypot(was.x - p[0], was.y - p[1]) < 2 || mqReduce.matches || !gMarker.animate) return;
      motion = gMarker.animate([{ transform: 'translate(' + was.x + 'px,' + was.y + 'px)' }, { transform: 'translate(' + p[0] + 'px,' + p[1] + 'px)' }], { duration: 170, easing: 'ease-out' });
    }

    /* ---------- words ---------- */
    function tip(n, qq) {
      var w = weights[n - 1], next = weights[n], t, m;
      if (!n) { t = '첫 추는 오른쪽 끝, 1/1의 자리에'; m = '‘자동 재생’이나 ‘추 하나 붙이기’를 눌러 시작하세요.'; }
      else if (n === end[qq]) {
        if (sums[n].x === 0) { t = 'G가 정확히 중심에 왔습니다'; m = '좌우의 줄다리기가 비겼습니다.'; }
        else { t = '분모 ' + qq + '까지 다 붙였습니다'; m = 'G는 가로선 위, 중심의 ' + (sums[n].x < 0 ? '왼쪽' : '오른쪽') + '에 있습니다.'; }
        m += next ? ' 다음은 ' + next.a + '/' + next.q + '입니다.' : ' 준비한 추 180개를 모두 붙였습니다.';
      } else {
        t = '한 바퀴의 ' + w.a + '/' + w.q + ' 자리';
        m = (qq - w.a > w.a) ? '짝인 ' + (qq - w.a) + '/' + qq + '까지 붙이면 위아래가 상쇄됩니다.' : '이 분모를 다 채우면 G는 가로선으로 돌아옵니다.';
      }
      $('pl-tip-title').textContent = t; $('pl-tip-text').textContent = m;
    }
    var PLAY = 'M7.5 5.2 18.5 12 7.5 18.8z', PAUSE = 'M8 5.5v13M16 5.5v13';
    function drawPlay() {
      var on = !!st.timer;
      $('pl-auto').setAttribute('aria-pressed', String(on)); $('pl-auto').classList.toggle('on', on);
      $('pl-auto-icon').setAttribute('d', on ? PAUSE : PLAY);
      $('pl-auto-text').textContent = on ? '일시 정지' : st.count === weights.length ? '처음부터 재생' : '자동 재생';
    }
    function draw() {
      var n = st.count, qq = denom(), g = centreAt(n), has = n > 0 || st.grams > 0, tr = trailPoints(n);
      drawWeights(n); drawLabels(n); drawGuide(n); drawTrail(tr); drawLoupe(n, g, tr); moveMarker(g, n, has);
      var dist = Math.hypot(g.x, g.y);
      svg.setAttribute('aria-label', '원판 위에 추 ' + n + '개. ' + (has ? (dist < 1e-9 ? '무게중심은 원판의 중심에 있습니다.' : '무게중심은 중심에서 ' + (dist * R_MM).toFixed(2) + ' 밀리미터 떨어져 있습니다.') : '현재 질량은 0입니다.'));
      $('pl-s-count').textContent = num(n);
      $('pl-s-dist').textContent = has ? (dist * R_MM).toFixed(2) : '—';
      $('pl-den').value = qq; $('pl-den-out').textContent = qq;
      $('pl-reset').disabled = n === 0; $('pl-add').disabled = n === weights.length;
      tip(n, qq); drawPlay();
    }
    function stop() { if (st.timer) clearTimeout(st.timer); st.timer = 0; drawPlay(); }
    function setCount(n, playing) {
      if (!playing) stop();
      st.count = clamp(n, 0, weights.length);
      draw();
    }
    function pace() { var n = st.count, d = n < 12 ? 820 : n < 46 ? 500 : n < 100 ? 260 : 170; if (n === end[denom()] && n > 1) d += 650; return d; }
    function step() {
      st.timer = 0;
      if (st.count >= weights.length) { drawPlay(); return; }
      st.count++;
      if (st.count < weights.length) st.timer = setTimeout(step, pace());
      draw();
    }
    function play() {
      if (st.timer) { stop(); return; }
      if (st.count === weights.length) { st.count = 0; draw(); st.timer = setTimeout(step, 500); drawPlay(); return; }
      step();
    }
    $('pl-add').addEventListener('click', function () { setCount(st.count + 1); });
    $('pl-auto').addEventListener('click', play);
    $('pl-reset').addEventListener('click', function () { setCount(0); });
    $('pl-den').addEventListener('input', function () { setCount(end[+this.value]); });
    /* keys work anywhere inside the box: arrows add and remove a weight, the space bar plays and pauses */
    var box = $('ibox-plate');
    box.addEventListener('keydown', function (e) {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); setCount(st.count + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setCount(st.count - 1); }
      else if ((e.key === ' ' || e.code === 'Space') && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); if (!e.repeat) play(); }
    });
    svg.addEventListener('pointerdown', function () { try { svg.focus({ preventScroll: true }); } catch (_) {} });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });

    /* full screen: the box becomes an instrument that fills the display */
    var fs = $('pl-full');
    if (document.fullscreenEnabled && box.requestFullscreen) {
      fs.hidden = false;
      fs.addEventListener('click', function () {
        var p = document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen();
        if (p && p.catch) p.catch(function () { fs.hidden = true; });
      });
      document.addEventListener('fullscreenchange', function () {
        var on = document.fullscreenElement === box;
        fs.querySelector('span').textContent = on ? '돌아가기' : '크게 보기';
        fs.querySelector('path').setAttribute('d', on ? 'M9 4.5V9H4.5m15 0H15V4.5m0 15V15h4.5m-15 0H9v4.5' : 'M4.5 9V4.5H9m6 0h4.5V9m0 6v4.5H15m-6 0H4.5V15');
        fit();
        if (on) { try { svg.focus({ preventScroll: true }); } catch (_) {} }
      });
    }
    draw();
    window.__rh.plate = { set: setCount, state: st, sums: sums, end: end, centreAt: centreAt }; /*@test*/
  })();

  /* ============================================================
     02 · what one denominator contributes
     ============================================================ */
  (function () {
    var strip = $('mu-strip'), svg = $('mu-svg'); if (!strip || !svg) return;
    var QMAX = 30, cur = 5, toks = [], q;
    function factor(n) { var f = [], p = 2; while (p * p <= n) { if (n % p === 0) { var e = 0; while (n % p === 0) { n /= p; e++; } f.push([p, e]); } p++; } if (n > 1) f.push([n, 1]); return f; }
    function muOf(f) { for (var i = 0; i < f.length; i++) if (f[i][1] > 1) return 0; return f.length % 2 ? -1 : 1; }
    for (q = 1; q <= QMAX; q++) (function (q) {
      var m = muOf(factor(q)), b = document.createElement('button');
      b.type = 'button'; b.className = 'mu-tok ' + (m > 0 ? 'pos' : m < 0 ? 'neg' : 'zero');
      b.innerHTML = '<span class="q">' + q + '</span><span class="s">' + (m > 0 ? '+1' : m < 0 ? MINUS + '1' : '0') + '</span>';
      b.setAttribute('aria-label', '분모 ' + q + ', 합 ' + (m > 0 ? '+1' : m < 0 ? '−1' : '0'));
      b.addEventListener('click', function () { cur = q; draw(); });
      strip.appendChild(b); toks[q] = b;
    })(q);
    strip.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); cur = clamp(cur + d, 1, QMAX); draw(); toks[cur].focus();
    });
    function draw() {
      var Cn = 170, R = 118, pts = [], right = 0, left = 0, a, i, s = '';
      for (a = 1; a <= cur; a++) if (gcd(a, cur) === 1) {
        var t = TAU * a / cur, x = Math.cos(t), y = Math.sin(t);
        if (Math.abs(x) < 1e-12) x = 0; if (Math.abs(y) < 1e-12) y = 0;
        pts.push({ a: a, x: x, y: y }); if (x > 0) right += x; else left -= x;
      }
      var f = factor(cur), m = muOf(f), total = right - left;
      if (Math.abs(total - m) > 1e-9) m = Math.round(total);                // never happens: the sum is the Moebius function
      var col = function (x) { return x > 0 ? '#e2bd6a' : x < 0 ? '#6cb1ff' : '#8a8fa6'; };
      s += '<defs><marker id="mu-ar-p" viewBox="0 0 8 8" refX="6.6" refY="4" markerWidth="5.2" markerHeight="5.2" orient="auto"><path d="M0 .7 7.4 4 0 7.3Z" fill="#e2bd6a"/></marker>' +
        '<marker id="mu-ar-n" viewBox="0 0 8 8" refX="6.6" refY="4" markerWidth="5.2" markerHeight="5.2" orient="auto"><path d="M0 .7 7.4 4 0 7.3Z" fill="#6cb1ff"/></marker></defs>';
      s += '<path d="M' + Cn + ' ' + (Cn - R) + 'A' + R + ' ' + R + ' 0 0 1 ' + Cn + ' ' + (Cn + R) + 'Z" fill="#bf943d" fill-opacity=".05"/>' +
        '<path d="M' + Cn + ' ' + (Cn - R) + 'A' + R + ' ' + R + ' 0 0 0 ' + Cn + ' ' + (Cn + R) + 'Z" fill="#58a0e9" fill-opacity=".05"/>' +
        '<circle cx="' + Cn + '" cy="' + Cn + '" r="' + R + '" fill="none" stroke="#ece8e0" stroke-opacity=".34" stroke-width="1.1"/>' +
        '<path d="M' + (Cn - R - 16) + ' ' + Cn + 'h' + (2 * R + 32) + '" stroke="#ece8e0" stroke-opacity=".3" stroke-width=".9"/>' +
        '<path d="M' + Cn + ' ' + (Cn - R - 10) + 'v' + (2 * R + 20) + '" stroke="#ece8e0" stroke-opacity=".12" stroke-width=".9"/>';
      for (i = 0; i < pts.length; i++) if (pts[i].y > 0)                    // mirror pairs
        s += '<path d="M' + (Cn + R * pts[i].x).toFixed(2) + ' ' + (Cn - R * pts[i].y).toFixed(2) + 'V' + (Cn + R * pts[i].y).toFixed(2) + '" stroke="' + col(pts[i].x) + '" stroke-opacity=".4" stroke-width="1" stroke-dasharray="2.5 3.5"/>';
      for (i = 0; i < pts.length; i++) if (pts[i].y >= 0)                   // where a pair pulls: its foot on the axis
        s += '<path d="M' + (Cn + R * pts[i].x).toFixed(2) + ' ' + (Cn - 4) + 'v8" stroke="' + col(pts[i].x) + '" stroke-opacity=".85" stroke-width="1.4"/>';
      if (m !== 0) s += '<path d="M' + Cn + ' ' + Cn + 'H' + (Cn + m * (R - 9)) + '" stroke="' + (m > 0 ? '#e2bd6a' : '#6cb1ff') + '" stroke-width="3.6" stroke-linecap="round" marker-end="url(#mu-ar-' + (m > 0 ? 'p' : 'n') + ')"/>';
      var rw = clamp(7.4 - pts.length * 0.16, 3.6, 6.6);
      for (i = 0; i < pts.length; i++)
        s += '<circle cx="' + (Cn + R * pts[i].x).toFixed(2) + '" cy="' + (Cn - R * pts[i].y).toFixed(2) + '" r="' + rw.toFixed(1) + '" fill="' + col(pts[i].x) + '" stroke="#060814" stroke-width="1.6"><title>' + pts[i].a + '/' + cur + '</title></circle>';
      if (pts.length <= 8) for (i = 0; i < pts.length; i++) {
        var lx = Cn + (R + 17) * pts[i].x, ly = Cn - (R + 17) * pts[i].y, anc = Math.abs(pts[i].x) < 0.2 ? 'middle' : pts[i].x > 0 ? 'start' : 'end';
        s += '<text x="' + lx.toFixed(1) + '" y="' + (ly + 4.5).toFixed(1) + '" text-anchor="' + anc + '" font-style="italic" font-size="13.5" fill="#d8d3c8">' + pts[i].a + '/' + cur + '</text>';
      }
      if (m === 0) s += '<circle cx="' + Cn + '" cy="' + Cn + '" r="6.5" fill="#060814" stroke="#8a8fa6" stroke-width="2"/>';
      else s += '<circle cx="' + Cn + '" cy="' + Cn + '" r="3" fill="#ece8e0"/>';
      var ty = Cn - 14, tx = Cn + (m === 0 ? 0 : m * R * 0.46);
      s += '<text x="' + tx + '" y="' + ty + '" text-anchor="middle" font-size="15" font-weight="600" fill="' + (m > 0 ? '#f0cf85' : m < 0 ? '#9ccaff' : '#b3b7cc') + '" stroke="#060814" stroke-width="4" paint-order="stroke" stroke-linejoin="round">합 = ' + (m > 0 ? '+1' : m < 0 ? MINUS + '1' : '0') + '</text>';
      svg.innerHTML = s;
      svg.setAttribute('aria-label', '분모가 ' + cur + '인 추 ' + pts.length + '개. 가로 좌표의 합은 ' + (m > 0 ? '+1' : m < 0 ? '−1' : '0') + '입니다.');

      for (i = 1; i <= QMAX; i++) { toks[i].classList.toggle('on', i === cur); toks[i].setAttribute('aria-pressed', String(i === cur)); toks[i].tabIndex = i === cur ? 0 : -1; }
      var fs = f.map(function (pe) { return pe[0] + (pe[1] > 1 ? '<sup>' + pe[1] + '</sup>' : ''); }).join(' × ');
      $('mu-factor').innerHTML = cur === 1 ? '1' : (f.length === 1 && f[0][1] === 1 ? cur + ' <span style="font-size:.62em;font-weight:500;color:var(--text)">소수</span>' : cur + ' = ' + fs);
      var rule, sq = null;
      for (i = 0; i < f.length; i++) if (f[i][1] > 1) { sq = f[i][0]; break; }
      if (cur === 1) rule = '소인수가 없습니다. 0개는 짝수이므로 <b>오른쪽(+1)</b>';
      else if (sq) rule = sq + '<sup>2</sup> = ' + sq * sq + '로 나누어떨어집니다. 그래서 <b>제자리(0)</b>';
      else if (f.length === 1) rule = '소수 하나, 곧 홀수 개입니다. 그래서 <b>왼쪽(' + MINUS + '1)</b>';
      else rule = '서로 다른 소수 ' + f.length + '개의 곱입니다. ' + f.length + '은(는) ' + (f.length % 2 ? '홀수' : '짝수') + '이므로 <b>' + (f.length % 2 ? '왼쪽(' + MINUS + '1)' : '오른쪽(+1)') + '</b>';
      $('mu-rule').innerHTML = particles(rule);
      var top = Math.max(1, right, left);
      $('mu-tug-l').style.width = (left / top * 48).toFixed(2) + '%';
      $('mu-tug-r').style.width = (right / top * 48).toFixed(2) + '%';
      $('mu-left').textContent = left.toFixed(3); $('mu-right').textContent = right.toFixed(3);
      $('mu-calc').textContent = right.toFixed(3) + ' ' + MINUS + ' ' + left.toFixed(3) + ' =';
      var val = $('mu-val'); val.textContent = m > 0 ? '+1' : m < 0 ? MINUS + '1' : '0'; val.className = 'val ' + sgnClass(m);
      var v;
      if (cur === 1) v = '추가 오른쪽 끝에 하나뿐입니다. <b>오른쪽으로 한 칸.</b>';
      else if (cur === 2) v = '추가 왼쪽 끝에 하나뿐입니다. <b>왼쪽으로 한 칸.</b>';
      else if (cur === 4) v = '추가 맨 위와 맨 아래에 있어 좌우로는 당기지 않습니다. <b>제자리.</b>';
      else if (m < 0) v = '추 ' + pts.length + '개 가운데 왼쪽이 정확히 1만큼 더 당깁니다. <b>왼쪽으로 한 칸.</b>';
      else if (m > 0) v = '추 ' + pts.length + '개 가운데 오른쪽이 정확히 1만큼 더 당깁니다. <b>오른쪽으로 한 칸.</b>';
      else v = '추 ' + pts.length + '개가 좌우로 정확히 똑같이 당깁니다. <b>제자리.</b>';
      $('mu-verdict').innerHTML = particles(v);
    }
    draw();
    window.__rh.mu = { set: function (v) { cur = v; draw(); } }; /*@test*/
  })();

  /* "12을(를)" -> "12를": pick the particle from how the number is read aloud */
  function particles(s) {
    var NOFINAL = { 2: 1, 4: 1, 5: 1, 9: 1 };                              // 이, 사, 오, 구 end in a vowel; 영 일 삼 육 칠 팔 do not
    return s.replace(/(\d)(을\(를\)|은\(는\)|이\(가\))/g, function (_, d, p) {
      var open = !!NOFINAL[d];
      return d + (p.charAt(0) === '을' ? (open ? '를' : '을') : p.charAt(0) === '은' ? (open ? '는' : '은') : (open ? '가' : '이'));
    });
  }

  /* ============================================================
     03 · how fast the centre of mass comes home
     Both axes logarithmic: one step right is ten times the denominators,
     one step down is a tenth of the distance. The distance is shown in real
     units for a plate of radius 150 mm. Two reference slopes through
     (N = 1, d = R): the prime number theorem (-1) and the Riemann hypothesis (-3/2).
     ============================================================ */
  (function () {
    var cv = $('rt-plot'); if (!cv) return;
    var NMAX = 1000000, LOGN = 6, R_MM = 150, LR = log10(R_MM), TOP = 2.5, BOT = -10;
    var st = { n: 1000, raf: 0, playing: false }, agg = null, tipEl = $('rt-tip');
    var PAD = { l: 60, r: 16, t: 30, b: 66 };
    var RUNGS = [[24, '원판 실험에서 본 값'], [100, '머리카락 굵기쯤'], [1000, '세균 한 마리쯤'], [10000, '바이러스 하나쯤'], [100000, 'DNA 가닥의 굵기쯤'], [1000000, '수소 원자의 지름쯤']];
    var PLAY = 'M7.5 5.2 18.5 12 7.5 18.8z', PAUSE = 'M8 5.5v13M16 5.5v13';
    function geom(w, h) { return { x0: PAD.l, x1: w - PAD.r, y0: PAD.t, y1: h - PAD.b, z: h - PAD.b + 19 }; }
    function dist(n) { var T = tables(); return Math.abs(T.M[n]) / (T.K[n] + plateB()); }
    /* 10^e millimetres, in the unit that reads best */
    function unitLabel(e) {
      var u = e >= 0 ? ['mm', 0] : e >= -3 ? ['µm', 3] : e >= -6 ? ['nm', 6] : ['pm', 9], k = e + u[1];
      return (k >= 0 ? String(Math.pow(10, k)) : (Math.pow(10, k)).toFixed(-k)) + ' ' + u[0];
    }
    /* per pixel column of the logarithmic N axis: lowest and highest log10 of the distance, and whether an exact zero occurs */
    function prepare(cols) {
      var T = tables(), b = plateB(), key = cols + ':' + b;
      if (agg && agg.key === key) return agg;
      var lo = new Float64Array(cols), hi = new Float64Array(cols), cnt = new Int32Array(cols), zero = new Uint8Array(cols), c, n = 1, m, v, last;
      for (c = 0; c < cols; c++) {
        last = c === cols - 1 ? NMAX : Math.min(NMAX, Math.ceil(Math.pow(10, (c + 0.5) * LOGN / (cols - 1))) - 1);
        var mn = Infinity, mx = -Infinity;
        for (; n <= last; n++) {
          cnt[c]++; m = T.M[n]; if (m < 0) m = -m;
          if (!m) { zero[c] = 1; continue; }
          v = m / (T.K[n] + b); if (v < mn) mn = v; if (v > mx) mx = v;
        }
        lo[c] = mn === Infinity ? Infinity : log10(mn) + LR; hi[c] = mx === -Infinity ? -Infinity : log10(mx) + LR;
      }
      agg = { key: key, lo: lo, hi: hi, cnt: cnt, zero: zero }; return agg;
    }
    var plot = Plot(cv, function (w) { return clamp(w * 0.62, 320, 470); }, function (ctx, w, h) {
      var g = geom(w, h), cols = Math.round(g.x1 - g.x0) + 1, A = prepare(cols), c, x, e;
      function X(n) { return g.x0 + (g.x1 - g.x0) * log10(n) / LOGN; }
      function Y(l) { return g.y0 + (g.y1 - g.y0) * (TOP - l) / (TOP - BOT); }
      function line(x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.lineWidth = 1;
      for (e = Math.floor(TOP); e >= BOT; e--) {
        ctx.strokeStyle = e % 2 ? 'rgba(255,255,255,.03)' : C.grid; line(g.x0, Math.round(Y(e)) + 0.5, g.x1, Math.round(Y(e)) + 0.5);
        if (e % 2 === 0) text(ctx, unitLabel(e), g.x0 - 7, Y(e) + 3.5, { align: 'right', mono: true, size: 10, color: C.muted });
      }
      var names = ['1', '10', '100', '1천', '1만', '10만', '100만'];
      for (e = 0; e <= LOGN; e++) {
        x = X(Math.pow(10, e));
        ctx.strokeStyle = e ? C.grid : C.axis; line(Math.round(x) + 0.5, g.y0, Math.round(x) + 0.5, g.y1);
        if (w >= 430 || e % 2 === 0) text(ctx, names[e], x, g.z + 22, { align: e === LOGN ? 'right' : e === 0 ? 'left' : 'center', size: 10.5, color: C.muted });
      }
      text(ctx, '중심에서 G까지 (지름 30 cm 원판)', g.x0, 16, { size: 11, color: C.text });
      text(ctx, '분모 N →', g.x1, h - 5, { align: 'right', size: 11, color: C.text });
      // the row where G sits exactly at the centre
      ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(g.x0, g.z - 6, g.x1 - g.x0, 12);
      text(ctx, '정중앙', g.x0 - 7, g.z + 3.5, { align: 'right', size: 10, color: C.muted });
      ctx.save(); ctx.beginPath(); ctx.rect(g.x0, g.y0 - 2, g.x1 - g.x0, g.y1 - g.y0 + 4); ctx.clip();
      // the two speeds, through (N = 1, distance = radius)
      ctx.strokeStyle = C.rose; ctx.lineWidth = 1.8; ctx.setLineDash([7, 5]); line(g.x0, Y(LR), g.x1, Y(LR - LOGN)); ctx.setLineDash([]);
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4; line(g.x0, Y(LR), g.x1, Y(LR - 1.5 * LOGN));
      // the computed distances: every value as a faint band, the largest in each column as a solid line
      var pen = false, prev = 0, top = [], zeros = [];
      ctx.strokeStyle = C.gold2; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.34; ctx.beginPath();
      for (c = 0; c < cols; c++) {
        if (!A.cnt[c]) continue;
        x = g.x0 + c;
        if (A.zero[c]) zeros.push(x);
        if (A.hi[c] === -Infinity) { pen = false; top.push(null); continue; }
        var a = A.hi[c], b2 = A.lo[c];
        top.push([x, Y(a)]);
        if (Math.abs(prev - b2) < Math.abs(prev - a)) { var t = a; a = b2; b2 = t; }
        if (pen) ctx.lineTo(x, Y(a)); else ctx.moveTo(x, Y(a));
        ctx.lineTo(x, Y(b2)); pen = true; prev = b2;
      }
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.lineWidth = 1.7; ctx.beginPath(); pen = false;
      top.forEach(function (q) { if (!q) { pen = false; return; } if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true; });
      ctx.stroke();
      ctx.restore();
      zeros.forEach(function (zx) { ctx.beginPath(); ctx.arc(zx, g.z, 1.7, 0, TAU); ctx.fillStyle = C.gold2; ctx.fill(); });
      // names on the two lines, written along them
      function label(s, slope, at, color, above) {
        var x1 = X(Math.pow(10, at)), y1 = Y(LR - slope * at), ang = Math.atan2(Y(LR - slope * (at + 1)) - y1, X(Math.pow(10, at + 1)) - x1);
        ctx.save(); ctx.translate(x1, y1); ctx.rotate(ang);
        text(ctx, s, 0, above ? -8 : 17, { align: 'center', size: 12, w: 500, color: color, halo: true });
        ctx.restore();
      }
      if (w < 520) label('소수정리 · 1896', 1, 4.75, '#f08ba2', true); else label('소수정리의 속도 · 1896년 증명', 1, 3.9, '#f08ba2', true);
      if (w < 520) label('리만 가설', 1.5, 4.55, '#8fc2ff', true); else label('리만 가설의 속도', 1.5, 4.15, '#8fc2ff', true);
      // the chosen N
      var n = st.n, xs = X(n), val = dist(n);
      ctx.strokeStyle = 'rgba(236,232,224,.5)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; line(xs, g.y0, xs, g.z + 6); ctx.setLineDash([]);
      var lab = 'N = ' + num(n); ctx.font = '500 11px ' + FONT; var pw = ctx.measureText(lab).width + 16, px = clamp(xs - pw / 2, g.x0, g.x1 - pw);
      ctx.fillStyle = '#2a3157'; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(px, g.y0 - 10, pw, 19, 5); else ctx.rect(px, g.y0 - 10, pw, 19);
      ctx.fill();
      text(ctx, lab, px + pw / 2, g.y0 + 3.5, { align: 'center', size: 11, w: 500, color: C.cream });
      dot(ctx, xs, val ? Y(log10(val) + LR) : g.z, 4.5, C.gold2);
      update();
    });
    function update() {
      var T = tables(), n = st.n, val = dist(n), K = T.K[n], m = T.M[n], ph = physical(val * R_MM);
      $('rt-n-out').textContent = num(n);
      $('rt-s-k').innerHTML = (K < 1e7 ? num(K) : koBig(K)) + '<small>개</small>';
      $('rt-s-k-sub').textContent = '분모 ' + num(n) + '까지';
      var sm = $('rt-s-m'); sm.textContent = signed(m); sm.className = 'stat-value ' + sgnClass(m);
      $('rt-s-mm').innerHTML = val ? ph.v + '<small>' + ph.u + '</small>' : '0<small>정중앙</small>';
      var rungs = $('rt-ladder').children, i;
      for (i = 0; i < rungs.length; i++) {
        var rn = RUNGS[i][0], p = physical(dist(rn) * R_MM);
        rungs[i].classList.toggle('on', rn === n); rungs[i].setAttribute('aria-pressed', String(rn === n));
        rungs[i].querySelector('.r-n').textContent = '분모 ' + koTick(rn) + '까지 · 추 ' + (T.K[rn] < 1e7 ? num(T.K[rn]) : koBig(T.K[rn])) + '개';
        rungs[i].querySelector('.r-d').textContent = p.v + ' ' + p.u;
      }
      cv.setAttribute('aria-valuenow', String(n));
      cv.setAttribute('aria-valuetext', '분모 ' + num(n) + ', 중심에서 G까지 ' + (val ? ph.v + ' ' + ph.u : '0'));
    }
    function setN(n, fromSlider) {
      st.n = clamp(Math.round(n), 1, NMAX);
      if (!fromSlider) $('rt-n').value = Math.round(100 * log10(st.n));
      plot.render();
    }
    function drawPlay() {
      $('rt-play').setAttribute('aria-pressed', String(st.playing)); $('rt-play').classList.toggle('on', st.playing);
      $('rt-play-icon').setAttribute('d', st.playing ? PAUSE : PLAY);
      $('rt-play-text').textContent = st.playing ? '멈춤' : st.n === NMAX ? '처음부터 재생' : '재생';
    }
    function stop() { cancelAnimationFrame(st.raf); st.playing = false; drawPlay(); }
    /* sweep N from where it is to a million, evenly on the logarithmic axis */
    function play() {
      if (st.playing) { stop(); return; }
      plot.wake();
      var from = st.n === NMAX ? 0 : log10(st.n), t0 = 0, dur = 7000 * (LOGN - from) / LOGN + 300;
      if (mqReduce.matches) { setN(NMAX); drawPlay(); return; }
      st.playing = true; drawPlay();
      st.raf = requestAnimationFrame(function step(now) {
        if (!t0) t0 = now;
        var p = clamp((now - t0) / dur, 0, 1);
        setN(Math.pow(10, from + (LOGN - from) * p));
        if (p < 1) st.raf = requestAnimationFrame(step); else stop();
      });
    }
    RUNGS.forEach(function (r) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rung';
      b.innerHTML = '<span class="r-n"></span><span class="r-d"></span><span class="r-c">' + r[1] + '</span>';
      b.addEventListener('click', function () { stop(); plot.wake(); setN(r[0]); drawPlay(); });
      $('rt-ladder').appendChild(b);
    });
    function pick(p) { var g = geom(plot.W, plot.H); return clamp(Math.round(Math.pow(10, clamp((p.x - g.x0) / (g.x1 - g.x0), 0, 1) * LOGN)), 1, NMAX); }
    pointer(cv, function (p, kind) {
      if (!p || kind === 'leave') { hideTip(tipEl); return; }
      var n = pick(p), T = tables();
      if (kind === 'down' || kind === 'drag') { stop(); setN(n); drawPlay(); hideTip(tipEl); return; }
      if (kind === 'up') return;
      var g = geom(plot.W, plot.H), val = dist(n), ph = physical(val * R_MM);
      showTip(tipEl, cv.parentNode, g.x0 + (g.x1 - g.x0) * log10(n) / LOGN, p.y,
        '<div class="tip-h">분모 ' + num(n) + '까지</div><div class="row"><span>추</span><span>' + num(T.K[n]) + '개</span></div><div class="row"><span>줄다리기 점수</span><span>' + signed(T.M[n]) + '</span></div><div class="row"><span>중심에서 G까지</span><span>' + (val ? ph.v + ' ' + ph.u : '0') + '</span></div>');
    });
    cv.addEventListener('keydown', function (e) {
      var n = st.n, to = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to = n + Math.max(1, Math.floor(n / 40));
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to = n - Math.max(1, Math.floor((n - 1) / 40));
      else if (e.key === 'PageUp') to = n * 2; else if (e.key === 'PageDown') to = n / 2;
      else if (e.key === 'Home') to = 1; else if (e.key === 'End') to = NMAX;
      if (to == null) return;
      e.preventDefault(); stop(); setN(to); drawPlay();
    });
    $('rt-n').addEventListener('input', function () { stop(); setN(Math.pow(10, +this.value / 100), true); drawPlay(); });
    $('rt-play').addEventListener('click', play);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    window.__rh.rate = { st: st, setN: function (n) { plot.wake(); setN(n); }, dist: dist }; /*@test*/
  })();

  /* ============================================================
     page plumbing
     ============================================================ */
  function renderAll() { for (var i = 0; i < plots.length; i++) plots[i].render(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderAll);
  if ('IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); ro.unobserve(e.target); } }); }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { ro.observe(el); });
  } else document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('visible'); });

  /* on edu.kimsh.kr the page joins the site: shared brand sheet, visit counter, comments */
  if (/(^|\.)kimsh\.kr$/.test(location.hostname)) {
    var link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'brand.css'; document.head.appendChild(link);
    var ga = document.createElement('script'); ga.async = true; ga.src = 'https://www.googletagmanager.com/gtag/js?id=G-RQVK6SF2E6'; document.head.appendChild(ga);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', 'G-RQVK6SF2E6');
    var gi = document.createElement('script'), attrs = { 'data-repo': 'kimshmath/edu', 'data-repo-id': 'R_kgDORrE8sw', 'data-category': 'Comments', 'data-category-id': 'DIC_kwDORrE8s84C45oL', 'data-mapping': 'pathname', 'data-strict': '0', 'data-reactions-enabled': '1', 'data-emit-metadata': '0', 'data-input-position': 'top', 'data-theme': 'dark', 'data-lang': 'ko' };
    gi.src = 'https://giscus.app/client.js'; gi.crossOrigin = 'anonymous'; gi.async = true;
    for (var k in attrs) gi.setAttribute(k, attrs[k]);
    $('giscus-wrap').appendChild(gi);
  }
})();
