import { MARKER_LABELS, THRESHOLD, NOISE_AMBER, NOISE_RED, colorOf } from '../../helpers/config';
import { clock } from '../../helpers/time';
import { timeToX } from '../../helpers/plot/plotTime';
import { formatDuration } from './helpers/useMarkers';
import styles from './Markers.module.css';

const PANEL_W = 230; // flip the panel to the left of its line when it would run off the plot

/**
 * Points drawn over the archive plot. The lines let clicks through to the plot; the tags don't.
 *  - click a tag to pick it (two picked = the time between them)
 *  - right-click a tag: its panel (levels there, name, remove)
 *  - right-click the plot: a dashed line with the levels there, not saved
 * `panel` = { id } (a point) | { t } (a look) | null, set by the page so a click on the plot can close it.
 * `levelsAt(t)` = makeLevelsAt(...): each shown feature's average and the background noise at t.
 */
export default function PlotMarks({ canvas, ws, we, mk, levelsAt, dark, panel, setPanel }) {
  if (!canvas) return null;
  const { markers, picked, measure, togglePick, rename, remove } = mk;
  const x = (t) => timeToX(canvas, t, ws, we);
  const inView = (t) => t >= ws && t <= we;
  const point = panel?.id != null ? markers.find((m) => m.id === panel.id) : null;
  const panelT = point ? point.t : panel?.t;
  const close = () => setPanel(null);

  return (
    <>
      {measure && measure.b >= ws && measure.a <= we && (
        <div className={styles.span}
             style={{ left: x(Math.max(ws, measure.a)), width: x(Math.min(we, measure.b)) - x(Math.max(ws, measure.a)) }}>
          <span className={styles.spanLabel}>{formatDuration(measure.b - measure.a)}</span>
        </div>
      )}
      {markers.filter((m) => inView(m.t)).map((m) => (
        <div key={m.id} className={styles.marker} style={{ left: x(m.t) }}>
          <button type="button" className={`${styles.markerTag} ${picked.includes(m.id) ? styles.picked : ''}`}
                  title="Click to pick (two = the time between) · right-click for levels, name and remove"
                  onClick={() => togglePick(m.id)}
                  onContextMenu={(e) => { e.preventDefault(); setPanel({ id: m.id }); }}>
            <span className={styles.tagTime}>{clock(m.t)}</span>
            {m.label && <span className={styles.tagLabel}>{m.label}</span>}
          </button>
        </div>
      ))}
      {panel && !point && inView(panel.t) && <div className={styles.probe} style={{ left: x(panel.t) }} />}

      {panelT != null && inView(panelT) && (
        <div className={`${styles.panel} ${point ? styles.below : ''}`} tabIndex={-1}
             style={x(panelT) > canvas.clientWidth - PANEL_W - 130 ? { right: canvas.clientWidth - x(panelT) + 3 } : { left: x(panelT) + 3 }}
             ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus(); }}
             onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}
             onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && e.target.tagName === 'INPUT')) { e.stopPropagation(); close(); } }}
             onContextMenu={(e) => e.preventDefault()}>
          <div className={styles.panelHead}>
            <span className={styles.panelTime}>{clock(panelT)}</span>
            {!point && <span className={styles.muted}>not saved</span>}
            <button type="button" className={styles.close} onClick={close} aria-label="Close">×</button>
          </div>
          {point && (
            <div className={styles.nameRow}>
              <input autoFocus list="ygh-marker-labels" value={point.label} placeholder="name"
                     aria-label={`Name for the point at ${clock(point.t)}`}
                     onChange={(e) => rename(point.id, e.target.value)} />
              <datalist id="ygh-marker-labels">{MARKER_LABELS.map((l) => <option key={l} value={l} />)}</datalist>
              <button type="button" onClick={() => { remove(point.id); close(); }}>Remove</button>
            </div>
          )}
          {levelsAt && <Levels at={levelsAt(panelT)} dark={dark} />}
        </div>
      )}
    </>
  );
}

const noiseClass = (pct) => (pct >= NOISE_RED ? styles.noiseBad : pct >= NOISE_AMBER ? styles.noiseMid : styles.noiseOk);

/** Each shown feature's level (× noise, the bold line), loudest first, then the background noise. */
function Levels({ at, dark }) {
  return (
    <div className={styles.levels}>
      {at.feeds.map(({ feed, F }) => (
        <div key={feed.id} className={`${styles.levelRow} ${F >= THRESHOLD ? styles.loud : ''}`}>
          <span className={styles.swatch} style={{ background: colorOf(feed, dark) }} />
          <span>{feed.name}</span>
          <span className={styles.value}>{Number.isFinite(F) ? `${F.toFixed(1)}×` : '–'}</span>
        </div>
      ))}
      <div className={`${styles.levelRow} ${styles.noiseRow}`}>
        <span className={`${styles.swatch} ${at.noise ? noiseClass(at.noise.pct) : ''}`} />
        <span>Noise</span>
        <span className={styles.value}>
          {at.noise ? `${Math.round(at.noise.pct)}% · ${at.noise.mPa.toFixed(1)} mPa` : 'no data'}
        </span>
      </div>
    </div>
  );
}