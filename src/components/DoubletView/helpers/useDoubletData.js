import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchEntries } from '../../GeyserTimesStats/helpers/fetchEruptions';
import { DOUBLET, HISTORY_FROM, TIME_ZONE } from '../../../helpers/config';
import { DateTime } from '../../../helpers/time';
import { toEpisodes } from './episodes';

// Everything the tab shows, one GeyserTimes request each.
const FEATURES = [
  { key: 'doublet', gt: DOUBLET.gt },
  { key: 'beehive', gt: DOUBLET.beehive.gt },
  ...DOUBLET.indicators.map((f) => ({ key: f.gt, gt: f.gt })),
  ...DOUBLET.neighbours.map((f) => ({ key: f.gt, gt: f.gt })),
];

/** Run `jobs` (functions returning promises) a few at a time, so GeyserTimes isn't hit with all of them at once. */
async function inBatches(jobs, size = 3) {
  const out = [];
  for (let i = 0; i < jobs.length; i += size) out.push(...(await Promise.all(jobs.slice(i, i + size).map((j) => j()))));
  return out;
}

/**
 * Loads Doublet's thumping and the other features from GeyserTimes, HISTORY_FROM to now, the first time
 * `active` is true; `reload()` loads again. A feature that fails is listed in `data.failed`, the rest still show.
 * data = { from, to, episodes, times: { [gt name]: [ms, …] }, failed: [{ gt, message }] }
 */
export function useDoubletData(active) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ctrl = useRef(null);

  const reload = useCallback(async () => {
    ctrl.current?.abort();
    const c = (ctrl.current = new AbortController());
    setLoading(true); setError('');
    const from = DateTime.fromISO(HISTORY_FROM, { zone: TIME_ZONE }).toMillis(), to = Date.now();
    const sec = (ms) => Math.floor(ms / 1000);
    const results = await inBatches(FEATURES.map((f) => () => fetchEntries(f.gt, sec(from), sec(to), c.signal)
      .then((entries) => ({ f, entries }), (e) => ({ f, error: e }))));
    if (c.signal.aborted) return;
    const doublet = results.find((r) => r.f.key === 'doublet');
    if (doublet.error) {
      setError(`Doublet: ${doublet.error.message || doublet.error}`);
    } else {
      const times = {}, failed = [];
      for (const r of results) {
        if (r.error) failed.push({ gt: r.f.gt, message: r.error.message || String(r.error) });
        else if (r.f.key !== 'doublet') times[r.f.gt] = r.entries.map((e) => e.time);
      }
      setData({ from, to, episodes: toEpisodes(doublet.entries), times, failed });
    }
    setLoading(false);
  }, []);

  const started = useRef(false);
  useEffect(() => {
    if (active && !started.current) { started.current = true; reload(); }
  }, [active, reload]);
  useEffect(() => () => ctrl.current?.abort(), []);

  return { data, loading, error, reload };
}
