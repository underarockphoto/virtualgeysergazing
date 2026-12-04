import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchRecent } from './fetchEruptions';
import { cleanEruptions, recentIntervals, stats, CLASSIFIERS } from './intervals';

/**
 * The last eruption and the last `count` intervals for one geyser, refreshed every `refreshMin` minutes
 * (never faster than once a minute, per GeyserTimes' rules). Pauses while `active` is false.
 * Lowering `count` just recalculates; raising it past what's been fetched fetches further back.
 * For a geyser with kinds of eruption (`split` from config) only the intervals that follow the same kind as
 * the last eruption are used (if the last one has no kind, all intervals are used).
 * Returns { last, intervals, skipped, tooShort, summary, mode, loading, error, updated }, where
 * mode = { kind, label, predictable } (e.g. { 'minor', 'minor', false }) or null for one-mode geysers.
 */
export function useGeyserTimes(geyser, {
  count = 10, minIntervalMin = null, maxIntervalMin = null, split = null, refreshMin = 5, active = true,
} = {}) {
  const [data, setData] = useState({ eruptions: [], loading: true, error: '', updated: null, tooShort:0 });
  const days = useRef(3); // how far back the last fetch needed to look; reused to save requests

  // the largest count asked for so far decides how much to fetch
  const [wanted, setWanted] = useState(count);
  if (count > wanted) setWanted(count);

  useEffect(() => { days.current = 3; }, [geyser]);

  // two-mode geysers: which kind of interval to use, given the cleaned eruptions
  const modeOf = (eruptions) => {
    if (!split) return null;
    const kind = eruptions.at(-1)?.kind ?? null;
    const predictable = !(split.noWindowAfter ?? []).includes(kind);
    return { kind, label: kind ? split.labels?.[kind] ?? kind : null, predictable };
  };
  // intervals for `kind`: eruptions of a passed-over kind (Lion's minors) don't break the regular sequence
  const intervalsFor = (eruptions, n, kind) => {
    const pass = split?.passOver ?? [];
    const seq = pass.length && !pass.includes(kind) ? eruptions.filter((e) => !pass.includes(e.kind)) : eruptions;
    return recentIntervals(seq, n, maxIntervalMin, kind);
  };

  useEffect(() => {
    if (!active || !geyser) return undefined;
    const ctrl = new AbortController();
    async function tick() {
      setData((d) => ({ ...d, loading: true }));
      try {
        const classify = split && CLASSIFIERS[split.classify];
        const clean = (entries) => {
          const c = cleanEruptions(entries, { minIntervalMin });
          return classify ? { ...c, eruptions: c.eruptions.map((e) => ({ ...e, kind: classify(e) })) } : c;
        };
        const enough = (entries) => {
          const { eruptions } = clean(entries);
          return intervalsFor(eruptions, wanted, modeOf(eruptions)?.kind).intervals.length >= wanted;
        };
       
        const { entries, days: used } = await fetchRecent(geyser, enough, { startDays: days.current, signal: ctrl.signal });
        days.current = used;
        setData({ ...clean(entries), loading: false, error: '', updated: Date.now() });
      } catch (e) {
        if (e.name !== 'AbortError') setData((d) => ({ ...d, loading: false, error: e.message }));
      }
    }
    tick();
    const id = setInterval(tick, Math.max(1, refreshMin) * 60e3);
    return () => { ctrl.abort(); clearInterval(id); };
  }, [geyser, wanted, maxIntervalMin, refreshMin, active, minIntervalMin]); // eslint-disable-line react-hooks/exhaustive-deps

  const result = useMemo(() => {
    const mode = modeOf(data.eruptions);
    const { intervals, skipped } = intervalsFor(data.eruptions, count, mode?.kind);
    return { last: data.eruptions.at(-1) ?? null, intervals, skipped, tooShort: data.tooShort, summary: stats(intervals), mode };
  }, [data.eruptions, data.tooShort, count, maxIntervalMin]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...result, loading: data.loading, error: data.error, updated: data.updated };
}
