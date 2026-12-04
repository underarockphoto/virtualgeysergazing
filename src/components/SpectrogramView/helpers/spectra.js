// Seismometer spectrograms: download, one spectrum per minute, then columns in dB.
// Fetching is the only part that touches the network; everything else is plain functions.
import * as sp from 'seisplotjs';
import { fft } from './fft';

export const FMIN = 0.5, FMAX = 15, NBINS = 72;      // pitch rows, log-spaced
const NFFT = 2048, HOP = 1024, BLOCK_S = 60;          // Welch inside each 60 s block (~0.05 Hz resolution at 100 Hz)
const DQ = 'https://service.earthscope.org/fdsnws/dataselect/1/query';
const MIN = 60000, HOUR = 3600000;

/** Span choices: how wide each column is, and how much of each column is downloaded (the rest is skipped). */
export const SPANS = [
  { id: '6h',  label: '6 h',  ms: 6 * HOUR,   colMs: 5 * MIN,  sampleMs: 5 * MIN },
  { id: '24h', label: '24 h', ms: 24 * HOUR,  colMs: 15 * MIN, sampleMs: 15 * MIN },
  { id: '48h', label: '48 h', ms: 48 * HOUR,  colMs: 30 * MIN, sampleMs: 10 * MIN },
  { id: '7d',  label: '7 d',  ms: 168 * HOUR, colMs: HOUR,     sampleMs: 10 * MIN },
  { id: '30d', label: '30 d', ms: 720 * HOUR, colMs: 4 * HOUR, sampleMs: 10 * MIN },
];

/** Log-spaced row edges and centres between FMIN and FMAX. */
export const EDGES = Array.from({ length: NBINS + 1 }, (_, i) => FMIN * (FMAX / FMIN) ** (i / NBINS));
export const CENTRES = EDGES.slice(0, -1).map((e, i) => Math.sqrt(e * EDGES[i + 1]));

const iso = (ms) => new Date(ms).toISOString().slice(0, 19);

/**
 * Column start times for a span ending at endMs (aligned to whole columns),
 * and the stretches of each column to download, merged where they touch.
 */
export function plan(span, endMs) {
  const end = Math.floor(endMs / span.colMs) * span.colMs;
  const start = end - span.ms;
  const cols = [];
  for (let t = start; t < end; t += span.colMs) cols.push(t);
  const wins = [];
  for (const t of cols) {
    const a = t + (span.colMs - span.sampleMs) / 2, b = a + span.sampleMs;   // middle of the column
    const last = wins[wins.length - 1];
    if (last && last[1] === a) last[1] = b; else wins.push([a, b]);
  }
  return { start, end, cols, wins };
}

/** Group download stretches into requests of at most `maxMs` of data each. */
export function batches(wins, maxMs = 6 * HOUR) {
  const out = []; let cur = [], tot = 0;
  for (const [a, b] of wins) {
    // split a long stretch so no single request is huge
    for (let s = a; s < b; s += maxMs) {
      const e = Math.min(b, s + maxMs);
      if (tot + (e - s) > maxMs && cur.length) { out.push(cur); cur = []; tot = 0; }
      cur.push([s, e]); tot += e - s;
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

const sleep = (ms, signal) => new Promise((ok, no) => {
  const id = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(id); no(new DOMException('Aborted', 'AbortError')); }, { once: true });
});
const BUSY = new Set([429, 502, 503, 504]);
const RETRY_WAITS = [15000, 30000, 60000];   // EarthScope says "busy" in short bursts; back off and try again

/** fetch, retrying when EarthScope is busy (429/5xx) or the connection drops. `onWait(sec)` reports each pause. */
async function politeFetch(url, opts, signal, onWait) {
  for (let i = 0; ; i++) {
    let res, err;
    try { res = await fetch(url, { ...opts, signal }); } catch (e) { if (e.name === 'AbortError') throw e; err = e; }
    if (res && !BUSY.has(res.status)) return res;
    if (i >= RETRY_WAITS.length) {
      throw new Error(res ? `EarthScope is busy (HTTP ${res.status}). Try again in a few minutes.` : `Couldn't reach EarthScope (${err.message}).`);
    }
    const after = Number(res?.headers.get('Retry-After'));
    const wait = Number.isFinite(after) && after > 0 ? Math.min(120, after) * 1000 : RETRY_WAITS[i];
    onWait?.(Math.round(wait / 1000));
    await sleep(wait, signal);
    onWait?.(0);
  }
}

/** Download one batch of stretches for these channels: one POST, retried politely if EarthScope is busy. */
export async function fetchBatch(sta, chans, batch, signal, onWait) {
  const lines = ['nodata=404'];
  for (const [a, b] of batch) for (const c of chans) lines.push(`WY ${sta} 01 ${c} ${iso(a)} ${iso(b)}`);
  const res = await politeFetch(DQ, { method: 'POST', body: lines.join('\n'), headers: { 'Content-Type': 'text/plain' } }, signal, onWait);
  if (res.status === 404 || res.status === 204) return [];
  if (!res.ok) throw new Error(`EarthScope returned HTTP ${res.status}.`);
  return sp.miniseed.parseDataRecords(await res.arrayBuffer());
}

// which FFT bins feed each log row (nearest bin when a row is narrower than the resolution)
let ROWMAP = null;
function rowMap(fs) {
  if (ROWMAP?.fs === fs) return ROWMAP.rows;
  const df = fs / NFFT, rows = [];
  for (let k = 0; k < NBINS; k++) {
    const lo = Math.ceil(EDGES[k] / df), hi = Math.ceil(EDGES[k + 1] / df);
    rows.push(hi > lo ? [lo, hi] : [Math.round(CENTRES[k] / df), Math.round(CENTRES[k] / df) + 1]);
  }
  ROWMAP = { fs, rows };
  return rows;
}
const HANN = Float64Array.from({ length: NFFT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NFFT));

/**
 * miniSEED records → one spectrum per whole minute that is at least 90 % complete on every channel.
 * Vertical: { t, z }. Horizontal: { t, nn, ee, ne } (north, east, and their cross term), so any
 * orientation can be formed later without downloading again. Values are counts²/Hz on the log rows.
 */
export function minuteSpectra(recs, chans, batch) {
  const fs = recs[0]?.header.sampleRate || 100;
  const out = [];
  for (const [a, b] of batch) {
    const n = Math.round(((b - a) / 1000) * fs);
    const ys = {}, ok = {};
    for (const c of chans) { ys[c] = new Float64Array(n); ok[c] = new Uint8Array(n); }
    for (const r of recs) {
      const h = r.header, c = h.chanCode;
      if (!ys[c]) continue;
      const t0 = h.startTime.toMillis();
      if (t0 >= b || t0 + (h.numSamples / fs) * 1000 <= a) continue;
      const y = r.decompress(), i0 = Math.round(((t0 - a) / 1000) * fs);
      for (let k = 0; k < y.length; k++) { const i = i0 + k; if (i >= 0 && i < n) { ys[c][i] = y[k]; ok[c][i] = 1; } }
    }
    const L = BLOCK_S * fs, rows = rowMap(fs);
    for (let s = 0; s + L <= n; s += L) {
      if (chans.some((c) => { let m = 0; for (let i = s; i < s + L; i++) m += ok[c][i]; return m < 0.9 * L; })) continue;
      const spec = {};
      const re = {}, im = {};
      const acc = chans.length === 1 ? { z: new Float64Array(NFFT / 2) } : { nn: new Float64Array(NFFT / 2), ee: new Float64Array(NFFT / 2), ne: new Float64Array(NFFT / 2) };
      let segs = 0;
      for (let p = s; p + NFFT <= s + L; p += HOP) {
        for (const c of chans) {
          let mean = 0, cnt = 0;
          for (let i = p; i < p + NFFT; i++) if (ok[c][i]) { mean += ys[c][i]; cnt++; }
          mean /= cnt || 1;
          re[c] = new Float64Array(NFFT); im[c] = new Float64Array(NFFT);
          for (let i = 0; i < NFFT; i++) re[c][i] = ok[c][p + i] ? (ys[c][p + i] - mean) * HANN[i] : 0;
          fft(re[c], im[c]);
        }
        if (chans.length === 1) {
          const [c] = chans;
          for (let k = 0; k < NFFT / 2; k++) acc.z[k] += re[c][k] ** 2 + im[c][k] ** 2;
        } else {
          const [N, E] = chans;
          for (let k = 0; k < NFFT / 2; k++) {
            acc.nn[k] += re[N][k] ** 2 + im[N][k] ** 2;
            acc.ee[k] += re[E][k] ** 2 + im[E][k] ** 2;
            acc.ne[k] += re[N][k] * re[E][k] + im[N][k] * im[E][k];   // Re(N* · E)
          }
        }
        segs++;
      }
      const norm = 1 / (segs * fs * NFFT * 0.375);
      for (const [key, v] of Object.entries(acc)) {
        const row = new Float32Array(NBINS);
        rows.forEach(([lo, hi], k) => { let m = 0; for (let i = lo; i < hi; i++) m += v[i]; row[k] = (m / (hi - lo)) * norm; });
        spec[key] = row;
      }
      out.push({ t: a + (s / fs) * 1000, ...spec });
    }
  }
  return out;
}

/** Power along a horizontal bearing (° from north) from the north/east/cross rows. */
export function rotate(m, azDeg) {
  if (m.z) return m.z;
  const r = (azDeg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const out = new Float32Array(NBINS);
  for (let k = 0; k < NBINS; k++) out[k] = Math.max(1e-30, m.nn[k] * c * c + m.ee[k] * s * s + 2 * m.ne[k] * c * s);
  return out;
}

const median = (a) => { const s = Float64Array.from(a).sort(); const h = s.length / 2; return s.length % 2 ? s[h | 0] : (s[h - 1] + s[h]) / 2; };

/**
 * Minute spectra → one column per span column: median of its minutes, in dB, minus each row's
 * median over the whole span (so 0 dB = typical for this sensor and span). Empty columns are null.
 */
export function columnsDb(minutes, cols, colMs, azDeg) {
  const by = cols.map(() => []);
  const t0 = cols[0];
  for (const m of minutes) {
    const i = Math.floor((m.t - t0) / colMs);
    if (i >= 0 && i < cols.length) by[i].push(rotate(m, azDeg));
  }
  const db = by.map((list) => {
    if (!list.length) return null;
    const row = new Float32Array(NBINS);
    for (let k = 0; k < NBINS; k++) row[k] = 10 * Math.log10(median(list.map((v) => v[k])));
    return row;
  });
  for (let k = 0; k < NBINS; k++) {
    const vals = db.filter(Boolean).map((r) => r[k]);
    if (!vals.length) break;
    const ref = median(vals);
    for (const r of db) if (r) r[k] -= ref;
  }
  return db;
}
