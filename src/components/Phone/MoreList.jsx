import { useState } from 'react';
import styles from './Lines.module.css';

/**
 * A list that shows `shown` rows and keeps `hidden` ones folded away: shaded under a "More · N hidden"
 * button until opened (then a "Less" button folds them again).
 */
export default function MoreList({ shown, hidden, label }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.list}>
      {shown.length ? <ul className={styles.rows}>{shown}</ul> : <p className={styles.empty}>None shown. Open More to choose.</p>}
      {hidden.length > 0 && (open ? (
        <>
          <ul className={`${styles.rows} ${styles.divided}`}>{hidden}</ul>
          <div className={styles.lessRow}><button type="button" className={styles.moreBtn} onClick={() => setOpen(false)}>Less</button></div>
        </>
      ) : (
        <div className={styles.folded}>
          <ul className={`${styles.rows} ${styles.preview}`} inert aria-hidden="true">{hidden.slice(0, 2)}</ul>
          <div className={styles.fold}>
            <button type="button" className={styles.moreBtn} onClick={() => setOpen(true)} aria-label={`Show ${hidden.length} more ${label}`}>
              More · {hidden.length} hidden
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
