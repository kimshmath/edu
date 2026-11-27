/* ═══════════════════════════════════════════════════════════════
   core — the mathematics of the page (also loaded by the node tests)
   A performance is an increasing array T: T[k] is the time (s) at which beat k sounds.
   A span is a point (b, a): midpoint b and half-length a, both in beats.
   ═══════════════════════════════════════════════════════════════ */
function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
function lerp(a, b, t) { return a + (b - a) * t; }
function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ─── statistics ─── */
function median(a) {
  const s = Array.from(a).sort((x, y) => x - y), n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : 0.5 * (s[n / 2 - 1] + s[n / 2])) : NaN;
}
/* robust variance: (1.4826 · median absolute deviation)² */
function rvar(a) {
  const m = median(a), d = Array.from(a, v => Math.abs(v - m)), s = 1.4826 * median(d);
  return s * s;
}
function ranks(a) {
  const n = a.length, idx = Array.from(a, (v, i) => i).sort((i, j) => a[i] - a[j]), r = new Float64Array(n);
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && a[idx[j + 1]] === a[idx[i]]) j++;
    for (let k = i; k <= j; k++) r[idx[k]] = 0.5 * (i + j) + 1;
    i = j + 1;
  }
  return r;
}
function pearson(x, y) {
  const n = x.length;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
  mx /= n; my /= n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxy / Math.sqrt(sxx * syy);
}
function spearman(x, y) { return pearson(ranks(x), ranks(y)); }
/* least squares y = a + b·x → [a, b] */
function linfit(x, y) {
  const n = x.length;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
  mx /= n; my /= n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); }
  const b = sxy / sxx;
  return [my - b * mx, b];
}

/* ─── tempo maps ─── */
/* beat durations → times of the beats (n durations → n + 1 times, starting at 0) */
function cumTimes(dur, scale) {
  const T = new Float64Array(dur.length + 1);
  for (let i = 0; i < dur.length; i++) T[i + 1] = T[i] + dur[i] * (scale || 1);
  return T;
}
/* performed time at score position s (beats; linear inside a beat; clamped to the piece) */
function timeAt(T, s) {
  const n = T.length - 1;
  if (s <= 0) return T[0];
  if (s >= n) return T[n];
  const k = Math.floor(s);
  return T[k] + (T[k + 1] - T[k]) * (s - k);
}
/* score position at performed time t (inverse of timeAt) */
function posAt(T, t) {
  const n = T.length - 1;
  if (t <= T[0]) return 0;
  if (t >= T[n]) return n;
  let lo = 0, hi = n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  return lo + (t - T[lo]) / (T[lo + 1] - T[lo]);
}
/* the shear of the span (b, a): log of (performed second half / performed first half) */
function shear(T, b, a) {
  const m = timeAt(T, b);
  return Math.log((timeAt(T, b + a) - m) / (m - timeAt(T, b - a)));
}
/* shears of all spans with half-length m beats centred on a beat */
function shearSeries(T, m) {
  const n = T.length - 1, out = new Float64Array(Math.max(0, n - 2 * m + 1));
  for (let b = m; b <= n - m; b++) out[b - m] = Math.log((T[b + m] - T[b]) / (T[b] - T[b - m]));
  return out;
}
/* exponent β: Var S(·, m) ∝ m^(β−1), robust variance, least squares in log₂ */
function betaFit(T, spans) {
  const xs = [], ys = [];
  for (const m of spans) { xs.push(Math.log2(m)); ys.push(Math.log2(rvar(shearSeries(T, m)))); }
  return 1 + linfit(xs, ys)[1];
}

/* ─── synthetic rubato ─── */
/* n samples of 1/f^β noise with unit variance: fixed amplitudes k^(−β/2), phases from the seed.
   The same seed gives the same phases for every β, so the curve morphs continuously with β. */
function powerNoise(n, beta, seed) {
  const rnd = mulberry32(seed), K = (n >> 1) - 1, ph = new Float64Array(K + 1), am = new Float64Array(K + 1), x = new Float64Array(n);
  let v = 0;
  for (let k = 1; k <= K; k++) { ph[k] = 2 * Math.PI * rnd(); am[k] = Math.pow(k, -beta / 2); v += 0.5 * am[k] * am[k]; }
  const w = 2 * Math.PI / n, sc = 1 / Math.sqrt(v);
  for (let t = 0; t < n; t++) {
    let s = 0;
    for (let k = 1; k <= K; k++) s += am[k] * Math.cos(w * k * t + ph[k]);
    x[t] = s * sc;
  }
  return x;
}
/* shears of a periodic sequence of log durations u, half-length m, at every position (wraps around) */
function circShear(u, m) {
  const n = u.length, c = new Float64Array(3 * n + 1), out = new Float64Array(n);
  for (let i = 0; i < 3 * n; i++) c[i + 1] = c[i] + Math.exp(u[i % n]);
  for (let b = 0; b < n; b++) { const B = b + n; out[b] = Math.log((c[B + m] - c[B]) / (c[B] - c[B - m])); }
  return out;
}
function circBeta(u, spans) {
  const xs = [], ys = [], vs = [];
  for (const m of spans) { const v = rvar(circShear(u, m)); xs.push(Math.log2(m)); ys.push(Math.log2(v)); vs.push(v); }
  const f = linfit(xs, ys);
  return { beta: 1 + f[1], fit: f, vars: vs };
}

if (typeof module !== 'undefined') module.exports = { clamp, lerp, ease, mulberry32, median, rvar, ranks, pearson, spearman, linfit, cumTimes, timeAt, posAt, shear, shearSeries, betaFit, powerNoise, circShear, circBeta };
