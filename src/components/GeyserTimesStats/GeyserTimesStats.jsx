import { useEffect, useState } from 'react';
import { useGeyserTimes } from './helpers/useGeyserTimes';
import { formatSpan, windowStatus } from './helpers/intervals';
import { useNow } from '../LiveView/useNow';
import { clock } from '../../helpers/time';
import { FEEDS, GT_DEFAULT_COUNT, colorOf } from '../../helpers/config';
import Icon from '../Phone/icons';
import styles from './GeyserTimesStats.module.css';

const MIN_COUNT = 2, MAX_COUNT = 50;
const STATUS_TEXT = { in: 'In window', past: 'Past window' };

/**
 * Time since the last eruption and the average / min / max of the last intervals, from GeyserTimes,
 * for one feature in FEEDS (its GeyserTimes name, count, cut-off and window setting come from config).
 * The interval count can be changed on the card for now; it resets on reload.
 * `onStatus(feedId, { last, status, open, close })` reports to a parent that sorts the cards.
 * `compact`: only the time since, the window status and the post-eruption kind (the banner shows the credit).
 * `line` (phone): one line, name and status; tapping it opens the full card below. `dark` colours its dot.
 */
export default function GeyserTimesStats({ feedId, refreshMin = 5, active = true, onStatus, compact: compactProp = false, line = false, dark = true }) {
  const compact = compactProp && !line;
  const [open, setOpen] = useState(false);
  const feed = FEEDS.find((f) => f.id === feedId);
  const gt = feed?.gt ?? {};
  const [count, setCount] = useState(gt.count ?? GT_DEFAULT_COUNT);
  const minIntervalMin = gt.minIntervalMin ?? null;

  const maxIntervalMin = gt.maxIntervalMin ?? null;

const { last, intervals, skipped, tooShort, summary, mode, loading, error } = useGeyserTimes(gt.name ?? feed?.name, {
  count, minIntervalMin, maxIntervalMin, split: gt.split ?? null, refreshMin, active,
});
  const now = useNow(1000);
  // between series (e.g. Lion more than 2 h after its last initial or follow-up): no prediction
  const between = !!(mode?.predictable && gt.split?.seriesGapMin && last && now - last.time > gt.split.seriesGapMin * 60e3);
  // no window when the config says so, after an eruption with no regular interval, or between series
  const win = gt.window && mode?.predictable !== false && !between ? windowStatus(last?.time, summary, now) : null;

  // tell the parent when anything it sorts by changes
  const lastTime = last?.time ?? null;
  useEffect(() => {
    onStatus?.(feedId, { last: lastTime, status: win?.status ?? null, open: win?.open ?? null, close: win?.close ?? null });
  }, [onStatus, feedId, lastTime, win?.status, win?.open, win?.close]);

  if (!feed) return <div className={styles.card}><div className={styles.error}>Unknown feature “{feedId}”</div></div>;

  const inner = (
    <>

      {error && <div className={styles.error}>{error}</div>}
      {!last && !error && <div className={styles.muted}>{loading ? 'Loading from GeyserTimes…' : 'No recent eruptions found'}</div>}

      {last && (
        <>
          <div className={styles.since}>{formatSpan(now - last.time, true)}</div>
          {!compact && <div className={styles.muted}>
            since the last eruption at {clock(last.time, 'MMM d, HH:mm')}{last.approximate ? ' (approx.)' : ''}
          </div>}

          {mode && (
            <div className={styles.modeRow}>
              <span className={`${styles.tag} ${mode.predictable && !between ? '' : styles.unpredictable}`}>
                {between ? gt.split.betweenText ?? 'Between series'
                  : `${mode.label ? `Post-${mode.label}` : gt.split.unreported ?? 'Not reported'}`
                    + `${mode.predictable ? '' : gt.split.noWindowNote ?? ''}`}
              </span>
            </div>
          )}

          {win && compact && win.status !== 'in' && (
            <div className={styles.muted}>
              {win.status === 'before' ? `Window opens in ${formatSpan(win.open - now)}` : `${formatSpan(now - win.close)} late`}
            </div>
          )}

          {win && !compact && (
            <div className={styles.window}>
              Window {clock(win.open, 'HH:mm')} – {clock(win.close, 'HH:mm')}
              {win.status === 'before' && <span className={styles.muted}> · opens in {formatSpan(win.open - now)}</span>}
              {win.status === 'past' && <span className={styles.muted}> · {formatSpan(now - win.close)} late</span>}
            </div>
          )}

          {!compact && <>
          <dl className={styles.stats}>
            <div><dt>Average</dt><dd>{summary ? formatSpan(summary.avg) : '–'}</dd></div>
            <div><dt>Min</dt><dd>{summary ? formatSpan(summary.min) : '–'}</dd></div>
            <div><dt>Max</dt><dd>{summary ? formatSpan(summary.max) : '–'}</dd></div>
          </dl>
          <div className={styles.countRow}>
            <span className={styles.muted}>Last</span>
            <button type="button" className={styles.step} onClick={() => setCount((c) => Math.max(MIN_COUNT, c - 1))}
                    disabled={count <= MIN_COUNT} aria-label="Fewer intervals">−</button>
            <span className={styles.count}>{count}</span>
            <button type="button" className={styles.step} onClick={() => setCount((c) => Math.min(MAX_COUNT, c + 1))}
                    disabled={count >= MAX_COUNT} aria-label="More intervals">+</button>
            <span className={styles.muted}>
              intervals{intervals.length < count ? ` (${intervals.length} found)` : ''}
              {skipped ? ` · ${skipped} over ${formatSpan(maxIntervalMin * 60e3)} skipped` : ''}
              {tooShort ? ` · ${tooShort} under ${formatSpan(minIntervalMin * 60e3)} dropped` : ''}
            </span>
          </div>
          </>}
        </>
      )}

      {!compact && (
        <div className={styles.credit}>
          Data: <a href="https://geysertimes.org" target="_blank" rel="noreferrer">GeyserTimes.org</a>
        </div>
      )}
    </>
  );

  if (line) {
    let status = error ? 'GeyserTimes unavailable' : !last ? (loading ? 'Loading…' : 'No recent eruptions') : `${formatSpan(now - last.time)} ago`;
    if (last && win) {
      status += win.status === 'in' ? ' · in window'
        : win.status === 'before' ? ` · window in ${formatSpan(win.open - now)}` : ` · ${formatSpan(now - win.close)} late`;
    }
    return (
      <li className={styles.line}>
        <button type="button" className={styles.lineBtn} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className={styles.lineDot} style={{ background: colorOf(feed, dark) }} />
          <span className={styles.lineName}>{feed.name}</span>
          <span className={`${styles.lineStatus} ${win?.status === 'in' ? styles.lineIn : win?.status === 'past' ? styles.linePast : ''}`}>{status}</span>
          <Icon name={open ? 'chevDown' : 'chev'} size={18} />
        </button>
        {open && <div className={styles.lineBody}>{inner}</div>}
      </li>
    );
  }

  return (
    <div className={`${styles.card} ${compact ? styles.compact : ''}`}>
      <div className={styles.header}>
        <span className={styles.title}>{feed.name}</span>
        {win && win.status !== 'before' && <span className={`${styles.badge} ${styles[win.status]}`}>{STATUS_TEXT[win.status]}</span>}
      </div>
      {inner}
    </div>
  );
}