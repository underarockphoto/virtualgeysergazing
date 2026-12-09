import logoMark from '../../assets/icons/logo-img-lines-white.svg';
import logoText from '../../assets/icons/logo-text-white.svg';
import { APP_VERSION } from '../../helpers/config';
import { useState } from 'react';
import VersionNotes from './VersionNotes';
import StatusDot from '../StatusDot/StatusDot';
import styles from './TitleBar.module.css';

export default function TitleBar() {
  const [notes, setNotes] = useState(false);
  return (
    <header className={styles.bar}>
      <img src={logoMark} alt="" className={styles.logoMark} />
      <img src={logoText} alt="" className={styles.logoText} />
      <b>Virtual Geyser Gazing</b>
      <button type="button" className={styles.version} onClick={() => setNotes(true)} title="What’s new">
        {APP_VERSION}
      </button>
      <StatusDot variant="bar" />
      <VersionNotes open={notes} onClose={() => setNotes(false)} />
    </header>
  );
}
