import { sensorsOf, filterToPa } from './infrasound';
import { INFRA_BAND, SOUND_SPEED } from '../config';

/** A station's sensor positions in metres relative to its sensor 01: x = east, y = north */
export function sensorXY(sta = 'YGH') {
  const sensors = sensorsOf(sta);
  const ref = sensors['01'];
  const mPerDegLon = 111320 * Math.cos((ref.lat * Math.PI) / 180);
  const out = {};
  for (const [loc, s] of Object.entries(sensors)) {
    out[loc] = { x: (s.lon - ref.lon) * mPerDegLon, y: (s.lat - ref.lat) * 111140 };
  }
  return out;
}

/**
 * Put the filtered sensors on one shared time grid (NaN where a sensor has no data).
* Returns { sta, t0 (ms, UTC), fs, n, chans: { '01': Float64Array, ... } }.
 */
export function toCommonGrid(filteredList) {
  const fs = filteredList[0].sampleRate;
  const t0 = Math.min(...filteredList.map((s) => s.startTime.toMillis()));
  const tEnd = Math.max(...filteredList.map((s) => s.endTime.toMillis()));
  const n = Math.round(((tEnd - t0) / 1000) * fs) + 1;
  const chans = {};
  for (const seis of filteredList) {
    const y = new Float64Array(n).fill(NaN);
    for (const seg of seis.segments) {
      const i0 = Math.round(((seg.startTime.toMillis() - t0) / 1000) * fs);
      const d = seg.y;
      for (let k = 0; k < d.length; k++) if (i0 + k >= 0 && i0 + k < n) y[i0 + k] = d[k];
    }
    chans[seis.locationCode] = y;
  }
  return { sta: filteredList[0].stationCode, t0, fs, n, chans };
}

// One filtered grid per band, built the first time a feed asks for it and kept with its raw data
// (keyed on view.infraRaw, so copies of a view such as the archive's window share it).
const bandGrids = new WeakMap();

/**
 * The four sensors filtered to `band` ([low, high] Hz) and lined up. `view` = { grid, infraRaw } from the loaders:
 * the default band is `view.grid` itself; any other band is filtered from `view.infraRaw` once and remembered.
 */
export function gridForBand(view, band = INFRA_BAND) {
  if (band[0] === INFRA_BAND[0] && band[1] === INFRA_BAND[1]) return view.grid;
  if (!view.infraRaw) return view.grid;
  let byBand = bandGrids.get(view.infraRaw);
  if (!byBand) bandGrids.set(view.infraRaw, (byBand = new Map()));
  const key = band.join('-');
  if (!byBand.has(key)) byBand.set(key, toCommonGrid(view.infraRaw.map((s) => filterToPa(s, band[0], band[1]))));
  return byBand.get(key);
}

/** Shift by a fractional number of samples: out[i] = x[i + d] (linear interpolation) */
function shift(x, d) {
  const n = x.length, out = new Float64Array(n).fill(NaN);
  const i0 = Math.floor(d), frac = d - i0;
  for (let i = 0; i < n; i++) {
    const a = i + i0;
    if (a >= 0 && a + 1 < n) out[i] = x[a] * (1 - frac) + x[a + 1] * frac;
  }
  return out;
}

/**
 * Aim the array at `bearingDeg` (clockwise from north) and compute F and beam level
 * in sliding windows. Returns [{ t (ms), F, mPa }, ...].
 */
export function beamF(grid, bearingDeg, { speed = SOUND_SPEED, windowSec = 3, stepSec = 1 } = {}) {
  const { t0, fs, n, chans } = grid;
  const xy = sensorXY(grid.sta);
  const locs = Object.keys(chans);
  const N = locs.length;
  const b = (bearingDeg * Math.PI) / 180;
  const sx = -Math.sin(b) / speed, sy = -Math.cos(b) / speed;
  const aligned = locs.map((loc) => shift(chans[loc], (sx * xy[loc].x + sy * xy[loc].y) * fs));
  const beamPow = new Float64Array(n), restPow = new Float64Array(n), ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0, good = true;
    for (let j = 0; j < N; j++) { const v = aligned[j][i]; if (!Number.isFinite(v)) { good = false; break; } sum += v; }
    if (!good) continue;
    const beam = sum / N;
    let rest = 0;
    for (let j = 0; j < N; j++) { const d = aligned[j][i] - beam; rest += d * d; }
    beamPow[i] = beam * beam; restPow[i] = rest; ok[i] = 1;
  }
  const w = Math.round(windowSec * fs), step = Math.round(stepSec * fs), out = [];
  for (let c = Math.floor(w / 2); c + Math.ceil(w / 2) <= n; c += step) {
    let pb = 0, pr = 0, cnt = 0;
    for (let i = c - Math.floor(w / 2); i < c + Math.ceil(w / 2); i++) if (ok[i]) { pb += beamPow[i]; pr += restPow[i]; cnt++; }
    const t = t0 + (c / fs) * 1000;
    if (cnt < 0.9 * w) out.push({ t, F: NaN, mPa: NaN });
    else out.push({ t, F: ((N - 1) * N * pb) / pr, mPa: Math.sqrt(pb / cnt) * 1000 });
  }
  return out;
}
