import { useMemo, useRef, useState } from 'react';
import { DateTime } from 'luxon';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import LevelPlot from './LevelPlot';
import { fetchGrandWindow, grandBeam, WINDOW_BEFORE_S, WINDOW_AFTER_S } from './helpers/grandLevel';
import { normalise, measureDip, score, referenceStats, PAUSE_WINDOW_S } from './helpers/classify';
import { GRAND_REFERENCE } from './helpers/grandReference';
import styles from './GrandCheck.module.css';
import DateTime24 from '../DateTime24/DateTime24';
const ZONE = 'America/Denver';
const LAG = Array.from({ length: 2 * PAUSE_WINDOW_S + 1 }, (_, i) => i - PAUSE_WINDOW_S);
const FULL_X = Array.from({ length: WINDOW_BEFORE_S + WINDOW_AFTER_S }, (_, i) => i - WINDOW_BEFORE_S);
const TAG = { serious: 'Serious', warning: 'Caution', info: 'Note' };

function bandOf(rows) {
  rows = rows.filter((r) => Array.isArray(r.trace));
  const q = (a, p) => { const s = a.filter((v) => v != null).sort((x, y) => x - y); if (!s.length) return null; const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
  const col = LAG.map((_, i) => rows.map((r) => r.trace[i]));
  return { lo: col.map((c) => q(c, 0.25)), med: col.map((c) => q(c, 0.5)), hi: col.map((c) => q(c, 0.75)) };
}
// One entry per verified eruption in the reference file. A pause row means 2 bursts; otherwise use the rows' bursts field.
const VERIFIED = (() => {
  const byTime = new Map();
  for (const r of GRAND_REFERENCE) {
    const time = r.eruption.slice(0, 16);
    const v = byTime.get(time) ?? { time, bursts: null, refDips: [] };
    if (r.kind === 'pause') v.bursts = 2;
    else if (v.bursts == null && (r.bursts === 1 || r.bursts === 2)) v.bursts = r.bursts;
    if (r.kind === 'pause' || r.kind === 'slowdown') v.refDips.push(r);
    byTime.set(time, v);
  }
  return [...byTime.values()]
    .map((v) => ({ ...v, t: DateTime.fromFormat(v.time, 'yyyy-MM-dd HH:mm', { zone: ZONE }) }))
    .filter((v) => v.t.isValid)
    .sort((a, b) => b.t.toMillis() - a.t.toMillis());
})();
const MATCH_MS = 10 * 60 * 1000;   // a loaded time within ±10 min of a verified start counts as that eruption
const mmss = (s) => `${s < 0 ? '−' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.round(Math.abs(s) % 60)).padStart(2, '0')}`;

/** Grand pause check: load an eruption, click the middle of a suspected pause, get a pause-vs-slowdown call. */
export default function GrandCheck({ active, dark, notify }) {
  const [timeText, setTimeText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [run, setRun] = useState(null);     // { loggedMs, norm }
  const [pickS, setPickS] = useState(null); // seconds from logged time
  const abort = useRef(null);

  const ref = useMemo(() => ({ stats: referenceStats(GRAND_REFERENCE),
    pause: bandOf(GRAND_REFERENCE.filter((r) => r.kind === 'pause')),
    slow: bandOf(GRAND_REFERENCE.filter((r) => r.kind === 'slowdown')) }), []);

  function load(e) {
    e?.preventDefault();
    const t = DateTime.fromISO(timeText, { zone: ZONE });
    if (!t.isValid) { setError('Enter the eruption time.'); return; }
    loadAt(t);
  }

  function openVerified(v) {
    setTimeText(v.t.toFormat("yyyy-MM-dd'T'HH:mm"));
    loadAt(v.t);
  }

  async function loadAt(t) {
    if (t.toMillis() + WINDOW_AFTER_S * 1000 > Date.now()) { setError('That window is not over yet. The check needs 35 minutes of data after the entered time.'); return; }
    abort.current?.abort(); abort.current = new AbortController();
    setLoading(true); setError(null); setRun(null); setPickS(null);
    try {
      const win = await fetchGrandWindow(t.toMillis(), abort.current.signal);
      const gaps = Object.values(win.gapFrac);
      const norm = normalise(grandBeam(win), WINDOW_BEFORE_S);
      setRun({ loggedMs: t.toMillis(), norm, gapMax: Math.max(...gaps) });
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || String(err));
    } finally { setLoading(false); }
  }

  // the verified eruption this window belongs to, and the reference dips taken from it
  const verified = useMemo(() => {
    if (!run) return null;
    const v = VERIFIED.find((x) => Math.abs(x.t.toMillis() - run.loggedMs) <= MATCH_MS);
    return v ?? null;
  }, [run]);

  const result = useMemo(() => {
    if (!run || pickS == null) return null;
    const dip = measureDip(run.norm, Math.round(pickS) + WINDOW_BEFORE_S);
    const s = score(dip, run.norm, GRAND_REFERENCE);
    if (run.gapMax > 0.02) s.caveats.unshift({ level: 'warning', text: `${Math.round(run.gapMax * 100)}% of one sensor's data is missing in this window, so the beam is weaker in places.` });
    if (verified) {
      const centreMs = run.loggedMs + (dip.centreIdx - WINDOW_BEFORE_S) * 1000;
      const same = verified.refDips.find((r) => Math.abs(Date.parse(r.centreUtc) - centreMs) <= 20000);
      if (same) s.caveats.unshift({ level: 'info', text: `This dip is itself in the reference set (as a ${same.kind}), so this result isn't an independent test.` });
      if (verified.bursts === 1 && s.call === 'pause')
        s.caveats.unshift({ level: 'warning', text: 'This eruption was verified as 1-burst, but this dip scored as a pause. Worth a second look at the webcam or the score.' });
      if (verified.bursts === 2 && s.call === 'slowdown' && dip.minutesAfterOnset < 7)
        s.caveats.unshift({ level: 'info', text: 'This eruption was verified as 2-burst. Its pause is usually 7.5–11 min after onset, later than this dip.' });
    }
    return { dip, ...s };
  }, [run, pickS, verified]);

  const clock = (s) => DateTime.fromMillis(run.loggedMs + s * 1000, { zone: ZONE }).toFormat('HH:mm:ss');
  const fullLines = useMemo(() => run ? [{ y: run.norm.L, color: 'trace', width: 1.3 }] : [], [run]);
  const fullSpans = useMemo(() => {
    if (!run) return [];
    const sp = [];
    if (result) sp.push({ from: result.dip.startIdx - WINDOW_BEFORE_S, to: result.dip.endIdx - WINDOW_BEFORE_S });
    return sp;
  }, [run, result]);
  const fullMarks = useMemo(() => {
    if (!run) return [];
    const m = [{ x: run.norm.onset - WINDOW_BEFORE_S, label: 'onset' }];
    if (result) m.push({ x: result.dip.centreIdx - WINDOW_BEFORE_S, label: 'dip middle' });
    return m;
  }, [run, result]);
  const zoomLines = useMemo(() => result ? [
    { y: ref.pause.med, color: 'pause', width: 2 }, { y: ref.slow.med, color: 'slow', width: 2 },
    { y: result.dip.trace, color: 'trace', width: 2.2 }] : [], [result, ref]);
  const zoomBands = useMemo(() => [{ ...ref.pause, color: 'pause' }, { ...ref.slow, color: 'slow' }], [ref]);

  function copyRow(kind) {
    const d = result.dip, t = DateTime.fromMillis(run.loggedMs, { zone: ZONE });
    const row = `  { kind: '${kind}', eruption: '${t.toFormat('yyyy-MM-dd HH:mm ZZZZ')}', bursts: ${kind === 'pause' ? 2 : 'null /* set 1 or 2 */'}, ` +
      `centreUtc: '${new Date(run.loggedMs + (d.centreIdx - WINDOW_BEFORE_S) * 1000).toISOString().slice(0, 19)}Z', min: ${d.min.toFixed(2)}, width: ${d.width}, ` +
      `peakAfter: ${d.peakAfter.toFixed(2)}, fromGrandAtBottom: ${d.fromGrandAtBottom}, minutesAfterOnset: ${d.minutesAfterOnset.toFixed(1)},\n    trace: [${d.trace.join(',')}] },`;
    const done = () => notify?.(`${kind === 'pause' ? 'Pause' : 'Slowdown'} row copied. Send to Ryan Maurer`);
    const fail = () => notify?.('Couldn’t copy to clipboard');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(row).then(done, fail); else fail();
  }

  const st = ref.stats;
  const sidebar = (
    <>
      <Section title="Eruption">
        <form className={styles.form} onSubmit={load}>
          <label>Grand start time (Yellowstone time)
             <DateTime24 value={timeText} onChange={setTimeText} label="Grand start time" />
          </label>
          <div className={styles.row}><button type="submit" disabled={loading || !timeText}>{loading ? 'Loading…' : 'Load'}</button></div>
        </form>
        {error && <Note error>{error}</Note>}
        {run && <Note>Loaded {clock(-WINDOW_BEFORE_S)} – {clock(WINDOW_AFTER_S)}. Grand is {run.norm.snr.toFixed(1)}× background; {Math.round(run.norm.from275 * 100)}% of the eruption sound came from 275°.</Note>}
      </Section>
      <Section title="Reference set">
        <table className={styles.metrics}><tbody>
          <tr><th></th><th>n</th><th>lowest level</th><th>width</th></tr>
          <tr><td>Pauses</td><td>{st.pause.n}</td><td>{st.pause.range.min.map((v) => v.toFixed(2)).join('–')}</td><td>{st.pause.range.width.join('–')} s</td></tr>
          <tr><td>Slowdowns</td><td>{st.slowdown.n}</td><td>{st.slowdown.range.min.map((v) => v.toFixed(2)).join('–')}</td><td>{st.slowdown.range.width.join('–')} s</td></tr>
        </tbody></table>
        <Note>Add verified dips to <code>helpers/grandReference.js</code> with the copy buttons below a result.</Note>
      </Section>
      <Section title={`Verified eruptions (${VERIFIED.length})`}>
        <ul className={styles.verifiedList}>
          {VERIFIED.map((v) => {
            const current = run && Math.abs(v.t.toMillis() - run.loggedMs) <= MATCH_MS;
            return (
              <li key={v.time}>
                <button type="button" className={current ? `${styles.verifiedItem} ${styles.current}` : styles.verifiedItem}
                        disabled={loading} onClick={() => openVerified(v)} title="Load this eruption">
                  <span>{v.t.toFormat('ccc LLL d')}</span>
                  <span className={styles.vTime}>{v.t.toFormat('HH:mm ZZZZ')}</span>
                  <span className={v.bursts === 2 ? styles.two : styles.one}>{v.bursts ? `${v.bursts}-burst` : '—'}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <Note>Verified in the field or on the webcam.</Note>
      </Section>
    </>
  );

  return (
    <ViewLayout active={active} sidebar={sidebar}>
      <Section title="Grand level from 275°">
        {!run ? <div className={styles.empty}>{loading ? 'Downloading from EarthScope…' : 'Enter a Grand start time and press Load.'}</div> : (
          <>
            {verified && (
              <Note>
                <b>Verified {verified.bursts ? `${verified.bursts}-burst` : ''} eruption</b> (logged {verified.t.toFormat('HH:mm ZZZZ')}).{' '}
                {verified.bursts === 2 ? 'Expect the pause about 7.5–11 min after onset.' : verified.bursts === 1 ? 'There should be no pause, so any dip you check here should be a slowdown or the end.' : 'Its burst count is not recorded.'}{' '}
                {verified.refDips.length > 0 && `${verified.refDips.length} of its dips ${verified.refDips.length === 1 ? 'is' : 'are'} in the reference set (${verified.refDips.map((r) => r.kind).join(', ')}), so results here aren't independent tests.`}
              </Note>
            )}
            <Note>{pickS == null ? 'Click the middle of the suspected pause.' : 'Click again to pick a different dip.'} 0 = background, 1 = Grand’s normal eruption level.</Note>
            <LevelPlot x={FULL_X} lines={fullLines} spans={fullSpans} marks={fullMarks} xmin={-WINDOW_BEFORE_S} xmax={WINDOW_AFTER_S}
                       xStep={300} xTick={clock} xLabel="Yellowstone time" dark={dark} onPick={setPickS} height={260} />
          </>
        )}
      </Section>
      {result && (
        <Section title="Result">
          <div className={styles.verdict}>
            <span className={styles.call}>{result.call === 'pause' ? 'Pause (2-burst)' : 'Slowdown'}</span>
            <span className={styles.conf}>{Math.round(result.confidence * 100)}%</span>
            <span className={styles.small}>dip middle {clock(result.dip.centreIdx - WINDOW_BEFORE_S)}, {result.dip.minutesAfterOnset.toFixed(1)} min after onset</span>
          </div>
          <div className={styles.meter} title={`P(pause) = ${Math.round(result.pPause * 100)}%`}>
            <span className={styles.meterPause} style={{ width: `${result.pPause * 100}%` }} />
            <span className={styles.meterSlow} style={{ width: `${(1 - result.pPause) * 100}%` }} />
          </div>
          <div className={styles.meterLabels}><span>pause {Math.round(result.pPause * 100)}%</span><span>slowdown {Math.round((1 - result.pPause) * 100)}%</span></div>
          <table className={styles.metrics}><tbody>
            <tr><th>Lowest level</th><td>{result.dip.min.toFixed(2)}</td><th>Width at half depth</th><td>{result.dip.width} s</td></tr>
            <tr><th>Peak in the 90 s after</th><td>{result.dip.peakAfter.toFixed(2)}</td><th>From Grand at the bottom</th><td>{Math.round(result.dip.fromGrandAtBottom * 100)}%</td></tr>
          </tbody></table>
          <ul className={styles.caveats}>
            {result.caveats.map((c, i) => <li key={i} className={styles[c.level]}><span className={styles.tag}>{TAG[c.level]}</span><span>{c.text}</span></li>)}
          </ul>
          <LevelPlot x={LAG} lines={zoomLines} bands={zoomBands} xmin={-PAUSE_WINDOW_S} xmax={PAUSE_WINDOW_S} xStep={30}
                     xTick={mmss} xLabel="time from dip middle (min:s)" dark={dark} height={260} />
          <div className={styles.legend}>
            <span><i style={{ background: dark ? '#f0efec' : '#0b0b0b' }} />this eruption</span>
            <span><i style={{ background: dark ? '#3987e5' : '#2a78d6' }} />reference pauses (median, shaded 25–75%)</span>
            <span><i style={{ background: dark ? '#d95926' : '#eb6834' }} />reference slowdowns</span>
          </div>
          <div className={styles.row} style={{ marginTop: 10 }}>
            <span className={styles.small}>Verified on the webcam? Copy this dip as a reference row:</span>
            <button type="button" onClick={() => copyRow('pause')}>Pause</button>
            <button type="button" onClick={() => copyRow('slowdown')}>Slowdown</button>
          </div>
        </Section>
      )}
    </ViewLayout>
  );
}