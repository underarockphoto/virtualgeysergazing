/**
 * Ways to sort a two-mode geyser's eruptions into kinds (config: gt.split.classify).
 *  - longShort (Old Faithful): major or "long" → 'long', minor or "short" → 'short', else null
 *  - majorMinor (Castle): the same flags → 'major' / 'minor', else null
 *  - series (Lion): initial → 'initial', minor → 'minor', anything else is a follow-up → 'followup'
 */
export const CLASSIFIERS = {
  longShort: (e) => (e.maj || e.said === 'long' ? 'long' : e.min || e.said === 'short' ? 'short' : null),
  majorMinor: (e) => (e.maj || e.said === 'long' ? 'major' : e.min || e.said === 'short' ? 'minor' : null),
  series: (e) => (e.ini ? 'initial' : e.min ? 'minor' : 'followup'),
};

/**
 * Clean a list of eruptions (oldest first) for interval work:
 *  - drop questionable entries (in-eruption and near-start reports are kept; they're flagged approximate)
 *  - merge reports less than `mergeSec` apart (the same eruption logged twice), keeping the first
 *  - drop any eruption less than `minIntervalMin` after the previous kept one (a data error),
 *    so the next interval is measured from the real eruption before it
 * Returns { eruptions, tooShort } where tooShort counts the eruptions dropped by the minimum.
 */
export function cleanEruptions(entries, { mergeSec = 120, minIntervalMin = null } = {}) {
  const eruptions = [];
  let tooShort = 0;
  for (const e of entries) {
    if (e.questionable) continue;
    const prev = eruptions.at(-1);
    if (prev) {
      const gap = e.time - prev.time;
      if (gap < mergeSec * 1000) continue;
      if (minIntervalMin != null && gap < minIntervalMin * 60e3) { tooShort++; continue; }
    }
    eruptions.push(e);
  }
  return { eruptions, tooShort };
}

/**
 * The most recent `count` intervals (ms), newest first.
 * Intervals longer than `maxIntervalMin` are treated as missed eruptions: skipped and counted.
 * With `kind`, only intervals that follow an eruption of that kind (`e.kind`, see CLASSIFIERS) are used.
 */
export function recentIntervals(eruptions, count, maxIntervalMin = null, kind = null) {
  const kept = [];
  let skipped = 0;
  for (let i = eruptions.length - 1; i > 0 && kept.length < count; i--) {
    if (kind && eruptions[i - 1].kind !== kind) continue;
    const ms = eruptions[i].time - eruptions[i - 1].time;
    if (maxIntervalMin != null && ms > maxIntervalMin * 60e3) { skipped++; continue; }
    kept.push({ ms, end: eruptions[i].time });
  }
  return { intervals: kept, skipped };
}

/** { avg, min, max } of interval lengths in ms, or null if there are none. */
export function stats(intervals) {
  if (!intervals.length) return null;
  const ms = intervals.map((i) => i.ms);
  return { avg: ms.reduce((s, v) => s + v, 0) / ms.length, min: Math.min(...ms), max: Math.max(...ms) };
}

/** 5,460,000 ms → "1h 31m"; 3 days → "3d 4h"; with seconds → "1h 31m 05s". */
export function formatSpan(ms, withSeconds = false) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (v) => String(v).padStart(2, '0');
  if (d) return `${d}d ${h}h${withSeconds ? ` ${pad(m)}m` : ''}`;
  if (h) return `${h}h ${pad(m)}m${withSeconds ? ` ${pad(sec)}s` : ''}`;
  return withSeconds ? `${m}m ${pad(sec)}s` : `${m}m`;
}

/**
 * Where we are relative to the window last eruption + [min, max] interval.
 * Returns { open, close, status } with status 'before' | 'in' | 'past', or null without stats.
 */
export function windowStatus(lastTime, summary, now) {
  if (lastTime == null || !summary) return null;
  const open = lastTime + summary.min, close = lastTime + summary.max;
  return { open, close, status: now < open ? 'before' : now <= close ? 'in' : 'past' };
}
