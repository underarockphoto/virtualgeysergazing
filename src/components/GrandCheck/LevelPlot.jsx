import { useEffect, useRef } from 'react';
import styles from './GrandCheck.module.css';

const THEME = {
  light: { text: '#0b0b0b', muted: '#52514e', grid: '#eeede9', axis: '#c9c8c2', trace: '#0b0b0b', pause: '#2a78d6', slow: '#eb6834', mark: '#b4570f', shade: 'rgba(42,120,214,0.10)' },
  dark:  { text: '#f0efec', muted: '#c3c2b7', grid: '#2c2c2a', axis: '#4a4945', trace: '#f0efec', pause: '#3987e5', slow: '#d95926', mark: '#e8954f', shade: 'rgba(57,135,229,0.16)' },
};

/**
 * Small canvas plot of the Grand level.
 *   x: seconds (array), xmin/xmax, ymin/ymax, xTick(sec) → label
 *   lines: [{ y: [], color: 'trace'|'pause'|'slow', width, alpha }]
 *   bands: [{ lo: [], hi: [], color }]   (same x as lines)
 *   spans: [{ from, to }] shaded x ranges;  marks: [{ x, label }] vertical markers
 *   onPick(xSeconds) makes the plot clickable.
 */
export default function LevelPlot({ x, lines = [], bands = [], spans = [], marks = [], xmin, xmax, ymin = -0.2, ymax = 3,
                                    xTick, xStep, xLabel, dark, onPick, height = 300 }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const draw = () => {
      const c = dark ? THEME.dark : THEME.light;
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const L = 44, R = 10, T = 10, B = xLabel ? 40 : 26;
      const px = (v) => L + ((v - xmin) / (xmax - xmin)) * (W - L - R);
      const py = (v) => T + (1 - (v - ymin) / (ymax - ymin)) * (H - T - B);
      g.font = '11px system-ui, sans-serif'; g.lineWidth = 1;
      // grid + y labels
      for (let v = 0; v <= ymax + 1e-9; v += 0.25) {
        g.strokeStyle = Math.abs(v) < 1e-9 || Math.abs(v - 1) < 1e-9 ? c.axis : c.grid;
        g.setLineDash(Math.abs(v - 1) < 1e-9 ? [4, 3] : []);
        g.beginPath(); g.moveTo(L, py(v)); g.lineTo(W - R, py(v)); g.stroke();
        if (Math.abs(v * 2 - Math.round(v * 2)) < 1e-9) { g.fillStyle = c.muted; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v.toFixed(1), L - 6, py(v)); }
      }
      g.setLineDash([]);
      // x ticks
      g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = c.muted;
      for (let v = Math.ceil(xmin / xStep) * xStep; v <= xmax; v += xStep) {
        g.strokeStyle = c.grid; g.beginPath(); g.moveTo(px(v), T); g.lineTo(px(v), H - B); g.stroke();
        g.fillText(xTick ? xTick(v) : String(v), px(v), H - B + 5);
      }
      if (xLabel) { g.fillText(xLabel, (L + W - R) / 2, H - 15); }
      g.save(); g.beginPath(); g.rect(L, T, W - L - R, H - T - B); g.clip();
      for (const s of spans) { g.fillStyle = c.shade; g.fillRect(px(s.from), T, px(s.to) - px(s.from), H - T - B); }
      for (const b of bands) {
        g.fillStyle = c[b.color]; g.globalAlpha = 0.18; g.beginPath();
        let started = false;
        x.forEach((xv, i) => { if (b.hi[i] == null) return; if (!started) { g.moveTo(px(xv), py(b.hi[i])); started = true; } else g.lineTo(px(xv), py(b.hi[i])); });
        for (let i = x.length - 1; i >= 0; i--) if (b.lo[i] != null) g.lineTo(px(x[i]), py(b.lo[i]));
        g.closePath(); g.fill(); g.globalAlpha = 1;
      }
      for (const ln of lines) {
        g.strokeStyle = c[ln.color] ?? ln.color; g.lineWidth = ln.width ?? 1.5; g.globalAlpha = ln.alpha ?? 1; g.lineJoin = 'round';
        g.beginPath(); let pen = false;
        x.forEach((xv, i) => { const v = ln.y[i]; if (v == null || !Number.isFinite(v)) { pen = false; return; }
          const yy = py(Math.max(ymin - 1, Math.min(ymax + 1, v))); if (pen) g.lineTo(px(xv), yy); else { g.moveTo(px(xv), yy); pen = true; } });
        g.stroke(); g.globalAlpha = 1;
      }
      for (const m of marks) {
        g.strokeStyle = c.mark; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px(m.x), T); g.lineTo(px(m.x), H - B); g.stroke();
        if (m.label) { g.fillStyle = c.text; g.textAlign = px(m.x) > W - 120 ? 'right' : 'left'; g.textBaseline = 'top'; g.fillText(m.label, px(m.x) + (g.textAlign === 'left' ? 4 : -4), T + 2); }
      }
      g.restore();
      cv._toX = (clientX) => { const r = cv.getBoundingClientRect(); return xmin + ((clientX - r.left - L) / (W - L - R)) * (xmax - xmin); };
    };
    draw();
    const ro = new ResizeObserver(draw); ro.observe(cv);
    return () => ro.disconnect();
  }, [x, lines, bands, spans, marks, xmin, xmax, ymin, ymax, xTick, xStep, xLabel, dark]);

  return (
    <canvas ref={ref} className={onPick ? `${styles.canvas} ${styles.pickable}` : styles.canvas} style={{ height }}
            onClick={onPick ? (e) => { const v = ref.current._toX?.(e.clientX); if (v != null && v >= xmin && v <= xmax) onPick(v); } : undefined} />
  );
}
