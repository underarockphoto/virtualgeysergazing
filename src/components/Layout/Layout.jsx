import styles from './Layout.module.css';

/**
 * A tool page: settings sidebar on the left, plots on the right. Hidden (but kept mounted) when not active.
 * `right` (optional) is a second narrow column to the right of the plots.
 * `top` (optional, phones) goes above the plots, e.g. the archive's search and range.
 */
export function ViewLayout({ active, sidebar, right, top, children, ...rest }) {
  return (
    <div className={`${styles.view} ${active ? '' : styles.hidden}`} data-view={active ? 'active' : undefined} {...rest}>
      {top && <div className={styles.top}>{top}</div>}
      <aside className={styles.sidebar}>{sidebar}</aside>
      <div className={styles.main} data-plots>{children}</div>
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