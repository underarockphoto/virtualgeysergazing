import { clock } from '../time';

/** Size the canvas to its on-screen box (sharp on high-DPI screens) and clear it. */
export function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.font = '12px system-ui, sans-serif';
  return { g, W, H };
}

// Grid spacing by how much time is on screen: [up to this many minutes, minor line (s), labelled line (s)]
const TIME_STEPS = [
  [3, 10, 60], [12, 60, 60], [70, 60, 300], [200, 300, 900], [420, 900, 3600], [Infinity, 3600, 3 * 3600],
];

/**
 * Vertical grid lines with HH:mm labels (park time). The spacing adapts to the span:
 * a line every minute and a label every 5 for 30 min; a line every 15 min and a label every hour for 6 h.
 */
export function drawTimeAxis(g, { xOf, start, end, top, bottom, labelY, theme }) {
  const spanMin = (end - start) / 60000;
  const [, minorS, majorS] = TIME_STEPS.find(([max]) => spanMin <= max);
  const minor = minorS * 1000, major = majorS * 1000;
  g.lineWidth = 1; g.textAlign = 'center';
  for (let t = Math.ceil(start / minor) * minor; t <= end; t += minor) {
    const x = Math.round(xOf(t)) + 0.5, isMajor = t % major === 0;
    g.strokeStyle = theme.grid; g.globalAlpha = isMajor ? 1 : 0.45;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke();
    g.globalAlpha = 1;
    if (isMajor && labelY != null) { g.fillStyle = theme.ink; g.fillText(clock(t, 'HH:mm'), x, labelY); }
  }
}

/** Horizontal line across the plot. */
export function hLine(g, x0, x1, y, color, dash = []) {
  g.setLineDash(dash); g.strokeStyle = color;
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  g.setLineDash([]);
}

/** Axis title written sideways, centred on y. */
export function verticalLabel(g, text, x, y, color) {
  g.save(); g.translate(x, y); g.rotate(-Math.PI / 2);
  g.textAlign = 'center'; g.fillStyle = color; g.fillText(text, 0, 0);
  g.restore();
}

/** Shade stretches with no data, labelled "no data" when there's room. */
export function drawGaps(g, gaps, { xOf, top, bottom, theme }) {
  g.save();
  for (const [a, b] of gaps) {
    const x0 = xOf(a), x1 = xOf(b);
    g.fillStyle = theme.gap; g.fillRect(x0, top, Math.max(1, x1 - x0), bottom - top);
    if (x1 - x0 > 52) {
      g.fillStyle = theme.ink; g.textAlign = 'center'; g.font = '11px system-ui, sans-serif';
      g.fillText('no data', (x0 + x1) / 2, top + 14);
    }
  }
  g.restore();
}

/** A line through { t, F } points, leaving gaps blank. Returns the y of the last point drawn (or null). */
export function drawLine(g, pts, { xOf, yOf, color, alpha = 1, width = 1 }) {
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width;
  g.beginPath();
  let penDown = false, lastY = null;
  for (const p of pts) {
    if (!Number.isFinite(p.F)) { penDown = false; continue; }
    const x = xOf(p.t), y = yOf(p.F);
    if (penDown) g.lineTo(x, y); else g.moveTo(x, y);
    penDown = true; lastY = y;
  }
  g.stroke();
  g.globalAlpha = 1;
  return lastY;
}
