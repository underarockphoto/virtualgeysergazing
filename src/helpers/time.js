import * as sp from 'seisplotjs';
import { TIME_ZONE } from './config';

export const { DateTime } = sp.luxon;

/** Format a time (ms) as park time, e.g. clock(ms) → "14:05:09", clock(ms, 'HH:mm ZZZZ') → "14:05 MST". */
export const clock = (ms, fmt = 'HH:mm:ss') => DateTime.fromMillis(ms).setZone(TIME_ZONE).toFormat(fmt);

/** Park-time stamp for filenames: "2026-11-07_080812". */
export const parkStamp = (ms = Date.now()) => clock(ms, 'yyyy-MM-dd_HHmmss');

/** <input type="datetime-local"> text (with or without seconds), read as park time → ms (NaN if invalid). */
export const toMs = (text) => {
  const d = DateTime.fromISO(text ?? '', { zone: TIME_ZONE });
  return d.isValid ? d.toMillis() : NaN;
};

/**
 * Short park-time clock text for links, for times inside a loaded range: "1830", or "183045" when
 * the seconds aren't :00. Read back with fromShort() against the range start.
 */
export const shortTime = (ms) => {
  const t = clock(ms, 'HHmmss');
  return t.endsWith('00') ? t.slice(0, 4) : t;
};

/**
 * "1830" / "183045" → ms: the first time of day at or after `baseMs` (the range start, so a range that
 * runs past midnight still works). Full stamps ("2026-12-03T18:30:45", older links) are read as they are.
 */
export const fromShort = (text, baseMs) => {
  const m = /^(\d\d)(\d\d)(\d\d)?$/.exec(text ?? '');
  if (!m) return toMs(text);
  if (!Number.isFinite(baseMs)) return NaN;
  const [h, mi, s] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  if (h > 23 || mi > 59 || s > 59) return NaN;
  let d = DateTime.fromMillis(baseMs).setZone(TIME_ZONE).set({ hour: h, minute: mi, second: s, millisecond: 0 });
  if (d.toMillis() < Math.floor(baseMs / 1000) * 1000) d = d.plus({ days: 1 });
  return d.toMillis();
};

/** ms → <input type="datetime-local"> text in park time ("2026-11-07T02:14", or with seconds). */
export const toText = (ms, withSeconds = false) => clock(ms, withSeconds ? "yyyy-MM-dd'T'HH:mm:ss" : "yyyy-MM-dd'T'HH:mm");
