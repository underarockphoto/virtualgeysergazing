import { MARKER_LABELS } from '../../helpers/config';
import { clock } from '../../helpers/time';
import { formatDuration } from './helpers/useMarkers';
import styles from './Markers.module.css';

const MODES = [
  { id: 'copy', label: 'Copy time', help: 'Click the plot to copy that time.' },
  { id: 'mark', label: 'Mark', help: 'Click the plot to add a marker; name it below.' },
  { id: 'measure', label: 'Measure', help: 'Click two points (or markers) to time the gap. Esc clears.' },
];

/**
 * Sidebar controls for clicking on the archive plot: what a click does, the list of markers
 * (time, editable label, time since the previous one) and the current measurement.
 */
export default function MarkerPanel({ mode, setMode, mk, onGoTo, onCopyList }) {
  const { markers, rename, remove, clear, measure, clearMeasure } = mk;
  return (
    <div className={styles.panel}>
      <div className={styles.controls}>
        <div className={styles.toggle} role="group" aria-label="What a click on the plot does">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode === m.id}
                    className={mode === m.id ? styles.on : ''} onClick={() => setMode(m.id)}>{m.label}</button>
          ))}
        </div>
        <p className={styles.help}>{MODES.find((m) => m.id === mode).help}</p>

        {(measure.a != null) && (
          <div className={styles.measure}>
            <span>
              {clock(measure.a)} → {measure.b != null ? clock(measure.b) : '…'}
              {measure.b != null && <b className={styles.delta}> {formatDuration(measure.b - measure.a)}</b>}
            </span>
            <button type="button" className={styles.small} onClick={clearMeasure}>Clear</button>
          </div>
        )}
      </div>

      {markers.length > 0 && (
        <div className={styles.list}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.muted}><th>Time</th><th>Label</th><th className={styles.num} title="since the previous marker">Δ</th><th /></tr>
            </thead>
            <tbody>
              {markers.map((m, i) => (
                <tr key={m.id}>
                  <td>
                    <button type="button" className={styles.timeBtn} onClick={() => onGoTo(m.t)} title="Show this marker">
                      {clock(m.t)}
                    </button>
                  </td>
                  <td>
                    <input className={styles.label} list="ygh-marker-labels" value={m.label} placeholder="label"
                           onChange={(e) => rename(m.id, e.target.value)} aria-label={`Label for marker at ${clock(m.t)}`} />
                  </td>
                  <td className={`${styles.num} ${styles.muted}`}>{i ? formatDuration(m.t - markers[i - 1].t) : ''}</td>
                  <td>
                    <button type="button" className={styles.remove} onClick={() => remove(m.id)}
                            aria-label={`Remove marker at ${clock(m.t)}`}>×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <datalist id="ygh-marker-labels">{MARKER_LABELS.map((l) => <option key={l} value={l} />)}</datalist>
          <div className={styles.actions}>
            <button type="button" className={styles.small} onClick={onCopyList}>Copy list</button>
            <button type="button" className={styles.small} onClick={clear}>Clear all</button>
          </div>
        </div>
      )}
    </div>
  );
}