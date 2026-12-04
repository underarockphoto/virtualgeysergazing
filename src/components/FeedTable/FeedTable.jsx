import { FEEDS, THRESHOLD, colorOf } from '../../helpers/config';

const bandText = (feed) => (feed.band ? ` · ${feed.band[0]}–${feed.band[1]} Hz` : '');
import styles from './FeedTable.module.css';

/** One row per infrasound target: show, name + bearing, level, highlight. */
function FeedRow({ feed, dark, shown, onToggle, highlighted, onHighlight, value, radioName }) {
  const aimed = feed.bearing != null;
  return (
    <tr className={aimed ? '' : styles.unaimed}>
      <td className={styles.first}>
        <input type="checkbox" checked={!!shown} onChange={onToggle} disabled={!aimed} aria-label={`Show ${feed.name}`} />
      </td>
      <td title={aimed ? `aimed at ${feed.bearing}°${bandText(feed)}` : 'bearing needed'}>
        <span className={styles.swatch} style={{ background: colorOf(feed, dark) }} />
        {feed.name} <span className={styles.muted}>{aimed ? `${feed.bearing}°${bandText(feed)}` : '—'}</span>
      </td>
      <td className={styles.value}>
        {value != null && <span className={value >= THRESHOLD ? styles.loud : ''}>{value.toFixed(1)}×</span>}
      </td>
      <td className={styles.center}>
        <input type="radio" name={radioName} checked={highlighted} disabled={!shown} onChange={onHighlight}
               aria-label={`Highlight ${feed.name}`} />
      </td>
    </tr>
  );
}

/**
 * Legend and controls for the infrasound targets.
 * `valueOf(pts)` gives each shown feed's number (current level in the live view, peak in the archive).
 * `radioName` must differ between views on the same page.
 */
export default function FeedTable({
  shown, onToggle, highlight, onHighlight, series, dark,
  valueOf, valueHeader, valueTitle, radioName,
}) {
  return (
    <table className={styles.table}>
      <thead>
        <tr className={styles.muted}>
          <th className={styles.first} />
          <th>Target</th>
          <th className={styles.value} title={valueTitle}>{valueHeader}</th>
          <th className={styles.center} title="highlight">hl</th>
        </tr>
      </thead>
      <tbody>
        {FEEDS.map((feed) => {
          const pts = series.find((s) => s.feed.id === feed.id)?.pts;
          if(feed.name!=='Oblong') return (
            <FeedRow key={feed.id} feed={feed} dark={dark} radioName={radioName}
                     shown={shown[feed.id]} onToggle={() => onToggle(feed.id)}
                     highlighted={highlight === feed.id} onHighlight={() => onHighlight(feed.id)}
                     value={pts ? valueOf(pts) : null} />
          );
        })}
        <tr>
          <td colSpan={3} className={`${styles.muted} ${styles.value}`}>no highlight · bold = above {THRESHOLD}×</td>
          <td className={styles.center}>
            <input type="radio" name={radioName} checked={highlight === null} onChange={() => onHighlight(null)}
                   aria-label="No highlight" />
          </td>
        </tr>
      </tbody>
    </table>
  );
}
