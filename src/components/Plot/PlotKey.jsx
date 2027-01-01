import { useRef } from 'react';
import { colorOf, minKey, feedBand, feedsFor, seisTracesFor } from '../../helpers/config';
import { BearingPicker } from '../SeismicTable/SeismicTable';
import AimPicker from '../FeedTable/AimPicker';
import styles from './Plot.module.css';

const HOLD_MS = 550; // a press this long is a long-press

/**
 * Tap and long-press on one key item, without the tap firing after a long-press.
 * Long-press also works from the keyboard: Delete or Backspace on a focused item.
 */
function usePress(onTap, onHold) {
  const timer = useRef(null), held = useRef(false), start = useRef(null);
  const clear = () => { clearTimeout(timer.current); timer.current = null; };
  return {
    onPointerDown: (e) => {
      held.current = false; start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = setTimeout(() => { held.current = true; timer.current = null; navigator.vibrate?.(15); onHold(); }, HOLD_MS);
    },
    onPointerMove: (e) => {
      if (timer.current && start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e) => e.preventDefault(), // no copy menu on a long-press
    onClick: () => { if (held.current) { held.current = false; return; } onTap(); },
    onKeyDown: (e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onHold(); } },
  };
}

/** One key item: `state` 'off' (not plotted), 'on' (plotted) or 'hl' (plotted and highlighted). */
function KeyItem({ it, onTap, onHold }) {
  const press = usePress(onTap, onHold);
  const tint = `color-mix(in srgb, ${it.color} 45%, var(--fg))`;
  return (
    <span className={styles.keyCell}>
      <button type="button" {...press} aria-label={it.aria}
              className={`${styles.keyItem} ${styles[it.state]}`}>
        <span className={styles.keySwatch} style={it.state === 'off' ? { borderColor: it.color } : { background: it.color, borderColor: it.color }} />
        <span style={it.state === 'off' ? undefined : { color: tint }}>{it.name}</span>
        {it.value != null && <span className={styles.keyValue}>{it.value}</span>}
      </button>
      {it.extra}
    </span>
  );
}

function KeyLine({ label, items, onTap, onHold, hint }) {
  return (
    <div className={styles.key} role="group" aria-label={label}>
      {items.map((it) => <KeyItem key={it.id} it={it} onTap={() => onTap(it)} onHold={() => onHold(it)} />)}
      <span className={styles.keyHint}>{hint}</span>
    </div>
  );
}

/**
 * Phones: every infrasound source in a key line. Tap one that's off to plot it, tap a plotted one to highlight it
 * (again to clear), long-press to take it off the plot. Geyser Hill's "5 Hz min" sits beside it while plotted.
 * `shown`/`onToggle` = the feed selection (shown[id], toggle(id)); `valueOf(pts)` adds each plotted one's number.
 */
export function FeedKey({ series, shown, onToggle, highlight, onHighlight, dark, valueOf, station = 'YGH', aim }) {
  const feeds = feedsFor(station, aim?.aim).filter((f) => f.name !== 'Oblong');
  const items = feeds.map((f) => {
    const on = !!shown[f.id];
    const pts = on ? series.find((s) => s.feed.id === f.id)?.pts : null;
    const v = valueOf && pts ? valueOf(pts) : null;
    const state = !on ? 'off' : highlight === f.id ? 'hl' : 'on';
    const band = feedBand(f, shown);
    return {
      id: f.id, name: f.name, color: colorOf(f, dark), state, value: v != null ? `${v.toFixed(1)}×` : null,
      aria: `${f.name}, ${f.bearing}° ${band[0]}–${band[1]} Hz: ${state === 'off' ? 'not plotted, tap to plot' : state === 'hl' ? 'highlighted, tap to clear, hold to remove' : 'plotted, tap to highlight, hold to remove'}`,
      extra: on && f.custom ? <span className={styles.keyOpt}><AimPicker aim={aim} station={station} compact /></span> : on && f.minHz ? (
        <label className={styles.keyOpt}>
          <input type="checkbox" checked={!!shown[minKey(f)]} onChange={() => onToggle(minKey(f))} />{f.minHz} Hz min
        </label>
      ) : null,
    };
  });
  return (
    <KeyLine label="Infrasound sources" items={items} hint="tap: plot · tap again: highlight · hold: remove"
             onTap={(it) => (it.state === 'off' ? onToggle(it.id) : onHighlight(it.state === 'hl' ? null : it.id))}
             onHold={(it) => { if (it.state !== 'off') onToggle(it.id); }} />
  );
}

/**
 * Phones: every seismic trace in a key line. Tap to plot, long-press to take off the plot
 * (seismic traces have no highlight). The bearing trace's picker sits beside it while plotted.
 */
export function SeisKey({ seismic, set, dark, seismo = 'YGH' }) {
  const items = seisTracesFor(seismo, seismic.bandId).map((t) => {
    const on = !!seismic.shown[t.id];
    const trace = on ? set?.traces.find((x) => x.id === t.id) : null;
    return {
      id: t.id, name: t.short ?? (t.id === 'bearing' ? 'Bearing' : t.name), color: colorOf(t, dark), state: on ? 'on' : 'off',
      value: trace && !t.short ? trace.label : null,
      aria: `${t.name}, ${t.detail}: ${on ? 'plotted, hold to remove' : 'not plotted, tap to plot'}`,
      extra: on && t.id === 'bearing' ? <span className={styles.keyOpt}><BearingPicker seis={seismic} /></span> : null,
    };
  });
  return (
    <KeyLine label="Seismic traces" items={items} hint="tap: plot · hold: remove"
             onTap={(it) => { if (it.state === 'off') seismic.toggle(it.id); }}
             onHold={(it) => { if (it.state !== 'off') seismic.toggle(it.id); }} />
  );
}
