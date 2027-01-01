import { useEffect, useMemo, useRef, useState } from 'react';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import { useIsPhone } from '../../helpers/useIsPhone';
import StationPicker from '../StationPicker/StationPicker';
import { useStationSelection } from '../../helpers/useStationSelection';
import { feedsFor, seisTracesFor, linkFeeds, linkTraces } from '../../helpers/config';
import FeedTable from '../FeedTable/FeedTable';
import Plot from '../Plot/Plot';
import EruptionSearch from './EruptionSearch';
import RangePicker from './RangePicker';
import Overview from './Overview';
import PlotMarks from './PlotMarks';
import { BOOKMARKLET } from '../../helpers/gtEntry';
import { makeLevelsAt } from './helpers/levelsAt';
import { useMarkers, encodeMarkers } from './helpers/useMarkers';
import { sliceSeries, sliceSet, peakF, peakAbs } from './helpers/windowing';
import { usePlotNavigation } from './helpers/usePlotNavigation';
import { useRangeLoader } from '../../helpers/useRangeLoader';
import { useArchiveWindow } from '../../helpers/useArchiveWindow';
import {
  SPANS, AIMED, DEFAULT_START, DEFAULT_END, fromUrl, urlFeeds, urlRange, urlAt,
} from './helpers/helpers';
import { aimFeeds } from '../../helpers/aim';
import { noiseInView } from '../../helpers/seismo/noise';
import { seismicTraces } from '../../helpers/seismicTraces';
import { infrasoundGaps, seismicGaps, clipGaps } from '../../helpers/gaps';
import { clock, toText, shortTime } from '../../helpers/time';
import { useUrlSync, pick } from '../../helpers/urlState';
import { useFeedSelection } from '../../helpers/useFeedSelection';
import { useSeismicSelection } from '../../helpers/useSeismicSelection';
import { useCustomAim } from '../../helpers/useCustomAim';
import SeismicTable from '../SeismicTable/SeismicTable';
import { useElementSize } from '../../helpers/useElementSize';
import { JUMP_PAD_MIN, DEFAULT_FEED } from '../../helpers/config';
import SpectroStrips from '../SpectroStrips/SpectroStrips';
import { stripsHeight } from '../SpectroStrips/drawStrips';
import { useStripSpectra } from '../SpectroStrips/useStripSpectra';
import SeisSpectro, { useSeisSpectra } from '../SeisSpectro/SeisSpectro';
import { seisStripsHeight } from '../SeisSpectro/drawSeisSpectro';
import SpectrumPanel from '../SpectrumPanel/SpectrumPanel';
import { FINGERPRINTS } from '../../helpers/fingerprints';
import { timeToX } from '../../helpers/plot/plotTime';
import styles from './ArchiveView.module.css';

const SEIS_SPEC_MAX = [2, 3, 5, 8, 10, 15, 20, 30, 50, 100]; // the seismic spectrogram's colour scale tops (× quiet level)
const SPEC_MAX = [3, 5, 8, 10, 15, 20, 30, 50, 80, 100, 200]; // the spectrogram's colour scale tops (× background), the slider's stops

/** The archive viewer: load a past range (or find an eruption), then scroll through it. */
export default function ArchiveView({ active, dark, jumpTo, notify, onBackToLive }) {
  const phone = useIsPhone(); // phone: the search and range go above the plots
  // what the user has chosen
  const { shown, highlight, setHighlight, toggleFeed, showAndHighlight, showFeed, setSelection, shownIds } = useFeedSelection(urlFeeds, fromUrl.hl);
  const seis = useSeismicSelection(fromUrl);
  const aim = useCustomAim(fromUrl); // where the custom target points
  const st = useStationSelection(fromUrl); // which array (YGH, YBB, YNB) and seismometer
  const stationRef = useRef(null);
  const jumping = useRef(false); // a live-plot click is switching the station
  stationRef.current = { sta: st.sta, seisSta: st.seisSta };
  const [preset, setPreset] = useState(null); // fills the range boxes and loads
  // the infrasound viewer shows the levels, or a spectrogram strip per target with the spectrum panel
  const [viewMode, setViewMode] = useState(() => (fromUrl.vw === 'spec' ? 'spec' : 'levels'));
  const [specMax, setSpecMax] = useState(() => pick(fromUrl.sgx, SPEC_MAX, 50));
  const [seisMax, setSeisMax] = useState(() => pick(fromUrl.ssx, SEIS_SPEC_MAX, 10));
  const [specDw, setSpecDw] = useState(() => fromUrl.sdw !== '0'); // direction weighting, per pitch
  const [spMode, setSpMode] = useState('ptr'); // spectrum at the pointer, or between the picked points
  const [fpId, setFpId] = useState(() => (FINGERPRINTS.some((f) => f.id === fromUrl.fp) ? fromUrl.fp : ''));
  const [pins, setPins] = useState([]);
  const spec = viewMode === 'spec';

  // loaded data, and the visible window inside it
  const { view, loading, pending, error, load, clear, focus } = useRangeLoader(
    urlRange && Number.isFinite(urlAt) ? { start: urlAt } : null,
    (v, f) => win.placeAfterLoad(v, f), // `win` is defined just below; this only runs after a load
    stationRef,
  );
  const win = useArchiveWindow(view, pick(fromUrl.win, SPANS, 10));
  const { ws, we, span } = win;

  // the range from the link (or from earlier in this session) loads the first time this tab is opened,
  // unless a click on the live plot asked for another time first
  const rangeLoaded = useRef(false);
  const [ask, setAsk] = useState(null); // { go } while asking whether to replace the loaded data

  // a click on the live plot: show that moment with the live tab's station and sources. If it's already
  // loaded, just move there; otherwise (after asking, if data is loaded) clear the plots and download it.
  useEffect(() => {
    if (!jumpTo) return;
    rangeLoaded.current = true;
    const { t } = jumpTo, MIN = 60e3, pad = JUMP_PAD_MIN * MIN;
    if (jumpTo.feeds) setSelection(jumpTo.feeds, jumpTo.hl);
    if (jumpTo.seis) seis.setShownIds(jumpTo.seis);
    if (jumpTo.sb != null) seis.setBandId(jumpTo.sb);
    if (jumpTo.aim) aim.setAim(jumpTo.aim);
    const sameStation = !jumpTo.sta || (jumpTo.sta === st.sta && (jumpTo.ss ?? jumpTo.sta) === st.seisSta);
    if (sameStation && view && t >= view.start && t <= view.end) { setAsk(null); win.seek(t); return; }
    const go = () => {
      setAsk(null);
      if (!sameStation) { jumping.current = true; st.setSta(jumpTo.sta); if (jumpTo.ss) st.setSeisSta(jumpTo.ss); }
      clear();
      focus.current = { center: t };
      // up to the second before now (data within the last minute is often still arriving)
      setPreset({ startMs: Math.floor((t - pad) / MIN) * MIN, endMs: Math.min(Math.ceil((t + pad) / MIN) * MIN, Math.floor(Date.now() / 1000) * 1000) });
    };
    if (view && !noAskAgain()) setAsk({ go }); else go();
  }, [jumpTo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!active || rangeLoaded.current) return;
    rangeLoaded.current = true;
    if (urlRange && !view && !preset) setPreset(urlRange);
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  // the time on the clock while a download runs, for the loading note
  const [, setNowTick] = useState(0);
  useEffect(() => {
    if (!pending) return undefined;
    const id = setInterval(() => setNowTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [pending]);

  // switching station: plot something of its own, and take the old station's data off the plot;
  // nothing downloads until Load is pressed, so the dates can be changed first
  // (a click on the live plot that switched it loads its own range)
  const firstStation = useRef(true);
  useEffect(() => {
    if (!feedsFor(st.sta).some((f) => shown[f.id])) showFeed(st.station.defaultFeed);
    if (!seisTracesFor(st.seisSta).some((t) => seis.shown[t.id])) seis.toggle('z');
    if (firstStation.current) { firstStation.current = false; return; }
    if (jumping.current) { jumping.current = false; return; }
    if (view) clear();
  }, [st.sta, st.seisSta]); // eslint-disable-line react-hooks/exhaustive-deps

  // points on the plot
  const mk = useMarkers(fromUrl.mk, urlRange?.startMs);
  useEffect(() => { mk.clearPicks(); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  function findEruption({ feedId, eruptionMs, startMs, endMs, seis: traces }) {
    if (AIMED.includes(feedId)) showAndHighlight(feedId);
    if (traces) { seis.setShownIds(traces); if (seis.mode === 'overlay') seis.setMode('stacked'); } // found on the seismometer: show its traces
    focus.current = { eruption: eruptionMs };
    setPreset({ startMs, endMs });
  }

  // keep the address bar in step (the range from the link stays there until other data is loaded)
  const range = view ?? (urlRange && { start: urlRange.startMs, end: urlRange.endMs });
  // only the points inside the loaded range go in the link (others are off the plot)
  const inRange = range ? mk.markers.filter((m) => m.t >= range.start && m.t <= range.end) : mk.markers;
  useUrlSync('archive', {
    start: range ? toText(range.start) : null,
    end: range ? shortTime(range.end) : null,
    at: view ? (ws > view.start ? shortTime(ws) : null) : Number.isFinite(urlAt) ? shortTime(urlAt) : null,
    win: win.spanMin, feeds: linkFeeds(shown, st.sta), hl: highlight, ...(shown.custom ? aim.urlValues : {}), ...seis.urlValues, seis: linkTraces(seis.shown, st.seisSta), ...st.urlValues, vw: spec ? 'spec' : null, sgx: spec ? specMax : null, sdw: spec && !specDw ? 0 : null, ssx: seis.mode === 'spectro' ? seisMax : null, fp: spec && fpId ? fpId : null, mk: encodeMarkers(inRange),
  }, { active, defaults: { win: 10, sgx: 50, ssx: 10, feeds: DEFAULT_FEED, ...aim.urlDefaults, ...seis.urlDefaults, ...st.urlDefaults } });

  // worked out once for the whole range…
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cache = useMemo(() => new Map(), [view]); // a fresh beam cache for each load
  const fullSeries = useMemo(() => aimFeeds(view, shown, cache, aim.aim), [view, shown, cache, aim.aim]);
  const fullNoise = useMemo(() => noiseInView(view), [view]);
  const levelsAt = useMemo(() => makeLevelsAt(fullSeries, fullNoise), [fullSeries, fullNoise]);
  const fullSet = useMemo(() => seismicTraces(view, { shown: seis.shown, az: seis.az, exIdx: seis.exIdx, bandId: seis.bandId }),
    [view, seis.shown, seis.az, seis.exIdx, seis.bandId]);
  const fullGaps = useMemo(
    () => (view ? { infra: infrasoundGaps(view), seis: seismicGaps(view, fullSet) } : null),
    [view, fullSet],
  );
  // the overview strip shows the first ticked trace
  const overviewWave = useMemo(
    () => (fullSet?.traces[0] ? { y: fullSet.traces[0].y, half: fullSet.traces[0].half } : null), [fullSet],
  );

  // …then cut to the window
  const winView = useMemo(() => (view ? { ...view, start: ws, end: we } : null), [view, ws, we]);
  const series = useMemo(() => sliceSeries(fullSeries, ws, we), [fullSeries, ws, we]);
  const noise = useMemo(() => sliceSeries([{ pts: fullNoise }], ws, we)[0].pts, [fullNoise, ws, we]);
  const set = useMemo(() => (view ? sliceSet(fullSet, view.start, ws, we) : null), [view, fullSet, ws, we]);
  const seisSpec = useSeisSpectra(view, seis.mode === 'spectro'); // the seismic spectrogram, worked out over the loaded range
  const gaps = useMemo(
    () => (fullGaps ? { infra: clipGaps(fullGaps.infra, ws, we), seis: clipGaps(fullGaps.seis, ws, we) } : null),
    [fullGaps, ws, we],
  );

  const canvasRef = useRef(null);
  useElementSize(canvasRef); // re-render on resize so the marker overlays stay in place

  // a click on the plot puts a point there; a right-click shows the levels there (not saved)
  const [panel, setPanel] = useState(null); // { id } a point's panel | { t } a look | null
  const onClickAt = ({ t }) => { setPanel(null); mk.add(t); };
  const onContextAt = ({ t }) => setPanel({ t });

  const nav = usePlotNavigation({ canvasRef, view, ws, span, setStart: win.setStart, moveBy: win.moveBy, onClickAt, onContextAt });
  const { hover, canvasProps } = nav;

  // the spectrogram strips and the spectrum panel
  const stripFeeds = useMemo(() => series.map((s) => s.feed), [series]);
  const strips = useStripSpectra({ view, feeds: stripFeeds, ws, we, dw: specDw, on: spec });
  // the spectrum reads the time under the mouse (and stays where it was left); on touch screens, the
  // middle of the window, so swiping the plot moves the data under a fixed line
  const [lastHoverT, setLastHoverT] = useState(null);
  useEffect(() => { if (hover) setLastHoverT(hover.t); }, [hover]);
  const centreT = (ws + we) / 2;
  const pointerT = phone ? centreT : (hover?.t ?? (lastHoverT != null && lastHoverT >= ws && lastHoverT <= we ? lastHoverT : centreT));
  const pointer = spec && view && canvasRef.current && !(hover && !phone)
    ? { t: pointerT, x: timeToX(canvasRef.current, pointerT, ws, we), fixed: phone } : null;
  const spectrum = spec && view ? (
    <SpectrumPanel sp={strips.sp} tick={strips.tick} series={series} dw={specDw} dark={dark} mode={spMode} setMode={setSpMode}
                   pointerT={pointerT} fixed={phone} measure={mk.measure} fpId={fpId} setFpId={setFpId}
                   pins={pins} setPins={setPins} highlight={highlight} />
  ) : null;
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { mk.clearPicks(); setPanel(null); return; }
    nav.onKeyDown(e);
  };

  // the eruption search and the range: in the sidebar, or above the plots on a phone
  const finders = (
    <>
      <Section title="Station">
        <StationPicker sel={st} />
      </Section>
      <Section title="Find An Eruption">
        <EruptionSearch station={st.sta} onFind={findEruption} loading={loading} />
      </Section>
      <Section title="Get Data From">
        <RangePicker initialStart={urlRange?.startMs ?? DEFAULT_START} initialEnd={urlRange?.endMs ?? DEFAULT_END}
                     onLoad={load} loading={loading} preset={preset} />
        {error && <Note error>{error}</Note>}
        {view && <Note>Loaded {clock(view.start, 'MMM d HH:mm')} – {clock(view.end, 'HH:mm ZZZZ')}</Note>}
      </Section>
    </>
  );

  const sidebar = (
    <>
      {!phone && finders}
      {!phone && ( /* phones pick sources in the plot's keys */
        <>
      <Section title="Infrasound Targets">
        <FeedTable station={st.sta} aim={aim} shown={shown} onToggle={toggleFeed} highlight={highlight} onHighlight={setHighlight}
                   series={series} dark={dark} radioName="archive-highlight"
                   valueOf={peakF} valueHeader="peak" valueTitle="highest level in the visible window, × noise" />
      </Section>
      <Section title="Seismic Traces">
        <SeismicTable seismo={st.seisSta} seis={seis} set={set} dark={dark}
                      valueOf={peakAbs} valueHeader="peak" valueTitle="largest in the visible window, nm/s" />
        <Note>Click the plot to add a point · click two tags for the time between them · right-click a tag for its levels, name or remove · right-click the plot to see the levels there without saving.</Note>
        <Note>Drag the plot or swipe sideways to scroll · ← → keys (Shift for a whole window) · Esc clears the picked points.</Note>
      </Section>
        </>
      )}
      <Section title="GeyserTimes Entries">
        <Note>Right-click a point, choose the geyser and press <b>Enter…</b> to open the GeyserTimes form with the entry
          (pick the end point too for a duration). On the form, click this bookmark to fill it in, check it, then Submit:</Note>
        <p className={styles.bookmarkRow}>
          {/* React won't render a javascript: link, so the address is set after it mounts */}
          <a className={styles.bookmark} ref={(el) => el?.setAttribute('href', BOOKMARKLET)}
             onClick={(e) => { e.preventDefault(); notify?.('Drag this to your bookmarks bar, then click it on the GeyserTimes form.'); }}>
            Fill GT entry
          </a>
          <span className={styles.bookmarkHint}>← drag to your bookmarks bar (once)</span>
        </p>
      </Section>
    </>
  );

  const windowControls = (
    <>
      <span className={styles.range}>
        {view ? `From: ${clock(ws, 'HH:mm:ss ZZZZ')}  To: ${clock(we, 'HH:mm:ss ZZZZ')}` : pending ? 'Downloading…' : 'Pick a range and press Load'}
      </span>
      <label>Window{' '}
        <select value={win.spanMin} onChange={(e) => win.setSpan(Number(e.target.value))}>
          {SPANS.map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
        </select>
      </label>
    </>
  );

  const viewerControls = (
    <span className={styles.viewerControls}>
      <span className={styles.seg} role="group" aria-label="Infrasound view">
        <button type="button" className={!spec ? styles.segOn : ''} aria-pressed={!spec} onClick={() => setViewMode('levels')}>Levels</button>
        <button type="button" className={spec ? styles.segOn : ''} aria-pressed={spec} onClick={() => setViewMode('spec')}>Spectrogram</button>
      </span>
      {spec && (
        <>
          <label title="The top of the colour scale: louder than this is white">Scale 1–
            <input type="range" min={0} max={SPEC_MAX.length - 1} step={1} value={SPEC_MAX.indexOf(specMax)}
                   onChange={(e) => setSpecMax(SPEC_MAX[Number(e.target.value)])} className={styles.scaleSlider}
                   aria-label="Top of the spectrogram colour scale" aria-valuetext={`${specMax}×`} />
            <span className={styles.scaleValue}>{specMax}×</span>
          </label>
          <label title="Each pitch counts only as much as it arrives from the target's direction">
            <input type="checkbox" checked={specDw} onChange={(e) => setSpecDw(e.target.checked)} /> Direction weighting
          </label>
        </>
      )}
    </span>
  );

  return (
    <>
    {ask && (
      <ReplaceDialog onYes={(never) => { if (never) setNoAskAgain(); ask.go(); }}
                     onNo={() => { setAsk(null); onBackToLive?.(); }} />
    )}
    <ViewLayout active={active} sidebar={sidebar} top={phone ? finders : null} right={!phone ? spectrum : null} tabIndex={0} onKeyDown={onKeyDown}>
      <Section title="Data Overview" extra={windowControls}>
        {view && (
          <Overview view={view} series={fullSeries} wave={overviewWave} gaps={fullGaps} highlight={highlight}
                    ws={ws} we={we} dark={dark} onSeek={win.seek} />
        )}
      </Section>
      <Section title="Infrasound Viewer" extra={viewerControls}>
        {spec && <Note>A spectrogram per plotted target, 1–45 Hz: colour = × that pitch’s quiet level over the loaded range (white above {specMax}×), blue line = the target’s level. {phone ? 'Swipe to move the data under the centre line.' : 'The spectrum panel reads the pointer.'}</Note>}
        <Plot view={winView} station={st.sta} aim={aim} seismo={st.seisSta} series={series} highlight={highlight} onHighlight={setHighlight}
              feedShown={shown} onToggleFeed={toggleFeed} seis={set} seismic={seis} gaps={gaps} noise={noise} dark={dark}
              canvasRef={canvasRef} canvasProps={canvasProps}
              stripsH={stripsHeight(series.length, phone)}
              seisStripsH={seisStripsHeight(set?.traces.length ?? 0, phone)}
              seisStrips={<SeisSpectro spec={seisSpec} traces={set?.traces ?? []} az={seis.az} ws={ws} we={we} vmax={seisMax} phone={phone} dark={dark} />}
              seisExtra={(
                <label title="The top of the colour scale: shaking more than this many times the pitch's quiet level is white">
                  <span style={{ opacity: 0.75, fontSize: 12 }}>scale 1–{seisMax}× </span>
                  <input type="range" min={0} max={SEIS_SPEC_MAX.length - 1} step={1} value={SEIS_SPEC_MAX.indexOf(seisMax)}
                         onChange={(e) => setSeisMax(SEIS_SPEC_MAX[Number(e.target.value)])} className={styles.scaleSlider}
                         aria-label="Top of the seismic spectrogram colour scale" aria-valuetext={`${seisMax}×`} />
                </label>
              )}
              strips={spec && view ? (
                <SpectroStrips sp={strips.sp} tick={strips.tick} busy={strips.busy} progress={strips.progress} series={series} ws={ws} we={we} vmax={specMax}
                               dw={specDw} gaps={gaps?.infra ?? []} phone={phone} dark={dark} pointer={pointer} />
              ) : null}>
          {!view && !pending && <div className={styles.empty}>No data loaded yet</div>}
          {pending && <LoadingNote pending={pending} over={!!view} />}
          {view && <PlotMarks canvas={canvasRef.current} ws={ws} we={we} mk={mk} levelsAt={levelsAt} dark={dark} panel={panel} setPanel={setPanel} />}
          {hover && (
            <div className={styles.hoverLine} style={{ left: hover.x }}>
              <span className={styles.hoverLabel}>{clock(hover.t)}</span>
            </div>
          )}
        </Plot>
      </Section>
      {phone && spectrum}
    </ViewLayout>
    </>
  );
}
// "Don't ask me again" for replacing the loaded data, kept in this browser
const NO_ASK_KEY = 'ygh.replaceNoAsk';
function noAskAgain() { try { return localStorage.getItem(NO_ASK_KEY) === '1'; } catch { return false; } }
function setNoAskAgain() { try { localStorage.setItem(NO_ASK_KEY, '1'); } catch { /* private window */ } }

/** Asks before a click on the live plot replaces the archive's loaded data. */
function ReplaceDialog({ onYes, onNo }) {
  const [never, setNever] = useState(false);
  return (
    <div className={styles.dialogScrim} role="presentation" onClick={onNo}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="replace-title" onClick={(e) => e.stopPropagation()}
           onKeyDown={(e) => { if (e.key === 'Escape') onNo(); }}>
        <h3 id="replace-title" className={styles.dialogTitle}>Have you saved what you need from here?</h3>
        <p className={styles.dialogText}>That time isn’t in the archive’s loaded data, so it will be cleared and the new time downloaded.
          Copy the link or the image first if you want to come back to it.</p>
        <label className={styles.dialogCheck}><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} /> Don’t ask me again</label>
        <div className={styles.dialogButtons}>
          <button type="button" onClick={onNo}>Back to Live</button>
          <button type="button" className={styles.dialogGo} autoFocus onClick={() => onYes(never)}>Load the new time</button>
        </div>
      </div>
    </div>
  );
}

/** What's downloading and for how long, over the plot (on top of the old data, if there is some). */
function LoadingNote({ pending, over }) {
  const sec = Math.max(0, Math.round((Date.now() - pending.since) / 1000));
  const hours = (pending.endMs - pending.startMs) / 3600e3;
  return (
    <div className={`${styles.loading} ${over ? styles.loadingOver : ''}`} role="status" aria-live="polite">
      <div className={styles.loadingBox}>
        <span className={styles.spinner} aria-hidden="true" />
        <div>
          <b>Downloading {clock(pending.startMs, 'MMM d HH:mm')} – {clock(pending.endMs, 'HH:mm')} from EarthScope… {sec} s</b>
          <div className={styles.loadingSub}>
            {hours > 2 ? `${hours.toFixed(1)} hours of data can take a minute or more. ` : 'This usually takes 5–30 s. '}
            {over ? 'The plot shows the previous range until it arrives.' : 'The live tab pauses while it downloads.'}
          </div>
        </div>
      </div>
    </div>
  );
}
