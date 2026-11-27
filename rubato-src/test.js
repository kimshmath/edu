// node rubato-src/test.js — checks of the page's mathematics against the numbers in the research logs
const fs = require('fs'), path = require('path'), assert = require('assert');
const C = require('./core.js');
const DATA = new Function(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8') + ';return DATA;')();
let n = 0;
const ok = (name, cond, info) => { n++; if (!cond) { console.error('FAIL', name, info === undefined ? '' : info); process.exitCode = 1; } else console.log('ok  ', name, info === undefined ? '' : info); };
const close = (a, b, tol) => Math.abs(a - b) <= tol;

// statistics
ok('median', C.median([3, 1, 2]) === 2 && C.median([4, 1, 2, 3]) === 2.5);
ok('ranks with ties', Array.from(C.ranks([10, 20, 10, 30])).join() === '1.5,3,1.5,4');
ok('spearman monotone', close(C.spearman([1, 2, 3, 4], [1, 8, 27, 64]), 1, 1e-12));
ok('linfit', (() => { const f = C.linfit([0, 1, 2], [1, 3, 5]); return close(f[0], 1, 1e-12) && close(f[1], 2, 1e-12); })());

// tempo maps
const T = C.cumTimes([1, 2, 1, 4]);
ok('timeAt / posAt inverse', [0.3, 1.5, 2.2, 3.9].every(s => close(C.posAt(T, C.timeAt(T, s)), s, 1e-12)));
ok('shear of a metronome is 0', close(C.shear(C.cumTimes([1, 1, 1, 1, 1, 1]), 3, 2), 0, 1e-12));
ok('shear = log ratio of halves', close(C.shear(T, 2, 2), Math.log(5 / 3), 1e-12));
ok('shear is invariant under affine changes of time', (() => {
  const U = Float64Array.from(T, t => 3.7 * t + 11);
  return close(C.shear(T, 2, 1.5), C.shear(U, 2, 1.5), 1e-12);
})());

// agreement between recordings of the mazurka (log: export_page.txt)
const rec = name => Float64Array.from(DATA.maz.recs.find(r => r.en === name).b, v => v / 1000);
const R39 = rec('Rubinstein 1939'), R66 = rec('Rubinstein 1966'), H49 = rec('Horowitz 1949'), O99 = rec('Ohlsson 1999');
const agree = (A, B) => [1, 3, 6, 12, 24, 48].map(m => C.spearman(C.shearSeries(A, m), C.shearSeries(B, m)));
const a1 = agree(R39, R66), a2 = agree(H49, O99);
ok('Rubinstein 1939 vs 1966', [0.74, 0.88, 0.89, 0.92, 0.72, 0.60].every((v, i) => close(a1[i], v, 0.011)), a1.map(v => v.toFixed(2)).join(' '));
ok('Horowitz 1949 vs Ohlsson 1999', [0.52, 0.70, 0.81, 0.90, 0.85, 0.92].every((v, i) => close(a2[i], v, 0.011)), a2.map(v => v.toFixed(2)).join(' '));
const d = []; for (let i = 12; i < 60; i++) d.push(R39[i + 1] - R39[i]);
ok('Rubinstein 1939, bars 5–20: longest / shortest beat 6.01', close(Math.max(...d) / Math.min(...d), 6.01, 0.03), (Math.max(...d) / Math.min(...d)).toFixed(3));
ok('five recordings, 417 beats, increasing', DATA.maz.recs.length === 5 && DATA.maz.recs.every(r => r.b.length === 417 && r.b.every((v, i) => i === 0 || v > r.b[i - 1])));
ok('mean beat durations', DATA.maz.mean.length === 416 && DATA.maz.nrec === 55);

// scatter data reproduce the paper's rank correlations
const rho = v => C.spearman(v.map(a => a[0]), v.map(a => a[1]));
const want = { pianists: [16, 0.759], gen: [36, 0.716], cond: [36, 0.808], halves: [71, 0.650], er: [26, 0.832], ed: [20, 0.328] };
for (const k in want) ok('scatter ' + k, DATA.sc[k].length === want[k][0] && close(rho(DATA.sc[k]), want[k][1], 0.0015), rho(DATA.sc[k]).toFixed(3));
ok('score table 195 units, rho 0.528', DATA.score.length === 195 && close(rho(DATA.score), 0.528, 0.0015), rho(DATA.score).toFixed(3));
const fit = C.linfit(DATA.score.map(a => a[0]), DATA.score.map(a => a[1]));
ok('score line, all 195 units: 0.63 + 0.54 x', close(fit[0], 0.63, 0.01) && close(fit[1], 0.54, 0.01), fit.map(v => v.toFixed(3)).join(' '));
const piano = DATA.score.filter(a => a[2] <= 4), fitP = C.linfit(piano.map(a => a[0]), piano.map(a => a[1]));
ok('score line, 138 piano pieces: 0.60 + 0.54 x (log texture_all.txt)', piano.length === 138 && close(fitP[0], 0.60, 0.01) && close(fitP[1], 0.54, 0.01), fitP.map(v => v.toFixed(3)).join(' '));
const meds = [0, 1, 2, 3, 4, 5, 6].map(g => C.median(DATA.score.filter(a => a[2] === g).map(a => a[1])));
ok('repertoire medians', [0.58, 0.60, 1.08, 1.37, 1.20, 0.67, 1.20].every((v, i) => close(meds[i], v, 0.006)), meds.map(v => v.toFixed(2)).join(' '));

// synthetic rubato: the estimator recovers the exponent that was put in
for (const beta of [0, 0.5, 1, 1.5, 2]) {
  const errs = [];
  for (let seed = 1; seed <= 12; seed++) {
    const u = Array.from(C.powerNoise(256, beta, seed), v => 0.14 * v);
    errs.push(C.circBeta(u, [1, 2, 4, 8, 16, 32]).beta - beta);
  }
  const m = C.median(errs), worst = Math.max(...errs.map(Math.abs));
  ok('1/f^' + beta + ' noise: recovered exponent', Math.abs(m) < 0.2 && worst < 0.45, 'median error ' + m.toFixed(3) + ', worst ' + worst.toFixed(3));
}
const u = C.powerNoise(256, 1, 3);
let mean = 0, v = 0; for (const x of u) mean += x; mean /= 256; for (const x of u) v += (x - mean) * (x - mean); v /= 256;
ok('power noise has zero mean and unit variance', Math.abs(mean) < 1e-9 && close(v, 1, 1e-9), v.toFixed(6));

// mazurka notes
const notes = DATA.maz.notes;
ok('139 bars of notes inside the bar', notes.length === 139 && notes.every(b => b.length % 4 === 0 && b.every((x, i) => i % 4 !== 0 || (x >= 0 && x < 180))));
ok('sonata data', DATA.son.length === 5 && DATA.son.every(s => s.s.length === s.sec[s.sec.length - 1][1]));
console.log(n + ' checks');
