import { useEffect, useState } from 'react';
import { MAX_RANGE_H } from '../../helpers/config';
import { clock, toMs, toText } from '../../helpers/time';
import styles from './Forms.module.css';
import DateTime24 from '../DateTime24/DateTime24';
/**
 * Start and end pickers (park time) and a Load button; calls onLoad(startMs, endMs).
 * A new `preset` ({ startMs, endMs }) fills both boxes and loads; the boxes stay editable afterwards.
 */
export default function RangePicker({ initialStart, initialEnd, onLoad, loading, preset }) {
  const [start, setStart] = useState(toText(initialStart));
  const [end, setEnd] = useState(toText(initialEnd));

  useEffect(() => {
    if (!preset) return;
    setStart(toText(preset.startMs));
    setEnd(toText(preset.endMs));
    onLoad(preset.startMs, preset.endMs);
  }, [preset]); // eslint-disable-line react-hooks/exhaustive-deps

  const s = toMs(start), e = toMs(end);
  const hours = (e - s) / 3600e3;
  const problem = !Number.isFinite(hours) ? 'Enter both times.'
    : hours <= 0 ? 'End must be after start.'
    : hours > MAX_RANGE_H ? `Pick ${MAX_RANGE_H} h or less.`
    : e > Date.now() ? 'End is in the future.' : '';

  return (
    <form className={styles.form} onSubmit={(ev) => { ev.preventDefault(); if (!problem) onLoad(s, e); }}>
      <label className={styles.row}>Start
        <DateTime24 value={start} onChange={setStart} label="Range start" />
      </label>
      <label className={styles.row}>End
        <DateTime24 value={end} onChange={setEnd} label="Range end" />
      </label>
      <div className={styles.actions}>
        <button type="submit" disabled={!!problem || loading}>{loading ? 'Loading…' : 'Load'}</button>
        <span className={styles.hint}>
          {problem || `${hours.toFixed(hours < 1 ? 2 : 1)} h · park time (${clock(s, 'ZZZZ')})`}
        </span>
      </div>
    </form>
  );
}
