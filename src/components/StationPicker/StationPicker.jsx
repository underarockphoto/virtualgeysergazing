import { STATIONS, SEISMOS } from '../../helpers/config';
import styles from './StationPicker.module.css';

/** Pick the infrasound array (YGH, YBB, YNB) and, where there's a choice, the seismometer. */
export default function StationPicker({ sel, compact = false }) {
  const { sta, setSta, seisSta, setSeisSta, station } = sel;
  return (
    <div className={`${styles.picker} ${compact ? styles.compact : ''}`}>
      <label>
        <span className={styles.label}>Array</span>
        <select value={sta} onChange={(e) => setSta(e.target.value)}>
          {STATIONS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      {station.seismos.length > 1 && (
        <label>
          <span className={styles.label}>Seismometer</span>
          <select value={seisSta} onChange={(e) => setSeisSta(e.target.value)}>
            {station.seismos.map((id) => <option key={id} value={id}>{SEISMOS[id].name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
