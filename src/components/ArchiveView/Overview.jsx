import { useEffect, useRef } from 'react';
import { drawOverview } from './helpers/drawOverview';
import { L, rightMargin } from '../../helpers/plot/draw';
import { useElementSize } from '../../helpers/useElementSize';
import styles from './ArchiveView.module.css';

/**
 * The whole loaded range in one strip, with the visible window boxed.
 * Click or drag anywhere on it to move the window there: calls onSeek(timeMs) with the new centre.
 */
export default function Overview({ view, series, wave, gaps, highlight, ws, we, dark, onSeek }) {
  const ref = useRef(null);
  const dragging = useRef(false);
  const { width } = useElementSize(ref);

  useEffect(() => {
    if (ref.current) drawOverview(ref.current, { view, series, wave, gaps, highlight, ws, we });
  }, [view, series, wave, gaps, highlight, ws, we, width, dark]);

  function timeAt(e) {
    const r = ref.current.getBoundingClientRect();
    const f = (e.clientX - r.left - L) / (r.width - L - rightMargin(r.width));
    return view.start + Math.min(1, Math.max(0, f)) * (view.end - view.start);
  }

  return (
    <canvas
      ref={ref}
      className={styles.overview}
      aria-label="Overview of the loaded range; click or drag to move the window"
      onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); onSeek(timeAt(e)); }}
      onPointerMove={(e) => dragging.current && onSeek(timeAt(e))}
      onPointerUp={() => { dragging.current = false; }}
    />
  );
}
