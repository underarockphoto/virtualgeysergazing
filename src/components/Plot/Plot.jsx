import { useEffect, useRef } from 'react';
import SeismicControls from '../SeismicControls/SeismicControls';
import { TOP_H, BOTTOM_H, SEIS_BAR_H, LANE_H } from '../../helpers/config';
import { draw, seisTop } from '../../helpers/plot/draw';
import { useElementSize } from '../../helpers/useElementSize';
import styles from './Plot.module.css';
import { useIsPhone } from '../../helpers/useIsPhone';
import { FeedKey, SeisKey } from './PlotKey';

/**
 * The infrasound + seismic canvas with the seismic controls in the strip between the panels.
 * Redraws when the data, the settings, the width or the theme change.
 *  - `seis`: seismicTraces(...); `seismic`: useSeismicSelection(...) (mode, exaggeration for the strip)
 *  - `noise`: noiseLevel(...) points for the bar under the infrasound plot
 *  - `canvasRef` / `canvasProps`: for pages that handle the mouse on the plot (the archive)
 *  - `children`: overlays drawn on top (hover line, messages)
 *  - `strips` / `stripsH`: something drawn in place of the infrasound panel (the archive's spectrogram strips),
 *    `stripsH` tall; the canvas underneath still takes the mouse
 *  - phones: a key line under each panel that also picks what's plotted (see PlotKey): `feedShown` and
 *    `onToggleFeed` (the feed selection), `onHighlight`, and `keyValue(pts)` for each feed's number
 */
export default function Plot({ view, series, highlight, onHighlight, feedShown, onToggleFeed, keyValue, station = 'YGH', seismo = station, seis, gaps, noise, dark, seismic, canvasRef, canvasProps, strips, stripsH, children }) {
  const phone = useIsPhone();
  const ownRef = useRef(null);
  const ref = canvasRef ?? ownRef;
  const barRef = useRef(null);
  const { width } = useElementSize(ref);
  const { height: barMeasured } = useElementSize(barRef);
  const barH = Math.max(SEIS_BAR_H, barMeasured + 8); // controls may wrap onto two lines on narrow screens
  // stacked traces get a lane each, so the panel grows with the number ticked
  const seisH = seismic.mode === 'stacked' ? Math.max(BOTTOM_H, seismic.count * LANE_H + 24) : BOTTOM_H;

  const topH = strips ? stripsH : TOP_H;

  useEffect(() => {
    if (ref.current) draw(ref.current, { view, series, highlight, seis, seisMode: seismic.mode, barH, gaps, noise, topH, infra: !strips });
  }, [ref, view, series, highlight, seis, seismic.mode, barH, seisH, gaps, noise, width, dark, topH, !!strips]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={styles.wrap}>
      <canvas ref={ref} {...canvasProps} className={styles.canvas}
              style={{ ...canvasProps?.style, height: topH + barH + seisH }} />
      {strips}
      <SeismicControls barRef={barRef} mode={seismic.mode} setMode={seismic.setMode}
                       exIdx={seismic.exIdx} setExIdx={seismic.setExIdx} style={{ top: seisTop(topH) + 4 }}
                       lead={phone && feedShown ? (
                         <div className={styles.barKey}>
                           <FeedKey station={station} series={series} shown={feedShown} onToggle={onToggleFeed} highlight={highlight}
                                    onHighlight={onHighlight} dark={dark} valueOf={keyValue} />
                         </div>
                       ) : null} />
      {children}
      {phone && feedShown && <SeisKey seismo={seismo} seismic={seismic} set={seis} dark={dark} />}
    </div>
  );
}
