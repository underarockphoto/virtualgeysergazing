import { useEffect } from 'react';
import { useYghStatus, dotColor, setTabIcon } from '../../helpers/yghStatus';
import styles from './StatusDot.module.css';

/**
 * YGH's data status: a coloured dot (green up to date, yellow arriving slowly, red out of date or failing)
 * with a short text. `variant`: 'bar' (desktop title bar) or 'pill' (phone header). `tabIcon` also puts
 * the dot on the browser tab's icon (use it on one StatusDot only).
 */
export default function StatusDot({ variant = 'bar', tabIcon = false }) {
  const s = useYghStatus();
  useEffect(() => { if (tabIcon) setTabIcon(s.level); }, [tabIcon, s.level]);
  const short = s.level === 'unknown' ? '…' : s.level === 'down' ? (s.lag ? `${fmtShort(s.lag)} behind` : 'offline') : `${fmtShort(s.lag)}`;
  return (
    <span className={`${styles.status} ${styles[variant]}`} role="status" title={s.text + (s.paused ? ' · paused during a spectrogram download' : '')}>
      <span className={`${styles.dot} ${styles[s.level]}`} style={{ background: dotColor(s.level) }} aria-hidden="true" />
      <span className={styles.text}>{variant === 'pill' ? `${s.sta} ${short}` : s.text}</span>
    </span>
  );
}
const fmtShort = (sec) => (sec == null ? '' : sec < 120 ? `${sec} s` : sec < 7200 ? `${Math.round(sec / 60)} min` : `${Math.round(sec / 3600)} h`);
