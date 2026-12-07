import { useEffect, useRef } from 'react';
import { CHANGELOG } from '../../helpers/changelog';
import styles from './VersionNotes.module.css';

/** "2026.12.04.A" → "Dec 4, 2026" */
function dateOf(version) {
  const [y, m, d] = version.split('.').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** The list of updates, newest first, in a dialog. Closes with ×, Esc or a click outside. */
export default function VersionNotes({ open, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose} aria-labelledby="ygh-updates-title"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 id="ygh-updates-title">Updates</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className={styles.list}>
          {CHANGELOG.map((r, i) => (
            <section key={r.version} className={styles.release}>
              <h3>
                <span className={styles.ver}>V {r.version}</span>
                <span className={styles.date}>{dateOf(r.version)}{i === 0 ? ' · current' : ''}</span>
              </h3>
              <ul>{r.changes.map((c) => <li key={c}>{c}</li>)}</ul>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
