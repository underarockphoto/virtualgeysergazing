import { useEffect, useMemo, useState } from 'react';
import { spectraFor, blocksFor, workStep, isDone, progressOf } from '../../helpers/seismo/beamSpectra';
import { SOUND_SPEED } from '../../helpers/config';

/**
 * Works out the spectrogram strips for the targets in `feeds` over the window [ws, we] (plus a little
 * either side), a few tens of milliseconds at a time so the page stays responsive.
 * Returns { sp (the store, for assemble / spectrumOver), tick (bumps as pieces finish), busy, progress (0–1) }.
 * Off (`on` false): nothing is worked out.
 */
export function useStripSpectra({ view, feeds, ws, we, dw, on }) {
  // one store per sound speed; nearly every feed uses the default
  const speed = feeds[0]?.speed ?? SOUND_SPEED;
  const sp = useMemo(() => (on && view ? spectraFor(view, speed) : null), [on, view, speed]);
  const bearings = feeds.map((f) => f.bearing);
  const key = bearings.join(',');
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(1); // 0–1 of the work for the window

  useEffect(() => {
    if (!sp || !bearings.length) { setBusy(false); return undefined; }
    const pad = Math.min(60e3, (we - ws) / 4);
    const ks = blocksFor(sp, ws - pad, we + pad);
    if (isDone(sp, bearings, ks, dw)) { setBusy(false); return undefined; }
    let alive = true, id;
    setBusy(true);
    { const [d, n] = progressOf(sp, bearings, ks, dw); setProgress(n ? d / n : 1); }
    const run = () => {
      if (!alive) return;
      const t0 = performance.now();
      let more = true;
      while (performance.now() - t0 < 35) { if (!workStep(sp, bearings, ks, dw)) { more = false; break; } }
      setTick((x) => x + 1);
      const [d, n] = progressOf(sp, bearings, ks, dw);
      setProgress(n ? d / n : 1);
      if (more) id = setTimeout(run, 0); else setBusy(false);
    };
    id = setTimeout(run, 60); // wait for scrolling to settle a moment
    return () => { alive = false; clearTimeout(id); };
  }, [sp, key, ws, we, dw]); // eslint-disable-line react-hooks/exhaustive-deps

  return { sp, tick, busy, progress };
}
