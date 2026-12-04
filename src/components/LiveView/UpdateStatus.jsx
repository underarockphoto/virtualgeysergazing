import { clock } from '../../helpers/time';
import { useNow } from './useNow';
import styles from './LiveView.module.css';

const stamp = (ms) => clock(ms, 'HH:mm:ss ZZZZ');

/** Last update, countdown to the next one, and how far behind real time the newest data is. */
export default function UpdateStatus({ lastUpdate, nextAt, loading, dataEnd }) {
  const now = useNow(1000);
  const secs = nextAt ? Math.max(0, Math.ceil((nextAt - now) / 1000)) : null;
  return (
    <div className={styles.status}>
      <div><span className={styles.muted}>Last update </span>{lastUpdate ? stamp(lastUpdate) : '—'}</div>
      <div>
        <span className={styles.muted}>Next update </span>
        {loading ? 'loading…' : secs === null ? 'paused' : `in ${secs} s`}
      </div>
      {dataEnd && (
        <div className={styles.muted}>Newest data {stamp(dataEnd)} ({Math.max(0, Math.round((now - dataEnd) / 1000))} s ago)</div>
      )}
    </div>
  );
}
