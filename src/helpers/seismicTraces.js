import { filterToNmS, toChannelGrid, rotateHorizontal } from './seismo/seismic';
import { EX, SEIS_TRACES, seisTracesFor } from './config';

// Filtered channels per band, kept per download so ticking traces on and off doesn't refilter.
const bandCache = new WeakMap(); // seisRaw → Map("lo-hi" → { fs, chans })

/** The three channels filtered to [lo, hi] Hz (nm/s) on a grid covering [view.start, view.end]. */
function bandGrid(view, [lo, hi]) {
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

/** One trace's samples from its band's channels, or null if a channel it needs is missing. */
function samples(t, { HHZ: z, HHN: n, HHE: e }, az) {
  switch (t.comp) {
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
 * `shown` = { traceId: bool }, `az` = bearing of the free horizontal trace.
 * Returns { fs, traces: [{ ...SEIS_TRACES entry, label, half, y }], coverage }, or null without seismic data.
 * `half` = each trace's plot half-height (its range ÷ exaggeration);
 * `coverage` is NaN wherever any channel is missing (used for the no-data shading).
 */
export function seismicTraces(view, { shown, az, exIdx }) {
  if (!view?.seisRaw) return null;
  // only the traces that make sense for this seismometer (Oblong and Doublet are YGH's)
  const traces = seisTracesFor(view.seisSta ?? 'YGH').filter((t) => shown[t.id]).map((t) => {
    const y = samples(t, bandGrid(view, t.band).chans, az);
    const label = t.short ?? `${String(az).padStart(3, '0')}°`;
    return y && { ...t, y, label, half: t.range / EX[exIdx] };
  }).filter(Boolean);

  const any = bandGrid(view, SEIS_TRACES[0].band);
  const { HHZ: z, HHN: n, HHE: e } = any.chans;
  return { fs: any.fs, traces, coverage: z && n && e ? magnitude(z, n, e) : n ?? e ?? z };
}
