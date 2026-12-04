// GeyserTimes REST API v5 (https://docs.geysertimes.org/devs/rest). CORS is enabled for /entries.
// Their rule: don't poll the same URL more than once a minute.
const BASE = 'https://www.geysertimes.org/api/v5';
const DAY = 86400;

/** "Old Faithful" → "old+faithful"; numeric ids pass through. */
const geyserPath = (geyser) => String(geyser).trim().toLowerCase().replace(/\s+/g, '+');

const num = (v) => (v == null || v === '' ? NaN : Number(v));
/** A flag that may come back as 1/"1"/true, in either case (docs list e.g. `ie`, `q`). */
const flag = (entry, key) => {
  const v = entry[key] ?? entry[key.toUpperCase()];
  return v === true || v === 1 || v === '1';
};

/** "long" / "short" (or just L / S) typed in the free-form duration, else null. */
function saidLongShort(entry) {
  const text = String(entry.duration ?? '').trim().toLowerCase();
  if (/\bshort\b|^s$/.test(text)) return 'short';
  if (/\blong\b|^l$/.test(text)) return 'long';
  return null;
}

/**
 * One API entry → { id, primary, time (ms), ini, maj, min, said, exact, nearStart, inEruption, questionable,
 * approximate, raw }. ini / maj / min = GeyserTimes' initial / major / minor flags; said = long/short typed in the
 * duration. approximate = the time isn't a clean start: marked approximate, near start (ns) or in eruption (ie).
 */
function normalize(entry) {
  const sec = num(entry.time ?? entry.eruptionTime);
  const inEruption = flag(entry, 'ie'), nearStart = flag(entry, 'ns');
  return {
    id: entry.eruptionID ?? entry.id,
    primary: entry.primaryID ?? entry.eruptionID ?? entry.id,
    time: sec < 1e12 ? sec * 1000 : sec, // epoch seconds → ms
    ini: flag(entry, 'ini'),
    maj: flag(entry, 'maj'),
    min: flag(entry, 'min'),
    said: saidLongShort(entry),
    exact: flag(entry, 'exact'),
    electronic: flag(entry, 'E'),
    nearStart,
    inEruption,                          // seen already erupting: the start was a little earlier
    questionable: flag(entry, 'q'),
    approximate: flag(entry, 'a') || nearStart || inEruption,
    raw: entry,
  };
}

// which report of an eruption gives its time: exact start, then electronic, then a plain report,
// then "near start", then "in eruption"; the earliest wins a tie
const rank = (e) => (e.exact ? 0 : e.electronic ? 1 : !e.nearStart && !e.inEruption && !e.approximate ? 2 : e.nearStart ? 3 : 4);
const PRECISE = /\d{1,2}:\d{2}:\d{2}/;

/**
 * Several people often log the same eruption; GeyserTimes links those reports with one primaryID.
 * Each group becomes one eruption: its time from the best report (see rank), its flags combined,
 * duration from any report that has one, and every observer/comment kept (some carry HH:MM:SS starts).
 * In-eruption (ie) and near-start (ns) reports count like any other; they only set `approximate`.
 */
export function combineReports(list) {
  const groups = new Map();
  for (const e of list) {
    const k = e.primary ?? e.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  return [...groups.values()].map((g) => {
    const best = [...g].sort((a, b) => rank(a) - rank(b) || a.time - b.time)[0];
    const any = (key) => g.some((e) => e[key]);
    const text = (key) => [...new Set(g.map((e) => String(e.raw?.[key] ?? '').trim()).filter(Boolean))].join(' | ');
    const withDur = g.find((e) => Number(e.raw?.durationSec) > 0);
    const observer = text('observer'), comment = text('comment');
    return {
      ...best,
      ini: any('ini'), maj: any('maj'), min: any('min'),
      said: best.said ?? g.find((e) => e.said)?.said ?? null,
      questionable: g.every((e) => e.questionable),
      reports: g.length,
      raw: {
        ...best.raw,
        duration: best.raw?.duration || withDur?.raw?.duration || '',
        durationSec: Number(best.raw?.durationSec) > 0 ? best.raw.durationSec : withDur?.raw?.durationSec ?? null,
        // keep the report with a to-the-second start first, so it is the one that's read
        observer: PRECISE.test(String(best.raw?.observer ?? '')) ? best.raw.observer : observer,
        comment,
      },
    };
  });
}

/** Eruptions of `geyser` between two epoch-second times, oldest first, one per eruption (reports combined). */
export async function fetchEntries(geyser, fromSec, toSec, signal) {
  const res = await fetch(`${BASE}/entries/${fromSec}/${toSec}/${geyserPath(geyser)}`, { signal });
  if (!res.ok) throw new Error(`GeyserTimes: HTTP ${res.status}`);
  const body = await res.json();
  return combineReports((body.entries ?? []).map(normalize).filter((e) => Number.isFinite(e.time)))
    .sort((a, b) => a.time - b.time);
}

/**
 * The most recent eruptions, looking back 4× further each time until `enough(entries)` is true
 * (or `maxDays` is reached). Starts from `startDays`; pass the returned `days` back in
 * next time so later refreshes take a single request.
 */
export async function fetchRecent(geyser, enough, { startDays = 3, maxDays = 730, signal } = {}) {
  const to = Math.floor(Date.now() / 1000);
  let days = startDays;
  for (;;) {
    const entries = await fetchEntries(geyser, to - days * DAY, to, signal);
    if (enough(entries) || days >= maxDays) return { entries, days };
    days = Math.min(maxDays, days * 4);
  }
}
