import logoMark from '../../assets/icons/logo-img-lines-white.svg';
import logoText from '../../assets/icons/logo-text-white.svg';
import { APP_VERSION } from '../../helpers/config';
import styles from './TitleBar.module.css';

export default function TitleBar() {
  return (
    <header className={styles.bar}>
      <img src={logoMark} alt="" className={styles.logoMark} />
      <img src={logoText} alt="" className={styles.logoText} />
      <b>Virtual Geyser Gazing</b>
      <span className={styles.version}>{APP_VERSION}</span>
    </header>
  );
}
