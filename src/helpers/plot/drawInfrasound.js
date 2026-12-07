import { THRESHOLD, DIM, colorOf, NOISE_BAR_H, NOISE_AMBER, NOISE_RED } from '../config';
import { drawTimeAxis, drawGaps, drawLine, hLine, verticalLabel } from './canvas';
import { runningMean } from './smoothing';

const LOG_MIN = 0.5, LOG_MAX = 300; // y range, × noise

/**
 * Top panel: every shown infrasound feed on a log scale, as a faint raw line plus a running average.
 * Highlighted feed: raw line thicker (same opacity); average thicker and fully opaque; drawn on top.
 * Underneath, between the plot and the time labels: the noise bar (green / amber / red), labelled on the right.
 * `box` = { L, T, pw, ph, xOf }, `view` = { start, end }, `gaps` = [[fromMs, toMs], ...], `noise` = [{ t, F: % }].
 */
export function drawInfrasound(g, box, view, series, highlight, gaps, theme, noise = null) {
  const { L, T, pw, ph, xOf } = box;
  const showLabels = box.labels !== false; // false on phones: no right margin for them
  const barY = T + ph + 3;
  const lo = Math.log10(LOG_MIN), hi = Math.log10(LOG_MAX);
  const yOf = (v) => T + ph - ((Math.log10(Math.min(LOG_MAX, Math.max(LOG_MIN, v))) - lo) / (hi - lo)) * ph;

  // y grid and labels
  g.strokeStyle = theme.grid; g.fillStyle = theme.ink; g.lineWidth = 1; g.textAlign = 'right';
  for (const v of [0.5, 1, 2, 5, 10, 20, 50, 100, 200]) {
    const y = yOf(v);
    g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke();
    g.fillText(String(v), L - 6, y + 4);
  }
  drawTimeAxis(g, { xOf, start: view.start, end: view.end, top: T, bottom: T + ph, labelY: barY + NOISE_BAR_H + 14, theme });
  const noiseNow = drawNoiseBar(g, noise, { xOf, L, pw, y: barY, theme });
  drawGaps(g, gaps, { xOf, top: T, bottom: T + ph, theme });

  // reference lines: noise (1) and detection threshold
  hLine(g, L, L + pw, yOf(1), theme.ink, [4, 4]);
  hLine(g, L, L + pw, yOf(THRESHOLD), theme.warn, [4, 4]);

  // feeds, highlighted one last so it sits on top
  const order = [...series].sort((a, b) => (a.feed.id === highlight) - (b.feed.id === highlight));
  const labels = [];
  for (const { feed, pts } of order) {
    const on = highlight === feed.id, color = colorOf(feed, theme.dark);
    drawLine(g, pts, { xOf, yOf, color, alpha: DIM, width: on ? 2 : 1.2 });
    const lastY = drawLine(g, runningMean(pts), { xOf, yOf, color, alpha: on ? 1 : 0.8, width: on ? 3 : 1.8 });
    if (lastY !== null) labels.push({ feed, y: lastY, on });
  }

  // direct labels at the right end of each average line, nudged apart so they don't overlap
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 14);
  // …and clear of the noise label at the bottom
  const lowest = barY + NOISE_BAR_H / 2 - 14;
  for (let i = labels.length - 1; i >= 0; i--) {
    labels[i].y = Math.min(labels[i].y, i === labels.length - 1 ? lowest : labels[i + 1].y - 14);
  }
  g.textAlign = 'left';
  if (showLabels) for (const { feed, y, on } of labels) {
    g.fillStyle = colorOf(feed, theme.dark); g.fillRect(L + pw + 6, y - 4, 8, 8);
    g.fillStyle = theme.text;
    g.font = `${on ? '600 ' : ''}12px system-ui, sans-serif`;
    g.fillText(feed.name, L + pw + 18, y + 4);
  }
  g.font = '12px system-ui, sans-serif';
  if (showLabels && noiseNow != null) {
    const y = barY + NOISE_BAR_H / 2;
    g.fillStyle = noiseColor(noiseNow, theme); g.fillRect(L + pw + 6, y - 4, 8, 8);
    g.fillStyle = theme.text; g.fillText(`Noise ${Math.round(noiseNow)}%`, L + pw + 18, y + 4);
  }
  verticalLabel(g, 'infrasound, × noise', 14, T + ph / 2, theme.ink);
}

const noiseColor = (pct, theme) => (pct >= NOISE_RED ? theme.noiseBad : pct >= NOISE_AMBER ? theme.noiseMid : theme.noiseOk);

/** The noise bar: one coloured block per point, blank in gaps. Returns the last value drawn (or null). */
function drawNoiseBar(g, pts, { xOf, L, pw, y, theme }) {
  if (!pts?.length) return null;
  let last = null;
  g.save();
  g.beginPath(); g.rect(L, y, pw, NOISE_BAR_H); g.clip();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!Number.isFinite(p.F)) continue;
    const next = pts[i + 1]?.t ?? p.t + 1000;
    const x0 = xOf(p.t), x1 = xOf(next);
    g.fillStyle = noiseColor(p.F, theme);
    g.fillRect(Math.floor(x0), y, Math.max(1, Math.ceil(x1) - Math.floor(x0)), NOISE_BAR_H);
    last = p.F;
  }
  g.restore();
  return last;
}
