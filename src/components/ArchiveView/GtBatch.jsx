import { useMemo, useState } from 'react';
import { GT_GEYSERS, lastGeyser, buildEntries, openEntry } from '../../helpers/gtEntry';
import styles from './ArchiveView.module.css';

const MODES = [
  { id: 'pairs', label: 'Pairs: start, end' },
  { id: 'each', label: 'Each point is a start' },
];

/**
 * Enter every point in the loaded range on GeyserTimes as one list: pick the geyser and whether the points
 * are start/end pairs. Opens the GeyserTimes form once; the userscript steps through the list.
 */
export default function GtBatch({ points, notify }) {
  const [geyser, setGeyser] = useState(() => lastGeyser());
  const [mode, setMode] = useState('pairs');
  const entries = useMemo(() => buildEntries(geyser, points, mode), [geyser, points, mode]);
  const odd = mode === 'pairs' && points.length % 2 === 1;

  function enterAll() {
    if (!entries.length) { notify?.('Click the plot to add points first.'); return; }
    openEntry(entries);
  }

  return (
    <div className={styles.gtBatch}>
      <div className={styles.gtRow}>
        <select value={geyser} onChange={(e) => setGeyser(e.target.value)} aria-label="Geyser for all points">
          {GT_GEYSERS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="How the points pair up">
          {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>
      <div className={styles.gtRow}>
        <button type="button" onClick={enterAll} disabled={!entries.length}>
          Enter all {entries.length || ''}…
        </button>
        <span className={styles.bookmarkHint}>
          {points.length} point{points.length === 1 ? '' : 's'} in the loaded range{odd ? ' · the last has no end' : ''}
        </span>
      </div>
      {entries.length > 0 && (
        <ol className={styles.gtList}>
          {entries.map((e, i) => <li key={i}>{e.d.slice(5).replace('-', '/')} {e.t}{e.dur ? ` · d=${e.dur}` : ''}</li>)}
        </ol>
      )}
    </div>
  );
}
