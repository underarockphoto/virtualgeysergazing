// Seismic spectrograms: how hard the ground shakes at each pitch, over the loaded range, for any trace.
// Each column is a Hann-windowed FFT of the three channels (about 5 s long); the vertical (Pzz), north (Pnn),
// east (Pee) power and the north–east cross power (Cne) are kept, so a horizontal trace along any bearing
// (c²·Pnn + s²·Pee + 2cs·Cne) or the three combined can be drawn without going back to the samples.
// Colour is × that pitch's quiet level (its 20th percentile over the loaded range), as amplitude.
import { fft } from '../../components/SpectrogramView/helpers/fft';
import { bandGrid } from '../seismicTraces';

export const SEIS_SPEC = { FMIN: 0.5, FMAX: 25, WIN_SEC: 5, MAX_COLS: 12000, BG_PCT: 20 };

const stores = new WeakMap(); // seisRaw → store

/**
 * The store for `view`'s seismic data: { t (column centres, ms), f (Hz), nb, nc, Pzz, Pnn, Pee, Cne, done, fs }.
 * Columns are worked out by workSeis(store, ms); `done` counts how many are finished.
 */
export function seisSpectraFor(view) {
  if (!view?.seisRaw) return null;
  if (stores.has(view.seisRaw)) return stores.get(view.seisRaw);
  const fs = view.seisRaw[0]?.sampleRate ?? 100;
  const hiHz = Math.min(45, 0.45 * fs);
  const grid = bandGrid(view, [0.3, hiHz]);
  const { HHZ: z, HHN: n, HHE: e } = grid.chans;
  const len = (z ?? n ?? e)?.length ?? 0;
  let N = 1; while (N < SEIS_SPEC.WIN_SEC * fs) N *= 2;
  const df = fs / N;
  const k0 = Math.max(2, Math.floor(SEIS_SPEC.FMIN / df)), k1 = Math.min(N / 2 - 2, Math.ceil(Math.min(SEIS_SPEC.FMAX, hiHz) / df));
  const nb = k1 - k0 + 1;
  const rangeSec = len / fs;
  const hop = Math.max(Math.round(fs), Math.ceil((rangeSec / SEIS_SPEC.MAX_COLS) * fs)); // ≥ 1 s
  const nc = len > N ? Math.floor((len - N) / hop) + 1 : 0;
  const f = new Float64Array(nb);
  for (let k = 0; k < nb; k++) f[k] = (k0 + k) * df;
  const t = new Float64Array(nc);
  for (let c = 0; c < nc; c++) t[c] = grid.t0 + ((c * hop + N / 2) / fs) * 1000;
  const win = new Float64Array(N);
  let wsum = 0;
  for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)); wsum += win[i] * win[i]; }
  const mk = () => new Float32Array(nc * nb).fill(NaN);
  const store = {
    fs, N, hop, k0, nb, nc, f, t, win, wsum, z, n, e, done: 0,
    Pzz: mk(), Pnn: mk(), Pee: mk(), Cne: mk(), bg: new Map(),
    stepMs: (hop / fs) * 1000,
  };
  stores.set(view.seisRaw, store);
  return store;
}

const re = { z: null, n: null, e: null }, im = { z: null, n: null, e: null };
/** One channel's windowed FFT at sample i0 into re[k], im[k]; false if any sample is missing. */
function spectrum(y, i0, s, key) {
  if (!y) return false;
  if (!re[key] || re[key].length !== s.N) { re[key] = new Float64Array(s.N); im[key] = new Float64Array(s.N); }
  const r = re[key], m = im[key];
  let mean = 0;
  for (let i = 0; i < s.N; i++) { const v = y[i0 + i]; if (!Number.isFinite(v)) return false; mean += v; }
  mean /= s.N;
  for (let i = 0; i < s.N; i++) { r[i] = (y[i0 + i] - mean) * s.win[i]; m[i] = 0; }
  fft(r, m);
  return true;
}

/** Work out columns for about `ms` milliseconds. Returns true while there is more to do. */
export function workSeis(s, ms) {
  if (!s || s.done >= s.nc) return false;
  const tEnd = performance.now() + ms, norm = 2 / (s.fs * s.wsum); // one-sided power spectral density, (nm/s)²/Hz
  while (s.done < s.nc) {
    const c = s.done, i0 = c * s.hop;
    const hz = spectrum(s.z, i0, s, 'z'), hn = spectrum(s.n, i0, s, 'n'), he = spectrum(s.e, i0, s, 'e');
    // each pitch averaged with its neighbours (¼, ½, ¼): a single FFT's power is very speckly
    const sm = (f, b) => 0.25 * f(b - 1) + 0.5 * f(b) + 0.25 * f(b + 1);
    const pz = (b) => re.z[b] ** 2 + im.z[b] ** 2, pn = (b) => re.n[b] ** 2 + im.n[b] ** 2, pe = (b) => re.e[b] ** 2 + im.e[b] ** 2;
    const cne = (b) => re.n[b] * re.e[b] + im.n[b] * im.e[b];
    for (let k = 0; k < s.nb; k++) {
      const b = s.k0 + k, o = c * s.nb + k;
      if (hz) s.Pzz[o] = sm(pz, b) * norm;
      if (hn) s.Pnn[o] = sm(pn, b) * norm;
      if (he) s.Pee[o] = sm(pe, b) * norm;
      if (hn && he) s.Cne[o] = sm(cne, b) * norm;
    }
    s.done++;
    if ((c & 31) === 0 && performance.now() > tEnd) break;
  }
  return s.done < s.nc;
}

/** A trace's power at column c, bin k: by its motion (comp z/n/e/h/hum/3d) and bearing (az). NaN if missing. */
export function powerFn(s, trace, az) {
  const r = (((trace.az ?? az) ?? 0) * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
  switch (trace.comp) {
    case 'z': return (o) => s.Pzz[o];
    case 'n': return (o) => s.Pnn[o];
    case 'e': return (o) => s.Pee[o];
    case 'h': case 'hum': case 'artscore': return (o) => co * co * s.Pnn[o] + si * si * s.Pee[o] + 2 * co * si * s.Cne[o];
    case '3d': return (o) => s.Pzz[o] + s.Pnn[o] + s.Pee[o];
    default: return null;
  }
}

/** Each pitch's quiet level for a trace (its BG_PCT percentile over the finished columns), kept until more finish. */
export function quietLevel(s, trace, az) {
  const key = `${trace.comp}|${trace.az ?? az}`;
  const have = s.bg.get(key);
  if (have && have.done === s.done) return have.q;
  const P = powerFn(s, trace, az), q = new Float64Array(s.nb).fill(NaN);
  const step = Math.max(1, Math.floor(s.done / 3000)); // a sample of columns is plenty
  for (let k = 0; k < s.nb; k++) {
    const v = [];
    for (let c = 0; c < s.done; c += step) { const p = P(c * s.nb + k); if (Number.isFinite(p) && p > 0) v.push(p); }
    if (v.length) { v.sort((a, b) => a - b); q[k] = v[Math.floor((SEIS_SPEC.BG_PCT / 100) * (v.length - 1))]; }
  }
  s.bg.set(key, { done: s.done, q });
  return q;
}
