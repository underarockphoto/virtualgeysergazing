import { DateTime } from '../../../helpers/time';
import { DOUBLET, TIME_ZONE } from '../../../helpers/config';

const MIN = 60e3;

/**
 * The start to the second. GeyserTimes' `time` is cut to the minute; the exact clock time is written in
 * the entry's observer (or comment) as HH:MM:SS, in park time. It's put on whichever day lands closest to `time`.
 */
export function preciseStart(entry) {
  const text = `${entry.raw?.observer ?? ''} ${entry.raw?.comment ?? ''}`;
  const m = text.match(/(\d{1,2}):(\d{2}):(\d{2})/);
  if (!m) return entry.time;
  const [h, mi, s] = m.slice(1).map(Number);
  const base = DateTime.fromMillis(entry.time).setZone(TIME_ZONE);
  let best = entry.time, bestD = Infinity;
  for (const d of [-1, 0, 1]) {
    const t = base.plus({ days: d }).set({ hour: h, minute: mi, second: s, millisecond: 0 }).toMillis();
    if (Math.abs(t - entry.time) < bestD) { bestD = Math.abs(t - entry.time); best = t; }
  }
  return best;
}

/**
 * Doublet entries → episodes, oldest first: [{ t, dur (min | NaN), interval (min | NaN), quiet (min | NaN) }].
 *  interval = start to start from the episode before; quiet = from the end of the one before to this start.
 *  Both are left out (NaN) when the gap is over DOUBLET.maxIntervalMin: something was missed.
 */
export function toEpisodes(entries) {
  const eps = entries
    .map((e) => {
      const sec = Number(e.raw?.durationSec);
      return { t: preciseStart(e), dur: Number.isFinite(sec) && sec > 0 ? sec / 60 : NaN };
    })
    .sort((a, b) => a.t - b.t);
  return eps.map((e, i) => {
    const prev = eps[i - 1];
    const interval = prev ? (e.t - prev.t) / MIN : NaN;
    const ok = interval > 0 && interval <= DOUBLET.maxIntervalMin;
    const quiet = ok && Number.isFinite(prev.dur) ? interval - prev.dur : NaN;
    return { ...e, interval: ok ? interval : NaN, quiet: quiet >= 0 ? quiet : NaN };
  });
}

/** Average, coefficient of variation (%) and count of the finite values. */
export function describe(values) {
  const v = values.filter(Number.isFinite);
  const n = v.length;
  if (!n) return { avg: NaN, cv: NaN, n: 0 };
  const avg = v.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - avg) ** 2, 0) / (n - 1)) : NaN;
  return { avg, cv: (100 * sd) / avg, n };
}

/** Stats for the episodes that start in [from, to). */
export function statsIn(episodes, from, to) {
  const inside = episodes.filter((e) => e.t >= from && e.t < to);
  return {
    quiet: describe(inside.map((e) => e.quiet)),
    thump: describe(inside.map((e) => e.dur)),
    interval: describe(inside.map((e) => e.interval)),
  };
}

/**
 * Centred running average of `key` over `width` episodes, as runs of [{ t, v }] that break at holes in the
 * record (gaps over maxIntervalMin), so a line never bridges missing data.
 */
export function runningRuns(episodes, key, width) {
  const pts = episodes.filter((e) => Number.isFinite(e[key])).map((e) => ({ t: e.t, v: e[key] }));
  const runs = [];
  let run = [];
  for (const p of pts) {
    if (run.length && p.t - run[run.length - 1].t > DOUBLET.maxIntervalMin * MIN) { runs.push(run); run = []; }
    run.push(p);
  }
  if (run.length) runs.push(run);
  const half = Math.floor(width / 2);
  return runs.map((r) => r.map((p, i) => {
    const s = r.slice(Math.max(0, i - half), i + half + 1);
    return { t: p.t, v: s.reduce((a, b) => a + b.v, 0) / s.length };
  }));
}

/** Park-time days from `from` to `to`, each { t (midday), quiet, thump } with that day's averages. */
export function dailyAverages(episodes, from, to) {
  const out = [];
  let d = DateTime.fromMillis(from).setZone(TIME_ZONE).startOf('day');
  let i = 0;
  while (d.toMillis() < to) {
    const a = d.toMillis(), b = d.plus({ days: 1 }).toMillis();
    const day = [];
    while (i < episodes.length && episodes[i].t < b) { if (episodes[i].t >= a) day.push(episodes[i]); i++; }
    out.push({ t: (a + b) / 2, quiet: describe(day.map((e) => e.quiet)).avg, thump: describe(day.map((e) => e.dur)).avg });
    d = d.plus({ days: 1 });
  }
  return out;
}
