import styles from './Layout.module.css';

/**
 * A tool page: settings sidebar on the left, plots on the right. Hidden (but kept mounted) when not active.
 * `right` (optional) is a second narrow column to the right of the plots.
 */
export function ViewLayout({ active, sidebar, right, children, ...rest }) {
  return (
    <div className={`${styles.view} ${active ? '' : styles.hidden}`} {...rest}>
      <aside className={styles.sidebar}>{sidebar}</aside>
      <div className={styles.main}>{children}</div>
      {right && <aside className={styles.right}>{right}</aside>}
    </div>
  );
}

/** A titled block. `extra` sits on the title row (e.g. a time range or a selector). */
export function Section({ title, extra, children }) {
  return (
    <section className={styles.section}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** Small explanatory or error text. */
export function Note({ children, error = false }) {
  return <p className={error ? styles.error : styles.note}>{children}</p>;
}