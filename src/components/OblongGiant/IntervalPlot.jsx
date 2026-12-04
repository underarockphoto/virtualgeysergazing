import { useEffect, useRef, useState } from 'react';
import { setupCanvas } from '../../helpers/plot/canvas';
import { plotTheme } from '../../helpers/plot/theme';
import { useElementSize } from '../../helpers/useElementSize';
import { DateTime } from '../../helpers/time';
import { TIME_ZONE } from '../../helpers/config';
import { fmtHours, fmtWhen } from './helpers/format';
import styles from './OblongGiant.module.css';

const L = 52, R = 14, T = 22, B = 30;
const DAY = 86400e3;

/**
 * Oblong's intervals over time (a dot at each eruption, height = hours since the one before),
 * with a vertical line at each Giant eruption. Hover a dot or a line for its time.
 */
export default function IntervalPlot({ data, oblongColor, giantColor, height = 420 }) {
  const ref = useRef(null);
  const { width } = useElementSize(ref);
  const [hover, setHover] = useState(null); // { x, y, text }
  const geo = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !data || !width) return; // hidden tab: nothing to size against
    const { g, W, H } = setupCanvas(cv);
    const th = plotTheme(cv);
    const { from, to, intervals, giant } = data;
    const top = Math.max(12, Math.ceil((Math.max(0, ...intervals.map((i) => i.hours)) + 0.5) / 2) * 2); // a little headroom
    const xOf = (t) => L + ((t - from) / (to - from)) * (W - L - R);
    const yOf = (h) => T + (1 - h / top) * (H - T - B);
    geo.current = { xOf, yOf };

    // horizontal grid + hour labels
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineWidth = 1;
    const yStep = top > 24 ? 6 : top > 12 ? 4 : 2;
    for (let h = 0; h <= top; h += yStep) {
      g.strokeStyle = th.grid; g.beginPath(); g.moveTo(L, Math.round(yOf(h)) + 0.5); g.lineTo(W - R, Math.round(yOf(h)) + 0.5); g.stroke();
      g.fillStyle = th.ink; g.fillText(`${h} h`, L - 6, yOf(h));
    }
    // days: a faint line each day, a date label every week (or every few days when there's room)
    const pxPerDay = (W - L - R) / ((to - from) / DAY);
    const labelEvery = pxPerDay > 60 ? 1 : pxPerDay > 24 ? 3 : 7;
    g.textAlign = 'center'; g.textBaseline = 'top';
    let d = DateTime.fromMillis(from).setZone(TIME_ZONE).startOf('day');
    for (let k = 0; d.toMillis() <= to; k++, d = d.plus({ days: 1 })) {
      const x = Math.round(xOf(d.toMillis())) + 0.5;
      if (x < L) continue;
      const major = k % labelEvery === 0;
      g.strokeStyle = th.grid; g.globalAlpha = major ? 1 : 0.4;
      g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.stroke(); g.globalAlpha = 1;
      if (major) { g.fillStyle = th.ink; g.fillText(d.toFormat('LLL d'), x, H - B + 8); }
    }

    // Giant: full-height lines, a small triangle on top
    g.strokeStyle = giantColor; g.fillStyle = giantColor; g.lineWidth = 2; g.globalAlpha = 0.85;
    for (const e of giant) {
      const x = xOf(e.time);
      g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.stroke();
      g.beginPath(); g.moveTo(x - 5, T - 9); g.lineTo(x + 5, T - 9); g.lineTo(x, T - 1); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;

    // Oblong: a thin line through the intervals, a dot at each (hollow if either time is approximate)
    g.strokeStyle = oblongColor; g.lineWidth = 1.2; g.globalAlpha = 0.45; g.beginPath();
    intervals.forEach((p, i) => (i ? g.lineTo(xOf(p.t), yOf(p.hours)) : g.moveTo(xOf(p.t), yOf(p.hours))));
    g.stroke(); g.globalAlpha = 1;
    for (const p of intervals) {
      g.beginPath(); g.arc(xOf(p.t), yOf(p.hours), 3.5, 0, 2 * Math.PI);
      if (p.approximate) { g.strokeStyle = oblongColor; g.lineWidth = 1.5; g.stroke(); }
      else { g.fillStyle = oblongColor; g.fill(); }
    }
  }, [data, width, height, oblongColor, giantColor]);

  function onMove(e) {
    if (!data || !geo.current) return;
    const rect = ref.current.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
    const { xOf, yOf } = geo.current;
    let best = null, bestD = 10;
    for (const p of data.intervals) {
      const dd = Math.hypot(xOf(p.t) - x, yOf(p.hours) - y);
      if (dd < bestD) { bestD = dd; best = { x: xOf(p.t), y: yOf(p.hours), text: `Oblong ${fmtWhen(p.t)} · ${fmtHours(p.hours)} after ${fmtWhen(p.prev)}${p.approximate ? ' (approx.)' : ''}` }; }
    }
    if (!best) {
      let gd = 5;
      for (const ev of data.giant) {
        const dx = Math.abs(xOf(ev.time) - x);
        if (dx < gd) { gd = dx; best = { x: xOf(ev.time), y, text: `Giant ${fmtWhen(ev.time)}` }; }
      }
    }
    setHover(best);
  }

  return (
    <div className={styles.plotWrap}>
      <canvas ref={ref} className={styles.canvas} style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      {hover && (
        <div className={styles.tip} style={{ left: hover.x, top: hover.y, transform: hover.x > (width || 0) - 220 ? 'translate(-100%, -130%)' : 'translate(8px, -130%)' }}>
          {hover.text}
        </div>
      )}
    </div>
  );
}
