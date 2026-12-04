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
  var plateB = function () { return 10; };                               // plate mass / one weight
  var onMass = [];                                                       // listeners: the plate mass changed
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
    var st = { count: end[4] + 2, grams: 100, timer: 0, trail: true };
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
      if (!n) {
        t = '첫 추는 1/1에';
        m = '오른쪽 끝을 출발점으로 삼습니다. ‘추 하나 붙이기’를 누르면 10 g짜리 추가 1/1 자리에 놓입니다.';
        if (!st.grams) m += ' 질량이 0인 동안에는 무게중심이 정해지지 않습니다.';
      } else if (n === end[qq]) {
        if (sums[n].x === 0) {
          t = '무게중심과 원판의 중심이 만났습니다';
          m = '지금까지 붙인 추들의 가로 성분과 세로 성분이 모두 상쇄되었습니다.';
        } else {
          t = '분모 ' + qq + '의 배치가 끝났습니다';
          m = (qq > 2 ? '세로 성분이 상쇄되어 ' : '') + '무게중심 G가 가로축 위에 있습니다. 가로 방향에는 중심에서 ' + (sums[n].x < 0 ? '왼쪽' : '오른쪽') + '으로 치우침이 남습니다.';
        }
        if (next) m += ' 다음 자리는 ' + next.a + '/' + next.q + '입니다.';
        else m += ' 준비한 추 180개를 모두 붙였습니다.';
      } else {
        t = '한 바퀴의 ' + w.a + '/' + w.q + '만큼';
        m = '오른쪽 끝에서 반시계 방향으로 돌아 파란 추를 붙였습니다. ';
        m += (qq - w.a > w.a) ? '짝이 되는 ' + (qq - w.a) + '/' + qq + '까지 붙이면 두 추의 세로 성분이 상쇄됩니다.' : '이 분모의 추를 모두 붙이면 무게중심 G는 다시 가로축에 놓입니다.';
      }
      $('pl-tip-title').textContent = t; $('pl-tip-text').textContent = m;
    }
    function drawChips(qq) {
      var list = $('pl-chips'), cur = st.count - end[qq - 1], i;
      if (list.getAttribute('data-q') !== String(qq)) {
        list.setAttribute('data-q', qq); list.innerHTML = '';
        groups[qq].forEach(function (g, k) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'chip'; b.textContent = g.a + '/' + qq;
          b.setAttribute('aria-label', g.a + '/' + qq + '까지 추 붙이기');
          b.addEventListener('click', function () { setCount(end[qq - 1] + k + 1); });
          list.appendChild(b);
        });
      }
      for (i = 0; i < list.children.length; i++) {
        list.children[i].setAttribute('data-status', i + 1 === cur ? 'current' : i + 1 < cur ? 'placed' : 'empty');
        list.children[i].setAttribute('aria-pressed', String(i + 1 === cur));
      }
      $('pl-progress').textContent = cur + ' / ' + groups[qq].length;
    }
    var PLAY = 'M7.5 5.2 18.5 12 7.5 18.8z', PAUSE = 'M8 5.5v13M16 5.5v13';
    function drawPlay() {
      var on = !!st.timer;
      $('pl-auto').setAttribute('aria-pressed', String(on)); $('pl-auto').classList.toggle('on', on);
      $('pl-auto-icon').setAttribute('d', on ? PAUSE : PLAY);
      $('pl-auto-text').textContent = on ? '일시 정지' : st.count === weights.length ? '처음부터 재생' : '자동 재생';
    }
    function draw() {
      var n = st.count, qq = denom(), g = centreAt(n), last = weights[n - 1], has = n > 0 || st.grams > 0, tr = trailPoints(n);
      drawWeights(n); drawLabels(n); drawGuide(n); drawTrail(tr); drawLoupe(n, g, tr); moveMarker(g, n, has);
      var dist = Math.hypot(g.x, g.y);
      svg.setAttribute('aria-label', '원판 위에 추 ' + n + '개. ' + (has ? (dist < 1e-9 ? '무게중심은 원판의 중심에 있습니다.' : '무게중심은 중심에서 ' + (dist * R_MM).toFixed(2) + ' 밀리미터 떨어져 있습니다.') : '현재 질량은 0입니다.'));
      $('pl-s-count').textContent = num(n);
      $('pl-s-frac').textContent = last ? last.a + ' / ' + last.q : '—';
      $('pl-s-sum').textContent = '(' + fx(sums[n].x, 2) + ', ' + fx(sums[n].y, 2) + ')';
      $('pl-s-dist').textContent = has ? (dist * R_MM).toFixed(2) : '—';
      $('pl-den').value = qq; $('pl-den-out').textContent = qq;
      $('pl-mass-out').textContent = st.grams + ' g';
      $('pl-den-minus').disabled = qq <= 1; $('pl-den-plus').disabled = qq >= MAXQ && n === weights.length;
      $('pl-reset').disabled = n === 0; $('pl-add').disabled = n === weights.length; $('pl-undo').disabled = n === 0;
      drawChips(qq); tip(n, qq); drawPlay();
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
    $('pl-undo').addEventListener('click', function () { setCount(st.count - 1); });
    $('pl-auto').addEventListener('click', play);
    $('pl-reset').addEventListener('click', function () { setCount(0); });
    $('pl-den').addEventListener('input', function () { setCount(end[+this.value]); });
    $('pl-den-minus').addEventListener('click', function () { setCount(end[Math.max(1, denom() - 1)]); });
    $('pl-den-plus').addEventListener('click', function () { var qq = denom(); setCount(st.count < end[qq] ? end[qq] : end[Math.min(MAXQ, qq + 1)]); });
    $('pl-mass').addEventListener('input', function () { st.grams = +this.value; draw(); for (var i = 0; i < onMass.length; i++) onMass[i](); });
    $('pl-trail').addEventListener('click', function () { st.trail = !st.trail; this.classList.toggle('on', st.trail); this.setAttribute('aria-pressed', String(st.trail)); draw(); });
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
      if (cur === 1) rule = '소인수가 없습니다. 0개는 짝수이므로 <b>μ(1) = +1</b>';
      else if (sq) rule = sq + '<sup>2</sup> = ' + sq * sq + '로 나누어떨어집니다. 그래서 <b>μ(' + cur + ') = 0</b>';
      else if (f.length === 1) rule = '소수 하나, 곧 홀수 개입니다. 그래서 <b>μ(' + cur + ') = ' + MINUS + '1</b>';
      else rule = '서로 다른 소수 ' + f.length + '개의 곱입니다. ' + f.length + '은(는) ' + (f.length % 2 ? '홀수' : '짝수') + '이므로 <b>μ(' + cur + ') = ' + (f.length % 2 ? MINUS + '1' : '+1') + '</b>';
      $('mu-rule').innerHTML = particles(rule);
      var top = Math.max(1, right, left);
      $('mu-tug-l').style.width = (left / top * 48).toFixed(2) + '%';
      $('mu-tug-r').style.width = (right / top * 48).toFixed(2) + '%';
      $('mu-left').textContent = left.toFixed(3); $('mu-right').textContent = right.toFixed(3);
      $('mu-calc').textContent = right.toFixed(3) + ' ' + MINUS + ' ' + left.toFixed(3) + ' =';
      var val = $('mu-val'); val.textContent = m > 0 ? '+1' : m < 0 ? MINUS + '1' : '0'; val.className = 'val ' + sgnClass(m);
      var v;
      if (cur === 1) v = '추가 오른쪽 끝에 하나뿐입니다. 원판을 오른쪽으로 정확히 1만큼 당깁니다.';
      else if (cur === 2) v = '추가 왼쪽 끝에 하나뿐입니다. 원판을 왼쪽으로 정확히 1만큼 당깁니다. 분모 1의 추와 합치면 완벽한 균형입니다.';
      else if (cur === 4) v = '두 추가 맨 위와 맨 아래에 있어서 가로로는 아무것도 당기지 않습니다. 분모 4는 장부를 움직이지 않습니다.';
      else if (m < 0) v = '추 ' + pts.length + '개 가운데 왼쪽 절반에 있는 추들이 오른쪽보다 정확히 1만큼 더 당깁니다. 분모 ' + cur + '을(를) 마치면 원판의 장부는 <b>왼쪽으로 한 칸</b> 움직입니다.';
      else if (m > 0) v = '추 ' + pts.length + '개 가운데 오른쪽 절반에 있는 추들이 왼쪽보다 정확히 1만큼 더 당깁니다. 분모 ' + cur + '을(를) 마치면 원판의 장부는 <b>오른쪽으로 한 칸</b> 움직입니다.';
      else v = '추 ' + pts.length + '개가 오른쪽으로 당기는 몫과 왼쪽으로 당기는 몫이 정확히 같습니다. 분모 ' + cur + '은(는) 장부를 <b>움직이지 않습니다.</b>';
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
     03 · the ledger: M(N) against the square root, and against coins
     ============================================================ */
  (function () {
    var cv = $('wk-plot'); if (!cv) return;
    var st = { R: 10000, coin: false, seed: 123, hover: 0 }, cache = null, coinCache = null, tipEl = $('wk-tip');
    var PAD = { l: 44, r: 14, t: 18, b: 30 };
    function geom(w, h) { return { x0: PAD.l, x1: w - PAD.r, y0: PAD.t, y1: h - PAD.b }; }
    /* per pixel column: the lowest and highest value of a walk (used when there are more N than pixels) */
    function columns(arr, R, cols) {
      var lo = new Float32Array(cols), hi = new Float32Array(cols), c, n, v, k = (cols - 1) / R;
      for (c = 0; c < cols; c++) { lo[c] = Infinity; hi[c] = -Infinity; }
      for (n = 0; n <= R; n++) { c = Math.round(n * k); v = arr[n]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
      return { lo: lo, hi: hi };
    }
    var coinCols = null;
    function prepare(cols) {
      var T = tables(), R = st.R, key = R + ':' + cols, n;
      if (!cache || cache.key !== key) {
        var exact = R <= cols * 2.2, mn = 0, mx = 0;
        for (n = 1; n <= R; n++) { if (T.M[n] < mn) mn = T.M[n]; if (T.M[n] > mx) mx = T.M[n]; }
        cache = { key: key, exact: exact, real: exact ? null : columns(T.M, R, cols), mn: mn, mx: mx, coins: [] };
        coinCols = null;
      }
      if (!st.coin) cache.coins = [];
      else if (!coinCols || coinCols.key !== key + ':' + st.seed) {
        coinCols = { key: key + ':' + st.seed, list: coins().map(function (arr) { return { arr: cache.exact ? arr : null, cols: cache.exact ? null : columns(arr, R, cols), end: arr[R] }; }) };
        cache.coins = coinCols.list;
      } else cache.coins = coinCols.list;
      return cache;
    }
    /* three ledgers written with a coin: wherever mu(q) is not zero, heads is +1 and tails is -1.
       They are as long as the real ledger, so widening the range continues the same three walks. */
    function coins() {
      var T = tables(), i, n, k;
      if (!coinCache || coinCache.seed !== st.seed) {
        coinCache = { seed: st.seed, upto: 0, w: [], gen: [] };
        for (i = 0; i < 3; i++) { coinCache.w.push(new Int16Array(T.N + 1)); coinCache.gen.push({ next: rng(st.seed * 7919 + i * 104729), bits: 0, left: 0, s: 0 }); }
      }
      if (coinCache.upto < st.R) {                                         // write on, only as far as the range needs
        for (i = 0; i < 3; i++) {
          var arr = coinCache.w[i], mu = T.mu, next, bits, left, sum, end = st.R;
          k = coinCache.gen[i]; next = k.next; bits = k.bits; left = k.left; sum = k.s;
          for (n = coinCache.upto + 1; n <= end; n++) {
            if (mu[n] !== 0) { if (!left) { bits = next(); left = 32; } sum += (bits & 1) ? 1 : -1; bits >>>= 1; left--; }   // a coin wherever mu is not zero
            arr[n] = sum;
          }
          k.bits = bits; k.left = left; k.s = sum;
        }
        coinCache.upto = st.R;
      }
      return coinCache.w;
    }
    function trace(ctx, g, R, Y, arr, colsData) {
      var c, x, n;
      ctx.beginPath();
      if (arr) { for (n = 0; n <= R; n++) { x = g.x0 + (g.x1 - g.x0) * n / R; if (n) ctx.lineTo(x, Y(arr[n])); else ctx.moveTo(x, Y(0)); } }
      else {
        var cols = colsData.lo.length, prev = 0;
        for (c = 0; c < cols; c++) {
          if (colsData.lo[c] === Infinity) continue;
          x = g.x0 + c; var a = colsData.lo[c], b = colsData.hi[c];
          if (Math.abs(prev - a) > Math.abs(prev - b)) { var t = a; a = b; b = t; }
          if (c) ctx.lineTo(x, Y(a)); else ctx.moveTo(x, Y(a));
          ctx.lineTo(x, Y(b)); prev = b;
        }
      }
      ctx.stroke();
    }
    var plot = Plot(cv, function (w) { return clamp(w * 0.52, 250, 390); }, function (ctx, w, h) {
      var T = tables(), g = geom(w, h), R = st.R, cols = Math.round(g.x1 - g.x0) + 1, D = prepare(cols);
      var top = 1.22 * Math.sqrt(R), ym = (g.y0 + g.y1) / 2, k = (g.y1 - g.y0) / 2 / top;
      function X(n) { return g.x0 + (g.x1 - g.x0) * n / R; }
      function Y(v) { return ym - v * k; }
      var ys = niceStep(2 * top, 6), xs = niceStep(R, w < 480 ? 2.5 : 5), v, n;
      ctx.lineWidth = 1;
      for (v = -Math.floor(top / ys) * ys; v <= top; v += ys) {
        ctx.strokeStyle = v === 0 ? C.axis : C.grid; ctx.beginPath(); ctx.moveTo(g.x0, Math.round(Y(v)) + 0.5); ctx.lineTo(g.x1, Math.round(Y(v)) + 0.5); ctx.stroke();
        text(ctx, signed(v), g.x0 - 7, Y(v) + 3.5, { align: 'right', mono: true, size: 10, color: C.muted });
      }
      for (n = 0; n <= R; n += xs) {
        if (n) { ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(Math.round(X(n)) + 0.5, g.y0); ctx.lineTo(Math.round(X(n)) + 0.5, g.y1); ctx.stroke(); }
        text(ctx, n && xs >= 1e4 ? num(n / 1e4) + '만' : num(n), X(n), g.y1 + 15, { align: n === 0 ? 'left' : n >= R ? 'right' : 'center', mono: xs < 1e4, size: 10, color: C.muted });
      }
      text(ctx, '합계 M(N)', g.x0 + 6, g.y0 + 9, { size: 11, color: C.text, halo: true });
      text(ctx, '분모의 한계 N', g.x1, h - 4, { align: 'right', size: 11, color: C.text });
      ctx.save(); ctx.beginPath(); ctx.rect(g.x0, g.y0 - 4, g.x1 - g.x0 + 2, g.y1 - g.y0 + 8); ctx.clip();
      // the square-root envelope
      ctx.strokeStyle = C.neutral; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
      [1, -1].forEach(function (sg) { ctx.beginPath(); for (var i = 0; i <= 240; i++) { var nn = R * i / 240, x = X(nn), y = Y(sg * Math.sqrt(nn)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); });
      ctx.setLineDash([]);
      // coins first, the real ledger on top
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.72; ctx.strokeStyle = C.violet;
      D.coins.forEach(function (cn) { trace(ctx, g, R, Y, cn.arr, cn.cols); });
      ctx.globalAlpha = 1; ctx.strokeStyle = C.gold2; ctx.lineWidth = D.exact ? 1.7 : 1.25;
      trace(ctx, g, R, Y, D.exact ? T.M : null, D.real);
      if (R <= 100) for (n = 1; n <= R; n++) {                                // one dot for every denominator: which way did it pull?
        var m = T.mu[n]; ctx.beginPath(); ctx.arc(X(n), Y(T.M[n]), m ? 2.6 : 1.7, 0, TAU);
        ctx.fillStyle = m > 0 ? C.gold2 : m < 0 ? '#6cb1ff' : C.neutral; ctx.fill();
      }
      ctx.restore();
      text(ctx, '√N', g.x1 - 6, Y(Math.sqrt(R)) - 7, { align: 'right', size: 11, color: C.neutral, halo: true });
      text(ctx, MINUS + '√N', g.x1 - 6, Y(-Math.sqrt(R)) + 15, { align: 'right', size: 11, color: C.neutral, halo: true });
      var hn = st.hover;
      if (hn) {
        ctx.strokeStyle = 'rgba(236,232,224,.4)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(hn), g.y0); ctx.lineTo(X(hn), g.y1); ctx.stroke(); ctx.setLineDash([]);
        dot(ctx, X(hn), Y(T.M[hn]), 4, C.gold2);
      }
      readout(D);
    });
    function readout(D) {
      var T = tables(), n = st.hover || st.R, m = T.M[n], r = Math.abs(m) / Math.sqrt(n);
      $('wk-s-n').textContent = num(n);
      var sm = $('wk-s-m'); sm.textContent = signed(m); sm.className = 'stat-value ' + sgnClass(m);
      $('wk-s-ext').textContent = signed(D.mn) + ' · ' + signed(D.mx);
      $('wk-s-ratio').textContent = r.toFixed(3);
      $('wk-s-ratio-sub').textContent = '1보다 작으면 점선 안쪽';
      var R = st.R, v;
      if (st.coin) {
        v = '보랏빛 선은 가짜 장부 셋입니다. μ(q)가 0이 아닌 분모마다 동전을 던져 +1과 ' + MINUS + '1을 정했습니다. 어느 선이 진짜인지 모양만으로 가려낼 수 있을까요? 세 동전 장부는 지금 ' +
          D.coins.map(function (c) { return signed(c.end); }).join(', ') + '에서 끝났고, 실제 장부는 ' + signed(T.M[R]) + '에서 끝났습니다. 동전 장부는 점선 밖으로 나가기도 합니다.';
      } else if (R <= 100) v = '분모 100까지의 장부입니다. 점 하나가 분모 하나입니다. <span class="sgn-pos">금빛 점</span>은 오른쪽으로(+1), <span class="sgn-neg">푸른 점</span>은 왼쪽으로(' + MINUS + '1) 당긴 분모이고, 작은 잿빛 점은 당기지 않은(0) 분모입니다.';
      else {
        v = '분모 ' + koTick(R) + '까지 합계는 ' + signed(D.mn) + '과 ' + signed(D.mx) + ' 사이에 머뭅니다. 점선의 끝은 ±' + num(Math.sqrt(R)) + '입니다. <b>금빛 선은 점선 밖으로 한 번도 나가지 않습니다.</b>';
        if (R === 10000) v += ' 메르텐스가 1897년에 손으로 계산한 범위가 여기까지입니다.';
      }
      $('wk-verdict').innerHTML = v.replace(/(\d)과 /g, function (_, d) { return d + ({ 2: 1, 4: 1, 5: 1, 9: 1 }[d] ? '와 ' : '과 '); });
    }
    seg($('wk-range'), 'data-r', function (r) { st.R = +r; st.hover = 0; hideTip(tipEl); plot.render(); });
    $('wk-coin').addEventListener('click', function () {
      st.coin = !st.coin; this.classList.toggle('on', st.coin); this.setAttribute('aria-pressed', String(st.coin));
      this.textContent = st.coin ? '동전 장부 거두기' : '동전 장부 겹쳐 보기';
      $('wk-reroll').disabled = !st.coin; $('wk-coin-lg').hidden = !st.coin; plot.render();
    });
    $('wk-reroll').addEventListener('click', function () { st.seed = (st.seed * 31 + 17) % 1000003; plot.render(); });
    pointer(cv, function (p, kind) {
      if (!p || kind === 'leave') { st.hover = 0; hideTip(tipEl); plot.render(); return; }
      var g = geom(plot.W, plot.H), T = tables(), n = clamp(Math.round((p.x - g.x0) / (g.x1 - g.x0) * st.R), 1, st.R);
      st.hover = n; plot.render();
      showTip(tipEl, cv.parentNode, g.x0 + (g.x1 - g.x0) * n / st.R, p.y,
        '<div class="tip-h">분모의 한계 N = ' + num(n) + '</div><div class="row"><span><span class="sw" style="background:' + C.gold2 + '"></span>M(N)</span><span>' + signed(T.M[n]) + '</span></div><div class="row"><span>√N</span><span>' + Math.sqrt(n).toFixed(1) + '</span></div>');
    });
    window.__rh.walk = { st: st, render: function () { plot.wake(); plot.render(); }, cache: function () { return cache; } }; /*@test*/
  })();

  /* ============================================================
     04 · how fast the centre of mass comes home (log-log)
     ============================================================ */
  (function () {
    var cv = $('rt-plot'); if (!cv) return;
    var NMAX = 1000000, LOGN = 6, st = { n: 1000, metric: 'distance', eps: 0.05, data: true, base: true, rh: true }, agg = null, tipEl = $('rt-tip');
    var PAD = { l: 50, r: 16, t: 44, b: 62 };
    var RUNGS = [[24, '원판 실험에서 본 값'], [100, '머리카락 굵기쯤'], [1000, '세균 한 마리쯤'], [10000, '바이러스 하나쯤'], [100000, 'DNA 가닥의 굵기쯤'], [1000000, '수소 원자의 지름쯤']];
    function deg() { return st.metric === 'squared' ? 2 : 1; }
    function geom(w, h) { return { x0: PAD.l, x1: w - PAD.r, y0: PAD.t, y1: h - PAD.b, z: h - PAD.b + 19 }; }
    function dist(n) { var T = tables(); return Math.abs(T.M[n]) / (T.K[n] + plateB()); }
    /* per pixel column of the logarithmic N axis: lowest and highest log10 of the value, and whether an exact zero occurs */
    function prepare(cols) {
      var T = tables(), b = plateB(), key = cols + ':' + b;
      if (agg && agg.key === key) return agg;
      var lo = new Float64Array(cols), hi = new Float64Array(cols), cnt = new Int32Array(cols), zero = new Uint8Array(cols), c, n = 1, m, v, last;
      for (c = 0; c < cols; c++) {
        // column c holds the N whose logarithm rounds to it: N below 10^((c + 1/2) LOGN / (cols - 1))
        last = c === cols - 1 ? NMAX : Math.min(NMAX, Math.ceil(Math.pow(10, (c + 0.5) * LOGN / (cols - 1))) - 1);
        var mn = Infinity, mx = -Infinity;
        for (; n <= last; n++) {
          cnt[c]++; m = T.M[n]; if (m < 0) m = -m;
          if (!m) { zero[c] = 1; continue; }
          v = m / (T.K[n] + b); if (v < mn) mn = v; if (v > mx) mx = v;
        }
        lo[c] = mn === Infinity ? Infinity : log10(mn); hi[c] = mx === -Infinity ? -Infinity : log10(mx);
      }
      agg = { key: key, lo: lo, hi: hi, cnt: cnt, zero: zero }; return agg;
    }
    var plot = Plot(cv, function (w) { return clamp(w * 0.6, 300, 440); }, function (ctx, w, h) {
      var T = tables(), g = geom(w, h), d = deg(), cols = Math.round(g.x1 - g.x0) + 1, A = prepare(cols), DEC = 12 * d, c, x, e, i;
      function X(n) { return g.x0 + (g.x1 - g.x0) * log10(n) / LOGN; }
      function Y(lv) { return g.y0 + (g.y1 - g.y0) * (-lv / DEC); }
      ctx.lineWidth = 1;
      for (e = 0; e <= DEC; e += 2 * d) {
        ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(g.x0, Math.round(Y(-e)) + 0.5); ctx.lineTo(g.x1, Math.round(Y(-e)) + 0.5); ctx.stroke();
        pow10(ctx, -e, g.x0 - 7, Y(-e) + 3.5, C.muted);
      }
      var names = ['1', '10', '100', '1천', '1만', '10만', '100만'];
      for (e = 0; e <= LOGN; e++) {
        x = X(Math.pow(10, e));
        ctx.strokeStyle = e ? C.grid : C.axis; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, g.y0); ctx.lineTo(Math.round(x) + 0.5, g.y1); ctx.stroke();
        if (w >= 430 || e % 2 === 0) text(ctx, names[e], x, g.z + 24, { align: e === LOGN ? 'right' : e === 0 ? 'left' : 'center', size: 10.5, color: C.muted });
        if (e < LOGN) [2, 5].forEach(function (mlt) { var xx = Math.round(X(mlt * Math.pow(10, e))) + 0.5; ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(xx, g.y0); ctx.lineTo(xx, g.y1); ctx.stroke(); });
      }
      ctx.setLineDash([]);
      text(ctx, d === 1 ? '중심에서 G까지의 거리 ÷ 반지름' : '(거리 ÷ 반지름)의 제곱', g.x0, 15, { size: 11, color: C.text });
      text(ctx, '분모의 한계 N', g.x1, h - 6, { align: 'right', size: 11, color: C.text });
      // the row of exact zeros
      ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(g.x0, g.z - 6, g.x1 - g.x0, 12);
      text(ctx, '0', g.x0 - 7, g.z + 3.5, { align: 'right', mono: true, size: 10.5, color: C.muted });
      // reference slopes through (1, 1)
      if (st.base) { ctx.strokeStyle = C.rose; ctx.lineWidth = 1.8; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(g.x0, Y(0)); ctx.lineTo(g.x1, Y(-d * LOGN)); ctx.stroke(); ctx.setLineDash([]); }
      if (st.rh) { ctx.strokeStyle = C.blue; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(g.x0, Y(0)); ctx.lineTo(g.x1, Y(-(1.5 - st.eps) * d * LOGN)); ctx.stroke(); }
      if (st.data) {
        var pen = false, run = 0, lastX = 0, lastY = 0, prev = 0, singles = [], zeros = [];
        ctx.strokeStyle = C.gold2; ctx.lineWidth = 1.25; ctx.lineJoin = 'round'; ctx.beginPath();
        for (c = 0; c < cols; c++) {
          if (!A.cnt[c]) continue;
          x = g.x0 + c;
          if (A.zero[c]) zeros.push(x);
          if (A.hi[c] === -Infinity) { if (pen && run === 1) singles.push([lastX, lastY]); pen = false; run = 0; continue; }   // only zeros here: lift the pen
          var a = d * A.hi[c], b2 = d * A.lo[c];
          if (Math.abs(prev - b2) < Math.abs(prev - a)) { var t = a; a = b2; b2 = t; }
          if (pen) ctx.lineTo(x, Y(a)); else ctx.moveTo(x, Y(a));
          if (b2 !== a) { ctx.lineTo(x, Y(b2)); run++; }
          pen = true; run++; lastX = x; lastY = Y(b2); prev = b2;
        }
        if (pen && run === 1) singles.push([lastX, lastY]);
        ctx.stroke();
        ctx.fillStyle = C.gold2;
        singles.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 2, 0, TAU); ctx.fill(); });
        zeros.forEach(function (zx) { ctx.beginPath(); ctx.arc(zx, g.z, 1.7, 0, TAU); ctx.fill(); });
      }
      // the chosen N
      var n = st.n, xs = X(n), m = T.M[n], val = dist(n);
      ctx.strokeStyle = 'rgba(236,232,224,.5)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xs, g.y0); ctx.lineTo(xs, g.z + 6); ctx.stroke(); ctx.setLineDash([]);
      var label = 'N = ' + num(n); ctx.font = '500 11px ' + FONT; var pw = ctx.measureText(label).width + 16, px = clamp(xs - pw / 2, g.x0, g.x1 - pw);
      ctx.fillStyle = '#2a3157'; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(px, g.y0 - 10, pw, 19, 5); else ctx.rect(px, g.y0 - 10, pw, 19);
      ctx.fill();
      text(ctx, label, px + pw / 2, g.y0 + 3.5, { align: 'center', size: 11, w: 500, color: C.cream });
      if (st.data) dot(ctx, xs, m ? Y(d * log10(val)) : g.z, 4, C.gold2);
      update();
    });
    function setN(n, fromSlider) {
      st.n = clamp(Math.round(n), 1, NMAX);
      if (!fromSlider) $('rt-n').value = Math.round(100 * log10(st.n));
      plot.render();
    }
    function update() {
      var T = tables(), n = st.n, d = deg(), val = dist(n), sq = d === 2, K = T.K[n], m = T.M[n];
      $('rt-n-out').textContent = num(n);
      $('rt-s-k').innerHTML = (K < 1e7 ? num(K) : koBig(K)) + '<small>개</small>';
      $('rt-s-k-sub').textContent = K < 1e7 ? '분모 ' + num(n) + '까지' : num(K);
      var sm = $('rt-s-m'); sm.textContent = signed(m); sm.className = 'stat-value ' + sgnClass(m);
      $('rt-s-d-label').innerHTML = '<span class="sw sw-line" style="background:var(--c-gold)"></span>' + (sq ? '(거리 ÷ 반지름)²' : '거리 ÷ 반지름');
      $('rt-s-d').innerHTML = sci(sq ? val * val : val);
      var ph = physical(val * 150); $('rt-s-mm').innerHTML = ph.v + '<small>' + ph.u + '</small>';
      $('rt-f-base').innerHTML = '<span class="rm">o</span>(N<sup>' + (sq ? MINUS + '2' : MINUS + '1') + '</sup>)';
      $('rt-f-rh').innerHTML = '<span class="rm">O</span><sub>ε</sub>(N<sup>' + (sq ? MINUS + '3 + 2ε' : MINUS + '3/2 + ε') + '</sup>)';
      var base = sq ? 100 : 10, rhF = Math.pow(10, (1.5 - st.eps) * d);
      $('rt-verdict').innerHTML = '분홍 점선(무조건 기준선)의 높이는 <b>' + base + '분의 1</b>로, 푸른 선(리만 가설 기준선)은 <b>약 ' + rhF.toFixed(1) + '분의 1</b>로 낮아집니다(ε\u00a0=\u00a0' + st.eps + '). 금빛 계산값은 분모에 따라 오르내리지만, 길게 보면 푸른 선의 기울기를 따라갑니다.';
      var rungs = $('rt-ladder').children, i;
      for (i = 0; i < rungs.length; i++) {
        var rn = RUNGS[i][0], p = physical(dist(rn) * 150);
        rungs[i].classList.toggle('on', rn === n); rungs[i].setAttribute('aria-pressed', String(rn === n));
        rungs[i].querySelector('.r-n').textContent = '분모 ' + koTick(rn) + '까지 · 추 ' + (T.K[rn] < 1e7 ? num(T.K[rn]) : koBig(T.K[rn])) + '개';
        rungs[i].querySelector('.r-d').textContent = p.v + ' ' + p.u;
      }
      cv.setAttribute('aria-valuenow', String(n));
      cv.setAttribute('aria-valuetext', '분모 ' + num(n) + ', 거리는 반지름의 ' + (val ? val.toExponential(2) : '0') + '배');
    }
    RUNGS.forEach(function (r) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rung';
      b.innerHTML = '<span class="r-n"></span><span class="r-d"></span><span class="r-c">' + r[1] + '</span>';
      b.addEventListener('click', function () { plot.wake(); setN(r[0]); });
      $('rt-ladder').appendChild(b);
    });
    function pick(p) { var g = geom(plot.W, plot.H); return clamp(Math.round(Math.pow(10, clamp((p.x - g.x0) / (g.x1 - g.x0), 0, 1) * LOGN)), 1, NMAX); }
    pointer(cv, function (p, kind) {
      if (!p || kind === 'leave') { hideTip(tipEl); return; }
      var n = pick(p), T = tables();
      if (kind === 'down' || kind === 'drag') { setN(n); hideTip(tipEl); return; }
      if (kind === 'up') return;
      var g = geom(plot.W, plot.H), val = dist(n), ph = physical(val * 150);
      showTip(tipEl, cv.parentNode, g.x0 + (g.x1 - g.x0) * log10(n) / LOGN, p.y,
        '<div class="tip-h">분모의 한계 N = ' + num(n) + '</div><div class="row"><span>M(N)</span><span>' + signed(T.M[n]) + '</span></div><div class="row"><span>거리 ÷ 반지름</span><span>' + sci(val) + '</span></div><div class="row"><span>30 cm 원판</span><span>' + ph.v + ' ' + ph.u + '</span></div>');
    });
    cv.addEventListener('keydown', function (e) {
      var n = st.n, stepN = Math.max(1, Math.floor(n / 40)), to = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to = n + stepN;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to = n - Math.max(1, Math.floor((n - 1) / 40));
      else if (e.key === 'PageUp') to = n * 2; else if (e.key === 'PageDown') to = n / 2;
      else if (e.key === 'Home') to = 1; else if (e.key === 'End') to = NMAX;
      if (to == null) return;
      e.preventDefault(); setN(to);
    });
    seg($('rt-metric'), 'data-m', function (m) { st.metric = m; plot.render(); });
    $('rt-eps').addEventListener('change', function () { st.eps = +this.value; plot.render(); });
    $('rt-n').addEventListener('input', function () { setN(Math.pow(10, +this.value / 100), true); });
    [['rt-show-data', 'data'], ['rt-show-base', 'base'], ['rt-show-rh', 'rh']].forEach(function (p) { $(p[0]).addEventListener('change', function () { st[p[1]] = this.checked; plot.render(); }); });
    var massTimer = 0;
    onMass.push(function () { clearTimeout(massTimer); massTimer = setTimeout(plot.render, 160); });   // the plate's mass slider is far away: redraw once the dragging pauses
    window.__rh.rate = { st: st, setN: function (n) { plot.wake(); setN(n); }, dist: dist }; /*@test*/
  })();

  /* ============================================================
     05 · the fractions against an even ruler
     Read once round the rim, the weights are the Farey sequence of order N:
     r_1 < r_2 < ... < r_K = 1. The nu-th of them belongs at the nu-th of K even
     marks, nu/K. Displacements are counted in marks, s = K r_nu - nu, so the
     mean of |s| is Landau's sum of |r_nu - nu/K|.
     ============================================================ */
  (function () {
    var cv = $('fy-plot'); if (!cv) return;
    var NS = [], i;                                                        // the values of N the slider visits
    for (i = 2; i <= 30; i++) NS.push(i);
    for (i = 32; i <= 60; i += 2) NS.push(i);
    for (i = 65; i <= 100; i += 5) NS.push(i);
    for (i = 110; i <= 200; i += 10) NS.push(i);
    for (i = 225; i <= 500; i += 25) NS.push(i);
    for (i = 550; i <= 1000; i += 50) NS.push(i);
    var st = { N: 5, t: 0, goal: 0, range: 'near', hover: -1, raf: 0 }, F = null, agg = null, tipEl = $('fy-tip'), SKY = '#6cb1ff', lastVerdict = '';
    function sgn(x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }
    function sl(x) { x = Math.abs(x); return x >= 9.995 ? x.toFixed(1) : x.toFixed(2); }   // a number of marks
    function slSigned(x) { return Math.abs(x) < 5e-7 ? '0' : (x > 0 ? '+' : MINUS) + sl(x); }

    /* The Farey sequence by its next-term rule: after a/b and c/d comes (kc - a)/(kd - b) with k = floor((N + b)/d). */
    function build(N) {
      if (F && F.N === N) return F;
      var T = tables(), K = T.K[N], r = new Float64Array(K), s = new Float64Array(K), nm = new Uint16Array(K), dn = new Uint16Array(K);
      var a = 0, b = 1, c = 1, d = N, v, k, e, f, x, sum = 0, mx = 0, zero = 0, out = 0, lab = [];
      for (v = 0; v < K; v++) {
        r[v] = c / d; nm[v] = c; dn[v] = d;
        x = (c * K - (v + 1) * d) / d;                                    // K r - nu; the numerator is an exact integer
        s[v] = x; if (x < 0) x = -x;
        sum += x; if (x > mx) mx = x; if (x === 0) zero++; if (x * x > N) out++;
        if (d <= 12) lab.push(v);
        k = Math.floor((N + b) / d); e = k * c - a; f = k * d - b; a = c; b = d; c = e; d = f;
      }
      lab.sort(function (p, q) { return dn[p] - dn[q] || nm[p] - nm[q]; });
      F = { N: N, K: K, M: T.M[N], r: r, s: s, num: nm, den: dn, mean: sum / K, max: mx, zero: zero, out: out, lab: lab };
      agg = null;
      return F;
    }
    /* per pixel column: how many fractions fall in it, their extreme displacements, and the range that holds
       the middle 80 % of them (all four measured from zero, like the stems they stand for) */
    function columns(D, cols) {
      var key = D.N + ':' + cols;
      if (agg && agg.key === key) return agg;
      var lo = new Float32Array(cols), hi = new Float32Array(cols), q1 = new Float32Array(cols), q9 = new Float32Array(cols), cnt = new Uint32Array(cols);
      var r = D.r, s = D.s, K = D.K, v = 0, c, n, start, buf;
      while (v < K) {                                                      // the fractions come in order, so every column is one run
        c = Math.round(r[v] * (cols - 1)); start = v;
        while (v < K && Math.round(r[v] * (cols - 1)) === c) v++;
        n = v - start; cnt[c] = n; buf = s.slice(start, v).sort();
        lo[c] = Math.min(0, buf[0]); hi[c] = Math.max(0, buf[n - 1]);
        q1[c] = Math.min(0, buf[Math.round(0.1 * (n - 1))]); q9[c] = Math.max(0, buf[Math.round(0.9 * (n - 1))]);
      }
      agg = { key: key, lo: lo, hi: hi, q1: q1, q9: q9, cnt: cnt }; return agg;
    }
    function geom(w, h) { var band = w < 480 ? 46 : 58; return { x0: 46, x1: w - 16, ya: 30, yb: 30 + band, y0: 30 + band + 50, y1: h - 34 }; }

    var plot = Plot(cv, function (w) { return clamp(w * 0.66, 400, 500); }, function (ctx, w, h) {
      var D = build(st.N), g = geom(w, h), K = D.K, t = st.t, u = 1 - t, W = g.x1 - g.x0, cols = Math.round(W) + 1, root = Math.sqrt(D.N);
      var r = D.r, s = D.s, each = K <= W / 3, sparse = K <= cols * 0.9, v, x, c, j, yy;
      function X(p) { return g.x0 + W * p; }
      function at(k) { return r[k] - t * s[k] / K; }                        // fraction k on its way to its own mark
      function line(x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
      function bySign(fn) { [[1, C.gold2], [-1, SKY], [0, C.cream]].forEach(fn); }

      /* ---- the two rulers, and the lines that pair mark and fraction ---- */
      ctx.lineWidth = 1; ctx.strokeStyle = C.axis;
      line(g.x0, g.ya + 0.5, g.x1, g.ya + 0.5); line(g.x0, g.yb + 0.5, g.x1, g.yb + 0.5);
      line(g.x0 + 0.5, g.ya - 9, g.x0 + 0.5, g.ya); line(g.x0 + 0.5, g.yb, g.x0 + 0.5, g.yb + 9);          // the cut, position 0
      text(ctx, '눈금', g.x0 - 9, g.ya, { align: 'right', size: 11, color: C.muted });
      text(ctx, '분수', g.x0 - 9, g.yb + 9, { align: 'right', size: 11, color: C.muted });
      var thick = K <= 60 ? 1.5 : 1;
      if (each) {
        ctx.strokeStyle = C.neutral; ctx.lineWidth = thick; ctx.beginPath();
        for (v = 1; v <= K; v++) { x = X(v / K); ctx.moveTo(x, g.ya - 7); ctx.lineTo(x, g.ya); }
        ctx.stroke();
      } else { ctx.fillStyle = 'rgba(236,232,224,.3)'; ctx.fillRect(g.x0, g.ya - 7, W, 7); }
      var stepC = Math.max(1, Math.ceil(K / Math.min(320, W / 2.1))), alpha = K <= 40 ? 0.9 : K <= 200 ? 0.62 : K <= 4000 ? 0.42 : 0.26;
      ctx.lineWidth = K <= 60 ? 1.4 : 1;
      bySign(function (p) {
        ctx.beginPath();
        for (v = 0; v < K; v += stepC) if (sgn(s[v]) === p[0]) { ctx.moveTo(X((v + 1) / K), g.ya); ctx.lineTo(X(at(v)), g.yb); }
        ctx.globalAlpha = p[0] ? alpha : alpha * 0.5; ctx.strokeStyle = p[0] ? p[1] : C.neutral; ctx.stroke();
      });
      ctx.globalAlpha = 1;
      if (each) bySign(function (p) {
        ctx.beginPath();
        for (v = 0; v < K; v++) if (sgn(s[v]) === p[0]) { x = X(at(v)); ctx.moveTo(x, g.yb); ctx.lineTo(x, g.yb + 7); }
        ctx.strokeStyle = p[1]; ctx.lineWidth = thick; ctx.stroke();
      });
      else {                                                                // too many to draw one by one: how dense the fractions lie
        var A = columns(D, cols), per = K / cols, al;
        for (c = 0; c < cols; c++) {
          al = 0.3 * (u * Math.min(2.4, A.cnt[c] / per) + t);
          if (al > 0.004) { ctx.fillStyle = 'rgba(236,232,224,' + al.toFixed(3) + ')'; ctx.fillRect(g.x0 + c - 0.5, g.yb + 1, 1, 7); }
        }
      }
      // names under the ruler: the simplest fractions first, as many as fit
      var placed = [[g.x0 - 5, g.x0 + 5]], name, wd, xl;
      function free(q) { return xl < q[1] + 7 && xl + wd > q[0] - 7; }
      text(ctx, '0', g.x0, g.yb + 23, { align: 'center', mono: true, size: 10.5, color: C.muted });
      ctx.globalAlpha = u;                                                  // a weight on its way to a mark no longer sits at its fraction
      for (j = 0; j < D.lab.length && u > 0.02; j++) {
        v = D.lab[j]; name = D.num[v] + '/' + D.den[v]; x = X(at(v));
        ctx.font = '400 10.5px ' + MONO; wd = ctx.measureText(name).width; xl = clamp(x - wd / 2, g.x0 - 30, w - 3 - wd);
        if (placed.some(free)) continue;
        placed.push([xl, xl + wd]);
        ctx.strokeStyle = 'rgba(236,232,224,.8)'; ctx.lineWidth = 1; line(x, g.yb, x, g.yb + 11);
        text(ctx, name, xl, g.yb + 23, { mono: true, size: 10.5, color: C.text });
      }
      ctx.globalAlpha = 1;

      /* ---- how far each fraction is from its own mark, counted in marks ---- */
      var top = st.range === 'all' ? Math.max(1, D.max * 1.12) : Math.max(1.2, 1.2 * root, Math.min(D.max * 1.12, 1.7 * root)), ym = (g.y0 + g.y1) / 2, ky = (g.y1 - g.y0) / 2 / top;
      function Y(val) { return ym - val * ky; }
      var ys = niceStep(2 * top, 6), val, isZero;
      ctx.lineWidth = 1;
      for (val = -Math.floor(top / ys + 1e-9) * ys; val <= top + 1e-9; val += ys) {
        yy = Math.round(Y(val)) + 0.5; isZero = Math.abs(val) < ys / 2;
        ctx.strokeStyle = isZero ? C.axis : C.grid; line(g.x0, yy, g.x1, yy);
        text(ctx, isZero ? '0' : (val > 0 ? '+' : MINUS) + (ys < 1 ? Math.abs(val).toFixed(1) : num(Math.abs(val))), g.x0 - 7, Y(val) + 3.5, { align: 'right', mono: true, size: 10, color: C.muted });
      }
      ['0', '1/4', '1/2', '3/4', '1'].forEach(function (nm, k) {
        var xx = Math.round(X(k / 4)) + 0.5;
        ctx.strokeStyle = C.grid; line(xx, g.y0, xx, g.y1);
        text(ctx, nm, X(k / 4), g.y1 + 15, { align: 'center', mono: true, size: 10, color: C.muted });
      });
      text(ctx, w < 480 ? '테두리 위의 자리' : '테두리 위의 자리 (한 바퀴 = 1)', g.x1, h - 5, { align: 'right', size: 11, color: C.text });
      ctx.save(); ctx.beginPath(); ctx.rect(g.x0 - 5, g.y0, W + 10, g.y1 - g.y0); ctx.clip();
      if (root <= top) { ctx.strokeStyle = C.neutral; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]); line(g.x0, Y(root), g.x1, Y(root)); line(g.x0, Y(-root), g.x1, Y(-root)); ctx.setLineDash([]); }
      if (sparse) {                                                         // one stem for every fraction
        ctx.lineWidth = K <= 60 ? 2 : K <= 260 ? 1.4 : 1;
        bySign(function (p) {
          if (!p[0]) return;
          ctx.beginPath();
          for (v = 0; v < K; v++) if (sgn(s[v]) === p[0]) { x = X(at(v)); ctx.moveTo(x, ym); ctx.lineTo(x, Y(s[v] * u)); }
          ctx.strokeStyle = p[1]; ctx.stroke();
        });
        if (K <= 420) {
          var rad = K <= 60 ? 3 : K <= 180 ? 2.2 : 1.6;
          for (v = 0; v < K; v++) { ctx.beginPath(); ctx.arc(X(at(v)), Y(s[v] * u), rad, 0, TAU); ctx.fillStyle = s[v] > 0 ? C.gold2 : s[v] < 0 ? SKY : C.cream; ctx.fill(); }
        }
      } else {                                                              // one bar for every pixel column: the stems that reach furthest
        var B = columns(D, cols);                                           // pale: as far as the furthest; solid: where eight in ten of them are
        [[B.hi, B.lo, 0.36], [B.q9, B.q1, 1]].forEach(function (L) {
          ctx.globalAlpha = L[2];
          ctx.fillStyle = C.gold2; for (c = 0; c < cols; c++) if (L[0][c] > 0) { yy = Y(L[0][c] * u); ctx.fillRect(g.x0 + c - 0.5, yy, 1, ym - yy); }
          ctx.fillStyle = SKY; for (c = 0; c < cols; c++) if (L[1][c] < 0) { yy = Y(L[1][c] * u); ctx.fillRect(g.x0 + c - 0.5, ym, 1, yy - ym); }
        });
        ctx.globalAlpha = 1;
      }
      var my = D.mean * u * ky;                                             // the mean displacement, marked on either side of zero
      if (my >= 2.5) { ctx.strokeStyle = 'rgba(236,232,224,.85)'; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]); line(g.x0, ym - my, g.x1, ym - my); line(g.x0, ym + my, g.x1, ym + my); ctx.setLineDash([]); }
      ctx.restore();
      text(ctx, '제 눈금에서 어긋난 칸 수', g.x1 - 6, g.y0 + 14, { align: 'right', size: 11, color: C.text, halo: true });
      if (root <= top && root * ky >= 30) {
        text(ctx, '√N', g.x1 - 6, Y(root) + 14, { align: 'right', size: 11, color: C.neutral, halo: true });
        text(ctx, MINUS + '√N', g.x1 - 6, Y(-root) - 6, { align: 'right', size: 11, color: C.neutral, halo: true });
      }
      if (my >= 13) text(ctx, '평균', g.x0 + 7, ym + my + 13, { size: 10.5, color: C.cream, halo: true });
      if (D.max * u > top) {                                                // the tallest stems leave the frame: say how far they go
        text(ctx, '↑ +' + sl(D.max * u) + '칸', g.x0 + 8, g.y0 + 14, { size: 10.5, mono: true, color: C.gold2, halo: true });
        text(ctx, '↓ ' + MINUS + sl(D.max * u) + '칸', g.x1 - 6, g.y1 - 7, { align: 'right', size: 10.5, mono: true, color: SKY, halo: true });
      }
      if (st.hover >= 0 && st.hover < K) {
        v = st.hover; x = X(at(v)); var xm = X((v + 1) / K);
        ctx.strokeStyle = C.cream; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(xm, g.ya - 8); ctx.lineTo(xm, g.ya); ctx.lineTo(x, g.yb); ctx.lineTo(x, g.yb + 9); ctx.stroke();
        ctx.strokeStyle = 'rgba(236,232,224,.4)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; line(x, g.y0, x, g.y1); ctx.setLineDash([]);
        dot(ctx, x, clamp(Y(s[v] * u), g.y0, g.y1), 4, s[v] > 0 ? C.gold2 : s[v] < 0 ? SKY : C.cream);
      }
      update(D, sparse);
    });

    function update(D, sparse) {
      var N = D.N, K = D.K, u = 1 - st.t, root = Math.sqrt(N), mean = D.mean * u, mx = D.max * u, imb, v, vd;
      if (st.t === 0) imb = Math.abs(D.M); else if (st.t === 1) imb = 0;
      else { imb = 0; for (v = 0; v < K; v++) imb += Math.cos(TAU * (D.r[v] - st.t * D.s[v] / K)); imb = Math.abs(imb); }   // the plate while the weights travel
      $('fy-n-out').textContent = num(N);
      $('fy-s-k').innerHTML = num(K) + '<small>개</small>'; $('fy-s-k-sub').textContent = '분모 ' + num(N) + '까지';
      $('fy-s-mean').innerHTML = sl(mean) + '<small>칸</small>'; $('fy-s-mean-sub').textContent = '√N의 ' + (mean / root).toFixed(2) + '배';
      $('fy-s-max').innerHTML = sl(mx) + '<small>칸</small>'; $('fy-s-max-sub').textContent = N < 3 ? '모두 제 눈금 위' : '1/' + N + '과 ' + (N - 1) + '/' + N;
      $('fy-s-disc').textContent = (st.t === 0 || st.t === 1 ? String(imb) : imb.toFixed(2)) + ' ≤ ' + (TAU * mean).toFixed(2);
      if (st.t === 1) vd = '분수를 모두 제 눈금으로 옮겼습니다. 추는 이제 테두리를 ' + num(K) + '등분한 자리에 하나씩 있고, <b>원판은 완벽한 균형</b>을 이룹니다. 추를 옮긴 거리의 합이 작았다면 옮기기 전의 불균형도 작았을 수밖에 없습니다.';
      else if (st.t > 0) vd = '분수를 제 눈금으로 옮기는 중입니다. 어긋남이 줄어드는 만큼 원판의 불균형도 줄어듭니다.';
      else if (N === 2) vd = '분수는 1/2과 1/1 둘뿐이고, 둘 다 정확히 제 눈금 위에 있습니다. 분모를 늘려 보세요.';
      else if (K <= 60) vd = '분수 ' + K + '개 가운데 ' + D.zero + '개는 정확히 제 눈금 위에 있습니다. <span class="sgn-pos">금빛</span>은 제 눈금보다 앞선 분수, <span class="sgn-neg">푸른빛</span>은 뒤처진 분수입니다. 왼쪽 절반과 오른쪽 절반은 거울처럼 뒤집혀 있습니다. 가장 크게 어긋난 1/' + N + '은 <b>' + sl(D.max) + '칸</b> 앞서 있고, 평균은 <b>' + sl(D.mean) + '칸</b>입니다.';
      else vd = '분수 ' + num(K) + '개 가운데 가장 크게 어긋난 1/' + N + '은 <b>' + sl(D.max) + '칸</b> 앞서 있지만, 평균은 <b>' + sl(D.mean) + '칸</b>입니다. ' +
        (D.out ? '√N\u00a0=\u00a0' + root.toFixed(1) + '칸 넘게 어긋난 분수는 전체의 ' + (100 * D.out / K).toFixed(1) + '%뿐입니다. 0, 1/2, 1/3처럼 분모가 작은 분수 옆에 몰려 있습니다.' : '√N\u00a0=\u00a0' + root.toFixed(1) + '칸 넘게 어긋난 분수는 하나도 없습니다.') +
        (sparse ? '' : ' 분수가 너무 많아 그래프의 막대 하나에 여러 분수가 겹쳐 있습니다. 짙은 막대는 그 가운데 열에 여덟이 들어 있는 범위이고, 옅은 막대는 가장 크게 어긋난 분수까지입니다.');
      if (vd !== lastVerdict) { lastVerdict = vd; $('fy-verdict').innerHTML = vd; }
    }

    function moveLabel() {
      var b = $('fy-move'), on = st.goal === 1;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '분수의 자리로 되돌리기' : '분수를 제 눈금으로 옮기기';
    }
    function setN(N) {
      cancelAnimationFrame(st.raf);
      st.N = N; st.t = 0; st.goal = 0; st.hover = -1; hideTip(tipEl); moveLabel();
      var idx = NS.indexOf(N), sld = $('fy-n');
      sld.value = idx; sld.setAttribute('aria-valuetext', '분모 ' + N + '까지');
      $('fy-minus').disabled = idx <= 0; $('fy-plus').disabled = idx >= NS.length - 1;
      $('fy-n-out').textContent = num(N);
      plot.render();
    }
    /* slide every fraction to its own mark (or back): the plate ends in perfect balance */
    function travel(goal) {
      cancelAnimationFrame(st.raf); st.goal = goal; moveLabel();
      var D = build(st.N), from = st.t, t0 = 0, dur = 1300 * Math.abs(goal - from);
      if (mqReduce.matches || D.K > 80000 || dur < 1) { st.t = goal; plot.render(); return; }
      st.raf = requestAnimationFrame(function step(now) {
        if (!t0) t0 = now;
        var p = clamp((now - t0) / dur, 0, 1);
        st.t = p >= 1 ? goal : from + (goal - from) * p * p * (3 - 2 * p);
        plot.render();
        if (p < 1) st.raf = requestAnimationFrame(step);
      });
    }
    /* the fraction under the pointer; where many share a pixel, the one that sticks out furthest */
    function pick(px) {
      var D = build(st.N), g = geom(plot.W, plot.H), W = g.x1 - g.x0, K = D.K, t = st.t, q = clamp((px - g.x0) / W, 0, 1), lo = 0, hi = K - 1, mid, v, best, half = 0.5 / W;
      function at(k) { return D.r[k] - t * D.s[k] / K; }
      while (lo < hi) { mid = (lo + hi) >> 1; if (at(mid) < q) lo = mid + 1; else hi = mid; }
      if (lo > 0 && q - at(lo - 1) < at(lo) - q) lo--;
      best = lo;
      for (v = lo - 1; v >= 0 && q - at(v) <= half; v--) if (Math.abs(D.s[v]) > Math.abs(D.s[best])) best = v;
      for (v = lo + 1; v < K && at(v) - q <= half; v++) if (Math.abs(D.s[v]) > Math.abs(D.s[best])) best = v;
      return best;
    }
    pointer(cv, function (p, kind) {
      if (!p || kind === 'leave') { hideTip(tipEl); if (st.hover >= 0) { st.hover = -1; plot.render(); } return; }
      var D = build(st.N), g = geom(plot.W, plot.H), v = pick(p.x);
      st.hover = v; plot.render();
      showTip(tipEl, cv.parentNode, g.x0 + (g.x1 - g.x0) * (D.r[v] - st.t * D.s[v] / D.K), p.y,
        '<div class="tip-h">' + num(v + 1) + '번째 분수</div><div class="row"><span>자리</span><span>' + D.num[v] + '/' + D.den[v] + '</span></div><div class="row"><span>제 눈금</span><span>' + num(v + 1) + '/' + num(D.K) + '</span></div><div class="row"><span>어긋남</span><span>' + slSigned(D.s[v] * (1 - st.t)) + '칸</span></div>');
    });
    $('fy-n').addEventListener('input', function () { setN(NS[clamp(+this.value, 0, NS.length - 1)]); });
    $('fy-minus').addEventListener('click', function () { var k = NS.indexOf(st.N); if (k > 0) setN(NS[k - 1]); });
    $('fy-plus').addEventListener('click', function () { var k = NS.indexOf(st.N); if (k < NS.length - 1) setN(NS[k + 1]); });
    $('fy-move').addEventListener('click', function () { plot.wake(); travel(st.goal === 1 ? 0 : 1); });
    seg($('fy-range'), 'data-v', function (v) { st.range = v; plot.render(); });
    $('fy-minus').disabled = NS.indexOf(st.N) <= 0;
    window.__rh.farey = { st: st, NS: NS, set: function (N) { plot.wake(); setN(N); }, data: function () { return build(st.N); }, pick: pick, geom: function () { return geom(plot.W, plot.H); }, jump: function (g) { plot.wake(); cancelAnimationFrame(st.raf); st.t = st.goal = g; moveLabel(); plot.render(); } }; /*@test*/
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
