import { EX, SEIS_MODES } from '../../helpers/config';
import styles from './SeismicControls.module.css';

/**
 * The strip across the top of the seismic panel: title, overlay/stacked and exaggeration.
 * (Which traces to show is in the sidebar's SeismicTable.) `barRef` lets the plot measure the strip.
 * `spectro` offers the Spectrogram layout (the archive); `spectroExtra` replaces the exaggeration slider in it.
 */
export default function SeismicControls({ barRef, mode, setMode, exIdx, setExIdx, style, lead, spectro = false, spectroExtra = null }) {
  return (
    <div ref={barRef} className={styles.bar} style={style}>
      {lead /* phones: the infrasound key, first in the strip */}
      <b className={styles.title}>Seismic Viewer</b>
      <div className={styles.toggle} role="group" aria-label="Seismic layout">
        {Object.entries(SEIS_MODES).filter(([id]) => spectro || id !== 'spectro').map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id}
                  className={mode === id ? styles.on : ''} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      {spectro && mode === 'spectro' ? spectroExtra : <label>
        <span className={styles.muted}>exaggeration ×{EX[exIdx]} </span>
        <input type="range" min={0} max={EX.length - 1} step={1} value={exIdx} className={styles.slider}
               onChange={(e) => setExIdx(Number(e.target.value))} aria-label="Seismic exaggeration" />
      </label>}
    </div>
  );
}
