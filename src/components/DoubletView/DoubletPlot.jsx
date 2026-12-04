import { useEffect, useMemo, useRef, useState } from 'react';
import { setupCanvas, drawTimeAxis } from '../../helpers/plot/canvas';
import { plotTheme } from '../../helpers/plot/theme';
import { useElementSize } from '../../helpers/useElementSize';
import { DOUBLET, TIME_ZONE } from '../../helpers/config';
import { DateTime } from '../../helpers/time';
import { runningRuns } from './helpers/episodes';
import { fmtMin, fmtMinSec, fmtPct, fmtSpan, fmtWhen, tone } from './helpers/format';
import styles from './DoubletView.module.css';

const L = 150, R = 16, T = 14, B = 30;
const ROW = { neighbour: 20, beehive: 24, indicator: 17, gap: 14 };
const DATA_H = 330;
const EDGE_PX = 6;

/** Day lines labelled with the date (park time) for spans over a day; a fainter line every `minorH` hours. */
function drawDayAxis(g, { xOf, start, end, top, bottom, labelY, theme }) {
  const days = (end - start) / 86400e3;
  const minorH = days <= 3 ? 6 : days <= 8 ? 12 : 24;
  g.lineWidth = 1; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let d = DateTime.fromMillis(start).setZone(TIME_ZONE).startOf('day');
  for (; d.toMillis() <= end; d = d.plus({ hours: minorH })) {
    const t = d.toMillis();
    if (t < start) continue;
    const x = Math.round(xOf(t)) + 0.5, major = d.hour === 0;
    g.strokeStyle = theme.grid; g.globalAlpha = major ? 1 : 0.45;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = theme.ink;
    if (major) g.fillText(d.toFormat('LLL d'), x, labelY);
    else if (days <= 3) g.fillText(d.toFormat('HH:mm'), x, labelY);
  }
}

/** The rows above the Doublet data, top to bottom: neighbours, then Beehive with its lead-up under it. */
function layoutRows(show) {
  const rows = [];
  let y = T + 8;
  if (show.neighbours) {
    for (const f of DOUBLET.neighbours) { rows.push({ kind: 'neighbour', f, y }); y += ROW.neighbour; }
    y += ROW.gap - 6;
  }
  if (show.beehive) {
    y += 4;
    rows.push({ kind: 'beehive', f: DOUBLET.beehive, y }); y += ROW.beehive;
    for (const f of DOUBLET.indicators) { rows.push({ kind: 'indicator', f, y }); y += ROW.indicator; }
  }
  return { rows, dataTop: rows.length ? y + ROW.gap : T };
}

/**
 * Doublet's quiet periods and thumping durations (dots + running average) in [from, to], with Beehive,
 * its indicators and the neighbours as rows of dots above. Click twice to mark a span, drag its edges
 * to adjust, right-click it to clear. `spanStats` = statsIn(...) for the marked span.
 */
export default function DoubletPlot({ data, from, to, show, avgN, span, setSpan, spanStats, dark }) {
  const ref = useRef(null);
  const { width } = useElementSize(ref);
  const [hover, setHover] = useState(null);   // { x, y, text }
  const [anchor, setAnchor] = useState(null); // first click of a span (ms)
  const drag = useRef(null);                  // { edge: 'a' | 'b' } while dragging a span edge
  const geo = useRef(null);

  const { rows, dataTop } = layoutRows(show);
  const height = dataTop + DATA_H + B;
  const visible = useMemo(() => data.episodes.filter((e) => e.t >= from && e.t <= to), [data, from, to]);
  const avg = useMemo(() => ({
    quiet: runningRuns(data.episodes, 'quiet', avgN), thump: runningRuns(data.episodes, 'dur', avgN),
  }), [data, avgN]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !width) return; // hidden tab
    const { g, W, H } = setupCanvas(cv);
    const th = plotTheme(cv);
    const xOf = (t) => L + ((t - from) / (to - from)) * (W - L - R);
    const tOf = (x) => from + ((x - L) / (W - L - R)) * (to - from);
    const vals = visible.flatMap((e) => [show.quiet ? e.quiet : NaN, show.thump ? e.dur : NaN]).filter(Number.isFinite);
    const yMax = Math.max(10, Math.ceil((Math.max(0, ...vals) + 1) / 5) * 5);
    const bottom = H - B;
    const yOf = (v) => bottom - (v / yMax) * (bottom - dataTop);
    geo.current = { xOf, tOf, yOf };
    const c = (pair) => tone(pair, th.dark);
    const inView = (t) => t >= from && t <= to;

    // marked span (behind everything)
    if (span) {
      const a = Math.max(L, xOf(span.a)), b = Math.min(W - R, xOf(span.b));
      if (b > a) {
        g.fillStyle = c(DOUBLET.span); g.globalAlpha = 0.12; g.fillRect(a, T, b - a, bottom - T); g.globalAlpha = 1;
        g.strokeStyle = c(DOUBLET.span); g.lineWidth = 1.5;
        for (const t of [span.a, span.b]) if (inView(t)) { const x = Math.round(xOf(t)) + 0.5; g.beginPath(); g.moveTo(x, T); g.lineTo(x, bottom); g.stroke(); }
      }
    }
    if (anchor != null && inView(anchor)) {
      g.strokeStyle = c(DOUBLET.span); g.setLineDash([4, 3]); g.lineWidth = 1.5;
      const x = Math.round(xOf(anchor)) + 0.5; g.beginPath(); g.moveTo(x, T); g.lineTo(x, bottom); g.stroke(); g.setLineDash([]);
    }

    // time grid and labels
    (to - from > 26 * 3600e3 ? drawDayAxis : drawTimeAxis)(g, { xOf, start: from, end: to, top: T, bottom, labelY: bottom + 18, theme: th });
    // minutes grid
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineWidth = 1;
    const step = yMax > 40 ? 10 : yMax > 15 ? 5 : 2;
    for (let v = 0; v <= yMax; v += step) {
      g.strokeStyle = th.grid; g.beginPath(); g.moveTo(L, Math.round(yOf(v)) + 0.5); g.lineTo(W - R, Math.round(yOf(v)) + 0.5); g.stroke();
      g.fillStyle = th.ink; g.fillText(String(v), L - 8, yOf(v));
    }
    g.save(); g.translate(L - 40, (dataTop + bottom) / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('minutes', 0, 0); g.restore();

    // event rows
    g.textBaseline = 'middle';
    for (const r of rows) {
      g.strokeStyle = th.grid; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(L, r.y + 0.5); g.lineTo(W - R, r.y + 0.5); g.stroke(); g.globalAlpha = 1;
      const color = r.kind === 'neighbour' ? c(r.f.color) : c(DOUBLET.beehive.color);
      g.fillStyle = r.kind === 'neighbour' ? th.ink : color;
      g.font = r.kind === 'beehive' ? 'bold 13px system-ui, sans-serif' : r.kind === 'indicator' ? '11px system-ui, sans-serif' : '12px system-ui, sans-serif';
      g.textAlign = 'right'; g.fillText(r.f.name, L - 8, r.y);
      const ts = (data.times[r.f.gt] ?? []).filter(inView);
      if (r.kind === 'beehive') {
        g.strokeStyle = color; g.lineWidth = 1.6; g.globalAlpha = 0.85;
        for (const t of ts) { const x = xOf(t); g.beginPath(); g.moveTo(x, r.y); g.lineTo(x, bottom); g.stroke(); }
        g.globalAlpha = 1;
      }
      g.fillStyle = color;
      const rad = r.kind === 'beehive' ? 6.5 : 3.3;
      for (const t of ts) { g.beginPath(); g.arc(xOf(t), r.y, rad, 0, 2 * Math.PI); g.fill(); }
      if (data.failed.some((f) => f.gt === r.f.gt)) { g.fillStyle = th.warn; g.textAlign = 'left'; g.font = '11px system-ui, sans-serif'; g.fillText('not found on GeyserTimes', L + 6, r.y); }
    }
    g.font = '12px system-ui, sans-serif';
    if (rows.length) { g.strokeStyle = th.ink; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(L, dataTop - ROW.gap / 2 + 0.5); g.lineTo(W - R, dataTop - ROW.gap / 2 + 0.5); g.stroke(); g.globalAlpha = 1; }

    // Doublet: dots, then the running average
    g.save(); g.beginPath(); g.rect(L, dataTop - 4, W - L - R, bottom - dataTop + 4); g.clip();
    const series = [['quiet', 'quiet', DOUBLET.quiet], ['thump', 'dur', DOUBLET.thump]];
    for (const [id, key, col] of series) {
      if (!show[id]) continue;
      g.fillStyle = c(col.dot); g.globalAlpha = avgN > 1 ? 0.7 : 1;
      for (const e of visible) if (Number.isFinite(e[key])) { g.beginPath(); g.arc(xOf(e.t), yOf(e[key]), 2.6, 0, 2 * Math.PI); g.fill(); }
      g.globalAlpha = 1;
      if (avgN > 1) {
        g.strokeStyle = c(col.avg); g.lineWidth = 2.4; g.lineJoin = 'round';
        for (const run of avg[id]) {
          g.beginPath(); let started = false;
          for (const p of run) {
            if (p.t < from - 3600e3 || p.t > to + 3600e3) continue;
            if (!started) { g.moveTo(xOf(p.t), yOf(p.v)); started = true; } else g.lineTo(xOf(p.t), yOf(p.v));
          }
          g.stroke();
        }
      }
    }
    g.restore();

    // span label
    if (span && spanStats && xOf(span.b) > L && xOf(span.a) < W - R) {
      const cx = Math.min(W - R - 160, Math.max(L + 160, (Math.max(L, xOf(span.a)) + Math.min(W - R, xOf(span.b))) / 2));
      const y0 = dataTop + 10;
      const line1 = `${fmtWhen(span.a)} – ${fmtWhen(span.b)} · ${fmtSpan(span.b - span.a)}`;
      const line2 = `quiet ${fmtMin(spanStats.quiet.avg)} (CV ${fmtPct(spanStats.quiet.cv)}) · thump ${fmtMin(spanStats.thump.avg)} (CV ${fmtPct(spanStats.thump.cv)})`;
      g.font = '12px system-ui, sans-serif';
      const w = Math.max(g.measureText(line1).width, g.measureText(line2).width) + 20;
      g.fillStyle = getComputedStyle(cv).getPropertyValue('--bg') || '#000'; g.strokeStyle = c(DOUBLET.span); g.lineWidth = 1;
      g.beginPath(); g.roundRect(cx - w / 2, y0, w, 40, 5); g.fill(); g.stroke();
      g.textAlign = 'center'; g.fillStyle = c(DOUBLET.span); g.font = 'bold 12px system-ui, sans-serif'; g.fillText(line1, cx, y0 + 13);
      g.fillStyle = th.text; g.font = '11.5px system-ui, sans-serif'; g.fillText(line2, cx, y0 + 29);
    }
  }, [data, from, to, show, avgN, span, spanStats, anchor, width, height, dark, rows, dataTop, visible, avg]);

  // --- pointer: hover, click twice for a span, drag its edges, right-click to clear
  const pos = (e) => { const r = ref.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const edgeAt = (x) => {
    if (!span || !geo.current) return null;
    const { xOf } = geo.current;
    if (Math.abs(xOf(span.a) - x) <= EDGE_PX) return 'a';
    if (Math.abs(xOf(span.b) - x) <= EDGE_PX) return 'b';
    return null;
  };

  function onPointerDown(e) {
    if (e.button !== 0 || !geo.current) return;
    const { x } = pos(e);
    const edge = edgeAt(x);
    drag.current = { edge, x0: x, moved: false };
    if (edge) ref.current.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e) {
    if (!geo.current) return;
    const { x, y } = pos(e);
    const { xOf, yOf, tOf } = geo.current;
    if (drag.current?.edge) {
      drag.current.moved = true;
      const t = Math.min(to, Math.max(from, tOf(x)));
      const other = drag.current.edge === 'a' ? span.b : span.a;
      setSpan({ a: Math.min(t, other), b: Math.max(t, other) });
      setHover(null);
      return;
    }
    if (drag.current && Math.abs(x - drag.current.x0) > 4) drag.current.moved = true;
    ref.current.style.cursor = edgeAt(x) ? 'ew-resize' : x > L ? 'crosshair' : '';
    // nearest dot or event
    let best = null, bestD = 9;
    const consider = (px, py, text) => { const d = Math.hypot(px - x, py - y); if (d < bestD) { bestD = d; best = { x: px, y: py, text }; } };
    for (const ep of visible) {
      if (show.quiet && Number.isFinite(ep.quiet)) consider(xOf(ep.t), yOf(ep.quiet), `${fmtWhen(ep.t, true)} · quiet ${fmtMinSec(ep.quiet)} before it`);
      if (show.thump && Number.isFinite(ep.dur)) consider(xOf(ep.t), yOf(ep.dur), `${fmtWhen(ep.t, true)} · thumped ${fmtMinSec(ep.dur)}`);
    }
    for (const r of rows) for (const t of data.times[r.f.gt] ?? []) if (t >= from && t <= to) consider(xOf(t), r.y, `${r.f.name} ${fmtWhen(t)}`);
    setHover(best);
  }
  function onPointerUp(e) {
    const d = drag.current; drag.current = null;
    if (!d || d.edge || d.moved || !geo.current) return;
    const { x } = pos(e);
    if (x < L) return;
    const t = geo.current.tOf(x);
    if (anchor == null) setAnchor(t);
    else { setSpan({ a: Math.min(anchor, t), b: Math.max(anchor, t) }); setAnchor(null); }
  }
  function onContextMenu(e) {
    if (!geo.current) return;
    const t = geo.current.tOf(pos(e).x);
    if (anchor != null) { e.preventDefault(); setAnchor(null); return; }
    if (span && t >= span.a && t <= span.b) { e.preventDefault(); setSpan(null); }
  }

  return (
    <div className={styles.plotWrap}>
      <canvas ref={ref} className={styles.canvas} style={{ height }}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
              onPointerLeave={() => setHover(null)} onContextMenu={onContextMenu} />
      {hover && (
        <div className={styles.tip} style={{ left: hover.x, top: hover.y, transform: hover.x > (width || 0) - 260 ? 'translate(-100%, -130%)' : 'translate(8px, -130%)' }}>
          {hover.text}
        </div>
      )}
    </div>
  );
}
