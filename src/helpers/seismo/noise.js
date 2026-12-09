import { sensorXY } from './beam';
import { AVG_SEC, NOISE_QUIET_MPA, NOISE_LOUD_MPA, SOUND_SPEED } from '../config';

const STEP_DEG = 15; // bearings tried

/**
 * How much incoherent noise (mostly wind) is on the array, as 0–100 %.
 * Wind is different at each sensor; a sound arrives as the same wave at all four. For each window the array
 * is aimed every 15° and the best-lined-up direction taken: what's left over once that beam is removed is
 * the incoherent part. Its RMS per sensor (mPa) goes on a log scale from NOISE_QUIET_MPA (0 %) to NOISE_LOUD_MPA (100 %),
 * smoothed over AVG_SEC like the infrasound averages.
 * Returns [{ t (ms), F: percent, mPa }] (F so it can use the same helpers as the infrasound lines); NaN in gaps.
 */
export function noiseLevel(grid, { windowSec = 3, stepSec = 1 } = {}) {
  const { t0, fs, n, chans } = grid;
  const xy = sensorXY(grid.sta);
  const locs = Object.keys(chans);
  const N = locs.length;
  if (N < 2) return [];
  const y = locs.map((l) => chans[l]);
  const w = Math.round(windowSec * fs), step = Math.round(stepSec * fs), half = Math.floor(w / 2);
  const centres = [];
  for (let c = half; c + Math.ceil(w / 2) <= n; c += step) centres.push(c);

  // per-sensor power (no aiming needed) and the best beam power over the bearings, per window
  const total = new Float64Array(centres.length), bestBeam = new Float64Array(centres.length), count = new Float64Array(centres.length);
  const ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let good = 1;
    for (let j = 0; j < N; j++) if (!Number.isFinite(y[j][i])) { good = 0; break; }
    ok[i] = good;
  }
  centres.forEach((c, k) => {
    let p = 0, cnt = 0;
    for (let i = c - half; i < c + Math.ceil(w / 2); i++) if (ok[i]) { for (let j = 0; j < N; j++) p += y[j][i] * y[j][i]; cnt++; }
    total[k] = p; count[k] = cnt;
  });

  const beam = new Float64Array(n);
  for (let deg = 0; deg < 360; deg += STEP_DEG) {
    const b = (deg * Math.PI) / 180, sx = -Math.sin(b) / SOUND_SPEED, sy = -Math.cos(b) / SOUND_SPEED;
    const d = locs.map((l) => (sx * xy[l].x + sy * xy[l].y) * fs);
    const i0 = d.map(Math.floor), fr = d.map((v, j) => v - i0[j]);
    beam.fill(NaN);
    for (let i = 0; i < n; i++) {
      if (!ok[i]) continue;
      let sum = 0, good = true;
      for (let j = 0; j < N; j++) {
        const a = i + i0[j];
        if (a < 0 || a + 1 >= n) { good = false; break; }
        const v = y[j][a] * (1 - fr[j]) + y[j][a + 1] * fr[j];
        if (!Number.isFinite(v)) { good = false; break; }
        sum += v;
      }
      if (good) beam[i] = sum / N;
    }
    centres.forEach((c, k) => {
      let p = 0;
      for (let i = c - half; i < c + Math.ceil(w / 2); i++) { const v = beam[i]; if (Number.isFinite(v)) p += v * v; }
      if (p > bestBeam[k]) bestBeam[k] = p;
    });
  }

  // incoherent RMS per sensor: (total − N·beam) spread over N − 1 degrees of freedom
  const raw = centres.map((c, k) => {
    const t = t0 + (c / fs) * 1000;
    if (count[k] < 0.9 * w) return { t, mPa: NaN };
    const rest = Math.max(0, total[k] - N * bestBeam[k]);
    return { t, mPa: Math.sqrt(rest / (N * count[k]) * N / (N - 1)) * 1000 };
  });

  // smooth, then put on the 0–100 % scale
  const span = Math.log(NOISE_LOUD_MPA / NOISE_QUIET_MPA), halfAvg = Math.floor(AVG_SEC / 2);
  return raw.map((p, i) => {
    if (!Number.isFinite(p.mPa)) return { t: p.t, F: NaN, mPa: NaN };
    let s = 0, cnt = 0;
    for (let k = Math.max(0, i - halfAvg); k <= Math.min(raw.length - 1, i + halfAvg); k++) {
      if (Number.isFinite(raw[k].mPa)) { s += raw[k].mPa; cnt++; }
    }
    const mPa = s / cnt;
    return { t: p.t, F: Math.min(100, Math.max(0, (100 * Math.log(mPa / NOISE_QUIET_MPA)) / span)), mPa };
  });
}

/** The noise points inside the view (for the plot). */
export const noiseInView = (view) => (view ? noiseLevel(view.grid).filter((p) => p.t >= view.start && p.t <= view.end) : []);
