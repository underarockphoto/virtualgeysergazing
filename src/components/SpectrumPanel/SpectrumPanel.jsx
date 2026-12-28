import { useMemo } from 'react';
import { spectrumOver, SPEC } from '../../helpers/seismo/beamSpectra';
import { FINGERPRINTS, FP_HZ } from '../../helpers/fingerprints';
import { colorOf } from '../../helpers/config';
import { clock } from '../../helpers/time';
import { formatDuration } from '../ArchiveView/helpers/useMarkers';
import styles from './SpectrumPanel.module.css';

const HALF_MS = 5000;                      // "at the pointer" = the 10 s around it
const PIN_COLOURS = ['#7fffd4', '#ffd166', '#c77dff', '#ff9e7a'];
const W = 260, H = 160, DB_LO = -5;        // chart size (viewBox units) and its lowest dB

const db = (r) => 10 * Math.log10(Math.max(r, 1e-3));
const fmtX = (v) => (!Number.isFinite(v) ? '–' : v >= 10 ? `${Math.round(v)}×` : `${v.toFixed(1)}×`);

/**
 * The archive's spectrum panel, beside the spectrogram strips: each plotted target's spectrum at the
 * pointer (10 s around it) or between the two picked points (A → B), as dB above background. A past
 * eruption's fingerprint can be drawn with it, and spectra can be pinned to stay on the chart.
 */
export default function SpectrumPanel({ sp, tick, series, dw, dark, mode, setMode, pointerT, fixed, measure,
  fpId, setFpId, pins, setPins, highlight }) {
  const range = mode === 'ab' ? (measure ? [measure.a, measure.b] : null) : Number.isFinite(pointerT) ? [pointerT - HALF_MS, pointerT + HALF_MS] : null;
  const spectra = useMemo(() => (sp && range ? series.map(({ feed }) => ({ feed, s: spectrumOver(sp, feed.bearing, range[0], range[1], dw) })) : []),
    [sp, tick, series, dw, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const fp = FINGERPRINTS.find((x) => x.id === fpId);

  // the chart's top: at least +25 dB, more if something is louder
  let top = 25;
  for (const { s } of spectra) if (s) for (const r of s.R) top = Math.max(top, Math.ceil(db(r) / 5) * 5);
  for (const p of pins) for (const v of p.db) top = Math.max(top, Math.ceil(v / 5) * 5);
  if (fp) for (const v of fp.db) top = Math.max(top, Math.ceil(v / 5) * 5);
  top = Math.min(top, 40);
  const fmax = sp ? sp.e.base.freqs.at(-1) : SPEC.FMAX;
  const X = (hz) => ((hz - SPEC.FMIN) / (fmax - SPEC.FMIN)) * W;
  const Y = (v) => H - ((Math.min(top, Math.max(DB_LO, v)) - DB_LO) / (top - DB_LO)) * H;
  const line = (fs, vs) => fs.map((hz, i) => (hz <= fmax ? `${X(hz).toFixed(1)},${Y(vs[i]).toFixed(1)}` : null)).filter(Boolean).join(' ');

  const pinSource = spectra.find(({ feed, s }) => feed.id === highlight && s) ?? spectra.find(({ s }) => s);
  function pin() {
    if (!pinSource?.s) return;
    const when = mode === 'ab' && measure ? `${clock(measure.a)}–${clock(measure.b)}` : clock(pointerT);
    setPins((ps) => [...ps, {
      id: Date.now(), color: PIN_COLOURS[ps.length % PIN_COLOURS.length],
      label: `${pinSource.feed.name} · ${when}`, f: Array.from(pinSource.s.f), db: Array.from(pinSource.s.R, db),
      peakHz: pinSource.s.peakHz,
    }].slice(-4));
  }

  const when = mode === 'ab'
    ? (measure ? `${clock(measure.a)} → ${clock(measure.b)} · ${formatDuration(measure.b - measure.a)}` : 'Pick two points on the plot (click their tags)')
    : Number.isFinite(pointerT) ? `${clock(pointerT)} · 10 s around the ${fixed ? 'centre line' : 'pointer'}` : 'Move over the strips';
  const ticks = [1, 10, 20, 30, 40].filter((v) => v <= fmax);
  const gridDb = [];
  for (let v = 0; v <= top; v += top > 25 ? 10 : 5) gridDb.push(v);

  return (
    <section className={styles.panel} aria-label="Spectrum">
      <div className={styles.head}>
        <h3 className={styles.title}>Spectrum</h3>
        <div className={styles.seg} role="group" aria-label="Spectrum of">
          <button type="button" className={mode === 'ptr' ? styles.on : ''} aria-pressed={mode === 'ptr'} onClick={() => setMode('ptr')}>{fixed ? 'Centre' : 'Pointer'}</button>
          <button type="button" className={mode === 'ab' ? styles.on : ''} aria-pressed={mode === 'ab'} onClick={() => setMode('ab')}>A → B</button>
        </div>
      </div>
      <p className={styles.when}>{when}</p>

      <div className={styles.body}>
        <svg className={styles.chart} viewBox={`-34 -6 ${W + 42} ${H + 24}`} role="img"
             aria-label="Spectrum of each target, dB above background against pitch in Hz">
          {gridDb.map((v) => (
            <g key={v}>
              <line x1="0" x2={W} y1={Y(v)} y2={Y(v)} className={v === 0 ? styles.zero : styles.grid} />
              <text x="-5" y={Y(v) + 3.5} className={styles.axis} textAnchor="end">{v === 0 ? '0 dB' : `+${v}`}</text>
            </g>
          ))}
          {ticks.map((hz) => <text key={hz} x={X(hz)} y={H + 14} className={styles.axis} textAnchor="middle">{hz === ticks.at(-1) ? `${hz} Hz` : hz}</text>)}
          {fp && <polyline points={line(FP_HZ, fp.db)} className={styles.fp} />}
          {pins.map((p) => <polyline key={p.id} points={line(p.f, p.db)} fill="none" stroke={p.color} strokeWidth="1.4" strokeDasharray="2 2" />)}
          {spectra.map(({ feed, s }) => s && (
            <polyline key={feed.id} points={line(s.f, Array.from(s.R, db))} fill="none" stroke={colorOf(feed, dark)}
                      strokeWidth={feed.id === highlight ? 2.4 : 1.5} />
          ))}
        </svg>

        <div className={styles.side}>
          <table className={styles.table}>
            <thead><tr><th aria-label="colour" /><th>Target</th><th>Peak</th><th title="mean × background, 5–24 Hz">5–24 Hz</th></tr></thead>
            <tbody>
              {spectra.map(({ feed, s }) => (
                <tr key={feed.id} className={feed.id === highlight ? styles.hl : ''}>
                  <td><span className={styles.swatch} style={{ borderColor: colorOf(feed, dark) }} /></td>
                  <td>{feed.name}</td>
                  <td>{s ? `${Math.round(s.peakHz)} Hz` : '–'}</td>
                  <td>{s ? fmtX(s.level) : '–'}</td>
                </tr>
              ))}
              {fp && (
                <tr className={styles.muted}>
                  <td><span className={`${styles.swatch} ${styles.dashed}`} /></td>
                  <td>{fp.name} fingerprint</td>
                  <td>{FP_HZ[fp.db.indexOf(Math.max(...fp.db.slice(2)))]} Hz</td><td />
                </tr>
              )}
            </tbody>
          </table>

          <label className={styles.compare}>Compare with
            <select value={fpId} onChange={(e) => setFpId(e.target.value)}>
              <option value="">Nothing</option>
              {FINGERPRINTS.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.n})</option>)}
            </select>
          </label>
          {fp && <p className={styles.note}>Median of {fp.n} eruptions, {fp.win[0]}–{fp.win[1]} min after the start, aimed at {fp.bearing}°.</p>}

          <div className={styles.pinRow}>
            <b>Pinned</b>
            <button type="button" onClick={pin} disabled={!pinSource?.s}
                    title="Keep the highlighted target's spectrum (or the first one) on the chart">Pin this spectrum</button>
          </div>
          {pins.map((p) => (
            <div key={p.id} className={styles.pin}>
              <span className={styles.swatch} style={{ borderColor: p.color, borderTopStyle: 'dotted' }} />
              <span>{p.label} · peak {Math.round(p.peakHz)} Hz</span>
              <button type="button" aria-label={`Remove ${p.label}`} onClick={() => setPins((ps) => ps.filter((x) => x.id !== p.id))}>✕</button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

