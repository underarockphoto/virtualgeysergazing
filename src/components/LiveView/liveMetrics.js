/** Infrasound "right now": average F over the last 10 points (~10 s). */
export function currentF(pts) {
  const r = pts.filter((p) => Number.isFinite(p.F)).slice(-10);
  return r.length ? r.reduce((s, p) => s + p.F, 0) / r.length : null;
}

/** Seismic "right now": RMS of the newest 10 s of data in trace `y` (rate fs, nm/s), skipping the not-yet-arrived end. */
export function currentRms(y, fs) {
  if (!y) return null;
  let last = y.length - 1;
  while (last >= 0 && !Number.isFinite(y[last])) last--;
  let s = 0, c = 0;
  for (let i = Math.max(0, last - 10 * fs + 1); i <= last; i++) if (Number.isFinite(y[i])) { s += y[i] * y[i]; c++; }
  return c ? Math.sqrt(s / c) : null;
}

/** Time of the newest infrasound sample (ms). */
export function infrasoundDataEnd(view) {
  if (!view) return null;
  const { t0, fs, n } = view.grid;
  return t0 + ((n - 1) / fs) * 1000;
}
