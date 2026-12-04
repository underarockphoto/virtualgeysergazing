import { useEffect } from 'react';

// The URL as it was when the page loaded. Read once; never re-read.
const INITIAL = new URLSearchParams(window.location.search);

/** Settings saved under `prefix.` in the URL when the page loaded, e.g. readParams('live') → { feeds, hl, win, rf }. */
export function readParams(prefix) {
  const out = {};
  for (const [k, v] of INITIAL) if (k.startsWith(prefix + '.')) out[k.slice(prefix.length + 1)] = v;
  return out;
}

/** A single top-level value from the load-time URL (e.g. 'tool'). */
export const readParam = (key) => INITIAL.get(key);

/**
 * Replace every `prefix.` key in the address bar with `values` (null/'' are left out).
 * Other prefixes are untouched, so the live view and archive can both write.
 */
export function writeParams(prefix, values) {
  const p = new URLSearchParams(window.location.search);
  for (const k of [...p.keys()]) if (prefix ? k.startsWith(prefix + '.') : k in values) p.delete(k);
  for (const [k, v] of Object.entries(values)) {
    if (v != null && v !== '') p.set(prefix ? `${prefix}.${k}` : k, String(v));
  }
  const qs = p.toString().replace(/%2C/gi, ','); // commas are fine in a query string; keep them readable
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? '?' + qs : ''}${window.location.hash}`);
}

/** Number from the URL if it's one of the allowed values, else the fallback. */
export const pick = (raw, allowed, fallback) => (allowed.includes(Number(raw)) ? Number(raw) : fallback);

/** Feed ids from a comma list in the URL, keeping only known ones. */
export const pickList = (raw, allowed) => (raw ? raw.split(',').filter((id) => allowed.includes(id)) : null);

/** Azimuth from the URL (0–359), else the fallback. */
export const pickAz = (raw, fallback) => {
  const a = Number(raw);
  return raw != null && Number.isInteger(a) && a >= 0 && a < 360 ? a : fallback;
};

/**
 * Keep the `prefix.` keys in the address bar in step with `values`.
 * Writes are delayed slightly so dragging a plot doesn't flood the browser with history updates.
 */
export function useUrlSync(prefix, values, delayMs = 250) {
  const key = JSON.stringify(values);
  useEffect(() => {
    const id = setTimeout(() => writeParams(prefix, values), delayMs);
    return () => clearTimeout(id);
  }, [prefix, key, delayMs]); // eslint-disable-line react-hooks/exhaustive-deps
}
