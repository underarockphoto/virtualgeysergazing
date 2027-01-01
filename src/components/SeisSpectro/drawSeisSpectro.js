import { setupCanvas, drawTimeAxis } from '../../helpers/plot/canvas';
import { L, rightMargin } from '../../helpers/plot/draw';
import { plotTheme } from '../../helpers/plot/theme';
import { LUT, colourIdx, stripHeight, STRIP_GAP } from '../SpectroStrips/drawStrips';
import { SEIS_SPEC, powerFn, quietLevel } from '../../helpers/seismo/seisSpectra';

export const SEIS_STRIP_TOP = 4;
export const SEIS_STRIP_BOTTOM = 26; // time labels under the last strip
const TICKS = [1, 2, 5, 10, 20];

/** The seismic spectrogram's height for `n` traces. */
export function seisStripsHeight(n, phone) {
  const k = Math.max(1, n);
  return SEIS_STRIP_TOP + k * stripHeight(k, phone) + (k - 1) * STRIP_GAP + SEIS_STRIP_BOTTOM;
}

function fit(g, text, w) {
  if (g.measureText(text).width <= w) return text;
  let s = text;
  while (s.length > 1 && g.measureText(`${s}…`).width > w) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/**
 * One spectrogram strip per seismic trace in `traces` (seismicTraces(...).traces), 0.5–25 Hz on a log scale:
 * colour = × that pitch's quiet level for that motion (amplitude, 1 to vmax×, white above). The trace's own
 * band is marked in its colour down the left edge. `s` = seisSpectraFor(...) (drawn once finished), `az` = the
 * free bearing.
 */
export function drawSeisSpectro(canvas, { s, traces, az, ws, we, vmax, phone, dark }) {
  const R = rightMargin(canvas.clientWidth);
  const pw = canvas.clientWidth - L - R;
  if (pw <= 0 || !(we > ws)) return;
  const { g } = setupCanvas(canvas);
  const theme = plotTheme(canvas);
  const n = traces.length, h = stripHeight(n, phone), labels = R >= 100;
  const xOf = (t) => L + ((t - ws) / (we - ws)) * pw;
  const IW = Math.max(1, Math.round(pw)), IH = Math.max(1, Math.round(h));
  const tmp = document.createElement('canvas');
  const ready = s && s.done >= s.nc && s.nc > 0;
  const fmax = s ? Math.min(SEIS_SPEC.FMAX, s.f[s.nb - 1]) : SEIS_SPEC.FMAX, fmin = SEIS_SPEC.FMIN;
  const lf0 = Math.log(fmin), lf1 = Math.log(fmax);
  const yOfHz = (top, hz) => top + h * (1 - (Math.log(hz) - lf0) / (lf1 - lf0));

  if (!n) {
    g.fillStyle = theme.ink; g.textAlign = 'center';
    g.fillText('Tick a seismic trace to draw its spectrogram', L + pw / 2, SEIS_STRIP_TOP + h / 2);
  }

  traces.forEach((tr, i) => {
    const top = SEIS_STRIP_TOP + i * (h + STRIP_GAP);
    const col = dark ? tr.dark : tr.light;
    g.fillStyle = theme.gap; g.fillRect(L, top, pw, h);

    if (ready) {
      const P = powerFn(s, tr, az), q = quietLevel(s, tr, az), nb = s.nb;
      const df = s.f[1] - s.f[0], rowBin = new Int32Array(IH);
      for (let y = 0; y < IH; y++) {
        const hz = Math.exp(lf0 + (lf1 - lf0) * (1 - (y + 0.5) / IH));
        rowBin[y] = Math.max(0, Math.min(nb - 1, Math.round((hz - s.f[0]) / df)));
      }
      const img = g.createImageData(IW, IH), msPx = (we - ws) / IW, acc = new Float64Array(nb);
      for (let x = 0; x < IW; x++) {
        const ta = ws + x * msPx;
        let c0 = Math.max(0, Math.round((ta - s.t[0]) / s.stepMs)), c1 = Math.min(s.nc - 1, Math.round((ta + msPx - s.t[0]) / s.stepMs));
        if (c0 > s.nc - 1 || c1 < 0) continue;
        if (c1 < c0) c1 = c0;
        if (c1 - c0 < 2) { c0 = Math.max(0, c0 - 1); c1 = Math.min(s.nc - 1, c1 + 1); } // at least 3 columns: less speckle
        acc.fill(0);
        let cnt = 0;
        for (let c = c0; c <= c1; c++) {
          if (!Number.isFinite(P(c * nb))) continue;
          for (let k = 0; k < nb; k++) acc[k] += P(c * nb + k);
          cnt++;
        }
        if (!cnt) continue; // no data there: left grey
        for (let y = 0; y < IH; y++) {
          const k = rowBin[y], r = Math.sqrt(acc[k] / cnt / q[k]);
          const ci = Number.isFinite(r) ? colourIdx(r, vmax) : 0, o = (y * IW + x) * 4;
          if (ci === 256) { img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; }
          else { img.data[o] = LUT[ci * 3]; img.data[o + 1] = LUT[ci * 3 + 1]; img.data[o + 2] = LUT[ci * 3 + 2]; }
          img.data[o + 3] = 255;
        }
      }
      tmp.width = IW; tmp.height = IH;
      tmp.getContext('2d').putImageData(img, 0, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(tmp, L, top, pw, h);
    }

    // pitch ticks
    g.font = '10px system-ui, sans-serif'; g.textAlign = 'right';
    for (const hz of TICKS) {
      if (hz <= fmin || hz >= fmax) continue;
      const y = yOfHz(top, hz);
      if (y < top + 14 || y > top + h - 12) continue; // clear of the end labels
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(L, y + 0.5); g.lineTo(L + pw, y + 0.5); g.stroke();
      if (h >= 70 || hz === 1 || hz === 10) { g.fillStyle = theme.ink; g.fillText(String(hz), L - 7, y + 3); }
    }
    g.fillStyle = theme.ink;
    g.fillText(`${Math.round(fmax)} Hz`, L - 7, top + 9);
    g.fillText('0.5', L - 7, top + h - 1);

    // the trace's band, in its colour, down the left edge
    const b = tr.band ?? [fmin, fmax];
    const y0 = yOfHz(top, Math.min(fmax, b[1])), y1 = yOfHz(top, Math.max(fmin, b[0]));
    g.fillStyle = col; g.fillRect(L - 4, y0, 3, Math.max(2, y1 - y0));

    const name = tr.comp === 'h' && !tr.az ? `Horizontal ${String(az).padStart(3, '0')}°` : tr.name;
    if (labels) {
      g.textAlign = 'left'; g.font = 'bold 11px system-ui, sans-serif'; g.fillStyle = col;
      g.fillText(fit(g, name, R - 12), L + pw + 8, top + h / 2 - 6);
      g.font = '11px system-ui, sans-serif'; g.fillStyle = theme.ink;
      const motion = { z: 'vertical', n: 'north–south', e: 'east–west', h: `horizontal ${String(tr.az ?? az).padStart(3, '0')}°`,
        hum: `horizontal ${String(tr.az).padStart(3, '0')}°`, '3d': '3-axis' }[tr.comp] ?? '';
      g.fillText(fit(g, motion, R - 12), L + pw + 8, top + h / 2 + 9);
    } else {
      g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'left';
      const label = fit(g, name, pw - 16), w = g.measureText(label).width;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(L + 2, top + 2, w + 8, 15);
      g.fillStyle = col; g.fillText(label, L + 6, top + 13);
    }
  });

  const bottom = SEIS_STRIP_TOP + Math.max(1, n) * (h + STRIP_GAP) - STRIP_GAP;
  drawTimeAxis(g, { xOf, start: ws, end: we, top: bottom, bottom: bottom + 4, labelY: bottom + 17, theme });
  g.textAlign = 'left';
}
