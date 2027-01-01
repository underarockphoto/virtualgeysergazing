import { setupCanvas, drawTimeAxis } from '../../helpers/plot/canvas';
import { L, rightMargin } from '../../helpers/plot/draw';
import { plotTheme } from '../../helpers/plot/theme';
import { assemble, SPEC } from '../../helpers/seismo/beamSpectra';
import { colorOf } from '../../helpers/config';
import { runningMean } from '../../helpers/plot/smoothing';

// magma, 32 steps (black = this pitch's quiet level, light = loud); above the top of the scale is white
const MAGMA = [0x000004, 0x030312, 0x0a0822, 0x130d34, 0x1e1149, 0x2a115c, 0x38106c, 0x451077, 0x54137d, 0x601880, 0x6d1d81,
  0x792282, 0x882781, 0x942c80, 0xa1307e, 0xae347b, 0xbd3977, 0xca3e72, 0xd6456c, 0xe24d66, 0xec5860, 0xf3655c, 0xf8745c,
  0xfb835f, 0xfd9467, 0xfea36f, 0xfeb27a, 0xfec185, 0xfed194, 0xfde0a1, 0xfceeb0, 0xfcfdbf];
export const LUT = (() => {
  const out = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * (MAGMA.length - 1), a = Math.floor(x), b = Math.min(a + 1, MAGMA.length - 1), f = x - a;
    for (let c = 0; c < 3; c++) {
      const sh = 16 - 8 * c, va = (MAGMA[a] >> sh) & 255, vb = (MAGMA[b] >> sh) & 255;
      out[i * 3 + c] = va + (vb - va) * f;
    }
  }
  return out;
})();
/** Colour index (0–255, or 256 = white) for a × background value on a log scale from 1× to vmax×. */
export const colourIdx = (r, vmax) => (r > vmax ? 256 : r <= 1 ? 0 : Math.round((Math.log(r) / Math.log(vmax)) * 255));
/** CSS colour for a × background value, for keys. */
export function cssColour(r, vmax) {
  const i = colourIdx(r, vmax);
  return i === 256 ? '#fff' : `rgb(${LUT[i * 3]},${LUT[i * 3 + 1]},${LUT[i * 3 + 2]})`;
}

export const STRIP_TOP = 10;   // above the first strip
export const STRIP_GAP = 6;
export const STRIP_BOTTOM = 26; // time labels under the last strip
const LEVEL_LO = 0.7, LEVEL_HI = 80; // the level line's scale (× noise, log)

/** Height of each strip, by how many there are and the layout. */
export function stripHeight(n, phone) {
  if (phone) return n <= 3 ? 70 : 54;
  return n <= 3 ? 104 : n <= 5 ? 80 : 60;
}
/** The whole strip panel's height. */
export function stripsHeight(n, phone) {
  const k = Math.max(1, n);
  return STRIP_TOP + k * stripHeight(k, phone) + (k - 1) * STRIP_GAP + STRIP_BOTTOM;
}

/** Shorten `text` with … until it fits `w` px. */
function fit(g, text, w) {
  if (g.measureText(text).width <= w) return text;
  let s = text;
  while (s.length > 1 && g.measureText(`${s}…`).width > w) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/**
 * Draw one strip per feed in `series` ([{ feed, pts }], the window's level points), aimed at each feed's
 * bearing: colour = × background (1 to vmax×, white above), the feed's level as a line on top.
 * Returns the strips' rectangles ({ feed, top, h }) for the page.
 */
export function drawStrips(canvas, { sp, series, ws, we, vmax, dw, gaps = [], phone, dark }) {
  const R = rightMargin(canvas.clientWidth);
  const pw = canvas.clientWidth - L - R;
  if (pw <= 0 || !(we > ws)) return [];
  const { g } = setupCanvas(canvas);
  const theme = plotTheme(canvas);
  const n = series.length, h = stripHeight(n, phone), labels = R >= 100;
  const xOf = (t) => L + ((t - ws) / (we - ws)) * pw;
  const IW = Math.max(1, Math.round(pw)), out = [];
  const tmp = document.createElement('canvas');

  if (!n) {
    g.fillStyle = theme.ink; g.textAlign = 'center';
    g.fillText('Tick a target to draw its spectrogram', L + pw / 2, STRIP_TOP + h / 2);
  }

  series.forEach(({ feed, pts }, s) => {
    const top = STRIP_TOP + s * (h + STRIP_GAP);
    out.push({ feed, top, h });
    const col = colorOf(feed, dark);

    // the spectrogram, one pixel column per screen pixel (each averages the columns inside it)
    if (sp) {
      const { t, f, R: V } = assemble(sp, feed.bearing, ws, we, dw), nb = f.length, nc = t.length;
      const IH = Math.max(1, Math.round(h));
      const img = g.createImageData(IW, IH);
      const fmax = f[nb - 1], df = nb > 1 ? f[1] - f[0] : 1, rowBin = new Int32Array(IH);
      for (let y = 0; y < IH; y++) {
        const fr = SPEC.FMIN + (fmax - SPEC.FMIN) * (1 - (y + 0.5) / IH);
        rowBin[y] = Math.max(0, Math.min(nb - 1, Math.round((fr - f[0]) / df)));
      }
      const step = nc > 1 ? t[1] - t[0] : 1, msPx = (we - ws) / IW, colv = new Float64Array(nb);
      for (let x = 0; x < IW; x++) {
        const ta = ws + x * msPx;
        let i0 = Math.max(0, Math.round((ta - t[0]) / step)), i1 = Math.min(nc - 1, Math.round((ta + msPx - t[0]) / step));
        if (i1 < i0) i1 = i0;
        colv.fill(0);
        let cnt = 0;
        for (let i = i0; i <= i1; i++) {
          if (!Number.isFinite(V[i * nb])) continue;
          for (let k = 0; k < nb; k++) colv[k] += V[i * nb + k];
          cnt++;
        }
        if (!cnt) continue; // left clear: no data there, or not worked out yet
        for (let y = 0; y < IH; y++) {
          const ci = colourIdx(colv[rowBin[y]] / cnt, vmax), o = (y * IW + x) * 4;
          if (ci === 256) { img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; }
          else { img.data[o] = LUT[ci * 3]; img.data[o + 1] = LUT[ci * 3 + 1]; img.data[o + 2] = LUT[ci * 3 + 2]; }
          img.data[o + 3] = 255;
        }
      }
      tmp.width = IW; tmp.height = IH;
      tmp.getContext('2d').putImageData(img, 0, 0); // putImageData ignores the canvas transform
      g.imageSmoothingEnabled = false;
      g.drawImage(tmp, L, top, pw, h);
    }

    // no-data stretches
    for (const [a, b] of gaps) {
      const x0 = Math.max(L, xOf(a)), x1 = Math.min(L + pw, xOf(b));
      if (x1 > x0) { g.fillStyle = theme.gap; g.fillRect(x0, top, x1 - x0, h); }
    }

    // the feed's level on top
    g.save();
    g.beginPath(); g.rect(L, top, pw, h); g.clip();
    g.strokeStyle = '#7fd4ff'; g.lineWidth = phone ? 1.6 : 1.4; g.beginPath();
    let pen = false, peak = 0;
    const yOf = (F) => top + h * (1 - (Math.log(Math.max(LEVEL_LO, F)) - Math.log(LEVEL_LO)) / (Math.log(LEVEL_HI) - Math.log(LEVEL_LO)));
    for (const p of runningMean(pts)) { // smoothed as on the level plot
      if (!Number.isFinite(p.F)) { pen = false; continue; }
      peak = Math.max(peak, p.F);
      const x = xOf(p.t), y = yOf(p.F);
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true;
    }
    g.stroke();
    g.restore();

    // the feed's colour down the left edge, the pitch scale, and its name
    g.fillStyle = col; g.fillRect(L - 4, top, 3, h);
    g.font = '10px system-ui, sans-serif'; g.fillStyle = theme.ink; g.textAlign = 'right';
    g.fillText(String(Math.round(topHz(sp))), L - 7, top + 9);
    g.fillText('1 Hz', L - 7, top + h - 1);
    if (labels) {
      g.textAlign = 'left'; g.font = 'bold 11px system-ui, sans-serif'; g.fillStyle = col;
      g.fillText(fit(g, feed.name, R - 12), L + pw + 8, top + h / 2 - 6);
      g.font = '11px system-ui, sans-serif'; g.fillStyle = theme.ink;
      g.fillText(`${feed.bearing}° · peak ${peak >= 10 ? Math.round(peak) : peak.toFixed(1)}×`, L + pw + 8, top + h / 2 + 9);
    } else {
      // phones: the name on the strip itself
      g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'left';
      const label = fit(g, feed.name, pw - 16), w = g.measureText(label).width;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(L + 2, top + 2, w + 8, 15);
      g.fillStyle = col; g.fillText(label, L + 6, top + 13);
    }
  });

  // time grid and labels under the strips
  const bottom = STRIP_TOP + Math.max(1, n) * (h + STRIP_GAP) - STRIP_GAP;
  drawTimeAxis(g, { xOf, start: ws, end: we, top: bottom, bottom: bottom + 4, labelY: bottom + 17, theme });
  g.textAlign = 'left';
  return out;
}

/** The strips' top pitch: 45 Hz, or less for a slower-sampled array. */
const topHz = (sp) => Math.min(SPEC.FMAX, sp ? 0.45 * sp.e.base.grid.fs : SPEC.FMAX);
