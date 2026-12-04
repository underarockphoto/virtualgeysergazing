import { clock } from '../../../helpers/time';

/** 22.08 → "22.1 min"; NaN → "–". */
export const fmtMin = (v) => (Number.isFinite(v) ? `${v.toFixed(1)} min` : '–');
/** 7.2 → "7.2%"; NaN → "–". */
export const fmtPct = (v) => (Number.isFinite(v) ? `${v.toFixed(1)}%` : '–');
/** minutes → "7m 19s". */
export const fmtMinSec = (v) => {
  if (!Number.isFinite(v)) return '–';
  const s = Math.round(v * 60);
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
};
/** ms span → "6h 00m" (or "2d 03h"). */
export const fmtSpan = (ms) => {
  const m = Math.round(ms / 60e3);
  if (m >= 48 * 60) return `${Math.floor(m / 1440)}d ${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}h`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
/** ms → "Oct 16 12:00" (park time); `sec` adds seconds. */
export const fmtWhen = (ms, sec = false) => clock(ms, sec ? 'LLL d HH:mm:ss' : 'LLL d HH:mm');
/** Pick the light or dark colour from a [light, dark] pair. */
export const tone = (pair, dark) => (Array.isArray(pair) ? pair[dark ? 1 : 0] : pair);
