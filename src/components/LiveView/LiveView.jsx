import { useMemo, useRef, useState } from 'react';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import FeedTable from '../FeedTable/FeedTable';
import Plot from '../Plot/Plot';
import UpdateStatus from './UpdateStatus';
import { useLiveData } from './useLiveData';
import { currentF, currentRms, infrasoundDataEnd } from './liveMetrics';
import { FEEDS, DEFAULT_FEED } from '../../helpers/config';
import { aimFeeds } from '../../helpers/aim';
import { noiseInView } from '../../helpers/seismo/noise';
import { seismicTraces } from '../../helpers/seismicTraces';
import { readParams, useUrlSync, pick, pickList } from '../../helpers/urlState';
import { useSeismicSelection } from '../../helpers/useSeismicSelection';
import SeismicTable from '../SeismicTable/SeismicTable';
import { pointerTime } from '../../helpers/plot/plotTime';
import { clock } from '../../helpers/time';
import styles from './LiveView.module.css';

const WINDOWS = [10, 30, 60];         // minutes shown
const REFRESHES = [10, 15, 30, 60];   // seconds between downloads
const AIMED = FEEDS.filter((f) => f.bearing != null).map((f) => f.id);

// settings from the link the page was opened with (live.feeds, .hl, .win, .rf, .seis, .az, .sm, .ex)
const fromUrl = readParams('live');
const urlFeeds = pickList(fromUrl.feeds, AIMED);

/** The live monitor: the latest 10–60 minutes, refreshed on a timer while this tab is shown. */
export default function LiveView({ active, dark, onOpenInArchive }) {
  const [shown, setShown] = useState(() =>
    Object.fromEntries(FEEDS.map((f) => [f.id, urlFeeds ? urlFeeds.includes(f.id) : f.id === DEFAULT_FEED])));
  const [highlight, setHighlight] = useState(() => (urlFeeds?.includes(fromUrl.hl) ? fromUrl.hl : null));
  const [minutes, setMinutes] = useState(() => pick(fromUrl.win, WINDOWS, 30));
  const [refreshSec, setRefreshSec] = useState(() => pick(fromUrl.rf, REFRESHES, 15));
  const seis = useSeismicSelection(fromUrl);

  useUrlSync('live', {
    feeds: FEEDS.filter((f) => shown[f.id]).map((f) => f.id).join(','),
    hl: highlight, win: minutes, rf: refreshSec, ...seis.urlValues,
  }, { active, defaults: { feeds: DEFAULT_FEED, win: 30, rf: 15, ...seis.urlDefaults } });

  const { view, error, lastUpdate, nextAt, loading } = useLiveData(minutes, refreshSec, active);
  const series = useMemo(() => aimFeeds(view, shown), [view, shown]);
  const noise = useMemo(() => noiseInView(view), [view]);
  const set = useMemo(() => seismicTraces(view, { shown: seis.shown, az: seis.az, exIdx: seis.exIdx }),
    [view, seis.shown, seis.az, seis.exIdx]);

  function toggleFeed(id) {
    setShown((s) => ({ ...s, [id]: !s[id] }));
    if (highlight === id) setHighlight(null); // hiding the highlighted feed clears the highlight
  }

  const sidebar = (
    <>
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
        <FeedTable shown={shown} onToggle={toggleFeed} highlight={highlight} onHighlight={setHighlight}
                   series={series} dark={dark} radioName="live-highlight"
                   valueOf={currentF} valueHeader="now" valueTitle="current level, × noise" />
      </Section>
      <Section title="Seismic Traces">
        <SeismicTable seis={seis} set={set} dark={dark}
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
    onClick: (e) => { if (view) { const h = at(e); if (h.inside) onOpenInArchive?.(h.t); } },
    style: { cursor: view ? 'pointer' : 'default' },
  };

  return (
    <ViewLayout active={active} sidebar={sidebar}>
      <Section title="Infrasound Viewer">
        <Plot view={view} series={series} highlight={highlight} seis={set} seismic={seis} noise={noise} dark={dark}
              canvasRef={canvasRef} canvasProps={canvasProps}>
          {hover && (
            <div className={styles.hoverLine} style={{ left: hover.x }}>
              <span className={styles.hoverLabel}>{clock(hover.t)} · click to open in the archive</span>
            </div>
          )}
        </Plot>
      </Section>
    </ViewLayout>
  );
}
