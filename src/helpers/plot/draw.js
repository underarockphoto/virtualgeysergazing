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

/** Where the seismic panel's control strip starts (px from the canvas top), for an infrasound panel `topH` tall. */
export const seisTop = (topH = TOP_H) => topH + 8;
export const SEIS_TOP = seisTop();

/**
 * Draw the whole plot: infrasound on top, seismic underneath, sharing one time axis.
 * The seismic panel starts with an empty strip (barH tall) where the page puts its controls.
 * `seis` = seismicTraces(...), `seisMode` = 'overlay' | 'stacked', `noise` = noiseLevel(...) points for the bar.
 * `gaps` = { infra, seis } can be passed in already worked out; otherwise they're found here.
 * `topH` = the infrasound panel's height; with `infra: false` that part is left blank (the archive's spectrogram
 * strips are drawn over it on a canvas of their own).
 * Skipped while the canvas has no width (e.g. its tab is hidden), so a hidden canvas is never resized.
 */
export function draw(canvas, { view, series, highlight, seis, seisMode, barH = SEIS_BAR_H, gaps, noise, topH = TOP_H, infra = true }) {
  const R = rightMargin(canvas.clientWidth);
  if (canvas.clientWidth - L - R <= 0) return;
  if (!view) { canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); return; } // data taken off: don't leave the last picture
  const { g, W, H } = setupCanvas(canvas);
  const labels = R >= 100;
  const theme = plotTheme(canvas);
  const pw = W - L - R;
  const xOf = (t) => L + ((t - view.start) / (view.end - view.start)) * pw;

  // the noise bar sits between the plot and its time labels
  if (infra) {
    drawInfrasound(g, { L, T, pw, ph: topH - T - 28 - NOISE_BAR_H, xOf, labels }, view, series, highlight,
      gaps?.infra ?? infrasoundGaps(view), theme, noise);
  }

  // thin divider between the panels
  g.strokeStyle = theme.grid; g.lineWidth = 1;
  const sTop = seisTop(topH);
  g.beginPath(); g.moveTo(0, sTop + 0.5); g.lineTo(W, sTop + 0.5); g.stroke();

  const top = sTop + barH;
  if (seisMode === 'spectro') return; // the archive's seismic spectrogram is drawn over this part on a canvas of its own
  drawSeismic(g, { L, T: top, pw, ph: H - top - 24, xOf, labels }, view, seis, gaps?.seis ?? seismicGaps(view, seis), theme, seisMode);
}
