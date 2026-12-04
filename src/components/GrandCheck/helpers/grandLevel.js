// Grand level from the YGH infrasound array: download, filter, aim a beam at Grand (275°),
// and return one value per second. Pure functions apart from fetchGrandWindow.
import * as sp from 'seisplotjs';

export const GRAND_BEARING = 275;
export const FS = 100;                       // HDF sample rate (Hz)
const C = 335;                               // sound speed (m/s)
const LAT0 = 44.4664, LON0 = -110.83074;
// sensor positions and gains (counts per Pa), WY.YGH.0x.HDF, valid from 2026-07-21
export const SENSORS = {
  '01': { lat: 44.4664,  lon: -110.83074, gain: 11000 },
  '02': { lat: 44.46622, lon: -110.83088, gain: 11000 },
  '03': { lat: 44.46653, lon: -110.83084, gain: 12000 },
  '04': { lat: 44.46631, lon: -110.83044, gain: 12120 },
};
const LOCS = ['01', '02', '03', '04'];
const POS = LOCS.map((l) => {
  const s = SENSORS[l];
  return [(s.lon - LON0) * 111320 * Math.cos((LAT0 * Math.PI) / 180), (s.lat - LAT0) * 110540];
});
// 4th-order Butterworth band-pass 0.8–8 Hz at 100 Hz, as second-order sections [b0 b1 b2 a0 a1 a2]
const SOS = [
  [1.54382612e-3, 3.08765224e-3, 1.54382612e-3, 1, -1.343296, 0.471994723],
  [1, 2, 1, 1, -1.53047979, 0.737182195],
  [1, -2, 1, 1, -1.89626568, 0.899716489],
  [1, -2, 1, 1, -1.96513467, 0.967724706],
];
const BEARS = Array.from({ length: 72 }, (_, i) => i * 5);
export const WINDOW_BEFORE_S = 600, WINDOW_AFTER_S = 2100;   // −10 / +35 min around the entered time

const DQ = 'https://service.earthscope.org/fdsnws/dataselect/1/query';
const iso = (ms) => new Date(ms).toISOString().slice(0, 19);

/** Download −10/+35 min of the four infrasound channels around `timeMs` (UTC ms). */
export async function fetchGrandWindow(timeMs, signal) {
  const startMs = timeMs - WINDOW_BEFORE_S * 1000, endMs = timeMs + WINDOW_AFTER_S * 1000;
  const url = `${DQ}?net=WY&sta=YGH&loc=*&cha=HDF&start=${iso(startMs)}&end=${iso(endMs)}&nodata=404`;
  const res = await fetch(url, { signal });
  if (res.status === 404 || res.status === 204) throw new Error('EarthScope has no data for that time yet.');
  if (!res.ok) throw new Error(`EarthScope returned HTTP ${res.status}.`);
  return parseMiniseed(await res.arrayBuffer(), startMs, endMs);
}

/** miniSEED bytes → { startMs, n, traces: {loc: Float64Array (Pa)}, gapFrac: {loc: 0–1} } on a common 100 Hz grid. */
export function parseMiniseed(buf, startMs, endMs) {
  const recs = sp.miniseed.parseDataRecords(buf);
  const n = Math.round(((endMs - startMs) / 1000) * FS);
  const traces = {}, filled = {};
  for (const l of LOCS) { traces[l] = new Float64Array(n); filled[l] = new Uint8Array(n); }
  for (const r of recs) {
    const h = r.header;
    const loc = (h.locCode ?? '').trim();
    if (h.chanCode !== 'HDF' || !traces[loc]) continue;
    const y = r.decompress();
    const t0 = h.startTime.toMillis();
    const i0 = Math.round(((t0 - startMs) / 1000) * FS);
    const g = SENSORS[loc].gain;
    for (let k = 0; k < y.length; k++) {
      const i = i0 + k;
      if (i >= 0 && i < n) { traces[loc][i] = y[k] / g; filled[loc][i] = 1; }
    }
  }
  const gapFrac = {};
  for (const l of LOCS) {
    let m = 0, c = 0;
    for (let i = 0; i < n; i++) if (filled[l][i]) { m += traces[l][i]; c++; }
    m = c ? m / c : 0;
    for (let i = 0; i < n; i++) traces[l][i] = filled[l][i] ? traces[l][i] - m : 0;
    gapFrac[l] = 1 - c / n;
  }
  return { startMs, n, traces, gapFrac };
}

function sosfilt(x) {
  let y = Float64Array.from(x);
  for (const [b0, b1, b2, , a1, a2] of SOS) {
    let z1 = 0, z2 = 0;
    const out = new Float64Array(y.length);
    for (let i = 0; i < y.length; i++) {
      const v = y[i], o = b0 * v + z1;
      z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o; out[i] = o;
    }
    y = out;
  }
  return y;
}
function filtfilt(x) {
  const p = Math.min(600, x.length - 1), n = x.length;
  const ext = new Float64Array(n + 2 * p);
  for (let i = 0; i < p; i++) { ext[i] = 2 * x[0] - x[p - i]; ext[n + p + i] = 2 * x[n - 1] - x[n - 2 - i]; }
  ext.set(x, p);
  const f = sosfilt(ext).reverse();
  return sosfilt(f).reverse().subarray(p, p + n);
}

/** Per-second beam toward Grand plus the best-bearing scan. */
export function grandBeam(win) {
  const X = LOCS.map((l) => filtfilt(win.traces[l]));
  const n = win.n, ns = Math.floor(n / FS);
  const raw = new Float64Array(ns), semb = new Float64Array(ns);
  const bestBear = new Int16Array(ns), bestSemb = new Float64Array(ns);
  for (const b of BEARS) {
    const u = [Math.sin((b * Math.PI) / 180), Math.cos((b * Math.PI) / 180)];
    const d = POS.map((p) => -(p[0] * u[0] + p[1] * u[1]) / C);
    const dmin = Math.min(...d);
    const sh = d.map((v) => Math.round((v - dmin) * FS));
    const k = Math.floor((n - Math.max(...sh)) / FS);
    for (let s = 0; s < k; s++) {
      let pb = 0, pa = 0;
      for (let j = 0; j < FS; j++) {
        let sum = 0;
        for (let c = 0; c < 4; c++) { const v = X[c][sh[c] + s * FS + j]; sum += v; pa += v * v; }
        const m = sum / 4; pb += m * m;
      }
      pb /= FS; pa /= 4 * FS;
      const S = pa > 0 ? pb / pa : 0;
      if (b === GRAND_BEARING) { raw[s] = Math.sqrt(pb * S) * 1000; semb[s] = S; }
      if (S > bestSemb[s]) { bestSemb[s] = S; bestBear[s] = b; }
    }
  }
  const fromG = new Uint8Array(ns);
  for (let s = 0; s < ns; s++) {
    const dd = Math.abs((((bestBear[s] - GRAND_BEARING + 180) % 360) + 360) % 360 - 180);
    fromG[s] = dd <= 15 && bestSemb[s] > 0.4 ? 1 : 0;
  }
  return { startMs: win.startMs, raw, semb, fromG };
}
