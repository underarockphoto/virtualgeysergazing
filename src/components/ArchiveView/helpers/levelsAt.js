import { runningMean } from '../../../helpers/plot/smoothing';

/** Index of the point nearest t in a time-sorted list (1 point per second), or -1 if none within 2 s. */
function nearest(pts, t) {
  let lo = 0, hi = pts.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (pts[mid].t < t) lo = mid + 1; else hi = mid; }
  if (lo > 0 && Math.abs(pts[lo - 1].t - t) < Math.abs(pts[lo].t - t)) lo--;
  return Math.abs(pts[lo].t - t) <= 2000 ? lo : -1;
}

/**
 * Build a lookup of what the plot showed at a moment: each shown feature's running average (× noise,
 * the bold line) and the background noise (% and mPa). `series` = aimFeeds(...) for the whole range,
 * `noise` = noiseLevel points. Returns t → { feeds: [{ feed, F }] (loudest first), noise: { pct, mPa } | null }.
 */
export function makeLevelsAt(series, noise) {
  const smooth = series.map(({ feed, pts }) => ({ feed, pts: runningMean(pts) }));
  return (t) => {
    const feeds = smooth.map(({ feed, pts }) => {
      const i = nearest(pts, t);
      return { feed, F: i < 0 ? NaN : pts[i].F };
    }).sort((a, b) => (Number.isFinite(b.F) ? b.F : -1) - (Number.isFinite(a.F) ? a.F : -1));
    const j = nearest(noise, t);
    const n = j < 0 ? null : noise[j];
    return { feeds, noise: n && Number.isFinite(n.F) ? { pct: n.F, mPa: n.mPa } : null };
  };
}

//coment to force it to see