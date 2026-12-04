import { clock } from '../../../helpers/time';

/** 9.2 → "9h 12m". */
export const fmtHours = (h) => {
  if (!Number.isFinite(h)) return '–';
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

/** ms → "Nov 3 14:05" in park time. */
export const fmtWhen = (ms) => clock(ms, 'LLL d HH:mm');

export const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
