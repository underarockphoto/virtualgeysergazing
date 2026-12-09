import { THRESHOLD, colorOf, minKey, feedBand, feedsFor } from '../../helpers/config';
// the targets listed: the station's, less Oblong (which has its own tab)
const listed = (station) => feedsFor(station ?? 'YGH').filter((f) => f.name !== 'Oblong');
import styles from './FeedTable.module.css';
import { useIsPhone } from '../../helpers/useIsPhone';
import MoreList from '../Phone/MoreList';
import Icon from '../Phone/icons';
import ls from '../Phone/Lines.module.css';

const bandText = (feed, shown) => {
  const b = feedBand(feed, shown);
  return feed.band || feed.minHz ? ` · ${b[0]}–${b[1]} Hz` : '';
};

/** One row per infrasound target: show, name + bearing, level, highlight. */
function FeedRow({ feed, dark, shownAll, onToggle, onToggleMin, highlighted, onHighlight, value, radioName }) {
  const aimed = feed.bearing != null;
  const shown = shownAll[feed.id];
  const band = bandText(feed, shownAll);
  return (
    <tr className={aimed ? '' : styles.unaimed}>
      <td className={styles.first}>
        <input type="checkbox" checked={!!shown} onChange={onToggle} disabled={!aimed} aria-label={`Show ${feed.name}`} />
      </td>
      <td title={aimed ? `aimed at ${feed.bearing}°${band}` : 'bearing needed'}>
        <span className={styles.swatch} style={{ background: colorOf(feed, dark) }} />
        {feed.name} <span className={styles.muted}>{aimed ? `${feed.bearing}°${band}` : '—'}</span>
        {aimed && feed.minHz && (
          <label className={styles.minOpt} title={`Leave out sound below ${feed.minHz} Hz (wind) on noisy days`}>
            <input type="checkbox" checked={!!shownAll[minKey(feed)]} onChange={onToggleMin} />
            {feed.minHz} Hz min
          </label>
        )}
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
export default function FeedTable(props) {
  const phone = useIsPhone();
  return phone ? <FeedLines {...props} /> : <FeedTableWide {...props} />;
}

/** Phone: one thin line per target; the unticked ones fold away under "More". Star = highlight. */
function FeedLines({ shown, onToggle, highlight, onHighlight, series, dark, valueOf, station }) {
  const row = (feed) => {
    const on = !!shown[feed.id];
    const pts = series.find((s) => s.feed.id === feed.id)?.pts;
    const value = on && pts ? valueOf(pts) : null;
    const hl = highlight === feed.id;
    return (
      <li key={feed.id}>
        <div className={ls.row}>
          <input type="checkbox" checked={on} onChange={() => onToggle(feed.id)} aria-label={`Show ${feed.name}`} />
          <span className={ls.swatch} style={{ background: colorOf(feed, dark) }} />
          <span className={ls.name}>{feed.name} <span className={ls.meta}>{feed.bearing}°{bandText(feed, shown)}</span></span>
          <span className={`${ls.value} ${value != null && value >= THRESHOLD ? ls.loud : ''}`}>{value != null ? `${value.toFixed(1)}×` : ''}</span>
          {on ? (
            <button type="button" className={`${ls.star} ${hl ? ls.starOn : ''}`} aria-pressed={hl}
                    aria-label={`Highlight ${feed.name}`} onClick={() => onHighlight(hl ? null : feed.id)}>
              <Icon name="star" size={18} fill={hl ? 'currentColor' : 'none'} />
            </button>
          ) : <span className={ls.starGap} />}
        </div>
        {on && feed.minHz && (
          <label className={ls.sub}>
            <input type="checkbox" checked={!!shown[minKey(feed)]} onChange={() => onToggle(minKey(feed))} />
            {feed.minHz} Hz min <span className={ls.meta}>· windy days</span>
          </label>
        )}
      </li>
    );
  };
  const feeds = listed(station);
  return <MoreList label="sources" shown={feeds.filter((f) => shown[f.id]).map(row)} hidden={feeds.filter((f) => !shown[f.id]).map(row)} />;
}

function FeedTableWide({
  shown, onToggle, highlight, onHighlight, series, dark,
  valueOf, valueHeader, valueTitle, radioName, station,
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
        {listed(station).map((feed) => {
          const pts = series.find((s) => s.feed.id === feed.id)?.pts;
          if(feed.name!=='Oblong') return (
            <FeedRow key={feed.id} feed={feed} dark={dark} radioName={radioName}
                     shownAll={shown} onToggle={() => onToggle(feed.id)} onToggleMin={() => onToggle(minKey(feed))}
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
