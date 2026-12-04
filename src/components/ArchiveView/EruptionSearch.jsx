import { useState } from 'react';
import { FEEDS, PRE_ERUPTION_MIN, DEFAULT_DUR_MIN, MAX_RANGE_H } from '../../helpers/config';
import { clock, toMs } from '../../helpers/time';
import styles from './Forms.module.css';
import DateTime24 from '../DateTime24/DateTime24';
const MIN = 60e3;
const floorMin = (ms) => Math.floor(ms / MIN) * MIN;
const ceilMin = (ms) => Math.ceil(ms / MIN) * MIN;

/**
 * Pick a feature and an eruption time; calls onFind with the range
 * time − PRE_ERUPTION_MIN … time + 2 × the feature's average duration (capped at MAX_RANGE_H and at now).
 */
export default function EruptionSearch({ onFind, loading }) {
  const [feedId, setFeedId] = useState(FEEDS[0].id);
  const [time, setTime] = useState('');
  const feed = FEEDS.find((f) => f.id === feedId);
  const dur = feed.avgDurMin ?? DEFAULT_DUR_MIN;
  const t = toMs(time);
  const ok = Number.isFinite(t) && t < Date.now();
  const startMs = ok ? floorMin(t - PRE_ERUPTION_MIN * MIN) : null;
  const wanted = ok ? ceilMin(t + 2 * dur * MIN) : null;
  const endMs = ok ? Math.min(wanted, startMs + MAX_RANGE_H * 60 * MIN, floorMin(Date.now())) : null;

  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); if (ok) onFind({ feedId, eruptionMs: t, startMs, endMs }); }}>
      <label className={styles.row}>Geyser
        <select value={feedId} onChange={(e) => setFeedId(e.target.value)} aria-label="Eruption feature">
          {FEEDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      <label className={styles.row}>Time
        <DateTime24 value={time} onChange={setTime} seconds label="Eruption time" />
      </label>
      <div className={styles.actions}>
        <button type="submit" disabled={!ok || loading}>Find</button>
        <span className={styles.hint}>
          {ok
            ? `${clock(startMs, 'HH:mm')} – ${clock(endMs, 'HH:mm')} (−${PRE_ERUPTION_MIN} min, +2×${dur} min`
              + `${feed.avgDurMin == null ? ' default' : ''}${endMs < wanted ? ', shortened' : ''})`
            : 'Enter an eruption time (park time)'}
        </span>
      </div>
    </form>
  );
}
