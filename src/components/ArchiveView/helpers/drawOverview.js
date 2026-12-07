import { DIM, colorOf } from '../../../helpers/config';
import { setupCanvas, drawTimeAxis, drawGaps } from '../../../helpers/plot/canvas';
import { plotTheme } from '../../../helpers/plot/theme';
import { L, rightMargin } from '../../../helpers/plot/draw';

const LOG_MIN = 0.7, LOG_MAX = 300;

/**
 * The overview strip: the whole loaded range squeezed into one width, with the visible window boxed.
 * Top: each shown feed's highest F per pixel (log scale). Bottom: seismic peak per pixel.
 * Uses the same left/right margins as the main plot so times line up.
 */
export function drawOverview(canvas, { view, series, wave, gaps, highlight, ws, we }) {
  const R = rightMargin(canvas.clientWidth);
  if (!view || canvas.clientWidth - L - R <= 0) return; // hidden: leave the canvas alone
  const { g, W, H } = setupCanvas(canvas);
  const theme = plotTheme(canvas);
  const pw = W - L - R;
  const xOf = (t) => L + ((t - view.start) / (view.end - view.start)) * pw;
  const infTop = 2, infBot = 36, seisTop = 39, seisBot = 52;

  drawTimeAxis(g, { xOf, start: view.start, end: view.end, top: infTop, bottom: seisBot, labelY: H - 2, theme });
  drawGaps(g, gaps.infra, { xOf, top: infTop, bottom: infBot, theme });
  drawGaps(g, gaps.seis, { xOf, top: seisTop, bottom: seisBot, theme });
  g.strokeStyle = theme.grid; g.strokeRect(L + 0.5, infTop + 0.5, pw, seisBot - infTop);

  // infrasound: max F in each pixel column
  const lo = Math.log10(LOG_MIN), hi = Math.log10(LOG_MAX);
  const yOf = (v) => infBot - ((Math.log10(Math.min(LOG_MAX, Math.max(LOG_MIN, v))) - lo) / (hi - lo)) * (infBot - infTop);
  const order = [...series].sort((a, b) => (a.feed.id === highlight) - (b.feed.id === highlight));
  for (const { feed, pts } of order) {
    const col = new Float64Array(Math.ceil(pw)).fill(NaN);
    for (const p of pts) {
      if (!Number.isFinite(p.F)) continue;
      const i = Math.floor(xOf(p.t) - L);
      if (i >= 0 && i < col.length && !(col[i] >= p.F)) col[i] = p.F;
    }
    g.globalAlpha = highlight && highlight !== feed.id ? DIM : 1;
    g.strokeStyle = colorOf(feed, theme.dark); g.lineWidth = 1; g.beginPath();
    let pen = false;
    for (let i = 0; i < col.length; i++) {
      if (!Number.isFinite(col[i])) { pen = false; continue; }
      const x = L + i + 0.5, y = yOf(col[i]);
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true;
    }
    g.stroke();
  }
  g.globalAlpha = 1;

  // seismic: peak |amplitude| per pixel column, as bars, at the panel's scale
  if (wave) {
    const n = wave.y.length, perPx = n / pw;
    g.fillStyle = theme.ink;
    for (let px = 0; px < pw; px++) {
      let m = 0;
      for (let i = Math.floor(px * perPx); i < Math.floor((px + 1) * perPx) && i < n; i++) {
        const v = Math.abs(wave.y[i]); if (v > m) m = v;
      }
      const h = Math.min(1, m / wave.half) * (seisBot - seisTop);
      if (h > 0) g.fillRect(L + px, seisBot - h, 1, h);
    }
  }

  // the visible window
  const x0 = xOf(ws), x1 = xOf(we);
  g.fillStyle = theme.text; g.globalAlpha = 0.08; g.fillRect(x0, 0, Math.max(2, x1 - x0), seisBot + 2);
  g.globalAlpha = 1; g.strokeStyle = theme.text; g.lineWidth = 1.5;
  g.strokeRect(x0, 0.75, Math.max(2, x1 - x0), seisBot + 1);

  g.textAlign = 'right'; g.fillStyle = theme.ink; g.font = '10px system-ui, sans-serif';
  g.fillText('infra', L - 4, (infTop + infBot) / 2 + 3);
  g.fillText('seis', L - 4, (seisTop + seisBot) / 2 + 3);
}
