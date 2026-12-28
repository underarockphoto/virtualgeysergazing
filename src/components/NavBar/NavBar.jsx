import styles from './NavBar.module.css';

const TABS = [
  { id: 'live', label: 'Infrasound Live' },
  { id: 'archive', label: 'Infrasound Archive' },
  { id: 'grand', label: 'Grand Checker (Beta)' },
  { id: 'oblong', label: 'Oblong & Giant (Beta)' },
  { id: 'doublet', label: 'Doublet Pool (Beta)' },
  {id:'spectro',label:'Spectrograms'}
];
export const TOOL_IDS = TABS.map((t) => t.id);

/** Image export, link copy, theme switch and the tabs. */
export default function NavBar({ tool, onTool, dark, onDark, onCopy, onSave, onCopyLink, onTouchLayout }) {
  return (
    <nav className={styles.bar}>
      <div className={styles.group}>
        <b>IMAGE:</b>
        <button type="button" className={styles.pill} onClick={onCopy}>CLIP</button>
        <button type="button" className={styles.pill} onClick={onSave}>SAVE</button>
      </div>

      <div className={styles.group}>
        <b>LINK:</b>
        <button type="button" className={styles.pill} onClick={onCopyLink} title="Copy a link to exactly this view">COPY</button>
      </div>

      <div className={styles.group}>
        <b>THEME:</b>
        <div className={styles.toggle} role="group" aria-label="Theme">
          <button type="button" className={`${styles.left} ${!dark ? styles.on : ''}`} aria-pressed={!dark}
                  onClick={() => onDark(false)}>LIGHT</button>
          <button type="button" className={`${styles.right} ${dark ? styles.on : ''}`} aria-pressed={dark}
                  onClick={() => onDark(true)}>DARK</button>
        </div>
      </div>

      {onTouchLayout && ( /* a tablet showing the desktop layout: go back to the touch one */
        <div className={styles.group}>
          <b>LAYOUT:</b>
          <button type="button" className={styles.pill} onClick={onTouchLayout} title="Bottom tabs and bigger controls, made for touch">TOUCH</button>
        </div>
      )}

      <div className={styles.tabs} role="tablist">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={tool === id}
                  className={`${styles.tab} ${tool === id ? styles.active : ''}`} onClick={() => onTool(id)}>
            {label}
          </button>
        ))}
      </div>
      
    </nav>
  );
}
