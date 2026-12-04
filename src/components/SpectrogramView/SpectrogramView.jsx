import { useMemo, useState } from 'react';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import DateTime24 from '../DateTime24/DateTime24';
import SpectroPlot from './SpectroPlot';
import { STATIONS, presetsFor } from './helpers/stations';
import { SPANS, columnsDb } from './helpers/spectra';
import { useSpectra } from './helpers/useSpectra';
import { readParams, useUrlSync, pickAz } from '../../helpers/urlState';
import { clock, toMs } from '../../helpers/time';
import styles from './SpectrogramView.module.css';

const RANGES = [2, 4, 8];

/** Small compass showing the horizontal orientation (a line through the centre, dot at the bearing end). */
function Compass({ az }) {
  const r = (az * Math.PI) / 180, x = Math.sin(r) * 15, y = -Math.cos(r) * 15;
  return (
    <svg className={styles.compass} viewBox="-20 -22 40 42" aria-hidden="true">
      <circle r="16" className={styles.ring} />
      <text y="-17.5" className={styles.north}>N</text>
      <line x1={-x} y1={-y} x2={x} y2={y} className={styles.needle} />
      <circle cx={x} cy={y} r="2.6" className={styles.tip} />
    </svg>
  );
}

/**
 * Spectrograms from the geyser-basin seismometers: pick a station, vertical or horizontal motion
 * (any orientation for horizontal), a span and an end time. Colour is dB against the station's
 * own typical level at each pitch over the span shown.
 */
export default function SpectrogramView({ active, dark }) {
  const init = useMemo(() => readParams('spec'), []);
  const [sta, setSta] = useState(STATIONS.some((s) => s.id === init.sta) ? init.sta : 'YNM');
  const [comp, setComp] = useState(init.comp === 'H' ? 'H' : 'Z');
  const [az, setAz] = useState(pickAz(init.az, 0));
  const [azText, setAzText] = useState(String(pickAz(init.az, 0)));
  const [spanId, setSpanId] = useState(SPANS.some((s) => s.id === init.span) ? init.span : '7d');
  const [range, setRange] = useState(RANGES.includes(Number(init.db)) ? Number(init.db) : 4);
  const [endText, setEndText] = useState(init.end && Number.isFinite(toMs(init.end)) ? init.end : '');
  const [request, setRequest] = useState(null);   // nothing downloads until Load is pressed

  const endMs = endText ? toMs(endText) : null;
  useUrlSync('spec', { sta, comp, az: comp === 'H' ? az : null, span: spanId, db: range, end: endText || null },
    { active, defaults: { sta: 'YNM', comp: 'Z', az: 0, span: '7d', db: 4 } });

  const endOrNow = Number.isFinite(endMs) ? endMs : null;
  const data = useSpectra(request);
  const req = data.req;
  const load = () => setRequest({ sta, comp, spanId, endMs: endOrNow, at: Date.now() });
  const stale = req && (req.sta !== sta || req.comp !== comp || req.spanId !== spanId || req.endMs !== endOrNow);
  const db = useMemo(() => (data.cols.length && data.minutes.length ? columnsDb(data.minutes, data.cols, data.colMs, az) : data.cols.map(() => null)),
    [data.minutes, data.cols, data.colMs, az]);

  const station = STATIONS.find((s) => s.id === (req?.sta ?? sta));
  const presets = useMemo(() => presetsFor(sta), [sta]);
  const presetId = presets.find((p) => p.bearing === az)?.id ?? '';
  const span = SPANS.find((s) => s.id === (req?.spanId ?? spanId));
  const empty = !data.loading && data.cols.length > 0 && db.every((r) => r == null);
  const filled = db.filter(Boolean).length;
  const partial = !data.loading && !empty && data.cols.length > 0 && filled < 0.5 * data.cols.length;

  function setBearing(v) {
    const a = ((Math.round(v) % 360) + 360) % 360;
    setAz(a); setAzText(String(a));
  }

  const sidebar = (
    <>
      <Section title="Source">
        <select className={styles.wide} value={sta} onChange={(e) => setSta(e.target.value)} aria-label="Seismometer">
          {['Upper Geyser Basin', 'Norris'].map((area) => (
            <optgroup key={area} label={area}>
              {STATIONS.filter((s) => s.area === area).map((s) => <option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}
            </optgroup>
          ))}
        </select>
      </Section>

      <Section title="Motion">
        <div className={styles.seg} role="group" aria-label="Motion">
          <button type="button" className={comp === 'Z' ? styles.on : ''} aria-pressed={comp === 'Z'} onClick={() => setComp('Z')}>Vertical</button>
          <button type="button" className={comp === 'H' ? styles.on : ''} aria-pressed={comp === 'H'} onClick={() => setComp('H')}>Horizontal</button>
        </div>
        {comp === 'H' && (
          <div className={styles.orient}>
            <div className={styles.azRow}>
              <Compass az={az} />
              <label className={styles.azLabel}>Orientation
                <span className={styles.azInput}>
                  <input type="number" min="0" max="359" step="1" value={azText} aria-label="Orientation in degrees from north"
                         onChange={(e) => { setAzText(e.target.value); const v = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(v)) setBearing(v); }}
                         onBlur={() => setAzText(String(az))} />°
                </span>
              </label>
            </div>
            <select className={styles.wide} value={presetId} onChange={(e) => { const p = presets.find((x) => x.id === e.target.value); if (p) setBearing(p.bearing); }} aria-label="Orientation presets">
              <option value="" disabled>Presets…</option>
              {presets.map((p) => <option key={p.id} value={p.id}>{p.label} · {p.bearing}°</option>)}
            </select>
            <Note>Ground motion along the {az}°–{(az + 180) % 360}° line, made from the north and east channels. Changing it doesn’t download again.</Note>
          </div>
        )}
      </Section>

      <Section title="Span">
        <div className={styles.seg} role="group" aria-label="Span">
          {SPANS.map((s) => (
            <button key={s.id} type="button" className={spanId === s.id ? styles.on : ''} aria-pressed={spanId === s.id} onClick={() => setSpanId(s.id)}>{s.label}</button>
          ))}
        </div>
        <label className={styles.endLabel}>Ending (Yellowstone time)
          <DateTime24 value={endText} onChange={setEndText} label="End time" />
        </label>
        <div className={styles.row}>
          <button type="button" onClick={() => setEndText('')} disabled={!endText}>Now</button>
          {data.loading
            ? <button type="button" onClick={data.cancel}>Stop</button>
            : <button type="button" className={styles.load} onClick={load}>{req && !stale ? 'Reload' : 'Load'}</button>}
        </div>
        <Note>Nothing downloads until you press Load. The live feed pauses while it downloads.</Note>
      </Section>

      <Section title="Colour range">
        <div className={styles.seg} role="group" aria-label="Colour range">
          {RANGES.map((r) => (
            <button key={r} type="button" className={range === r ? styles.on : ''} aria-pressed={range === r} onClick={() => setRange(r)}>±{r} dB</button>
          ))}
        </div>
        <Note>Blue is quieter and red louder than this sensor’s typical level at that pitch over the span shown.</Note>
      </Section>
    </>
  );

  const title = `${station.id} · ${station.name}`;
  const what = (req?.comp ?? comp) === 'Z' ? 'seismometer, vertical (HHZ)' : `seismometer, horizontal ${az}°–${(az + 180) % 360}° (from HHN/HHE)`;
  return (
    <ViewLayout active={active} sidebar={sidebar}>
      <Section title={title} extra={<span className={styles.sub}>{what}</span>}>
        {data.cols.length > 0 && (
          <Note>
            {clock(data.start, 'ccc LLL d HH:mm')} – {clock(data.end, 'ccc LLL d HH:mm ZZZZ')} · {Math.round(span.colMs / 60000) >= 60 ? `${span.colMs / 3600000}-hour` : `${span.colMs / 60000}-minute`} columns
            {span.sampleMs < span.colMs ? ` (median of ${span.sampleMs / 60000} min from the middle of each)` : ' (median of every minute)'} · 0.5–15 Hz, log scale
            {data.loading && data.progress ? ` · downloading ${data.progress.done}/${data.progress.total}` : ''}
          </Note>
        )}
        {!req && <Note>Choose a station, motion and span, then press <b>Load</b>.</Note>}
        {stale && !data.loading && <Note error>Settings changed since this was loaded. Press Load to update.</Note>}
        {data.waitSec > 0 && <Note error>EarthScope is busy. Trying again in {data.waitSec} s…</Note>}
        {data.error && <Note error>{data.error}</Note>}
        {partial && <Note error>{req.sta} has data for only {Math.round((100 * filled) / data.cols.length)}% of this span, so “typical” is based on very little and the colours are less meaningful.</Note>}
        {empty && <Note error>EarthScope has no {req.sta} data for this span{req.comp === 'H' ? ' on the horizontal channels' : ''}.</Note>}
        {req && <SpectroPlot cols={data.cols} colMs={data.colMs} db={db} range={range} dark={dark} />}
      </Section>
    </ViewLayout>
  );
}

