import { drawTimeAxis, drawGaps, hLine, verticalLabel } from './canvas';
import { runningRms } from './smoothing';
import { colorOf } from '../config';

/** One trace in a lane: min–max per pixel column, then its running RMS as + and − lines. */
function drawTrace(g, trace, { L, pw, mid, amp, fs, alpha, clipColor }) {
  const { y, mirrored, half } = trace;
  const yAt = (v) => mid - (Math.max(-half, Math.min(half, v)) / half) * amp;
  const n = y.length, perPx = n / pw, clipped = [];

  g.globalAlpha = alpha; g.strokeStyle = trace.color; g.lineWidth = 1; g.beginPath();
  for (let px = 0; px < pw; px++) {
    const i0 = Math.floor(px * perPx), i1 = Math.max(i0 + 1, Math.floor((px + 1) * perPx));
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i < i1 && i < n; i++) {
      const v = y[i];
      if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
    }
    if (lo === Infinity) continue; // gap
    if (mirrored) lo = -hi;        // a size: draw it ± so it sits like the waveforms
    if (hi > half || lo < -half) clipped.push(px);
    g.moveTo(L + px + 0.5, yAt(hi)); g.lineTo(L + px + 0.5, Math.max(yAt(lo), yAt(hi) + 1));
  }
  g.stroke();

  const rmsAt = runningRms(y, fs);
  g.globalAlpha = 1; g.lineWidth = 1.8;
  for (const sign of [1, -1]) {
    g.beginPath();
    let penDown = false;
    for (let px = 0; px < pw; px++) {
      const r = rmsAt(Math.min(n - 1, Math.floor((px + 0.5) * perPx)));
      if (!Number.isFinite(r)) { penDown = false; continue; }
      if (penDown) g.lineTo(L + px + 0.5, yAt(sign * r)); else g.moveTo(L + px + 0.5, yAt(sign * r));
      penDown = true;
    }
    g.stroke();
  }

  g.fillStyle = clipColor; // anything taller than the scale is clipped; mark it at the edges
  for (const px of clipped) { g.fillRect(L + px, mid - amp - 2, 1, 3); g.fillRect(L + px, mid + amp - 1, 1, 3); }
}

/**
 * Bottom panel: the ticked seismic traces, each at its own fixed linear scale (± trace.half nm/s).
 * mode 'overlay': all in one lane, see-through; 'stacked': one lane each.
 * `box` = { L, T, pw, ph, xOf }, `view` = { start, end, seisError }, `set` = seismicTraces(...) or null.
 */
export function drawSeismic(g, box, view, set, gaps, theme, mode = 'overlay') {
  const { L, T, pw, ph, xOf } = box;
  const showLabels = box.labels !== false; // false on phones: no right margin for them
  drawTimeAxis(g, { xOf, start: view.start, end: view.end, top: T, bottom: T + ph, labelY: T + ph + 18, theme });
  drawGaps(g, gaps, { xOf, top: T, bottom: T + ph, theme });
  verticalLabel(g, 'seismic, nm/s', 14, T + ph / 2, theme.ink);

  if (!set?.traces.length) {
    g.fillStyle = theme.ink; g.textAlign = 'left';
    g.fillText(set ? 'No seismic traces ticked' : view.seisError || 'No seismic data in this window', L + 8, T + ph / 2);
    return;
  }

  const traces = set.traces.map((t) => ({ ...t, color: colorOf(t, theme.dark) }));
  // overlay: the 3-axis size goes underneath so the waveforms stay visible on top of it
  const lanes = mode === 'stacked' ? traces.map((t) => [t])
    : [[...traces].sort((a, b) => !!b.mirrored - !!a.mirrored)];
  const laneH = ph / lanes.length;
  const alpha = mode === 'overlay' && traces.length > 1 ? 0.3 : 0.6;

  lanes.forEach((lane, k) => {
    const top = T + k * laneH, mid = top + laneH / 2, amp = laneH / 2 - 3;
    if (k > 0) hLine(g, L, L + pw, top, theme.grid, [2, 3]); // lane divider
    hLine(g, L, L + pw, mid, theme.grid);

    // scale on the left when everything in the lane shares one; otherwise each label says its own
    const oneScale = lane.every((t) => t.half === lane[0].half);
    g.fillStyle = theme.ink; g.textAlign = 'right';
    if (oneScale) {
      g.fillText(`+${Math.round(lane[0].half)}`, L - 6, mid - amp + 10);
      g.fillText(`−${Math.round(lane[0].half)}`, L - 6, mid + amp);
    }
    g.fillText('0', L - 6, mid + 4);

    for (const t of lane) drawTrace(g, t, { L, pw, mid, amp, fs: set.fs, alpha, clipColor: theme.warn });

    // labels at the right, one per trace in this lane
    g.textAlign = 'left';
    const listed = mode === 'stacked' ? lane : traces; // overlay labels keep the table's order
    if (showLabels) listed.forEach((t, j) => {
      const y = listed.length === 1 ? mid + 4 : top + 14 + j * 15;
      g.fillStyle = t.color; g.fillRect(L + pw + 6, y - 8, 8, 8);
      g.fillStyle = theme.text; g.fillText(oneScale ? t.label : `${t.label} ±${Math.round(t.half)}`, L + pw + 18, y);
    });
  });
  g.globalAlpha = 1;
}
