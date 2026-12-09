import StatusDot from '../StatusDot/StatusDot';
import ShareMenu from './ShareMenu';
import Icon from './icons';
import styles from './Phone.module.css';

/** The phone layout's top bar: the tab's name, YGH's status, Share and light/dark. */
export default function PhoneHeader({ title, dark, onDark, share }) {
  return (
    <header className={styles.header}>
      <h1 className={styles.headerTitle}>{title}</h1>
      <StatusDot variant="pill" />
      <ShareMenu {...share} />
      <button type="button" className={styles.iconBtn} aria-label={dark ? 'Light theme' : 'Dark theme'} onClick={() => onDark(!dark)}>
        <Icon name={dark ? 'sun' : 'moon'} />
      </button>
    </header>
  );
}
