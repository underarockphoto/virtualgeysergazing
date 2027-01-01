import { useEffect, useMemo, useRef, useState } from 'react';
import { useElementSize } from '../../helpers/useElementSize';
import { seisSpectraFor, workSeis } from '../../helpers/seismo/seisSpectra';
import { drawSeisSpectro, seisStripsHeight } from './drawSeisSpectro';
import styles from '../SpectroStrips/SpectroStrips.module.css';

/** Works out the seismic spectrogram for the loaded range, a few tens of ms at a time. Returns { s, progress, busy }. */
export function useSeisSpectra(view, on) {
  const s = useMemo(() => (on && view ? seisSpectraFor(view) : null), [on, view]);
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    if (!s || s.done >= s.nc) { setProgress(1); return undefined; }
    let alive = true, id;
    setProgress(s.done / s.nc);
    const run = () => {
      if (!alive) return;
      const more = workSeis(s, 35);
      setProgress(s.nc ? s.done / s.nc : 1);
      if (more) id = setTimeout(run, 0);
    };
    id = setTimeout(run, 30);
    return () => { alive = false; clearTimeout(id); };
  }, [s]);
  return { s, progress, busy: !!s && progress < 1 };
}

/**
 * The archive's seismic spectrogram: one strip per ticked seismic trace, drawn over the seismic panel
 * (see Plot's `seisStrips`); the mouse goes through to the plot underneath.
 */
export default function SeisSpectro({ spec, traces, az, ws, we, vmax, phone, dark }) {
  const ref = useRef(null);
  const { width } = useElementSize(ref);
  const height = seisStripsHeight(traces.length, phone);
  useEffect(() => {
    if (ref.current) drawSeisSpectro(ref.current, { s: spec.s, traces, az, ws, we, vmax, phone, dark });
  }, [spec.s, spec.busy, traces, az, ws, we, vmax, phone, dark, width, height]);
  return (
    <div className={styles.wrap} style={{ height, position: 'relative' }}>
      <canvas ref={ref} className={styles.canvas} style={{ height }} aria-label="Seismic spectrogram, one strip per trace" role="img" />
      {spec.busy && (
        <span className={styles.busy} role="status" style={{ top: 20 }}>Working out the seismic spectrogram… {Math.round(spec.progress * 100)}%</span>
      )}
    </div>
  );
}
