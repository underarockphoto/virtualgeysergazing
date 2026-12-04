// The archive works things out once for the whole loaded range, then cuts them to the visible window.

/** Points inside [a, b]. */
export function sliceSeries(series, a, b) {
  return series.map(({ feed, pts }) => {
    const i0 = pts.findIndex((p) => p.t >= a);
    if (i0 < 0) return { feed, pts: [] };
    let i1 = i0;
    while (i1 < pts.length && pts[i1].t <= b) i1++;
    return { feed, pts: pts.slice(i0, i1) };
  });
}

/** The part of the whole-range seismic traces (which start at `fullStart`) inside [a, b]. */
export function sliceSet(set, fullStart, a, b) {
  if (!set) return null;
  const cut = (y) => {
    if (!y) return y;
    const i0 = Math.max(0, Math.round(((a - fullStart) / 1000) * set.fs));
    const i1 = Math.min(y.length, Math.round(((b - fullStart) / 1000) * set.fs) + 1);
    return y.subarray(i0, i1);
  };
  return { ...set, coverage: cut(set.coverage), traces: set.traces.map((t) => ({ ...t, y: cut(t.y) })) };
}

/** Highest F among the points (the visible window's peak). */
export function peakF(pts) {
  let m = -Infinity;
  for (const p of pts) if (Number.isFinite(p.F) && p.F > m) m = p.F;
  return m === -Infinity ? null : m;
}

/** Largest seismic amplitude (nm/s) in a trace. */
export function peakAbs(trace) {
  if (!trace) return null;
  let m = -Infinity;
  for (const v of trace.y) if (Number.isFinite(v) && Math.abs(v) > m) m = Math.abs(v);
  return m === -Infinity ? null : m;
}
