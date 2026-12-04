import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchEntries } from '../../GeyserTimesStats/helpers/fetchEruptions';
import { FEEDS, HISTORY_FROM, TIME_ZONE } from '../../../helpers/config';
import { DateTime } from '../../../helpers/time';

const oblongFeed = FEEDS.find((f) => f.id === 'oblong');
const giantFeed = FEEDS.find((f) => f.id === 'giant');

/**
 * Oblong's eruptions as intervals: [{ t (ms), prev (ms), hours, approximate }].
 * In-eruption and near-start reports are included (marked approximate). An entry closer to the one before than
 * Oblong's minIntervalMin (config) is taken as a second report of the same eruption and skipped.
 */
export function oblongIntervals(entries) {
  const minMs = (oblongFeed?.gt?.minIntervalMin ?? 0) * 60e3;
  const starts = [];
  for (const e of entries) {
    if (starts.length && e.time - starts[starts.length - 1].time < minMs) continue;
    starts.push(e);
  }
  return {
    starts,
    intervals: starts.slice(1).map((e, i) => ({
      t: e.time, prev: starts[i].time, hours: (e.time - starts[i].time) / 3600e3,
      approximate: e.approximate || starts[i].approximate,
    })),
  };
}

/**
 * Loads Oblong and Giant from GeyserTimes, from HISTORY_FROM to now, the first time `active` is true;
 * `reload()` fetches again. Returns { data: { from, to, oblong, intervals, giant } | null, loading, error, reload }.
 */
export function useEruptionHistory(active) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ctrl = useRef(null);

  const reload = useCallback(async () => {
    ctrl.current?.abort();
    const c = (ctrl.current = new AbortController());
    setLoading(true); setError('');
    const from = DateTime.fromISO(HISTORY_FROM, { zone: TIME_ZONE }).toMillis(), to = Date.now();
    try {
      const sec = (ms) => Math.floor(ms / 1000);
      const [oblong, giant] = await Promise.all([
        fetchEntries(oblongFeed.gt.name, sec(from), sec(to), c.signal),
        fetchEntries(giantFeed.gt.name, sec(from), sec(to), c.signal),
      ]);
      const { starts, intervals } = oblongIntervals(oblong);
      setData({ from, to, oblong: starts, intervals, giant });
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message || String(e));
    } finally {
      if (ctrl.current === c) setLoading(false);
    }
  }, []);

  const started = useRef(false);
  useEffect(() => {
    if (active && !started.current) { started.current = true; reload(); }
  }, [active, reload]);
  useEffect(() => () => ctrl.current?.abort(), []);

  return { data, loading, error, reload };
}
