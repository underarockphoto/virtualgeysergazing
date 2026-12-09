import { useEffect, useState } from 'react';
import { loadLatest } from './loadLatest';
import { isLiveHeld, onLiveHold } from '../../helpers/downloadGate';
import { reportStatus } from '../../helpers/yghStatus';
import { infrasoundDataEnd } from './liveMetrics';

const BACKOFF_START_SEC = 30, BACKOFF_MAX_SEC = 300;

/**
 * Loads the latest data now and then again `refreshSec` seconds after each download finishes, while `active`.
 *  - Downloads never overlap: a slow reply (EarthScope can take 30 s+) delays the next one instead of
 *    stacking requests up, which is what makes EarthScope answer 503.
 *  - After a failed download it waits longer before trying again (30 s, 60 s, … up to 5 min),
 *    then goes back to the normal rate once one succeeds.
 *  - Pausing (switching tabs) keeps the last data; resuming fetches straight away.
 *  - Also pauses while another part of the app holds the live feed (see helpers/downloadGate),
 *    e.g. during a Spectrograms download, and fetches straight away when that ends.
 * Returns { view, error, lastUpdate, nextAt, loading, held }:
 *  - `view` keeps the last good data if a refresh fails
 *  - `lastUpdate` = when the last good data arrived (ms), `nextAt` = when the next fetch starts (ms)
 *  - `held` = true while paused for another download
 */
export function useLiveData(minutes, refreshSec, active, sta = 'YGH', seisSta = sta) {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [nextAt, setNextAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [held, setHeld] = useState(isLiveHeld);

  useEffect(() => onLiveHold(setHeld), []);
  useEffect(() => { setView(null); setLastUpdate(null); }, [sta, seisSta]); // don't show one station's data under another's name

  useEffect(() => {
    if (!active || held) { setNextAt(null); return undefined; }
    let cancelled = false; // stops a slow, out-of-date request from overwriting newer data
    let timer = null;
    let backoff = 0;       // seconds; 0 = normal rate

    function schedule(sec) {
      if (cancelled) return;
      setNextAt(Date.now() + sec * 1000);
      timer = setTimeout(tick, sec * 1000);
    }

    async function tick() {
      if (cancelled) return;
      if (isLiveHeld()) return;        // the hold effect restarts this when it ends
      setNextAt(null);
      setLoading(true);
      try {
        const v = await loadLatest(minutes, sta, seisSta);
        if (cancelled) return;
        setView(v); setError(''); setLastUpdate(Date.now());
        reportStatus({ sta, dataEnd: infrasoundDataEnd(v) }); // header dots and tab icon
        backoff = 0;
        schedule(refreshSec);
      } catch (e) {
        if (cancelled) return;
        backoff = backoff ? Math.min(BACKOFF_MAX_SEC, backoff * 2) : BACKOFF_START_SEC;
        setError(`${e.message || e} Trying again in ${backoff} s.`);
        reportStatus({ sta, error: e.message || String(e) });
        schedule(backoff);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [minutes, refreshSec, active, held, sta, seisSta]);

  return { view, error, lastUpdate, nextAt, loading, held };
}
