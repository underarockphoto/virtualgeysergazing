import { useEffect, useRef, useState } from 'react';
import * as sp from 'seisplotjs';
import { setupCanvas, verticalLabel } from '../../helpers/plot/canvas';
import { useElementSize } from '../../helpers/useElementSize';
import { plotTheme } from '../../helpers/plot/theme';
import { TIME_ZONE } from '../../helpers/config';
import { EDGES, FMIN, FMAX, NBINS, CENTRES } from './helpers/spectra';
import styles from './SpectrogramView.module.css';

const { DateTime } = sp.luxon;
const M = { left: 46, right: 64, top: 8, bottom: 30 };
const F_TICKS = [0.5, 1, 2, 3, 5, 8, 15];
// blue (quieter) → neutral → red (louder); neutral is white in light mode, black in dark mode
const STOPS = {
  light: ['#1f5fbf', '#8fb4ea', '#f4f4f4', '#f0a3a6', '#c8262d'],
  dark: ['#3d7ff0', '#1d3a6e', '#000000', '#6e1d22', '#ef4b50'],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** 256-step colour table for the scale. */
function palette(dark) {
  const s = (dark ? STOPS.dark : STOPS.light).map(hex);
  return Array.from({ length: 256 }, (_, i) => {
    const x = (i / 255) * (s.length - 1), k = Math.min(s.length - 2, Math.floor(x)), f = x - k;
    return s[k].map((v, j) => Math.round(v + (s[k + 1][j] - v) * f));
  });
}

// time ticks: pick the first step giving at most ~9 labels, aligned to park-time boundaries
const STEPS = [[15, 'm'], [30, 'm'], [1, 'h'], [3, 'h'], [6, 'h'], [12, 'h'], [1, 'd'], [2, 'd'], [5, 'd']];
function timeTicks(start, end, width) {
  const maxLabels = Math.max(3, Math.floor(width / 90));
  const ms = { m: 60000, h: 3600000, d: 86400000 };
  const [n, u] = STEPS.find(([k, unit]) => (end - start) / (k * ms[unit]) <= maxLabels) ?? STEPS[STEPS.length - 1];
  let t = DateTime.fromMillis(start, { zone: TIME_ZONE }).startOf(u === 'd' ? 'day' : u === 'h' ? 'day' : 'hour');
  const out = [];
  while (t.toMillis() <= end) {
    const v = t.toMillis();
    if (v >= start) {
      const midnight = t.hour === 0 && t.minute === 0;
      out.push({ t: v, label: u === 'd' || midnight ? t.toFormat(u === 'd' ? 'LLL d' : 'ccc LLL d') : t.toFormat('HH:mm'), major: midnight });
    }
    t = t.plus(u === 'm' ? { minutes: n } : u === 'h' ? { hours: n } : { days: n });
  }
  return out;
}

/**
 * Spectrogram canvas: columns of dB rows (null = no data), log pitch axis, park-time axis, colour bar.
 * Hovering shows the time, pitch and level under the pointer.
 */
export default function SpectroPlot({ cols, colMs, db, range, dark, height = 380 }) {
  const ref = useRef(null);
  const wrap = useRef(null);
  const { width } = useElementSize(wrap);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !cols.length || !width) return;
    const { g, W, H } = setupCanvas(cv);
    const th = plotTheme(cv);
    const x0 = M.left, x1 = W - M.right, y0 = M.top, y1 = H - M.bottom;
    const start = cols[0], end = cols[cols.length - 1] + colMs;
    const xOf = (t) => x0 + ((t - start) / (end - start)) * (x1 - x0);
    const yOf = (f) => y1 - (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * (y1 - y0);
    const pal = palette(dark);

    // the image: one pixel per column × row, stretched to the plot without smoothing
    const img = new ImageData(cols.length, NBINS);
    db.forEach((row, i) => {
      for (let k = 0; k < NBINS; k++) {
        const p = ((NBINS - 1 - k) * cols.length + i) * 4;
        if (!row) { img.data[p + 3] = 0; continue; }
        const c = pal[Math.max(0, Math.min(255, Math.round(((row[k] + range) / (2 * range)) * 255)))];
        img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = 255;
      }
    });
    const off = document.createElement('canvas');
    off.width = cols.length; off.height = NBINS;
    off.getContext('2d').putImageData(img, 0, 0);
    g.fillStyle = th.gap; g.fillRect(x0, y0, x1 - x0, y1 - y0);      // no-data columns show through as gap shading
    g.imageSmoothingEnabled = false;
    g.drawImage(off, x0, y0, x1 - x0, y1 - y0);

    // axes
    g.font = '11px system-ui, sans-serif'; g.fillStyle = th.ink; g.strokeStyle = th.grid; g.lineWidth = 1;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const f of F_TICKS) { const y = Math.round(yOf(f)) + 0.5; g.fillText(String(f), x0 - 6, y); g.globalAlpha = 0.35; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.globalAlpha = 1; }
    verticalLabel(g, 'Hz', 12, (y0 + y1) / 2, th.ink);
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const tk of timeTicks(start, end, x1 - x0)) {
      const x = Math.round(xOf(tk.t)) + 0.5;
      g.globalAlpha = tk.major ? 0.7 : 0.35; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); g.globalAlpha = 1;
      g.fillText(tk.label, x, y1 + 6);
    }
    g.strokeStyle = th.ink; g.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);

    // colour bar
    const bx = x1 + 14, bw = 10;
    for (let i = 0; i < 256; i++) {
      const c = pal[i]; g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      const yy = y1 - ((i + 1) / 256) * (y1 - y0); g.fillRect(bx, yy, bw, (y1 - y0) / 256 + 0.5);
    }
    g.strokeStyle = th.grid; g.strokeRect(bx + 0.5, y0 + 0.5, bw, y1 - y0);
    g.fillStyle = th.ink; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (const v of [-range, -range / 2, 0, range / 2, range]) {
      const y = y1 - ((v + range) / (2 * range)) * (y1 - y0);
      g.fillText(`${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`, bx + bw + 5, y);
    }
    verticalLabel(g, 'dB', W - 6, (y0 + y1) / 2, th.ink);
  }, [cols, colMs, db, range, dark, height, width]);

  function onMove(e) {
    const cv = ref.current;
    if (!cv || !cols.length) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const x0 = M.left, x1 = r.width - M.right, y0 = M.top, y1 = r.height - M.bottom;
    if (x < x0 || x > x1 || y < y0 || y > y1) { setHover(null); return; }
    const i = Math.min(cols.length - 1, Math.floor(((x - x0) / (x1 - x0)) * cols.length));
    const f = FMIN * (FMAX / FMIN) ** ((y1 - y) / (y1 - y0));
    const k = Math.min(NBINS - 1, Math.max(0, EDGES.findIndex((e2) => e2 > f) - 1));
    const v = db[i]?.[k];
    setHover({ x, y, text: `${DateTime.fromMillis(cols[i], { zone: TIME_ZONE }).toFormat('ccc LLL d HH:mm')} · ${CENTRES[k].toFixed(CENTRES[k] < 2 ? 2 : 1)} Hz · ${v == null ? 'no data' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} dB`}` });
  }

  return (
    <div ref={wrap} className={styles.plotWrap}>
      <canvas ref={ref} className={styles.canvas} style={{ height }} onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
      {hover && <div className={styles.readout} style={{ left: Math.min(hover.x + 12, (ref.current?.clientWidth ?? 0) - 240), top: hover.y + 12 }}>{hover.text}</div>}
    </div>
  );
}
