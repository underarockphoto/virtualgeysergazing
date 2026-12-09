import { TOP_H, SEIS_BAR_H, NOISE_BAR_H } from '../config';
import { infrasoundGaps, seismicGaps } from '../gaps';
import { setupCanvas } from './canvas';
import { plotTheme } from './theme';
import { drawInfrasound } from './drawInfrasound';
import { drawSeismic } from './drawSeismic';

export const L = 50;  // left margin: y-axis labels
export const R = 120; // right margin: line labels
const R_NARROW = 12;  // phones: no room for the labels (the lists under the plot are the key)
/** The right margin for a canvas this wide. */
export const rightMargin = (width) => (width < 520 ? R_NARROW : R);
const T = 10;         // top margin

/** Where the seismic panel's control strip starts (px from the canvas top). */
export const SEIS_TOP = TOP_H + 8;

/**
 * Draw the whole plot: infrasound on top, seismic underneath, sharing one time axis.
 * The seismic panel starts with an empty strip (barH tall) where the page puts its controls.
 * `seis` = seismicTraces(...), `seisMode` = 'overlay' | 'stacked', `noise` = noiseLevel(...) points for the bar.
 * `gaps` = { infra, seis } can be passed in already worked out; otherwise they're found here.
 * Skipped while the canvas has no width (e.g. its tab is hidden), so a hidden canvas is never resized.
 */
export function draw(canvas, { view, series, highlight, seis, seisMode, barH = SEIS_BAR_H, gaps, noise }) {
  const R = rightMargin(canvas.clientWidth);
  if (!view || canvas.clientWidth - L - R <= 0) return;
  const { g, W, H } = setupCanvas(canvas);
  const labels = R >= 100;
  const theme = plotTheme(canvas);
  const pw = W - L - R;
  const xOf = (t) => L + ((t - view.start) / (view.end - view.start)) * pw;

  // the noise bar sits between the plot and its time labels
  drawInfrasound(g, { L, T, pw, ph: TOP_H - T - 28 - NOISE_BAR_H, xOf, labels }, view, series, highlight,
    gaps?.infra ?? infrasoundGaps(view), theme, noise);

  // thin divider between the panels
  g.strokeStyle = theme.grid; g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, SEIS_TOP + 0.5); g.lineTo(W, SEIS_TOP + 0.5); g.stroke();

  const top = SEIS_TOP + barH;
  drawSeismic(g, { L, T: top, pw, ph: H - top - 24, xOf, labels }, view, seis, gaps?.seis ?? seismicGaps(view, seis), theme, seisMode);
}
