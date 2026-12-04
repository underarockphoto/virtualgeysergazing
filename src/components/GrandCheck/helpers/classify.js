// Normalising the Grand level, measuring a dip, and scoring it against the reference set.
const median = (a) => { const s = Array.from(a).filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return NaN; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, q) => { const s = Array.from(a).filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return NaN; const i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
function medfilt(x, w) { const h = w >> 1, o = new Float64Array(x.length); for (let i = 0; i < x.length; i++) o[i] = median(x.slice(Math.max(0, i - h), Math.min(x.length, i + h + 1))); return o; }
function boxfilt(x, w) { const o = new Float64Array(x.length), h = w >> 1; for (let i = 0; i < x.length; i++) { let s = 0, c = 0; for (let j = i - h; j < i - h + w; j++) { const k = Math.min(x.length - 1, Math.max(0, j)); s += x[k]; c++; } o[i] = s / c; } return o; }

export const PAUSE_WINDOW_S = 120;  // ± seconds kept around a dip for the reference overlay

/** Turn the per-second beam into a 0 (background) – 1 (eruption) level; logged time sits at index 600. */
export function normalise(beam, loggedIdx = 600) {
  const r = medfilt(beam.raw, 5), n = r.length;
  const lr = Array.from(r, (v) => Math.log(Math.max(v, 1e-3)));
  const step = (lo, hi, sign, w = 45) => {
    let best = -Infinity, bi = null;
    for (let i = Math.max(lo, w); i < Math.min(hi, n - w); i++) {
      const s = sign * (median(lr.slice(i, i + w)) - median(lr.slice(i - w, i)));
      if (s > best) { best = s; bi = i; }
    }
    return bi;
  };
  const onset = step(loggedIdx - 420, loggedIdx + 300, 1);
  const end = step(onset + 240, onset + 960, -1);
  const pre = r.slice(Math.max(0, onset - 420), onset - 30);
  const post = r.slice(Math.min(n - 1, end + 150), Math.min(n, end + 600));
  const bg = Math.min(pre.length > 30 ? median(pre) : Infinity, post.length > 30 ? pct(post, 0.3) : Infinity);
  const plateau = median(r.slice(onset + 60, end - 30));
  const sm = boxfilt(r, 10);
  const L = Array.from(sm, (v) => (v - bg) / (plateau - bg));
  let g = 0, c = 0;
  for (let i = onset + 60; i < end - 30; i++) { g += beam.fromG[i]; c++; }
  return { L, onset, end, bg, plateau, snr: plateau / bg, from275: c ? g / c : 0, fromG: beam.fromG, startMs: beam.startMs };
}

/** Measure the dip nearest a clicked second: snap to the lowest point within ±20 s, then centre on its half-depth width. */
export function measureDip(norm, clickIdx) {
  const { L, fromG, onset } = norm, n = L.length;
  let c = clickIdx;
  for (let i = Math.max(0, clickIdx - 20); i <= Math.min(n - 1, clickIdx + 20); i++) if (L[i] < L[c]) c = i;
  const min = L[c], h = 1 - (1 - min) / 2;
  let a = c, b = c;
  while (a > 0 && L[a] < h) a--;
  while (b < n - 1 && L[b] < h) b++;
  const centre = Math.round((a + b) / 2);
  let peakAfter = -Infinity;
  for (let i = b; i < Math.min(n, b + 90); i++) peakAfter = Math.max(peakAfter, L[i]);
  let g = 0, k = 0;
  for (let i = Math.max(0, c - 10); i <= Math.min(n - 1, c + 10); i++) { g += fromG[i]; k++; }
  let gAfter = 0, kAfter = 0;
  for (let i = b; i < Math.min(n, b + 30); i++) { gAfter += fromG[i]; kAfter++; }
  const trace = [];
  for (let l = -PAUSE_WINDOW_S; l <= PAUSE_WINDOW_S; l++) { const i = centre + l; trace.push(i >= 0 && i < n ? Math.round(L[i] * 100) / 100 : null); }
  return {
    centreIdx: centre, minIdx: c, startIdx: a, endIdx: b,
    min: +min.toFixed(3), width: b - a, peakAfter: +peakAfter.toFixed(3),
    fromGrandAtBottom: +(g / k).toFixed(2), fromGrandAfter: +(gAfter / kAfter).toFixed(2),
    minutesAfterOnset: +((centre - onset) / 60).toFixed(2), trace,
  };
}

// ---- scoring ---------------------------------------------------------------------------
// Each class is modelled as an independent normal on depth (lowest level) and log width,
// with spreads floored so a small reference set can't claim near-certainty.
const FLOOR = { min: 0.08, logW: 0.25 };
function stats(rows) {
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = (a, m) => Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, a.length - 1));
  const mins = rows.map((r) => r.min), lw = rows.map((r) => Math.log(r.width));
  const mM = mean(mins), mW = mean(lw);
  return { n: rows.length, min: [mM, Math.max(FLOOR.min, sd(mins, mM))], logW: [mW, Math.max(FLOOR.logW, sd(lw, mW))],
           range: { min: [Math.min(...mins), Math.max(...mins)], width: [Math.min(...rows.map((r) => r.width)), Math.max(...rows.map((r) => r.width))] } };
}
const logpdf = (x, [m, s]) => -0.5 * ((x - m) / s) ** 2 - Math.log(s);

export function referenceStats(reference) {
  return { pause: stats(reference.filter((r) => r.kind === 'pause')), slowdown: stats(reference.filter((r) => r.kind === 'slowdown')) };
}

/** P(pause) for a measured dip, plus the caveats that should temper it. */
export function score(dip, norm, reference) {
  const st = referenceStats(reference);
  const lp = logpdf(dip.min, st.pause.min) + logpdf(Math.log(Math.max(dip.width, 1)), st.pause.logW);
  const ls = logpdf(dip.min, st.slowdown.min) + logpdf(Math.log(Math.max(dip.width, 1)), st.slowdown.logW);
  const raw = 1 / (1 + Math.exp(ls - lp));
  // Sample-size cap (rule of succession): with n examples of the smaller class we can't claim more than 1 − 1/(n+2).
  const cap = 1 - 1 / (Math.min(st.pause.n, st.slowdown.n) + 2);
  const pPause = Math.min(cap, Math.max(1 - cap, raw));
  const caveats = [];
  const warn = (level, text) => caveats.push({ level, text });
  // data quality
  if (norm.snr < 2.5) warn('serious', `Grand is only ${norm.snr.toFixed(1)}× the background, so the level is noisy. In the reference set, windows below 2.5× were left out.`);
  if (norm.from275 < 0.6) warn('serious', `Only ${Math.round(norm.from275 * 100)}% of the eruption sound came from Grand's direction. Wind or another geyser is probably mixed in.`);
  else if (norm.from275 < 0.75) warn('warning', `${Math.round(norm.from275 * 100)}% of the eruption sound came from Grand's direction, a bit low. Some of the level may be wind.`);
  // where the dip sits
  if (dip.minutesAfterOnset < 0) warn('serious', 'The selected point is before the acoustic onset, so it is not inside the eruption.');
  else if (dip.minutesAfterOnset < 6) warn('warning', `The dip is ${dip.minutesAfterOnset.toFixed(1)} min after onset. Every reference pause came 7.5–11 min in, so a pause this early would be unusual.`);
  if (dip.min > 0.25 && dip.peakAfter < 0.75) warn('warning', 'The level never got back to full strength after this dip, so it may be the end of the eruption rather than a slowdown.');
  if (dip.min <= 0.25 && dip.peakAfter < 0.75) warn('warning', `After the dip the level only reached ${dip.peakAfter.toFixed(2)}. A second burst normally comes back to 0.75 or more.`);
  if (dip.min <= 0.25 && dip.fromGrandAfter < 0.5) warn('warning', 'The sound after the dip mostly came from another direction, so the "second burst" may not be Grand.');
  // reference coverage
  const R = (k) => st[k].range;
  const inside = (v, [lo, hi]) => v >= lo && v <= hi;
  if (!inside(dip.min, [R('pause').min[0], R('slowdown').min[1]]) || !inside(dip.width, [Math.min(R('pause').width[0], R('slowdown').width[0]), Math.max(R('pause').width[1], R('slowdown').width[1])]))
    warn('info', 'This dip is outside the range of the reference set, so the percentage is an extrapolation.');
  if (dip.min > R('pause').min[1] && dip.min < R('slowdown').min[0]) warn('info', `The depth (${dip.min.toFixed(2)}) falls in the gap between the deepest slowdown and the shallowest pause seen so far. Treat this one as uncertain and check the webcam.`);
  warn('info', `Based on ${st.pause.n} verified pauses and ${st.slowdown.n} slowdowns, so confidence is capped at ${Math.round(cap * 100)}%. The cap rises as you add verified eruptions.`);
  return { pPause, cap, call: pPause >= 0.5 ? 'pause' : 'slowdown', confidence: Math.max(pPause, 1 - pPause), caveats, stats: st };
}
