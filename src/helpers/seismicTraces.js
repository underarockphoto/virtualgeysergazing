import { filterToNmS, toChannelGrid, rotateHorizontal } from './seismo/seismic';
import { EX, SEIS_TRACES, seisTracesFor } from './config';
import { fft } from '../components/SpectrogramView/helpers/fft';

// Filtered channels per band, kept per download so ticking traces on and off doesn't refilter.
const bandCache = new WeakMap(); // seisRaw → Map("lo-hi" → { fs, chans })

/** The three channels filtered to [lo, hi] Hz (nm/s) on a grid covering [view.start, view.end]. */
export function bandGrid(view, [lo, hi]) {
  if (!bandCache.has(view.seisRaw)) bandCache.set(view.seisRaw, new Map());
  const byBand = bandCache.get(view.seisRaw), key = `${lo}-${hi}`;
  if (!byBand.has(key)) {
    byBand.set(key, toChannelGrid(view.seisRaw.map((s) => filterToNmS(s, lo, hi)), view.start, view.end));
  }
  return byBand.get(key);
}

/** √(z² + n² + e²) sample by sample: how hard the ground is moving in any direction (NaN if any is missing). */
function magnitude(z, n, e) {
  const out = new Float64Array(n.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(z[i] * z[i] + n[i] * n[i] + e[i] * e[i]);
  return out;
}

/**
 * A steady narrow-band hum as a level above background (nm/s), sample by sample:
 * mean power in `blockSec` blocks → running median over `medSec` (drops short bursts and spikes)
 * → square root → minus the range's `bgPct` percentile (the quiet floor), never below 0.
 * Needs about an hour loaded to find the floor; NaN blocks stay NaN.
 */
function humLevel(y, fs, { blockSec = 10, medSec = 190, bgPct = 20 } = {}) {
  const per = Math.max(1, Math.round(blockSec * fs)), nb = Math.floor(y.length / per);
  const pow = new Float64Array(nb).fill(NaN);
  for (let b = 0; b < nb; b++) {
    let s = 0, c = 0;
    for (let i = b * per; i < (b + 1) * per; i++) { const v = y[i]; if (Number.isFinite(v)) { s += v * v; c++; } }
    if (c > 0.9 * per) pow[b] = s / c;
  }
  const half = Math.floor(medSec / blockSec / 2), lev = new Float64Array(nb).fill(NaN);
  for (let b = 0; b < nb; b++) {
    if (!Number.isFinite(pow[b])) continue;
    const win = [];
    for (let k = Math.max(0, b - half); k <= Math.min(nb - 1, b + half); k++) if (Number.isFinite(pow[k])) win.push(pow[k]);
    win.sort((p, q) => p - q);
    lev[b] = Math.sqrt(win[Math.floor(win.length / 2)]);
  }
  const ok = Array.from(lev).filter(Number.isFinite).sort((p, q) => p - q);
  const floor = ok.length ? ok[Math.floor((bgPct / 100) * (ok.length - 1))] : NaN;
  const out = new Float64Array(y.length).fill(NaN);
  for (let i = 0; i < y.length; i++) {
    const b = Math.min(nb - 1, Math.floor(i / per));
    if (b >= 0 && Number.isFinite(lev[b]) && Number.isFinite(y[i])) out[i] = Math.max(0, lev[b] - floor);
  }
  return out;
}

const scoreCache = new WeakMap(); // seisRaw → Map(key → score samples)

/** Running median of `v` over ±`half` points, worked out every `step` points and joined by straight lines. */
function runningMedian(v, half, step) {
  const n = v.length, out = new Float64Array(n).fill(NaN), knots = [];
  for (let i = 0; i < n; i += step) {
    const w = [];
    for (let k = Math.max(0, i - half); k <= Math.min(n - 1, i + half); k++) if (Number.isFinite(v[k])) w.push(v[k]);
    if (w.length) { w.sort((p, q) => p - q); knots.push([i, w[Math.floor(w.length / 2)]]); }
  }
  if (knots[knots.length - 1]?.[0] !== n - 1 && knots.length) knots.push([n - 1, knots[knots.length - 1][1]]);
  for (let j = 0; j + 1 < knots.length; j++) {
    const [i0, a] = knots[j], [i1, b] = knots[j + 1];
    for (let i = i0; i <= i1; i++) out[i] = a + ((b - a) * (i - i0)) / Math.max(1, i1 - i0);
  }
  return out;
}

/**
 * The Artemisia score (σ), sample by sample: in ~20-s windows, north–south (along `az`) power in the hum band
 * cubed, over the pitches either side × east–west × vertical in the band; log; a 5-window median; minus its
 * running median over ±bgHours; averaged over `meanMin` (centred); in σ of Dec 18–30 2026 (med, sd).
 */
function artemisiaScore(z, n, e, fs, az, o) {
  let N = 1; while (N < o.winSec * fs) N *= 2;
  const hop = N / 2, len = Math.min(z.length, n.length, e.length), nc = len >= N ? Math.floor((len - N) / hop) + 1 : 0;
  const r = (az * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r), df = fs / N;
  const bins = ([a, b]) => [Math.ceil(a / df), Math.ceil(b / df) - 1];
  const bIn = bins(o.inband), bLo = bins(o.lo), bHi = bins(o.hi);
  const win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const re = [new Float64Array(N), new Float64Array(N), new Float64Array(N)], im = re.map(() => new Float64Array(N));
  const mean = (P, [a, b]) => { let s = 0; for (let k = a; k <= b; k++) s += P[k]; return s / (b - a + 1); };
  const l = new Float64Array(nc).fill(NaN);
  for (let c = 0; c < nc; c++) {
    const i0 = c * hop;
    let bad = false;
    const m = [0, 0, 0];
    for (let i = 0; i < N && !bad; i++) {
      const Z = z[i0 + i], Nn = n[i0 + i], E = e[i0 + i];
      if (!Number.isFinite(Z) || !Number.isFinite(Nn) || !Number.isFinite(E)) bad = true;
    }
    if (bad) continue;
    for (let i = 0; i < N; i++) {
      const Nn = n[i0 + i], E = e[i0 + i];
      re[0][i] = (Nn * co + E * si) * win[i];   // along az
      re[1][i] = (-Nn * si + E * co) * win[i];  // across
      re[2][i] = z[i0 + i] * win[i];
      im[0][i] = im[1][i] = im[2][i] = 0;
    }
    const P = re.map((x, k) => { fft(x, im[k]); const p = new Float64Array(N / 2); for (let j = 0; j < N / 2; j++) p[j] = x[j] * x[j] + im[k][j] * im[k][j]; return p; });
    const alIn = mean(P[0], bIn), nb = (mean(P[0], bLo) + mean(P[0], bHi)) / 2, acIn = mean(P[1], bIn), zIn = mean(P[2], bIn);
    if (alIn > 0 && nb > 0 && acIn > 0 && zIn > 0) l[c] = Math.log((alIn ** 3) / (nb * acIn * zIn));
    void m;
  }
  // 5-window median, then minus the surrounding ±bgHours
  const l5 = new Float64Array(nc).fill(NaN);
  for (let c = 0; c < nc; c++) {
    if (!Number.isFinite(l[c])) continue;
    const w = [];
    for (let k = Math.max(0, c - 2); k <= Math.min(nc - 1, c + 2); k++) if (Number.isFinite(l[k])) w.push(l[k]);
    w.sort((p, q) => p - q); l5[c] = w[Math.floor(w.length / 2)];
  }
  const stepSec = hop / fs, bg = runningMedian(l5, Math.round((o.bgHours * 3600) / stepSec), 18);
  const halfMean = Math.round((o.meanMin * 60) / stepSec / 2), sc = new Float64Array(nc).fill(NaN);
  for (let c = 0; c < nc; c++) {
    let s = 0, k = 0;
    for (let j = Math.max(0, c - halfMean); j <= Math.min(nc - 1, c + halfMean); j++) if (Number.isFinite(l5[j]) && Number.isFinite(bg[j])) { s += l5[j] - bg[j]; k++; }
    if (k > halfMean) sc[c] = (s / k - o.med) / o.sd; // most of the 24 min there
  }
  const out = new Float64Array(len).fill(NaN);
  for (let i = 0; i < len; i++) {
    const c = Math.min(nc - 1, Math.max(0, Math.round((i - N / 2) / hop)));
    if (nc && Number.isFinite(z[i]) && Number.isFinite(n[i]) && Number.isFinite(e[i])) out[i] = sc[c];
  }
  return out;
}

/** One trace's samples from its band's channels, or null if a channel it needs is missing. */
function samples(t, { HHZ: z, HHN: n, HHE: e }, az, fs, key) {
  switch (t.comp) {
    case 'artscore': {
      if (!z || !n || !e) return null;
      if (!scoreCache.has(key)) scoreCache.set(key, artemisiaScore(z, n, e, fs, t.az, t.score));
      return scoreCache.get(key);
    }
    case 'hum': return n && e ? humLevel(rotateHorizontal(n, e, t.az ?? az), fs, t.hum) : null;
    case 'z': return z;
    case 'n': return n;
    case 'e': return e;
    case 'h': return n && e ? rotateHorizontal(n, e, t.az ?? az) : null;
    case '3d': return z && n && e ? magnitude(z, n, e) : null;
    default: return null;
  }
}

/**
 * The ticked seismic traces over [view.start, view.end], each in its own band (nm/s).
 * `shown` = { traceId: bool }, `az` = bearing of the free horizontal trace, `bandId` = the site's band choice (YBB).
 * Returns { fs, traces: [{ ...SEIS_TRACES entry, label, half, y }], coverage }, or null without seismic data.
 * `half` = each trace's plot half-height (its range ÷ exaggeration);
 * `coverage` is NaN wherever any channel is missing (used for the no-data shading).
 */
export function seismicTraces(view, { shown, az, exIdx, bandId }) {
  if (!view?.seisRaw) return null;
  // only the traces that make sense for this seismometer (Oblong and Doublet are YGH's, Artemisia is YBB's)
  const sta = view.seisSta ?? 'YGH';
  const traces = seisTracesFor(sta, bandId).filter((t) => shown[t.id]).map((t) => {
    const grid = bandGrid(view, t.band);
    const y = samples(t, grid.chans, az, grid.fs, grid);
    const label = t.short ?? `${String(az).padStart(3, '0')}°`;
    return y && { ...t, y, label, half: t.fixed ? t.range : t.range / EX[exIdx] };
  }).filter(Boolean);

  const any = bandGrid(view, SEIS_TRACES[0].band);
  const { HHZ: z, HHN: n, HHE: e } = any.chans;
  return { fs: any.fs, traces, coverage: z && n && e ? magnitude(z, n, e) : n ?? e ?? z };
}
