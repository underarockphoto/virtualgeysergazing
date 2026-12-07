import { L, rightMargin } from './draw';

/** Pixel x (from the canvas's left edge) → time, for a plot showing [start, end]. */
export function xToTime(canvas, x, start, end) {
  const pw = canvas.clientWidth - L - rightMargin(canvas.clientWidth);
  return { x, t: start + ((x - L) / pw) * (end - start), inside: x >= L && x <= L + pw };
}

/** Where a pointer event is on the plot: { x, t, inside }. */
export function pointerTime(canvas, e, start, end) {
  return xToTime(canvas, e.clientX - canvas.getBoundingClientRect().left, start, end);
}

/** Time → pixel x (from the canvas's left edge). */
export function timeToX(canvas, t, start, end) {
  const pw = canvas.clientWidth - L - rightMargin(canvas.clientWidth);
  return L + ((t - start) / (end - start)) * pw;
}
