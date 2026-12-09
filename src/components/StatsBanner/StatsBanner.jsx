import { useCallback, useMemo, useState } from 'react';
import GeyserTimesStats from '../GeyserTimesStats/GeyserTimesStats';
import styles from './StatsBanner.module.css';
import ls from '../Phone/Lines.module.css';

const DEFAULT_IDS = ['giant', 'oblong', 'of', 'grand', 'beehive', 'castle', 'lion'];

const ORDERS = {
  listed: 'As listed',
  recent: 'Most recent eruption',
  window: 'In window / late first',
};

// condensed or expanded cards, remembered in this browser
const VIEW_KEY = 'ygh.statsCompact';
function readCompact() { try { return localStorage.getItem(VIEW_KEY) === '1'; } catch { return false; } }
function saveCompact(v) { try { localStorage.setItem(VIEW_KEY, v ? '1' : '0'); } catch { /* not saved */ } }

// window sort: in window, then late, then not yet open, then no window or no data
const RANK = { in: 0, past: 1, before: 2 };

/** A row of GeyserTimes cards that can be re-ordered by recent eruption or by window status, and condensed. */
export default function StatsBanner({ ids = DEFAULT_IDS, active = true, lines = false, dark = true }) {
  const [order, setOrder] = useState('listed');
  const [compact, setCompact] = useState(readCompact);
  const toggleCompact = () => setCompact((c) => { saveCompact(!c); return !c; });
  const [status, setStatus] = useState({}); // feedId → { last, status, open, close }

  const onStatus = useCallback((id, s) => setStatus((prev) => ({ ...prev, [id]: s })), []);

  const sorted = useMemo(() => {
    const listed = (id) => ids.indexOf(id);
    const s = (id) => status[id] ?? {};
    const byListed = (a, b) => listed(a) - listed(b);
    if (order === 'recent') {
      return [...ids].sort((a, b) => (s(b).last ?? -Infinity) - (s(a).last ?? -Infinity) || byListed(a, b));
    }
    if (order === 'window') {
      return [...ids].sort((a, b) => {
        const ra = RANK[s(a).status] ?? 3, rb = RANK[s(b).status] ?? 3;
        if (ra !== rb) return ra - rb;
        if (ra < 3) return s(a).open - s(b).open; // longest-open (or soonest to open) first
        return byListed(a, b);
      });
    }
    return ids;
  }, [ids, order, status]);

  if (lines) {
    // phone: a card of thin lines, one per geyser, in the chosen order
    return (
      <section className={ls.card} aria-label="Geysers">
        <h2 className={ls.cardTitle}>Geysers <span>from GeyserTimes</span></h2>
        <ul className={`${ls.list} ${ls.rows}`}>
          {sorted.map((id) => <GeyserTimesStats key={id} feedId={id} active={active} onStatus={onStatus} line dark={dark} />)}
        </ul>
      </section>
    );
  }

  return (
    <div>
      <div style={{display:'flex', flexDirection:'row', marginTop:10}}>
        <div style={{fontWeight:'bold',fontSize:'large', marginRight:20}}>Featured Stats</div>
        <label className={styles.order}>Order{' '}
        <select value={order} onChange={(e) => setOrder(e.target.value)}>
          {Object.entries(ORDERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </label>
        <button type="button" className={styles.viewBtn} onClick={toggleCompact} aria-pressed={compact}>
          {compact ? 'Expand' : 'Condense'}
        </button>
        {compact && (
          <span className={styles.credit}>
            Data: <a href="https://geysertimes.org" target="_blank" rel="noreferrer">GeyserTimes.org</a>
          </span>
        )}
      </div>
      
      <div className={styles.cards}>
        {sorted.map((id) => <GeyserTimesStats key={id} feedId={id} active={active} onStatus={onStatus} compact={compact} />)}
      </div>
    </div>
  );
}