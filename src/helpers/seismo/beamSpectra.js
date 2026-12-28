// Beam spectrograms for the archive: how loud each pitch is, from one direction, through time.
//
// Each column is a 2.56 s window (every 1.28 s) of the sensors, filtered 1–45 Hz. Each sensor's spectrum
// is shifted by the delay that sound from the target's bearing gives it, and the sensors are added, as
// beamF does in the time domain; the beam's power at each pitch is that sum squared.
//
// Direction weighting (per pitch): each cell is scaled by (power from the target's bearing ÷ power from
// the loudest bearing, scanned every 3°), so a pitch that really arrives from somewhere else is turned
// down. As it's done pitch by pitch, two geysers at once in different directions both keep their own sound.
// The loudest-bearing scan is the same for every target, so it's worked out once per loaded range.
//
// Colour is "× background": each pitch is divided by its quiet level over the whole loaded range
// (beam power averaged over ~30 s and 3 pitches, then the 20th percentile of those through the range).
//
// The work is done in 5-minute blocks, kept per loaded range, so scrolling only computes what's new.
import { fft } from '../../components/SpectrogramView/helpers/fft';
import { sensorXY, gridForBand } from './beam';
import { SOUND_SPEED } from '../config';

export const SPEC = { W: 256, S: 128, FMIN: 1, FMAX: 45, BAND: [1, 45], BLOCK_SEC: 300, STEP_DEG: 3, BG_PCT: 0.2, BG_AVG: 24 };

const hann = (() => {
  const w = new Float64Array(SPEC.W);
  for (let i = 0; i < SPEC.W; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (SPEC.W - 1));
  return w;
})();

// per grid → per speed → { base, scan: Map(block → Pm), beams: Map(bearing → { ph, blocks: Map, bg }) }
const store = new WeakMap();

function phases(locs, xy, deg, speed, freqs) {
  const b = (deg * Math.PI) / 180, out = [];
  for (const loc of locs) {
    const tau = (xy[loc].x * Math.sin(b) + xy[loc].y * Math.cos(b)) / speed;
    const c = new Float64Array(freqs.length), s = new Float64Array(freqs.length);
    freqs.forEach((f, k) => { const p = -2 * Math.PI * f * tau; c[k] = Math.cos(p); s[k] = Math.sin(p); });
    out.push({ c, s });
  }
  return out;
}

function baseOf(grid, speed) {
  const { fs, chans } = grid;
  const locs = Object.keys(chans), xy = sensorXY(grid.sta);
  const df = fs / SPEC.W, fmax = Math.min(SPEC.FMAX, 0.45 * fs);
  const bins = [], freqs = [];
  for (let k = Math.ceil(SPEC.FMIN / df); k <= Math.floor(fmax / df); k++) { bins.push(k); freqs.push(k * df); }
  const all = [];
  for (let d = 0; d < 360; d += SPEC.STEP_DEG) all.push(phases(locs, xy, d, speed, freqs));
  const stepMs = (SPEC.S / fs) * 1000, halfMs = (SPEC.W / 2 / fs) * 1000;
  return { grid, locs, xy, speed, bins, freqs, all, nb: bins.length, stepMs, halfMs };
}

function entryOf(grid, speed) {
  let bySpeed = store.get(grid);
  if (!bySpeed) store.set(grid, (bySpeed = new Map()));
  if (!bySpeed.has(speed)) bySpeed.set(speed, { base: baseOf(grid, speed), scan: new Map(), beams: new Map(), ffts: new Map() });
  return bySpeed.get(speed);
}

function beamOf(e, bearing) {
  if (!e.beams.has(bearing)) {
    const { locs, xy, speed, freqs } = e.base;
    e.beams.set(bearing, { ph: phases(locs, xy, bearing, speed, freqs), blocks: new Map(), bg: null });
  }
  return e.beams.get(bearing);
}

/** The sensors' spectra for column m (window starting at sample m·S), or null if any sensor has a gap there. */
function sensorSpectra(base, m, re, im) {
  const { grid, locs, bins } = base, W = SPEC.W, i0 = m * SPEC.S;
  if (i0 < 0 || i0 + W > grid.n) return null;
  const out = [];
  for (const loc of locs) {
    const x = grid.chans[loc];
    let mean = 0;
    for (let i = 0; i < W; i++) { const v = x[i0 + i]; if (!Number.isFinite(v)) return null; mean += v; }
    mean /= W;
    for (let i = 0; i < W; i++) { re[i] = (x[i0 + i] - mean) * hann[i]; im[i] = 0; }
    fft(re, im);
    const r = new Float64Array(bins.length), q = new Float64Array(bins.length);
    bins.forEach((k, j) => { r[j] = re[k]; q[j] = im[k]; });
    out.push({ r, q });
  }
  return out;
}

/** Beam power per pitch for one bearing's phases (into `out`; with `max`, keep the larger of the two). */
function beamPow(X, ph, nb, out, max = false) {
  const N = X.length;
  for (let k = 0; k < nb; k++) {
    let a = 0, b = 0;
    for (let j = 0; j < N; j++) {
      const { r, q } = X[j], c = ph[j].c[k], s = ph[j].s[k];
      a += r[k] * c - q[k] * s; b += r[k] * s + q[k] * c;
    }
    const p = (a * a + b * b) / (N * N);
    out[k] = max ? Math.max(out[k], p) : p;
  }
}

const colOf = (base, t) => Math.ceil((t - base.grid.t0 - base.halfMs) / base.stepMs);
const timeOf = (base, m) => base.grid.t0 + base.halfMs + m * base.stepMs;
function blockCols(base, viewStart, k) {
  const a = viewStart + k * SPEC.BLOCK_SEC * 1000;
  return [colOf(base, a), colOf(base, a + SPEC.BLOCK_SEC * 1000)];
}

// the sensors' spectra for a block, kept until every beam and the scan have used them
function blockFfts(e, viewStart, k) {
  if (e.ffts.has(k)) return e.ffts.get(k);
  const [m0, m1] = blockCols(e.base, viewStart, k);
  const re = new Float64Array(SPEC.W), im = new Float64Array(SPEC.W), cols = [];
  for (let m = m0; m < m1; m++) cols.push(sensorSpectra(e.base, m, re, im));
  const out = { m0, cols };
  e.ffts.set(k, out);
  // keep only the most recent few blocks' spectra (each is ~2 MB); older ones are worked out again if needed
  while (e.ffts.size > 16) e.ffts.delete(e.ffts.keys().next().value);
  return out;
}

/** The background of one beam: see the note at the top. Computed once per loaded range and bearing. */
function background(e, beam, view) {
  if (beam.bg) return beam.bg;
  const base = e.base, nb = base.nb, AVG = SPEC.BG_AVG;
  const m0 = colOf(base, view.start), m1 = colOf(base, view.end);
  const re = new Float64Array(SPEC.W), im = new Float64Array(SPEC.W), p = new Float64Array(nb);
  const sum = new Float64Array(nb), avgs = [];
  let cnt = 0;
  for (let m = m0; m <= m1; m++) {
    const X = sensorSpectra(base, m, re, im);
    if (X) { beamPow(X, beam.ph, nb, p); for (let k = 0; k < nb; k++) sum[k] += p[k]; cnt++; }
    if ((m - m0 + 1) % AVG === 0) {
      if (cnt >= AVG * 0.8) {
        const a = new Float32Array(nb);
        for (let k = 0; k < nb; k++) a[k] = (sum[Math.max(0, k - 1)] + sum[k] + sum[Math.min(nb - 1, k + 1)]) / (3 * cnt);
        avgs.push(a);
      }
      sum.fill(0); cnt = 0;
    }
  }
  const bg = new Float64Array(nb).fill(NaN);
  if (avgs.length) {
    const v = new Float64Array(avgs.length);
    for (let k = 0; k < nb; k++) {
      avgs.forEach((c, i) => { v[i] = c[k]; });
      v.sort();
      bg[k] = Math.max(v[Math.floor(SPEC.BG_PCT * (v.length - 1))], 1e-30);
    }
  }
  beam.bg = bg;
  return bg;
}

/**
 * The spectrogram store for a loaded range: one per (view, speed). Pass it to work() and assemble().
 */
export function spectraFor(view, speed = SOUND_SPEED) {
  if (!view) return null;
  const grid = gridForBand(view, SPEC.BAND);
  return { view, e: entryOf(grid, speed) };
}

/** Blocks covering [ws, we]. */
export function blocksFor(sp, ws, we) {
  const B = SPEC.BLOCK_SEC * 1000, out = [];
  const k0 = Math.max(0, Math.floor((ws - sp.view.start) / B)), k1 = Math.floor((Math.min(we, sp.view.end) - sp.view.start) / B);
  for (let k = k0; k <= k1; k++) out.push(k);
  return out;
}

/**
 * Do one piece of the work still missing for these bearings and blocks (a background, a beam's block,
 * or the loudest-direction scan of a block when `dw`). Returns false when nothing was left.
 */
export function workStep(sp, bearings, ks, dw) {
  const { e, view } = sp, nb = e.base.nb;
  for (const b of bearings) { const beam = beamOf(e, b); if (!beam.bg) { background(e, beam, view); return true; } }
  for (const k of ks) {
    for (const b of bearings) {
      const beam = beamOf(e, b);
      if (beam.blocks.has(k)) continue;
      const { m0, cols } = blockFfts(e, view.start, k);
      const P3 = new Float32Array(cols.length * nb).fill(NaN), p = new Float64Array(nb);
      cols.forEach((X, i) => { if (X) { beamPow(X, beam.ph, nb, p); P3.set(p, i * nb); } });
      beam.blocks.set(k, { m0, n: cols.length, P3 });
      return true;
    }
    if (dw && !e.scan.has(k)) {
      const { m0, cols } = blockFfts(e, view.start, k);
      const Pm = new Float32Array(cols.length * nb).fill(NaN), p = new Float64Array(nb).fill(0);
      cols.forEach((X, i) => {
        if (!X) return;
        p.fill(0);
        for (const ph of e.base.all) beamPow(X, ph, nb, p, true);
        Pm.set(p, i * nb);
      });
      e.scan.set(k, { m0, n: cols.length, Pm });
      return true;
    }
  }
  return false;
}

/** How much of the work for these bearings and blocks is done: [done, total] pieces. */
export function progressOf(sp, bearings, ks, dw) {
  const { e } = sp;
  let done = 0, total = 0;
  for (const b of bearings) {
    const beam = e.beams.get(b);
    total += 1 + ks.length;
    if (beam?.bg) done++;
    for (const k of ks) if (beam?.blocks.has(k)) done++;
  }
  if (dw) { total += ks.length; for (const k of ks) if (e.scan.has(k)) done++; }
  return [done, total];
}

/** True once the bearings' blocks under ks (and the scan, with dw) are all done. */
export function isDone(sp, bearings, ks, dw) {
  const { e } = sp;
  return bearings.every((b) => { const beam = e.beams.get(b); return beam?.bg && ks.every((k) => beam.blocks.has(k)); })
    && (!dw || ks.every((k) => e.scan.has(k)));
}

function fill(dst, blocks, m0, m1, nb, key) {
  const done = new Uint8Array(m1 - m0 + 1);
  for (const b of blocks.values()) {
    const a = Math.max(m0, b.m0), z = Math.min(m1 + 1, b.m0 + b.n);
    for (let m = a; m < z; m++) {
      dst.set(b[key].subarray((m - b.m0) * nb, (m - b.m0 + 1) * nb), (m - m0) * nb);
      done[m - m0] = 1;
    }
  }
  return done;
}

/**
 * One bearing's columns over [ws, we] as × background, smoothed over 3 columns × 3 pitches
 * (and direction weighted with `dw`). Returns { t (ms), f (Hz), R (cols × pitches, NaN = no data or not ready) }.
 */
export function assemble(sp, bearing, ws, we, dw) {
  const { e } = sp, base = e.base, nb = base.nb, beam = e.beams.get(bearing);
  const m0 = colOf(base, ws) - 1, m1 = colOf(base, we) + 1, n = Math.max(0, m1 - m0 + 1);
  const t = new Float64Array(n);
  for (let i = 0; i < n; i++) t[i] = timeOf(base, m0 + i);
  const R = new Float32Array(n * nb).fill(NaN);
  if (!beam?.bg || !n) return { t, f: base.freqs, R };
  const P3 = new Float32Array(n * nb).fill(NaN), done = fill(P3, beam.blocks, m0, m1, nb, 'P3');
  let Pm = null, doneM = null;
  if (dw) { Pm = new Float32Array(n * nb).fill(NaN); doneM = fill(Pm, e.scan, m0, m1, nb, 'Pm'); }
  const sm = (A, i, k) => {
    let s = 0, c = 0;
    for (let ii = Math.max(0, i - 1); ii <= Math.min(n - 1, i + 1); ii++) {
      for (let kk = Math.max(0, k - 1); kk <= Math.min(nb - 1, k + 1); kk++) {
        const v = A[ii * nb + kk];
        if (Number.isFinite(v)) { s += v; c++; }
      }
    }
    return c ? s / c : NaN;
  };
  const bg = beam.bg;
  for (let i = 0; i < n; i++) {
    if (!done[i] || (dw && !doneM[i]) || !Number.isFinite(P3[i * nb])) continue;
    for (let k = 0; k < nb; k++) {
      const p = sm(P3, i, k);
      let r = p / bg[k];
      if (dw) { const pm = sm(Pm, i, k); if (pm > 0) r *= Math.min(1, p / pm); }
      R[i * nb + k] = r;
    }
  }
  return { t, f: base.freqs, R };
}

/**
 * The spectrum over [ta, tb] for one bearing: the mean × background at each pitch.
 * Returns { f, R (Float64Array, NaN where nothing), peakHz (≥ 2 Hz), level (mean over 5–24 Hz) } or null.
 */
export function spectrumOver(sp, bearing, ta, tb, dw) {
  const { t, f, R } = assemble(sp, bearing, ta, tb, dw), nb = f.length;
  const sum = new Float64Array(nb);
  let cnt = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] < ta || t[i] > tb || !Number.isFinite(R[i * nb])) continue;
    for (let k = 0; k < nb; k++) sum[k] += R[i * nb + k];
    cnt++;
  }
  if (!cnt) return null;
  const mean = sum.map((v) => v / cnt);
  let pk = -1, lv = 0, nl = 0;
  f.forEach((hz, k) => {
    if (hz >= 2 && (pk < 0 || mean[k] > mean[pk])) pk = k;
    if (hz >= 5 && hz <= 24) { lv += mean[k]; nl++; }
  });
  return { f, R: mean, peakHz: f[pk], level: nl ? lv / nl : NaN, columns: cnt };
}
