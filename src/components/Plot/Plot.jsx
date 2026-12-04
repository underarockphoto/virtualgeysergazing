import { useEffect, useRef } from 'react';
import SeismicControls from '../SeismicControls/SeismicControls';
import { TOP_H, BOTTOM_H, SEIS_BAR_H, LANE_H } from '../../helpers/config';
import { draw, SEIS_TOP } from '../../helpers/plot/draw';
import { useElementSize } from '../../helpers/useElementSize';
import styles from './Plot.module.css';

/**
 * The infrasound + seismic canvas with the seismic controls in the strip between the panels.
 * Redraws when the data, the settings, the width or the theme change.
 *  - `seis`: seismicTraces(...); `seismic`: useSeismicSelection(...) (mode, exaggeration for the strip)
 *  - `noise`: noiseLevel(...) points for the bar under the infrasound plot
 *  - `canvasRef` / `canvasProps`: for pages that handle the mouse on the plot (the archive)
 *  - `children`: overlays drawn on top (hover line, messages)
 */
export default function Plot({ view, series, highlight, seis, gaps, noise, dark, seismic, canvasRef, canvasProps, children }) {
  const ownRef = useRef(null);
  const ref = canvasRef ?? ownRef;
  const barRef = useRef(null);
  const { width } = useElementSize(ref);
  const { height: barMeasured } = useElementSize(barRef);
  const barH = Math.max(SEIS_BAR_H, barMeasured + 8); // controls may wrap onto two lines on narrow screens
  // stacked traces get a lane each, so the panel grows with the number ticked
  const seisH = seismic.mode === 'stacked' ? Math.max(BOTTOM_H, seismic.count * LANE_H + 24) : BOTTOM_H;

  useEffect(() => {
    if (ref.current) draw(ref.current, { view, series, highlight, seis, seisMode: seismic.mode, barH, gaps, noise });
  }, [ref, view, series, highlight, seis, seismic.mode, barH, seisH, gaps, noise, width, dark]);

  return (
    <div className={styles.wrap}>
      <canvas ref={ref} {...canvasProps} className={styles.canvas}
              style={{ ...canvasProps?.style, height: TOP_H + barH + seisH }} />
      <SeismicControls barRef={barRef} mode={seismic.mode} setMode={seismic.setMode}
                       exIdx={seismic.exIdx} setExIdx={seismic.setExIdx} style={{ top: SEIS_TOP + 4 }} />
      {children}
    </div>
  );
}
