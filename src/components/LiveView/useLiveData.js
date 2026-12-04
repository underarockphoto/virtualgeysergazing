import { useEffect, useState } from 'react';
import { loadLatest } from './loadLatest';
import { isLiveHeld, onLiveHold } from '../../helpers/downloadGate';

/**
 * Loads the latest data now and then every `refreshSec` seconds, while `active`.
 * Pausing (switching tabs) keeps the last data; resuming fetches straight away.
 * Also pauses while another part of the app holds the live feed (see helpers/downloadGate),
 * e.g. during a Spectrograms download, and fetches straight away when that ends.
 * Returns { view, error, lastUpdate, nextAt, loading, held }:
 *  - `view` keeps the last good data if a refresh fails
 *  - `lastUpdate` = when the last good data arrived (ms), `nextAt` = when the next fetch starts (ms)
 *  - `held` = true while paused for another download
 */
export function useLiveData(minutes, refreshSec, active) {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [nextAt, setNextAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [held, setHeld] = useState(isLiveHeld);

  useEffect(() => onLiveHold(setHeld), []);

  useEffect(() => {
    if (!active || held) { setNextAt(null); return undefined; }
    let cancelled = false; // stops a slow, out-of-date request from overwriting newer data
    async function tick() {
      if (isLiveHeld()) return;
      setNextAt(Date.now() + refreshSec * 1000);
      setLoading(true);
      try {
        const v = await loadLatest(minutes);
        if (!cancelled) { setView(v); setError(''); setLastUpdate(Date.now()); }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    tick();
    const id = setInterval(tick, refreshSec * 1000);
    return () => { cancelled = true; clearInterval(id); };
  }, [minutes, refreshSec, active, held]);

  return { view, error, lastUpdate, nextAt, loading, held };
}
