import { useState } from 'react';
import Icon from './icons';
import { APP_VERSION } from '../../helpers/config';
import styles from './Phone.module.css';

// Grand, Oblong & Giant and Doublet share the "Geysers" button
export const GEYSER_TOOLS = [
  { id: 'grand', label: 'Grand Checker (Beta)' },
  { id: 'oblong', label: 'Oblong & Giant (Beta)' },
  { id: 'doublet', label: 'Doublet Pool (Beta)' },
];
const TABS = [
  { id: 'live', label: 'Live', icon: 'live' },
  { id: 'archive', label: 'Archive', icon: 'archive' },
  { id: 'spectro', label: 'Spectra', icon: 'spectro' },
  { id: 'geysers', label: 'Geysers', icon: 'geysers' },
  { id: 'more', label: 'More', icon: 'more' },
];

/** The phone layout's bottom tabs. "Geysers" and "More" open a short list above the bar. */
export default function TabBar({ tool, onTool, onUpdates, onDesktop }) {
  const [sheet, setSheet] = useState(null); // 'geysers' | 'more' | null
  const isGeyser = GEYSER_TOOLS.some((g) => g.id === tool);
  const pick = (id) => { setSheet(null); onTool(id); };
  return (
    <>
      {sheet && <div className={styles.scrim} onClick={() => setSheet(null)} aria-hidden="true" />}
      {sheet === 'geysers' && (
        <div className={styles.sheet} role="menu" aria-label="Geyser tools">
          {GEYSER_TOOLS.map((g) => (
            <button key={g.id} type="button" role="menuitem" aria-current={tool === g.id ? 'page' : undefined}
                    className={tool === g.id ? styles.sheetOn : ''} onClick={() => pick(g.id)}>{g.label}</button>
          ))}
        </div>
      )}
      {sheet === 'more' && (
        <div className={styles.sheet} role="menu" aria-label="More">
          <button type="button" role="menuitem" onClick={() => { setSheet(null); onUpdates(); }}>What’s new · {APP_VERSION}</button>
          {onDesktop && <button type="button" role="menuitem" onClick={() => { setSheet(null); onDesktop(); }}>Desktop layout</button>}
          <a role="menuitem" href="https://geysertimes.org" target="_blank" rel="noreferrer" onClick={() => setSheet(null)}>GeyserTimes.org</a>
        </div>
      )}
      <nav className={styles.tabBar} aria-label="Tools">
        {TABS.map((t) => {
          const on = t.id === tool || (t.id === 'geysers' && isGeyser) || sheet === t.id;
          const click = t.id === 'geysers' || t.id === 'more' ? () => setSheet((s) => (s === t.id ? null : t.id)) : () => pick(t.id);
          return (
            <button key={t.id} type="button" className={`${styles.tabBtn} ${on ? styles.tabOn : ''}`}
                    aria-current={t.id === tool ? 'page' : undefined} onClick={click}>
              <Icon name={t.icon} /><span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
