import { useEffect, useState } from 'react';
import { SPANS, plan, batches, fetchBatch, minuteSpectra } from './spectra';
import { holdLive } from '../../../helpers/downloadGate';

// Finished stretches are kept, so loading the same span again (or a shorter one inside it) is instant.
// A stretch that ends within 10 min of now is fetched fresh each time, since EarthScope may still be filling it.
const cache = new Map();
const SETTLED_MS = 10 * 60000;

/**
 * Minute spectra for a load request { sta, comp, spanId, endMs } (endMs null = now). Nothing is downloaded
 * until a request is given; a new request object starts a new load, and `cancel()` stops one.
 * Requests go one at a time, and the live feed is paused while this downloads.
 * Returns { req, minutes, cols, colMs, start, end, loading, progress: { done, total }, waitSec, error, cancel }.
 */
export function useSpectra(request) {
  const [state, setState] = useState({ req: null, minutes: [], cols: [], loading: false, progress: null, waitSec: 0, error: null, cancel: () => {} });

  useEffect(() => {
    if (!request) return undefined;
    const { sta, comp, spanId, endMs } = request;
    const span = SPANS.find((s) => s.id === spanId) ?? SPANS[3];
    const chans = comp === 'H' ? ['HHN', 'HHE'] : ['HHZ'];
    const now = Date.now();
    const p = plan(span, endMs ?? now);
    const todo = batches(p.wins);
    const ctrl = new AbortController();
    const release = holdLive();
    const parts = [];
    let current = true;              // false once a newer request (or unmount) replaces this one
    const cancel = () => ctrl.abort();
    setState({ req: request, minutes: [], cols: p.cols, colMs: span.colMs, start: p.start, end: p.end, loading: true, error: null,
      waitSec: 0, progress: { done: 0, total: todo.length }, cancel });

    (async () => {
      try {
        // newest first, so the right-hand end of the plot fills in first; one request at a time
        for (let i = todo.length - 1, done = 0; i >= 0; i--, done++) {
          const b = todo[i];
          const key = `${sta}|${comp}|${b.map(([a, e]) => `${a}-${e}`).join(',')}`;
          let mins = cache.get(key);
          if (!mins) {
            const recs = await fetchBatch(sta, chans, b, ctrl.signal, (sec) => current && setState((s) => ({ ...s, waitSec: sec })));
            mins = recs.length ? minuteSpectra(recs, chans, b) : [];
            if (b[b.length - 1][1] < now - SETTLED_MS) cache.set(key, mins);
          }
          parts.push(mins);
          if (current) setState((s) => ({ ...s, minutes: parts.flat(), progress: { done: done + 1, total: todo.length } }));
        }
        if (current) setState((s) => ({ ...s, loading: false }));
      } catch (err) {
        if (current) setState((s) => ({ ...s, loading: false, waitSec: 0,
          error: err.name === 'AbortError' ? (parts.length ? 'Stopped. Showing what had downloaded.' : 'Stopped.') : err.message || String(err) }));
      } finally {
        release();
      }
    })();
    return () => { current = false; ctrl.abort(); release(); };
  }, [request]);

  return state;
}
