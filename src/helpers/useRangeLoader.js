import { useRef, useState } from 'react';
import { loadRange } from '../components/ArchiveView/helpers/loadRange';

/**
 * Loads a past range. Only the newest request may update the view.
 * `focus.current` = where to put the window once data arrives ({ start } or { eruption });
 * `onLoaded(view, focus)` is called after each successful load to place it.
 * `stationRef.current` = { sta, seisSta } read at each load (default YGH).
 */
export function useRangeLoader(initialFocus, onLoaded, stationRef = null) {
  const [view, setView] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const focus = useRef(initialFocus);

  async function load(startMs, endMs) {
    const id = ++request.current;
    setLoading(true); setError('');
    try {
      const { sta = 'YGH', seisSta = sta } = stationRef?.current ?? {};
      const v = await loadRange(startMs, endMs, sta, seisSta);
      if (id !== request.current) return;
      const f = focus.current;
      focus.current = null;
      setView(v);
      onLoaded(v, f);
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  return { view, loading, error, load, focus };
}