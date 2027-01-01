import { useEffect, useMemo, useRef, useState } from 'react';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import FeedTable from '../FeedTable/FeedTable';
import Plot from '../Plot/Plot';
import UpdateStatus from './UpdateStatus';
import { useLiveData } from './useLiveData';
import { currentF, currentRms, infrasoundDataEnd } from './liveMetrics';
import { FEED_KEYS, DEFAULT_FEED } from '../../helpers/config';
import { aimFeeds } from '../../helpers/aim';
import { noiseInView } from '../../helpers/seismo/noise';
import { seismicTraces } from '../../helpers/seismicTraces';
import { readParams, useUrlSync, pick, pickList } from '../../helpers/urlState';
import { useSeismicSelection } from '../../helpers/useSeismicSelection';
import { useCustomAim } from '../../helpers/useCustomAim';
import SeismicTable from '../SeismicTable/SeismicTable';
import { pointerTime } from '../../helpers/plot/plotTime';
import { clock } from '../../helpers/time';
import styles from './LiveView.module.css';
import StatsBanner from '../StatsBanner/StatsBanner';
import { useIsPhone } from '../../helpers/useIsPhone';
import ls from '../Phone/Lines.module.css';
import StationPicker from '../StationPicker/StationPicker';
import { useStationSelection } from '../../helpers/useStationSelection';
import { feedsFor, seisTracesFor, linkFeeds, linkTraces } from '../../helpers/config';

const WINDOWS = [10, 30, 60];         // minutes shown
const REFRESHES = [10, 15, 30, 60];   // seconds between downloads

// settings from the link the page was opened with (live.feeds, .hl, .win, .rf, .seis, .az, .sm, .ex)
const fromUrl = readParams('live');
const urlFeeds = pickList(fromUrl.feeds, FEED_KEYS);

/** The live monitor: the latest 10–60 minutes, refreshed on a timer while this tab is shown. */
export default function LiveView({ active, dark, onOpenInArchive }) {
  const phone = useIsPhone();
  const [shown, setShown] = useState(() =>
    Object.fromEntries(FEED_KEYS.map((k) => [k, urlFeeds ? urlFeeds.includes(k) : k === DEFAULT_FEED])));
  const [highlight, setHighlight] = useState(() => (urlFeeds?.includes(fromUrl.hl) ? fromUrl.hl : null));
  const [minutes, setMinutes] = useState(() => pick(fromUrl.win, WINDOWS, 30));
  const [refreshSec, setRefreshSec] = useState(() => pick(fromUrl.rf, REFRESHES, 15));
  const seis = useSeismicSelection(fromUrl);
  const st = useStationSelection(fromUrl); // which array (YGH, YBB, YNB) and seismometer
  const aim = useCustomAim(fromUrl); // where the custom target points

  // switching station: make sure something of its own is plotted
  useEffect(() => {
    if (!feedsFor(st.sta).some((f) => shown[f.id])) setShown((s) => ({ ...s, [st.station.defaultFeed]: true }));
  }, [st.sta]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!seisTracesFor(st.seisSta).some((t) => seis.shown[t.id])) seis.toggle('z');
  }, [st.seisSta]); // eslint-disable-line react-hooks/exhaustive-deps

  const { view, error, lastUpdate, nextAt, loading } = useLiveData(minutes, refreshSec, active, st.sta, st.seisSta);
  useUrlSync('live', {
    feeds: linkFeeds(shown, st.sta),
    hl: highlight, win: minutes, rf: refreshSec, ...(shown.custom ? aim.urlValues : {}), ...seis.urlValues, seis: linkTraces(seis.shown, st.seisSta), ...st.urlValues,
  }, { active, defaults: { feeds: DEFAULT_FEED, win: 30, rf: 15, ...aim.urlDefaults, ...seis.urlDefaults, ...st.urlDefaults } });

  const series = useMemo(() => aimFeeds(view, shown, null, aim.aim), [view, shown, aim.aim]);
  const noise = useMemo(() => noiseInView(view), [view]);
  const set = useMemo(() => seismicTraces(view, { shown: seis.shown, az: seis.az, exIdx: seis.exIdx, bandId: seis.bandId }),
    [view, seis.shown, seis.az, seis.exIdx, seis.bandId]);

  function toggleFeed(id) {
    setShown((s) => ({ ...s, [id]: !s[id] }));
    if (highlight === id) setHighlight(null); // hiding the highlighted feed clears the highlight
  }

  const sidebar = (
    <>
      <Section title="Station">
        <StationPicker sel={st} />
      </Section>
      <Section title="Status">
        <UpdateStatus lastUpdate={lastUpdate} nextAt={nextAt} loading={loading} dataEnd={infrasoundDataEnd(view)} />
      </Section>
      <Section title="Timing">
        <div className={styles.timing}>
          <label>Time Span{' '}
            <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {WINDOWS.map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <label>Refresh Rate{' '}
            <select value={refreshSec} onChange={(e) => setRefreshSec(Number(e.target.value))}>
              {REFRESHES.map((s) => <option key={s} value={s}>{s} s</option>)}
            </select>
          </label>
        </div>
        {error && <Note error>{error}</Note>}
      </Section>
      <Section title="Infrasound Targets">
        <FeedTable station={st.sta} aim={aim} shown={shown} onToggle={toggleFeed} highlight={highlight} onHighlight={setHighlight}
                   series={series} dark={dark} radioName="live-highlight"
                   valueOf={currentF} valueHeader="now" valueTitle="current level, × noise" />
      </Section>
      <Section title="Seismic Traces">
        <SeismicTable seismo={st.seisSta} seis={seis} set={set} dark={dark}
                      valueOf={(t) => currentRms(t.y, set.fs)} valueHeader="RMS" valueTitle="last 10 s, nm/s" />
      </Section>
    </>
  );

  // hover shows the time; a click opens the archive at that moment
  const canvasRef = useRef(null);
  const [hover, setHover] = useState(null); // { x, t }
  const at = (e) => pointerTime(canvasRef.current, e, view.start, view.end);
  const canvasProps = {
    onPointerMove: (e) => { if (view) { const h = at(e); setHover(h.inside ? h : null); } },
    onPointerLeave: () => setHover(null),
    onClick: (e) => { if (view) { const h = at(e); if (h.inside) onOpenInArchive?.(h.t, st.sta, st.seisSta, { feeds: FEED_KEYS.filter((k) => shown[k]), hl: highlight, seis: Object.keys(seis.shown).filter((k) => seis.shown[k]), sb: seis.bandId, aim: aim.aim }); } },
    style: { cursor: view ? 'pointer' : 'default' },
  };

  const plot = (
    <Plot view={view} station={st.sta} aim={aim} seismo={st.seisSta} series={series} highlight={highlight} onHighlight={setHighlight} keyValue={currentF}
          feedShown={shown} onToggleFeed={toggleFeed} seis={set} seismic={seis} noise={noise} dark={dark}
          canvasRef={canvasRef} canvasProps={canvasProps}>
      {hover && (
        <div className={styles.hoverLine} style={{ left: hover.x }}>
          <span className={styles.hoverLabel}>{clock(hover.t)} · {phone ? 'tap' : 'click'} to open in the archive</span>
        </div>
      )}
    </Plot>
  );

  if (phone) {
    // phone: geysers, the shared time settings, the plots, then the lists
    return (
      <div className={styles.phoneView} hidden={!active} data-view={active ? 'active' : undefined}>
        <StationPicker sel={st} compact />
        {st.sta !== 'YNB' && <StatsBanner lines dark={dark} active={active} />}
        <div className={styles.timeBar} role="group" aria-label="Time">
          <span className={styles.muted}>Window</span>
          <div className={styles.seg} role="group" aria-label="Window">
            {WINDOWS.map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m} className={minutes === m ? styles.segOn : ''}
                      onClick={() => setMinutes(m)}>{m}m</button>
            ))}
          </div>
          <label className={styles.refresh}><span className={styles.muted}>Refresh</span>
            <select value={refreshSec} onChange={(e) => setRefreshSec(Number(e.target.value))}>
              {REFRESHES.map((r) => <option key={r} value={r}>{r} s</option>)}
            </select>
          </label>
        </div>
        {error && <div className={ls.card}><Note error>{error}</Note></div>}
        <div className={styles.phonePlot} data-plots>{plot}</div>
      </div>
    );
  }

  return (
    <ViewLayout active={active} sidebar={sidebar}>
      <Section title="Infrasound Viewer">
        {plot}
      </Section>
    </ViewLayout>
  );
}
