/**
 * Find stretches with no data, as [[fromMs, toMs], ...] inside the window [start, end].
 * `missing(i)` says whether sample i (time t0 + i/fs) has no data.
 * Anything in the window before the first sample or after the last one counts as missing too
 * (the right-hand end is usually the 10–30 s it takes new data to reach EarthScope).
 * Runs shorter than `minSec` are ignored.
 */
function missingRuns(missing, n, t0, fs, start, end, minSec = 0.5) {
  const dt = 1000 / fs, runs = [];
  let from = null;
  for (let i = 0; i <= n; i++) {
    const t = t0 + i * dt;
    if (i < n && missing(i)) { if (from === null) from = t; }
    else if (from !== null) { runs.push([from, t]); from = null; }
  }
  const first = t0, last = t0 + (n - 1) * dt;
  if (n === 0) return [[start, end]];
  if (first > start) runs.unshift([start, first]);
  if (last < end) runs.push([last, end]);
  return runs
    .map(([a, b]) => [Math.max(a, start), Math.min(b, end)])
    .filter(([a, b]) => b - a >= minSec * 1000);
}

/** Infrasound gaps: the beam needs every sensor, so a sample is missing if any sensor is. */
export function infrasoundGaps(view) {
  if (!view) return [];
  const { t0, fs, n, chans } = view.grid;
  const ys = Object.values(chans);
  return missingRuns((i) => ys.some((y) => !Number.isFinite(y[i])), n, t0, fs, view.start, view.end);
}

/** Seismic gaps from the traces' coverage (it starts at view.start; NaN where any channel is missing). */
export function seismicGaps(view, set) {
  if (!view) return [];
  if (!set?.coverage) return [[view.start, view.end]];
  const { coverage: y, fs } = set;
  return missingRuns((i) => !Number.isFinite(y[i]), y.length, view.start, fs, view.start, view.end);
}

/** Time of the newest infrasound sample (ms). */
export function infrasoundDataEnd(view) {
  if (!view) return null;
  const { t0, fs, n } = view.grid;
  return t0 + ((n - 1) / fs) * 1000;
}

/** Gaps cut to [a, b] so their shading stays inside the plot. */
export function clipGaps(gaps, a, b) {
  return gaps.filter(([x, y]) => y > a && x < b).map(([x, y]) => [Math.max(x, a), Math.min(y, b)]);
}
