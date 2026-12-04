import styles from './Toast.module.css';

/** A short message at the bottom of the screen; renders nothing when `message` is empty. */
export default function Toast({ message }) {
  if (!message) return null;
  return <div role="status" className={styles.toast}>{message}</div>;
}
