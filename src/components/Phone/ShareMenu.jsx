import { useEffect, useRef, useState } from 'react';
import Icon from './icons';
import styles from './Phone.module.css';

/**
 * The Share button and its menu: save the plots as an image, copy them, or copy the link.
 * `onSave`, `onCopyImage`, `onCopyLink` do the work; the menu closes after each.
 */
export default function ShareMenu({ onSave, onCopyImage, onCopyLink }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const run = (fn) => () => { setOpen(false); fn(); };
  return (
    <div className={styles.shareWrap} ref={ref}>
      <button type="button" className={`${styles.iconBtn} ${open ? styles.iconOn : ''}`} aria-label="Share"
              aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="share" />
      </button>
      {open && (
        <div className={styles.menu} role="menu" aria-label="Share">
          <button type="button" role="menuitem" onClick={run(onSave)}>
            <Icon name="download" /><span>Save plot image<small>PNG of the plots, to Photos or Files</small></span>
          </button>
          <button type="button" role="menuitem" onClick={run(onCopyImage)}>
            <Icon name="image" /><span>Copy plot image<small>paste into a message or post</small></span>
          </button>
          <button type="button" role="menuitem" onClick={run(onCopyLink)}>
            <Icon name="link" /><span>Copy link<small>this view, with its settings</small></span>
          </button>
        </div>
      )}
    </div>
  );
}
