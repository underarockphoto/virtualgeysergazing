import { DOUBLET } from '../../helpers/config';
import { fmtMin, fmtPct, tone } from './helpers/format';
import styles from './DoubletView.module.css';

/** Average, coefficient of variation and count for the quiet period, thumping and start-to-start interval. */
export default function StatsCard({ title, stats, accent, dark }) {
  const rows = [
    ['Quiet period', stats.quiet, tone(DOUBLET.quiet.avg, dark)],
    ['Thumping', stats.thump, tone(DOUBLET.thump.avg, dark)],
    ['Interval', stats.interval, null],
  ];
  return (
    <div className={styles.card} style={accent ? { borderColor: accent } : undefined}>
      {title && <div className={styles.cardTitle} style={accent ? { color: accent } : undefined}>{title}</div>}
      <table className={styles.statTable}>
        <thead><tr><th /><th>avg</th><th title="coefficient of variation: standard deviation ÷ average">CV</th><th>n</th></tr></thead>
        <tbody>
          {rows.map(([name, s, color]) => (
            <tr key={name}>
              <td><i className={styles.swatch} style={{ background: color ?? 'transparent' }} />{name}</td>
              <td>{fmtMin(s.avg)}</td><td>{fmtPct(s.cv)}</td><td>{s.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
