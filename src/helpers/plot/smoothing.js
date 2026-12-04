import { AVG_SEC, ENV_SEC } from '../config';

/** Prefix sums of f(value) and of a count of finite values, so any window's mean is O(1). */
function prefix(n, valueAt, f) {
  const sum = new Float64Array(n + 1), cnt = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const v = valueAt(i), ok = Number.isFinite(v);
    sum[i + 1] = sum[i] + (ok ? f(v) : 0);
    cnt[i + 1] = cnt[i] + (ok ? 1 : 0);
  }
  return { sum, cnt };
}

/** Centred running mean of F over `width` points (1 point/s), skipping gaps; NaN stays NaN. */
export function runningMean(pts, width = AVG_SEC) {
  const n = pts.length, half = Math.floor(width / 2);
  const { sum, cnt } = prefix(n, (i) => pts[i].F, (v) => v);
  return pts.map((p, i) => {
    if (!Number.isFinite(p.F)) return { t: p.t, F: NaN };
    const a = Math.max(0, i - half), b = Math.min(n, i + half + 1);
    return { t: p.t, F: (sum[b] - sum[a]) / (cnt[b] - cnt[a]) };
  });
}

/** Running RMS of samples y (rate fs) over `sec` seconds. Returns index → RMS (NaN in a gap). */
export function runningRms(y, fs, sec = ENV_SEC) {
  const n = y.length, half = Math.floor((sec * fs) / 2);
  const { sum, cnt } = prefix(n, (i) => y[i], (v) => v * v);
  return (i) => {
    if (!Number.isFinite(y[i])) return NaN;
    const a = Math.max(0, i - half), b = Math.min(n, i + half + 1);
    return Math.sqrt((sum[b] - sum[a]) / (cnt[b] - cnt[a]));
  };
}
