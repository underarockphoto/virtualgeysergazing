import { useEffect, useRef } from 'react';
import { setupCanvas } from '../../helpers/plot/canvas';
import { plotTheme } from '../../helpers/plot/theme';
import { useElementSize } from '../../helpers/useElementSize';
import { DOUBLET, TIME_ZONE } from '../../helpers/config';
import { DateTime } from '../../helpers/time';
import { tone } from './helpers/format';
import styles from './DoubletView.module.css';

const L = 150, R = 16, T = 4, B = 20, H = 84;

/**
 * Everything loaded, HISTORY_FROM to now: daily average quiet period and thumping duration, Beehive's eruptions,
 * and a box around the part on show. Click to move the view there.
 */
export default function DoubletOverview({ data, daily, from, to, show, onPick }) {
  const ref = useRef(null);
  const { width } = useElementSize(ref);
  const geo = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !width) return;
    const { g, W } = setupCanvas(cv);
    const th = plotTheme(cv);
    const c = (pair) => tone(pair, th.dark);
    const x0 = data.from, x1 = data.to;
    const xOf = (t) => L + ((t - x0) / (x1 - x0)) * (W - L - R);
    geo.current = { tOf: (x) => x0 + ((x - L) / (W - L - R)) * (x1 - x0) };
    const vals = daily.flatMap((d) => [show.quiet ? d.quiet : NaN, show.thump ? d.thump : NaN]).filter(Number.isFinite);
    const yMax = Math.max(10, Math.ceil((Math.max(0, ...vals) + 1) / 5) * 5);
    const yOf = (v) => H - B - (v / yMax) * (H - B - T);

    g.strokeStyle = th.grid; g.lineWidth = 1; g.strokeRect(L + 0.5, T + 0.5, W - L - R, H - B - T);
    // weekly date labels
    g.fillStyle = th.ink; g.textAlign = 'center'; g.textBaseline = 'top'; g.font = '11px system-ui, sans-serif';
    let d = DateTime.fromMillis(x0).setZone(TIME_ZONE).startOf('day');
    for (let k = 0; d.toMillis() <= x1; k++, d = d.plus({ days: 1 })) {
      if (k % 7) continue;
      const x = Math.round(xOf(d.toMillis())) + 0.5;
      g.strokeStyle = th.grid; g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.stroke();
      g.fillText(d.toFormat('LLL d'), x, H - B + 5);
    }
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('daily average', L - 8, (T + H - B) / 2);
    // Beehive
    if (show.beehive) {
      g.strokeStyle = c(DOUBLET.beehive.color); g.globalAlpha = 0.45;
      for (const t of data.times[DOUBLET.beehive.gt] ?? []) { const x = Math.round(xOf(t)) + 0.5; g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.stroke(); }
      g.globalAlpha = 1;
    }
    // daily lines (broken on days with nothing)
    for (const [id, key, col] of [['quiet', 'quiet', DOUBLET.quiet], ['thump', 'thump', DOUBLET.thump]]) {
      if (!show[id]) continue;
      g.strokeStyle = c(col.avg); g.lineWidth = 1.6; g.beginPath(); let pen = false;
      for (const p of daily) {
        if (!Number.isFinite(p[key])) { pen = false; continue; }
        if (pen) g.lineTo(xOf(p.t), yOf(p[key])); else { g.moveTo(xOf(p.t), yOf(p[key])); pen = true; }
      }
      g.stroke();
    }
    // the part on show
    const a = Math.max(L, xOf(from)), b = Math.min(W - R, xOf(to));
    g.fillStyle = th.text; g.globalAlpha = 0.14; g.fillRect(a, T, Math.max(2, b - a), H - B - T); g.globalAlpha = 1;
    g.strokeStyle = th.text; g.strokeRect(a + 0.5, T + 0.5, Math.max(2, b - a), H - B - T);
  }, [data, daily, from, to, show, width]);

  return (
    <canvas ref={ref} className={`${styles.canvas} ${styles.pickable}`} style={{ height: H }}
            onClick={(e) => {
              if (!geo.current) return;
              const x = e.clientX - ref.current.getBoundingClientRect().left;
              if (x >= L) onPick(geo.current.tOf(x));
            }} />
  );
}
