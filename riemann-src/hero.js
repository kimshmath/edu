/* ============================================================
   HERO — rings of fractions
   One ring for every denominator q, counted outward from the centre.
   On ring q sits a dot for every reduced fraction a/q, at a/q of a
   full turn, counter-clockwise from the right. A gold ring pulls the
   disc one step to the right (mu(q) = +1), a blue ring one step to the
   left (mu(q) = -1), a grey ring not at all (mu(q) = 0).
   Slowly the rings are pressed into one narrow band: the rim of the
   disc of Section 01. The notches in the band are the simple
   fractions, and the widest of them is 1/1.
   ============================================================ */
(function () {
  'use strict';
  var cv = document.getElementById('heroCanvas');
  var hero = document.getElementById('hero');
  if (!cv || !hero || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var bot = !!navigator.webdriver;
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var W = 0, H = 0, DPR = 1, cx = 0, cy = 0, step = 3.3, Q = 0, rim = 0, band = 44, n = 0, small = false, thin = 1, grain = 1;
  var cosA = null, sinA = null, ringStart = null, muQ = null, sprite = [null, null, null];
  var COL = [[136, 140, 186], [255, 206, 112], [112, 184, 255]];          // mu = 0, +1, -1
  var FILL = COL.map(function (c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; });
  var LABELS = [[1, 1], [1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6]];

  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function build() {
    var rect = hero.getBoundingClientRect();
    W = Math.max(320, Math.round(rect.width)); H = Math.max(420, Math.round(rect.height));
    small = W < 720;
    DPR = Math.min(window.devicePixelRatio || 1, W * H > 1500000 ? 1.5 : 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cx = W / 2; cy = H / 2;
    var reach = Math.sqrt(cx * cx + cy * cy) + 6, cap = small ? 170 : 290;
    step = Math.max(small ? 3.0 : 3.3, reach / cap);
    Q = Math.ceil(reach / step);
    rim = small ? Math.min(W * 0.455, H * 0.36) : Math.min(W * 0.3, H * 0.395);
    band = small ? 30 : Math.round(46 * Math.max(1, rim / 355));
    grain = Math.pow(step / (small ? 3.0 : 3.3), 0.7);                    // on very large screens the rings are further apart: larger dots
    var q, a, mu = new Int8Array(Q + 1), cnt = 0;
    for (q = 1; q <= Q; q++) {                                           // Moebius function, straight from the definition
      var m = q, k = 0, sq = false, p;
      for (p = 2; p * p <= m; p++) if (m % p === 0) { m /= p; k++; if (m % p === 0) { sq = true; break; } }
      if (!sq && m > 1) k++;
      mu[q] = sq ? 0 : (k % 2 ? -1 : 1);
    }
    muQ = mu;
    for (q = 1; q <= Q; q++) for (a = 1; a <= q; a++) if (gcd(a, q) === 1) cnt++;
    n = cnt; cosA = new Float32Array(n); sinA = new Float32Array(n); ringStart = new Int32Array(Q + 2);
    var i = 0;
    for (q = 1; q <= Q; q++) {
      ringStart[q] = i;
      for (a = 1; a <= q; a++) if (gcd(a, q) === 1) { var th = TAU * a / q; cosA[i] = Math.cos(th); sinA[i] = -Math.sin(th); i++; }
    }
    ringStart[Q + 1] = n;
    for (var c = 0; c < 3; c++) sprite[c] = glow(COL[c]);
  }
  function glow(c) {
    var s = document.createElement('canvas'); s.width = s.height = 48;
    var g = s.getContext('2d'), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24), rgb = c[0] + ',' + c[1] + ',' + c[2];
    gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(0.2, 'rgba(' + rgb + ',.5)'); gr.addColorStop(0.55, 'rgba(' + rgb + ',.1)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return s;
  }
  var night = null;                                                       // the backdrop, painted once per size
  function backdrop() {
    if (!night || night.width !== cv.width || night.height !== cv.height) {
      night = document.createElement('canvas'); night.width = cv.width; night.height = cv.height;
      var g = night.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.fillStyle = '#04050c'; g.fillRect(0, 0, W, H);
      var gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6);
      gr.addColorStop(0, 'rgba(24,30,72,.6)'); gr.addColorStop(0.5, 'rgba(13,17,44,.34)'); gr.addColorStop(1, 'rgba(4,5,12,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy'; ctx.globalAlpha = 1; ctx.drawImage(night, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  /* where ring q sits when the rings are pressed together by c (0 = spread over the screen, 1 = one narrow band) */
  function radius(q, c) { return q * step * (1 - c) + (rim + (q / Q - 0.5) * band) * c; }
  /* all dots; head = how many rings have arrived yet, pulse = the ring a slow ripple is passing */
  function dots(c, head, pulse, pulseAmp) {
    ctx.globalCompositeOperation = 'lighter';
    var q, i, e, last = Math.min(Q, Math.ceil(head));
    var dim = 1 - 0.5 * smooth(0.3, 1, c);                                // packed dots add up; keep the band from burning out
    for (q = 1; q <= last; q++) {
      var k = muQ[q] === 0 ? 0 : (muQ[q] > 0 ? 1 : 2), r = radius(q, c);
      var al = smooth(0, 12, head - q) * dim * (k === 0 ? 0.46 : 0.95), pz = 0;
      if (pulseAmp > 0) { var d = (q - pulse) / 5; pz = pulseAmp * Math.exp(-d * d); }
      var big = q <= 8 && c < 0.75, size = ((k === 0 ? 1.35 : 1.75) + pz * 1.1) * grain;
      ctx.globalAlpha = clamp(al * (1 + pz * 0.9), 0, 1);
      ctx.fillStyle = FILL[k];
      var h = size / 2;
      for (i = ringStart[q], e = ringStart[q + 1]; i < e; i += (q > 24 ? thin : 1)) ctx.fillRect(cx + r * cosA[i] - h, cy + r * sinA[i] - h, size, size);
      if (big) {                                                          // the first few denominators glow a little
        ctx.globalAlpha = clamp(0.55 * al * (1 - c / 0.75), 0, 1);
        var sz = 22 - q * 1.4;
        for (i = ringStart[q]; i < e; i++) ctx.drawImage(sprite[k], cx + r * cosA[i] - sz / 2, cy + r * sinA[i] - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  /* the band read as the rim of the disc: names for the widest notches */
  function names(a) {
    if (a <= 0.01) return;
    var r = rim + band / 2 + (small ? 13 : 17), i;
    ctx.font = 'italic ' + (small ? 12 : 14) + 'px Fraunces, "Noto Serif KR", Georgia, serif';
    ctx.textBaseline = 'middle'; ctx.fillStyle = '#ece8e0';
    for (i = 0; i < (small ? 6 : LABELS.length); i++) {
      var f = LABELS[i], th = TAU * f[0] / f[1], x = Math.cos(th), y = -Math.sin(th);
      ctx.globalAlpha = a * (f[1] <= 2 ? 0.9 : f[1] <= 4 ? 0.72 : 0.5);
      ctx.textAlign = Math.abs(x) < 0.2 ? 'center' : x > 0 ? 'left' : 'right';
      ctx.fillText(f[0] + '/' + f[1], cx + r * x, cy + r * y + (Math.abs(x) < 0.2 ? (y < 0 ? -3 : 3) : 0));
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- timeline ----------
     rings arrive; then, for ever: the open field, an eye opening in its middle, the band, and back */
  var T_BUILD = 5.0, T_FIELD = 6.5, KEY = [[0, 0], [T_FIELD, 0], [11, 0.3], [13.5, 0.36], [19, 1], [25, 1], [31.5, 0]], LOOP = 31.5, T_STILL = T_BUILD + 12.4;
  function press(u) {                                                     // how far the rings are pressed together at loop time u
    for (var i = 1; i < KEY.length; i++) if (u <= KEY[i][0]) {
      var a = KEY[i - 1], b = KEY[i], x = (u - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * x * x * x * (x * (x * 6 - 15) + 10);
    }
    return 0;
  }
  function frame(t) {
    var c = 0, head = Q + 20, pulse = 0, amp = 0, u = 0;
    if (t < T_BUILD) head = Math.pow(t / T_BUILD, 1.5) * (Q + 20);        // rings arrive from the centre outwards
    else {
      u = (t - T_BUILD) % LOOP; c = press(u);
      if (u < T_FIELD) { var ph = u / T_FIELD; pulse = ph * (Q + 30) - 10; amp = 0.9 * smooth(0, 0.1, ph) * (1 - smooth(0.82, 1, ph)); }   // a ripple reads the denominators out, one ring after another
    }
    backdrop();
    dots(c, head, pulse, amp);
    if (c > 0.9) names(smooth(0.93, 1, c));
  }

  var raf = 0, t0 = 0, visible = true, slow = 0;
  function tick(now) {
    raf = 0; if (!visible) return;
    if (!t0) t0 = now;
    var a = performance.now();
    frame((now - t0) / 1000);
    if (performance.now() - a > 24) {                                     // a slow device: first a coarser canvas, then fewer dots
      if (++slow > 20) { slow = 0; if (DPR > 1) { DPR = 1; cv.width = W; cv.height = H; night = null; } else if (thin < 3) thin++; }
    } else if (slow > 0) slow--;
    raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf && visible && !reduce && !bot) raf = requestAnimationFrame(tick); }
  function still() { frame(T_STILL); }                                    // one composed frame for readers who prefer no motion
  build();
  if (reduce || bot) still(); else kick();
  var rt = 0, lastW = W, lastH = H;
  window.addEventListener('resize', function () {
    clearTimeout(rt); rt = setTimeout(function () {
      var r = hero.getBoundingClientRect();
      if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 100) return;   // ignore the mobile address bar sliding away
      lastW = r.width; lastH = r.height; build();
      if (reduce || bot) still(); else kick();
    }, 160);
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) kick(); }, { threshold: 0.02 }).observe(hero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (reduce || bot) still(); });
  window.__heroSeek = function (t) { frame(t); }; /*@test*/
})();
