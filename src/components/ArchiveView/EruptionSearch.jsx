import { useState } from 'react';
import { feedsFor, FIND_EXTRAS, PRE_ERUPTION_MIN, DEFAULT_DUR_MIN, MAX_RANGE_H } from '../../helpers/config';
import { clock, toMs } from '../../helpers/time';
import styles from './Forms.module.css';
import DateTime24 from '../DateTime24/DateTime24';
const MIN = 60e3;
const floorMin = (ms) => Math.floor(ms / MIN) * MIN;
const ceilMin = (ms) => Math.ceil(ms / MIN) * MIN;

/**
 * Pick a feature (one of `station`'s targets) and an eruption time; calls onFind with the range
 * time − PRE_ERUPTION_MIN … time + 2 × the feature's average duration (capped at MAX_RANGE_H and at now),
 * or the entry's own preMin / postMin (FIND_EXTRAS: features found on the seismometer, like Artemisia at YBB).
 */
export default function EruptionSearch({ onFind, loading, station = 'YGH' }) {
  const feeds = [...feedsFor(station), ...(FIND_EXTRAS[station] ?? [])]; // only what this station can find
  const [chosen, setFeedId] = useState(feeds[0].id);
  const [time, setTime] = useState('');
  const feed = feeds.find((f) => f.id === chosen) ?? feeds[0]; // after a station change, its first target
  const feedId = feed.id;
  const dur = feed.avgDurMin ?? DEFAULT_DUR_MIN;
  const t = toMs(time);
  const ok = Number.isFinite(t) && t < Date.now();
  const pre = feed.preMin ?? PRE_ERUPTION_MIN, post = feed.postMin ?? 2 * dur;
  const startMs = ok ? floorMin(t - pre * MIN) : null;
  const wanted = ok ? ceilMin(t + post * MIN) : null;
  const endMs = ok ? Math.min(wanted, startMs + MAX_RANGE_H * 60 * MIN, floorMin(Date.now())) : null;

  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); if (ok) onFind({ feedId, eruptionMs: t, startMs, endMs, seis: feed.seis }); }}>
      <label className={styles.row}>Geyser
        <select value={feedId} onChange={(e) => setFeedId(e.target.value)} aria-label="Eruption feature">
          {feeds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      <label className={styles.row}>Time
        <DateTime24 value={time} onChange={setTime} seconds label="Eruption time" />
      </label>
      <div className={styles.actions}>
        <button type="submit" disabled={!ok || loading}>Find</button>
        <span className={styles.hint}>
          {ok
            ? `${clock(startMs, 'HH:mm')} – ${clock(endMs, 'HH:mm')} (−${pre} min, +${feed.postMin ?? `2×${dur}`} min`
              + `${feed.avgDurMin == null ? ' default' : ''}${endMs < wanted ? ', shortened' : ''})`
            : 'Enter an eruption time (park time)'}
        </span>
      </div>
    </form>
  );
}
