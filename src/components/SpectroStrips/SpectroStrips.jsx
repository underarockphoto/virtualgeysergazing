import { useEffect, useRef } from 'react';
import { useElementSize } from '../../helpers/useElementSize';
import { drawStrips, stripsHeight } from './drawStrips';
import styles from './SpectroStrips.module.css';

/**
 * The archive's spectrogram strips, drawn in place of the infrasound level plot (see Plot's `strips`).
 * One strip per plotted target. The canvas lets the mouse through to the plot underneath, so dragging,
 * clicking and the points work as on the level plot.
 * `pointer` = { x, t, fixed } the time the spectrum panel reads (a line is drawn there).
 */
export default function SpectroStrips({ sp, tick, busy, progress = 1, series, ws, we, vmax, dw, gaps, phone, dark, pointer }) {
  const ref = useRef(null);
  const { width } = useElementSize(ref);
  const height = stripsHeight(series.length, phone);
  useEffect(() => {
    if (ref.current) drawStrips(ref.current, { sp, series, ws, we, vmax, dw, gaps, phone, dark });
  }, [sp, tick, series, ws, we, vmax, dw, gaps, phone, dark, width, height]);

  return (
    <div className={styles.wrap} style={{ height }}>
      <canvas ref={ref} className={styles.canvas} style={{ height }} aria-label="Spectrogram strips, one per target" role="img" />
      {pointer && (
        <div className={`${styles.pointer} ${pointer.fixed ? styles.fixed : ''}`} style={{ left: pointer.x, height: height - 26 }} />
      )}
      {busy && (
        <span className={styles.busy} role="status">
          Working out the spectrograms… {Math.round(progress * 100)}%{progress < 0.3 ? ' · the first view of a range takes longest' : ''}
        </span>
      )}
    </div>
  );
}
