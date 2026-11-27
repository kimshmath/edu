/* ============================================================
   HERO — the umbrella of uncertainty
   The arch is the entropy curve H(P). P runs from 0% (left: clear
   skies, gold) to 100% (right: rain, blue); at each P, a fraction P
   of what falls is rain. Whatever lands on the arch leaves along a
   tangent line, and the tangents of a concave curve never enter it.
   That is Theorem 1, drawn upside down.
   ============================================================ */
(function () {
  'use strict';
  var cv = document.getElementById('heroCanvas');
  var hero = document.getElementById('hero');
  if (!cv || !hero || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var bot = !!navigator.webdriver;

  var LN2 = Math.LN2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hN(P) { return (P <= 0 || P >= 1) ? 0 : -(P * Math.log(P) + (1 - P) * Math.log(1 - P)) / LN2; }
  function dhN(P) { return Math.log((1 - P) / P) / LN2; }

  var GOLD = [246, 200, 108], CREAM = [238, 233, 222], BLUE = [108, 180, 255];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function colP(P) {
    if (P < 0.5) { var t = P / 0.5; return mix(GOLD, CREAM, t * t * t); }
    var u = (1 - P) / 0.5; return mix(BLUE, CREAM, u * u * u);
  }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(4) + ')'; }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  var W = 0, H = 0, DPR = 1, G = {}, quality = 2;
  var bg = null, sky = null, skyX = null, room = null, netCv = null;
  var cloudA = null, cloudB = null, glowW = null, glowG = null, glowB = null, strkG = null, strkB = null;

  /* ---------- sprites ---------- */
  function makeGlow(c) {
    var s = mk(64, 64), g = s.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(c, 1)); gr.addColorStop(0.18, rgba(c, 0.55)); gr.addColorStop(0.5, rgba(c, 0.12)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return s;
  }
  function makeStreak(c) {
    var s = mk(8, 96), g = s.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 96);
    gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.55, rgba(c, 0.28)); gr.addColorStop(0.93, rgba(c, 1)); gr.addColorStop(1, rgba(mix(c, [255, 255, 255], 0.6), 1));
    g.fillStyle = gr; g.fillRect(3, 0, 2, 96);
    g.globalAlpha = 0.35; g.fillRect(2, 0, 4, 96);
    return s;
  }
  function makeCloud(seed, tw, th, base) {
    // horizontally tileable fractal value noise; alpha fades towards the bottom
    var s = mk(tw, th), g = s.getContext('2d'), img = g.createImageData(tw, th), d = img.data;
    var a0 = seed;
    function rnd() { a0 |= 0; a0 = a0 + 0x6D2B79F5 | 0; var t = Math.imul(a0 ^ a0 >>> 15, 1 | a0); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    var oct = [], o, px = 4, py = 3, i;
    for (o = 0; o < 5; o++) { var arr = new Float32Array(px * (py + 1)); for (i = 0; i < arr.length; i++) arr[i] = rnd(); oct.push({ px: px, py: py, a: arr }); px *= 2; py *= 2; }
    for (var y = 0; y < th; y++) {
      var fy = y / th, fade = Math.pow(1 - fy, 1.6) * smooth(0, 0.08, fy + 0.08);
      for (var x = 0; x < tw; x++) {
        var n = 0, amp = 0.5, tot = 0;
        for (o = 0; o < 5; o++) {
          var oc = oct[o], gx = x / tw * oc.px, gy = fy * oc.py, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
          tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
          var x1 = (x0 + 1) % oc.px, a = oc.a;
          var v = lerp(lerp(a[y0 * oc.px + x0], a[y0 * oc.px + x1], tx), lerp(a[(y0 + 1) * oc.px + x0], a[(y0 + 1) * oc.px + x1], tx), ty);
          n += v * amp; tot += amp; amp *= 0.5;
        }
        n /= tot;
        var k = (y * tw + x) * 4;
        d[k] = base[0]; d[k + 1] = base[1]; d[k + 2] = base[2]; d[k + 3] = smooth(0.46, 0.74, n) * fade * 255;
      }
    }
    g.putImageData(img, 0, 0); return s;
  }

  /* ---------- geometry ---------- */
  function domeY(x) { return G.yB - G.A * hN((x - G.xL) / G.dW); }
  function tangent(P) {
    P = clamp(P, 0.004, 0.996);
    var x = G.xL + P * G.dW, y = G.yB - G.A * hN(P), dx = G.dW, dy = -G.A * dhN(P), n = Math.sqrt(dx * dx + dy * dy);
    return { P: P, x: x, y: y, ux: dx / n, uy: dy / n };
  }
  function domePath(c, close) {
    c.beginPath();
    for (var i = 0, n = 120; i <= n; i++) {
      var P = 0.5 - 0.5 * Math.cos(Math.PI * i / n), x = G.xL + P * G.dW, y = G.yB - G.A * hN(P);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    if (close) { c.lineTo(G.xR, H + 40); c.lineTo(G.xL, H + 40); c.closePath(); }
  }
  function lineGrad(c, T, L, col, peak, core) {
    var g = c.createLinearGradient(T.x - T.ux * L, T.y - T.uy * L, T.x + T.ux * L, T.y + T.uy * L);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.5 - core * 3.2, rgba(col, peak * 0.16));
    g.addColorStop(0.5 - core, rgba(col, peak * 0.5));
    g.addColorStop(0.5, rgba(col, peak));
    g.addColorStop(0.5 + core, rgba(col, peak * 0.5));
    g.addColorStop(0.5 + core * 3.2, rgba(col, peak * 0.16));
    g.addColorStop(1, rgba(col, 0));
    return g;
  }
  function strokeTangent(c, T, L) { c.beginPath(); c.moveTo(T.x - T.ux * L, T.y - T.uy * L); c.lineTo(T.x + T.ux * L, T.y + T.uy * L); c.stroke(); }
  function outward(T) { var nx = T.uy, ny = -T.ux; if (ny > 0) { nx = -nx; ny = -ny; } return [nx, ny]; }

  function drawArch(c, open) {
    var g = c.createLinearGradient(Math.max(G.xL, -W * 0.2), 0, Math.min(G.xR, W * 1.2), 0), i, T, n;
    g.addColorStop(0, rgba(GOLD, 0.85)); g.addColorStop(0.5, rgba(CREAM, 0.7)); g.addColorStop(1, rgba(BLUE, 0.85));
    c.strokeStyle = g; domePath(c, false);
    c.globalAlpha = 0.035 * open; c.lineWidth = 26; c.stroke();
    c.globalAlpha = 0.07 * open; c.lineWidth = 9; c.stroke();
    c.globalAlpha = 0.16 * open; c.lineWidth = 3.5; c.stroke();
    c.globalAlpha = 0.62 * open; c.lineWidth = 1.1; c.stroke();
    // a scale along the arch: one tick every 10%
    c.lineWidth = 1; c.beginPath();
    for (i = 1; i <= 9; i++) { T = tangent(i / 10); n = outward(T); var tk = i === 5 ? 9 : 5; c.moveTo(T.x + n[0] * 3, T.y + n[1] * 3); c.lineTo(T.x + n[0] * (3 + tk), T.y + n[1] * (3 + tk)); }
    c.globalAlpha = 0.5 * open; c.stroke(); c.globalAlpha = 1;
  }

  var NET = [], NETN = 64;
  function layout() {
    var r = hero.getBoundingClientRect();
    W = Math.max(320, r.width); H = Math.max(480, r.height);
    var cap = quality === 2 ? 2 : quality === 1 ? 1.5 : 1, budget = quality === 2 ? 3.4e6 : quality === 1 ? 2.2e6 : 1.4e6;
    DPR = Math.min(window.devicePixelRatio || 1, cap);
    if (W * H * DPR * DPR > budget) DPR = Math.max(1, Math.sqrt(budget / (W * H)));
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    var k = clamp((W / H - 0.62) / (1.5 - 0.62), 0, 1);
    var dW = lerp(1.3 * W, Math.min(0.78 * W, 1.5 * H), k);
    G = { dW: dW, xL: (W - dW) / 2, xR: (W + dW) / 2, yB: H * 1.03, yT: H * lerp(0.165, 0.135, k), k: k };
    G.A = G.yB - G.yT; G.L = 1.25 * Math.max(W, H);
    var q = quality === 2 ? 1 : quality === 1 ? 0.75 : 0.5;
    G.rate = clamp(W * lerp(0.62, 0.36, k), 150, 540) * q; G.pStr = clamp(15 * q / G.rate, 0.02, 0.2); G.pRun = clamp(30 * q / G.rate, 0.04, 0.3);
    G.maxStr = (W * H > 6e5 ? 50 : 28) * q; G.maxRun = (W * H > 6e5 ? 80 : 44) * q;

    var g, b, R = Math.max(W, H);
    // static sky (half resolution: it is all soft gradients)
    var hs = 0.5; bg = mk(W * hs, H * hs); b = bg.getContext('2d'); b.scale(hs, hs);
    g = b.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070a16'); g.addColorStop(0.45, '#05070f'); g.addColorStop(1, '#04050c');
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    g = b.createRadialGradient(W * 0.04, H * 0.02, 0, W * 0.04, H * 0.02, R * 0.78);
    g.addColorStop(0, 'rgba(226,170,84,0.30)'); g.addColorStop(0.35, 'rgba(196,140,70,0.11)'); g.addColorStop(1, 'rgba(196,140,70,0)');
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    g = b.createRadialGradient(W * 0.98, 0, 0, W * 0.98, 0, R * 0.8);
    g.addColorStop(0, 'rgba(58,110,220,0.30)'); g.addColorStop(0.4, 'rgba(46,84,180,0.10)'); g.addColorStop(1, 'rgba(46,84,180,0)');
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    sky = mk(W * hs, H * hs); skyX = sky.getContext('2d');

    // the dry, quiet room under the arch (static)
    room = mk(cv.width, cv.height); b = room.getContext('2d'); b.setTransform(DPR, 0, 0, DPR, 0, 0);
    domePath(b, true);
    g = b.createLinearGradient(0, G.yT, 0, H); g.addColorStop(0, 'rgba(5,6,13,0.90)'); g.addColorStop(0.5, 'rgba(4,5,12,0.96)'); g.addColorStop(1, 'rgba(4,5,12,1)');
    b.fillStyle = g; b.fill(); b.save(); b.clip(); b.globalCompositeOperation = 'lighter';
    g = b.createRadialGradient(W * 0.5, G.yT + G.A * 0.02, 0, W * 0.5, G.yT + G.A * 0.02, G.A * 0.9);
    g.addColorStop(0, 'rgba(214,170,92,0.16)'); g.addColorStop(0.45, 'rgba(180,140,84,0.05)'); g.addColorStop(1, 'rgba(180,140,84,0)');
    b.fillStyle = g; b.fillRect(0, 0, W, H); b.restore();

    // the woven net of tangents + the arch (static once the opening is over)
    netCv = mk(cv.width, cv.height); b = netCv.getContext('2d'); b.setTransform(DPR, 0, 0, DPR, 0, 0); b.globalCompositeOperation = 'lighter'; b.lineWidth = 1;
    NET = [];
    for (var i = 0; i < NETN; i++) {
      var u = (i + 0.5) / NETN, P = 0.5 - 0.5 * Math.cos(Math.PI * (0.035 + 0.93 * u));
      var T = tangent(P); T.col = colP(P); T.grad = lineGrad(ctx, T, G.L, T.col, 0.2, 0.05); NET.push(T);
      b.strokeStyle = lineGrad(b, T, G.L, T.col, 0.2, 0.05); strokeTangent(b, T, G.L);
    }
    drawArch(b, 1);

    drops.length = 0; strings.length = 0; sparks.length = 0; flashes.length = 0; runners.length = 0;
    dust = [];
    var n = Math.round(clamp(W * H / 26000, 18, 54));
    for (i = 0; i < n; i++) dust.push({ P: lerp(0.14, 0.86, Math.random()), f: Math.random(), ph: Math.random() * 6.28, sp: lerp(0.008, 0.03, Math.random()), r: lerp(0.5, 1.5, Math.random()), w: lerp(0.4, 1.2, Math.random()) });
    skyTick = 0;
  }

  /* ---------- actors ---------- */
  var drops = [], strings = [], sparks = [], flashes = [], dust = [], runners = [];
  function spawnDrop() {
    var x = lerp(-0.03 * W, 1.03 * W, Math.random()), P = clamp((x - G.xL) / G.dW, 0, 1);
    var rain = Math.random() < P, z = 0.45 + 0.55 * Math.random(), base = clamp(H, 620, 980);
    var v = (rain ? lerp(1.0, 1.5, Math.random()) : lerp(0.6, 0.92, Math.random())) * base * (0.5 + 0.5 * z);
    var near = Math.random() < 0.035;
    if (near) { z = 1.7 + Math.random() * 0.9; v *= 1.5; }
    drops.push({ x: x, y: -20 - Math.random() * 60, v: v, z: z, rain: rain, near: near });
  }
  function impact(x, P, rain) {
    var T = tangent(P), col = rain ? BLUE : GOLD, n = outward(T), i, cnt = rain ? 2 : 1;
    if (sparks.length < 420) for (i = 0; i < cnt; i++) {
      var a = lerp(-1, 1, Math.random()), sp = lerp(50, rain ? 230 : 130, Math.random());
      sparks.push({ x: T.x, y: T.y - 1, vx: (n[0] * 0.75 + T.ux * a) * sp, vy: (n[1] * 0.75 + T.uy * a) * sp, t: 0, life: lerp(0.3, 0.7, Math.random()), rain: rain });
    }
    if (runners.length < G.maxRun && Math.random() < G.pRun && Math.abs(P - 0.5) > 0.015) runners.push({ P: T.P, v: lerp(20, 70, Math.random()), dir: P < 0.5 ? -1 : 1, rain: rain, t: 0, a: lerp(0.55, 1, Math.random()), sn: 1 });
    if (strings.length < G.maxStr && Math.random() < G.pStr) {
      var dir = Math.abs(T.uy) < 0.06 ? (Math.random() < 0.5 ? -1 : 1) : (T.uy > 0 ? 1 : -1), c2 = mix(col, CREAM, 0.18);
      strings.push({ T: T, col: c2, rain: rain, t: 0, life: lerp(1.9, 3.3, Math.random()), dir: dir, v0: lerp(140, 320, Math.random()), acc: lerp(900, 1700, Math.random()), grad: lineGrad(ctx, T, G.L, c2, 1, 0.045), amp: lerp(0.5, 1, Math.random()) });
      flashes.push({ x: T.x, y: T.y, t: 0, rain: rain });
    }
  }

  /* ---------- pointer: the rolling tangent ---------- */
  var rodP = 0.76, rodTarget = 0.5, lastPtr = -1e9, now = 0;
  function onPtr(e) {
    if (now < 2.4) return;
    var r = cv.getBoundingClientRect();
    rodTarget = clamp((e.clientX - r.left - G.xL) / G.dW, 0.03, 0.97); lastPtr = now;
  }
  hero.addEventListener('pointermove', onPtr, { passive: true });
  hero.addEventListener('pointerdown', onPtr, { passive: true });

  /* ---------- frame ---------- */
  var t0 = 0, last = 0, acc = 0, flashT = 3.5, flashAt = [], visible = true, running = false, skyTick = 0, slow = 0;
  function frame(ts) {
    if (!running) return;
    if (!last) last = ts;
    var raw = (ts - last) / 1000, dt = Math.min(0.05, raw); last = ts; now += dt;
    // if the device struggles, quietly lower the resolution and the amount of rain
    if (!bot && now > 4 && quality > 0) { slow = raw > 0.03 ? slow + 1 : Math.max(0, slow - 0.4); if (slow > 50) { quality--; slow = 0; layout(); } }
    step(dt); draw();
    requestAnimationFrame(frame);
  }
  function step(dt) {
    var i, d, s;
    acc += dt * G.rate * smooth(0.5, 3.2, now);
    while (acc >= 1) { acc -= 1; spawnDrop(); }
    for (i = drops.length - 1; i >= 0; i--) {
      d = drops[i]; d.y += d.v * dt;
      if (d.x > G.xL && d.x < G.xR) {
        var yd = domeY(d.x);
        if (d.y >= yd) { if (yd < H + 4 && !d.near) impact(d.x, (d.x - G.xL) / G.dW, d.rain); drops[i] = drops[drops.length - 1]; drops.pop(); continue; }
      }
      if (d.y > H + 60) { drops[i] = drops[drops.length - 1]; drops.pop(); }
    }
    for (i = strings.length - 1; i >= 0; i--) { s = strings[i]; s.t += dt; if (s.t > s.life) strings.splice(i, 1); }
    for (i = sparks.length - 1; i >= 0; i--) {
      s = sparks[i]; s.t += dt; s.vy += 820 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.t > s.life || (s.x > G.xL && s.x < G.xR && s.y > domeY(s.x) + 1.5)) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); }
    }
    for (i = flashes.length - 1; i >= 0; i--) { flashes[i].t += dt; if (flashes[i].t > 0.32) flashes.splice(i, 1); }
    for (i = runners.length - 1; i >= 0; i--) {
      s = runners[i]; s.t += dt;
      var sl = G.A * dhN(clamp(s.P, 0.002, 0.998)), sn = Math.sqrt(G.dW * G.dW + sl * sl);
      s.v += (60 + 900 * Math.abs(sl) / sn) * dt; s.P += s.dir * s.v * dt / sn; s.sn = sn;
      if (s.P < 0.003 || s.P > 0.997 || G.yB - G.A * hN(s.P) > H + 30) { runners[i] = runners[runners.length - 1]; runners.pop(); }
    }
    // the rolling tangent follows the pointer, otherwise it sways on its own
    var auto = 0.5 + 0.34 * Math.sin(now * 0.23 + 0.6) + 0.08 * Math.sin(now * 0.61 + 2.1);
    var target = lerp(rodTarget, auto, smooth(3.5, 6.5, now - lastPtr));
    rodP += (target - rodP) * (1 - Math.exp(-dt * 3.2));
    // distant lightning on the rainy side
    flashT -= dt;
    if (flashT <= 0) { flashAt = [now, now + lerp(0.09, 0.2, Math.random())]; flashT = lerp(6, 14, Math.random()); }
    for (i = 0; i < dust.length; i++) { d = dust[i]; d.f += d.sp * dt; if (d.f > 1) d.f -= 1; }
  }
  function lightning() {
    var e = 0, i, u;
    for (i = 0; i < flashAt.length; i++) { u = now - flashAt[i]; if (u >= 0 && u < 0.5) e += Math.exp(-u * 11) * (i ? 0.7 : 1); }
    return e;
  }
  function drawSky() {
    var c = skyX, i, g, hs = sky.width / W;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(bg, 0, 0);
    c.setTransform(hs, 0, 0, hs, 0, 0); c.globalCompositeOperation = 'lighter';
    var cw = Math.max(W * 1.25, 900), ch = H * 0.66, off;
    c.globalAlpha = 0.5; off = (now * 7) % cw; c.drawImage(cloudA, -off, -H * 0.03, cw, ch); c.drawImage(cloudA, cw - off, -H * 0.03, cw, ch);
    c.globalAlpha = 0.36; cw *= 1.7; off = (now * 15 + 300) % cw; c.drawImage(cloudB, -off, -H * 0.06, cw, ch * 1.15); c.drawImage(cloudB, cw - off, -H * 0.06, cw, ch * 1.15);
    // shafts of sun on the clear side
    c.globalAlpha = 1;
    var ox = -W * 0.16, oy = -H * 0.3, RL = 1.7 * Math.max(W, H);
    for (i = 0; i < 6; i++) {
      var th = 0.34 + i * 0.125 + 0.03 * Math.sin(now * 0.11 + i * 1.9), hw = 0.012 + 0.012 * ((i * 7) % 3), al = (0.035 + 0.03 * Math.sin(now * 0.17 + i * 2.3)) * (1 - i * 0.09);
      if (al <= 0.004) continue;
      g = c.createLinearGradient(ox, oy, ox + Math.cos(th) * RL, oy + Math.sin(th) * RL);
      g.addColorStop(0, 'rgba(240,196,120,' + al.toFixed(4) + ')'); g.addColorStop(0.3, 'rgba(240,196,120,' + (al * 0.8).toFixed(4) + ')'); g.addColorStop(0.72, 'rgba(240,196,120,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(ox, oy);
      c.lineTo(ox + Math.cos(th - hw) * RL, oy + Math.sin(th - hw) * RL); c.lineTo(ox + Math.cos(th + hw) * RL, oy + Math.sin(th + hw) * RL); c.closePath(); c.fill();
    }
    var le = lightning();
    if (le > 0.01) {
      g = c.createRadialGradient(W * 0.86, H * 0.05, 0, W * 0.86, H * 0.05, Math.max(W, H) * 0.62);
      g.addColorStop(0, 'rgba(150,186,255,' + (0.34 * le).toFixed(3) + ')'); g.addColorStop(1, 'rgba(150,186,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    return le;
  }
  function draw() {
    var i, d, s, T, a, g, n, pass;
    // sky: redrawn every other frame at half resolution (every frame while lightning flickers)
    if ((skyTick++ & 1) === 0 || lightning() > 0.01) drawSky();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(sky, 0, 0, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(room, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    var intro = now < 3.3 && !reduce;
    if (!intro) { ctx.drawImage(netCv, 0, 0); }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (intro) {
      // the net opens like an umbrella
      ctx.lineWidth = 1;
      for (i = 0; i < NET.length; i++) {
        T = NET[i]; a = smooth(0, 0.7, now - 0.15 - 2.0 * Math.abs(T.P - 0.5) * 2);
        if (a <= 0) continue; ctx.globalAlpha = a; ctx.strokeStyle = T.grad; strokeTangent(ctx, T, G.L);
      }
      drawArch(ctx, smooth(0.1, 2.6, now));
    }

    // dust in the light under the arch
    for (i = 0; i < dust.length; i++) {
      d = dust[i];
      var dx = G.xL + d.P * G.dW + Math.sin(now * 0.3 * d.w + d.ph) * 14, dy = lerp(Math.min(H, G.yB), domeY(dx) + 14, d.f);
      ctx.globalAlpha = (0.18 + 0.32 * (0.5 + 0.5 * Math.sin(now * d.w * 1.7 + d.ph))) * smooth(0, 0.12, d.f) * smooth(1, 0.8, d.f);
      ctx.drawImage(glowG, dx - d.r * 5, dy - d.r * 5, d.r * 10, d.r * 10);
    }

    // falling weather: gold for clear days, blue for rain
    ctx.save(); ctx.transform(1, 0, -0.035, 1, 0, 0);
    for (i = 0; i < drops.length; i++) {
      d = drops[i];
      var len, wd;
      if (d.near) { len = d.v * 0.11; wd = 5.5 * d.z; ctx.globalAlpha = 0.13; }
      else { len = d.v * (d.rain ? 0.05 : 0.058) * (0.7 + 0.5 * d.z); wd = (d.rain ? 2.6 : 3.2) * (0.55 + 0.75 * d.z); ctx.globalAlpha = d.rain ? 0.2 + 0.62 * d.z * d.z : 0.26 + 0.7 * d.z * d.z; }
      ctx.drawImage(d.rain ? strkB : strkG, d.x + 0.035 * d.y - wd / 2, d.y - len, wd, len);
    }
    ctx.restore();
    for (i = 0; i < drops.length; i++) { d = drops[i]; if (d.z < 0.72 || d.near) continue; ctx.globalAlpha = (d.rain ? 0.28 : 0.6) * d.z; var gs = d.rain ? 7 : 11; ctx.drawImage(d.rain ? glowB : glowG, d.x - gs / 2, d.y - gs / 2 - 1, gs, gs); }

    // beads of light trickling down the arch
    ctx.lineCap = 'round';
    for (pass = 0; pass < 4; pass++) {
      var rn = pass < 2, head = (pass & 1) === 1;
      ctx.beginPath();
      for (i = 0; i < runners.length; i++) {
        s = runners[i]; if (s.rain !== rn) continue;
        var tl = (14 + s.v * 0.085) / s.sn, Pa = clamp(s.P - s.dir * tl * (head ? 0.45 : 1), 0.003, 0.997), Pb = head ? s.P : clamp(s.P - s.dir * tl * 0.45, 0.003, 0.997), Pm = (Pa + Pb) / 2;
        var x1 = G.xL + Pa * G.dW, y1 = G.yB - G.A * hN(Pa), x2 = G.xL + Pm * G.dW, y2 = G.yB - G.A * hN(Pm), x3 = G.xL + Pb * G.dW, y3 = G.yB - G.A * hN(Pb);
        ctx.moveTo(x1, y1); ctx.quadraticCurveTo(2 * x2 - (x1 + x3) / 2, 2 * y2 - (y1 + y3) / 2, x3, y3);
      }
      ctx.globalAlpha = head ? 0.92 : 0.32; ctx.lineWidth = head ? 1.9 : 1.5; ctx.strokeStyle = rgba(mix(rn ? BLUE : GOLD, CREAM, head ? 0.4 : 0.1), 1); ctx.stroke();
    }
    for (i = 0; i < runners.length; i++) { s = runners[i]; ctx.globalAlpha = 0.75 * smooth(0, 0.12, s.t) * s.a; ctx.drawImage(s.rain ? glowB : glowG, G.xL + s.P * G.dW - 6, G.yB - G.A * hN(s.P) - 6, 12, 12); }

    // struck strings, and the light that runs off along them
    for (i = 0; i < strings.length; i++) {
      s = strings[i]; T = s.T;
      var env = smooth(0, 0.07, s.t) * Math.exp(-s.t / (s.life * 0.36)) * s.amp;
      ctx.globalAlpha = Math.min(1, env * 0.85); ctx.lineWidth = 1.1; ctx.strokeStyle = s.grad; strokeTangent(ctx, T, G.L);
      var dist = s.v0 * s.t + 0.5 * s.acc * s.t * s.t, sp = s.v0 + s.acc * s.t, tail = Math.min(70 + sp * 0.16, dist);
      var hx = T.x + T.ux * s.dir * dist, hy = T.y + T.uy * s.dir * dist;
      if (hx > -80 && hx < W + 80 && hy > -80 && hy < H + 80) {
        var tx = hx - T.ux * s.dir * tail, ty = hy - T.uy * s.dir * tail;
        var cf = smooth(0, 0.06, s.t) * (1 - smooth(s.life * 0.55, s.life, s.t));
        g = ctx.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, rgba(s.col, 0)); g.addColorStop(1, rgba(s.col, 0.95 * cf));
        ctx.globalAlpha = 1; ctx.lineWidth = 1.7; ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.globalAlpha = 0.9 * cf; ctx.drawImage(s.rain ? glowB : glowG, hx - 9, hy - 9, 18, 18);
      }
    }
    for (i = 0; i < flashes.length; i++) { s = flashes[i]; a = 1 - s.t / 0.32; var r = 14 + 46 * (s.t / 0.32); ctx.globalAlpha = a * a * 0.9; ctx.drawImage(s.rain ? glowB : glowG, s.x - r, s.y - r, r * 2, r * 2); }
    // splashes
    for (pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (i = 0; i < sparks.length; i++) { s = sparks[i]; if (s.rain !== (pass === 0)) continue; ctx.moveTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022); ctx.lineTo(s.x, s.y); }
      ctx.globalAlpha = 0.75; ctx.lineWidth = 1.15; ctx.strokeStyle = pass === 0 ? rgba(BLUE, 0.9) : rgba(GOLD, 0.95); ctx.stroke();
    }

    // the rolling tangent: one forecast, touching the arch at exactly one point
    T = tangent(rodP); a = reduce ? 1 : smooth(1.6, 3.4, now);
    if (a > 0) {
      ctx.strokeStyle = lineGrad(ctx, T, G.L * 0.8, CREAM, 1, 0.09);
      ctx.globalAlpha = 0.1 * a; ctx.lineWidth = 6; strokeTangent(ctx, T, G.L * 0.8);
      ctx.globalAlpha = 0.9 * a; ctx.lineWidth = 1.25; strokeTangent(ctx, T, G.L * 0.8);
      ctx.globalAlpha = 0.95 * a; ctx.drawImage(glowW, T.x - 17, T.y - 17, 34, 34);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(CREAM, 0.96 * a); ctx.beginPath(); ctx.arc(T.x, T.y, 2.6, 0, 6.2832); ctx.fill();
      n = outward(T);
      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(CREAM, 0.82 * a);
      ctx.fillText(Math.round(rodP * 100) + '%', clamp(T.x + n[0] * 24, 22, W - 22), Math.max(14, T.y + n[1] * 24));
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  function start() { if (running || !visible || reduce) return; running = true; last = 0; requestAnimationFrame(frame); }
  function init() {
    glowW = makeGlow(CREAM); glowG = makeGlow(GOLD); glowB = makeGlow(BLUE); strkG = makeStreak(GOLD); strkB = makeStreak(BLUE);
    cloudA = makeCloud(11, 384, 192, [112, 128, 178]); cloudB = makeCloud(29, 384, 192, [84, 100, 160]);
    layout();
    if (reduce) { now = 9; rodP = 0.64; draw(); }
    else {
      if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) start(); else running = false; }, { threshold: 0.02 }).observe(hero);
      document.addEventListener('visibilitychange', function () { if (document.hidden) running = false; else start(); });
      start();
    }
    var rz;
    window.addEventListener('resize', function () {
      clearTimeout(rz);
      rz = setTimeout(function () {
        var r = hero.getBoundingClientRect();
        // phones resize the viewport when the address bar hides: ignore small height changes
        if (Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 120) return;
        layout(); if (reduce) draw();
      }, 180);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
