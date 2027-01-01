import { SEIS_DIRS, SEISMOS, colorOf, seisTracesFor, seisBandOf } from '../../helpers/config';
import styles from './SeismicTable.module.css';
import { useIsPhone } from '../../helpers/useIsPhone';
import MoreList from '../Phone/MoreList';
import ls from '../Phone/Lines.module.css';

/** The bearing picker for the "Horizontal, bearing" trace. */
export function BearingPicker({ seis }) {
  const preset = SEIS_DIRS.some((d) => d.az === seis.az) ? seis.az : 'custom';
  return (
    <>
      <select value={preset} aria-label="Bearing preset"
              onChange={(e) => e.target.value !== 'custom' && seis.setAz(Number(e.target.value))}>
        {SEIS_DIRS.map((d) => <option key={d.az} value={d.az}>{d.label}</option>)}
        <option value="custom">custom…</option>
      </select>
      <input type="number" min={0} max={359} value={seis.az} className={styles.degrees} aria-label="Bearing degrees"
             onChange={(e) => seis.setAz(((Number(e.target.value) % 360) + 360) % 360)} />°
    </>
  );
}

/** At a site that offers a choice (YBB), the band for the general traces. */
export function BandPicker({ seis, seismo }) {
  const bands = SEISMOS[seismo]?.bands;
  if (!bands) return null;
  return (
    <label className={styles.band}>
      Band{' '}
      <select value={seisBandOf(seismo, seis.bandId).id} aria-label="Band for the seismic traces"
              onChange={(e) => seis.setBandId(e.target.value)}>
        {bands.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
      </select>
    </label>
  );
}

export default function SeismicTable(props) {
  const phone = useIsPhone();
  return (
    <>
      <BandPicker seis={props.seis} seismo={props.seismo ?? 'YGH'} />
      {phone ? <SeismicLines {...props} /> : <SeismicTableWide {...props} />}
    </>
  );
}

/** Phone: one thin line per trace; the unticked ones fold away under "More". */
function SeismicLines({ seis, set, dark, valueOf, seismo = 'YGH' }) {
  const SEIS_TRACES = seisTracesFor(seismo, seis.bandId);
  const row = (t) => {
    const on = !!seis.shown[t.id];
    const trace = on ? set?.traces.find((x) => x.id === t.id) : null;
    const value = trace ? valueOf(trace) : null;
    return (
      <li key={t.id}>
        <div className={ls.row}>
          <input type="checkbox" checked={on} onChange={() => seis.toggle(t.id)} aria-label={`Show ${t.name}`} />
          <span className={ls.swatch} style={{ background: colorOf(t, dark) }} />
          <span className={ls.name}>{t.name} <span className={ls.meta}>{t.detail}</span></span>
          <span className={ls.value}>{value != null ? value.toFixed(0) : ''}</span>
          <span className={ls.starGap} />
        </div>
        {t.id === 'bearing' && <div className={ls.sub}><BearingPicker seis={seis} /></div>}
      </li>
    );
  };
  return <MoreList label="traces" shown={SEIS_TRACES.filter((t) => seis.shown[t.id]).map(row)}
                   hidden={SEIS_TRACES.filter((t) => !seis.shown[t.id]).map(row)} />;
}

/**
 * Which seismic traces to show, like FeedTable for infrasound.
 * `seis` = useSeismicSelection(...); `set` = seismicTraces(...) for the readouts;
 * `valueOf(trace)` gives each shown trace's number (live: RMS now, archive: peak in the window).
 */
function SeismicTableWide({ seis, set, dark, valueOf, valueHeader, valueTitle, seismo = 'YGH' }) {
  const SEIS_TRACES = seisTracesFor(seismo, seis.bandId);
  const preset = SEIS_DIRS.some((d) => d.az === seis.az) ? seis.az : 'custom';
  return (
    <table className={styles.table}>
      <thead>
        <tr className={styles.muted}>
          <th className={styles.first} />
          <th>Trace</th>
          <th className={styles.value} title={valueTitle}>{valueHeader}</th>
        </tr>
      </thead>
      <tbody>
        {SEIS_TRACES.map((t) => {
          const trace = set?.traces.find((x) => x.id === t.id);
          const value = trace ? valueOf(trace) : null;
          return (
            <tr key={t.id}>
              <td className={styles.first}>
                <input type="checkbox" checked={!!seis.shown[t.id]} onChange={() => seis.toggle(t.id)} aria-label={`Show ${t.name}`} />
              </td>
              <td>
                <span className={styles.swatch} style={{ background: colorOf(t, dark) }} />
                {t.name}{' '}
                <span className={styles.muted}>{t.detail}</span>
                {t.id === 'bearing' && (
                  <span className={styles.bearing}>
                    <select value={preset} aria-label="Bearing preset"
                            onChange={(e) => e.target.value !== 'custom' && seis.setAz(Number(e.target.value))}>
                      {SEIS_DIRS.map((d) => <option key={d.az} value={d.az}>{d.label}</option>)}
                      <option value="custom">custom…</option>
                    </select>
                    <input type="number" min={0} max={359} value={seis.az} className={styles.degrees} aria-label="Bearing degrees"
                           onChange={(e) => seis.setAz(((Number(e.target.value) % 360) + 360) % 360)} />°
                  </span>
                )}
              </td>
              <td className={styles.value}>{value != null && `${value.toFixed(0)}`}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
