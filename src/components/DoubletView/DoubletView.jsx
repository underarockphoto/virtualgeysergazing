import { useEffect, useMemo, useState } from 'react';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import DateTime24 from '../DateTime24/DateTime24';
import DoubletPlot from './DoubletPlot';
import DoubletOverview from './DoubletOverview';
import StatsCard from './StatsCard';
import { useDoubletData } from './helpers/useDoubletData';
import { statsIn, dailyAverages } from './helpers/episodes';
import { fmtSpan, fmtWhen, tone } from './helpers/format';
import { DOUBLET, HISTORY_FROM, GT_REFRESH_WAIT_SEC } from '../../helpers/config';
import { toMs, toText, clock } from '../../helpers/time';
import { readParams, useUrlSync, pick } from '../../helpers/urlState';
import styles from './DoubletView.module.css';

const SHOW_KEYS = ['quiet', 'thump', 'beehive', 'neighbours'];
const DAY = 86400e3;

/** "a~b" (park-time texts) ↔ { a, b } in ms. */
const readSpan = (raw) => {
  const [a, b] = (raw ?? '').split('~').map(toMs);
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? { a, b } : null;
};

/**
 * Doublet Pool's thumping since HISTORY_FROM: quiet periods and durations with running averages, Beehive and
 * its lead-up, and nearby geysers. Pick a start and span to look at; click twice on the plot to mark a span
 * and get its averages and CV. The last 24 hours are always summarised in the sidebar.
 */
export default function DoubletView({ active, dark }) {
  const fromUrl = useMemo(() => readParams('doublet'), []);
  const { data, loading, error, reload } = useDoubletData(active);

  const [spanH, setSpanH] = useState(() => pick(fromUrl.span, DOUBLET.spansH, 24));
  const [start, setStart] = useState(() => toMs(fromUrl.from)); // NaN = show the latest
  const [mark, setMark] = useState(() => readSpan(fromUrl.sel));
  const [avgN, setAvgN] = useState(() => pick(fromUrl.avg, DOUBLET.avgEpisodes, 7));
  const [show, setShow] = useState(() => {
    const list = fromUrl.show?.split(',');
    return Object.fromEntries(SHOW_KEYS.map((k) => [k, list ? list.includes(k) : true]));
  });

  const spanMs = spanH * 3600e3;
  const latest = (data?.to ?? Date.now()) - spanMs;
  const from = Number.isFinite(start) ? start : latest;
  const to = from + spanMs;

  useUrlSync('doublet', {
    from: Number.isFinite(start) ? toText(start) : null,
    span: spanH,
    sel: mark ? `${toText(mark.a, true)}~${toText(mark.b, true)}` : null,
    avg: avgN,
    show: SHOW_KEYS.filter((k) => show[k]).join(','),
  }, { active, defaults: { span: 24, avg: 7, show: SHOW_KEYS.join(',') } });

  // Refresh at most once a minute (GeyserTimes' rule)
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!data) return undefined;
    const until = data.to + GT_REFRESH_WAIT_SEC * 1000;
    const tick = () => setWait(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [data]);

  const last24 = useMemo(() => (data ? statsIn(data.episodes, data.to - DAY, data.to) : null), [data]);
  const markStats = useMemo(() => (data && mark ? statsIn(data.episodes, mark.a, mark.b) : null), [data, mark]);
  const daily = useMemo(() => (data ? dailyAverages(data.episodes, data.from, data.to) : []), [data]);
  const spanColor = tone(DOUBLET.span, dark);

  const sidebar = (
    <>
      <Section title="Show">
        <div className={styles.form}>
          <label className={styles.row}><span className={styles.lab}>From</span>
            <DateTime24 value={toText(from)} label="Show from" onChange={(t) => { const ms = toMs(t); if (Number.isFinite(ms)) setStart(ms); }} />
          </label>
          <div className={styles.row}><span className={styles.lab}>Span</span>
            <select value={spanH} onChange={(e) => setSpanH(Number(e.target.value))} aria-label="Span">
              {DOUBLET.spansH.map((h) => <option key={h} value={h}>{h < 48 ? `${h} h` : `${h / 24} days`}</option>)}
            </select>
            <button type="button" onClick={() => setStart(from - spanMs)} aria-label="Back one span">◀</button>
            <button type="button" onClick={() => setStart(Math.min(latest, from + spanMs))} aria-label="Forward one span">▶</button>
            <button type="button" onClick={() => setStart(NaN)} disabled={!Number.isFinite(start)}>Latest</button>
          </div>
          <div className={styles.row}>
            <button type="button" onClick={reload} disabled={loading || wait > 0}
                    title={wait > 0 ? 'GeyserTimes asks for no more than one request a minute' : 'Load the latest entries'}>
              {loading ? 'Loading…' : wait > 0 ? `Refresh (${wait} s)` : 'Refresh'}
            </button>
            {data && <span className={styles.muted}>loaded {clock(data.to, 'HH:mm')}</span>}
          </div>
        </div>
        <Note>Everything on GeyserTimes since {HISTORY_FROM} loads when this tab opens.</Note>
        {error && <Note error>{error}</Note>}
        {data?.failed.length > 0 && <Note error>Not found on GeyserTimes: {data.failed.map((f) => f.gt).join(', ')}. Check the names in DOUBLET (config.js).</Note>}
      </Section>

      <Section title="Last 24 hours">
        {last24 ? <StatsCard stats={last24} dark={dark} /> : <Note>{loading ? 'Loading…' : '–'}</Note>}
      </Section>

      <Section title="Marked span">
        {markStats ? (
          <>
            <StatsCard title={`${fmtWhen(mark.a)} → ${fmtWhen(mark.b)} · ${fmtSpan(mark.b - mark.a)}`} stats={markStats} accent={spanColor} dark={dark} />
            <button type="button" className={styles.small} onClick={() => setMark(null)}>Clear</button>
          </>
        ) : <Note>Click the plot twice to mark a span. Drag its edges to adjust; right-click it to clear.</Note>}
      </Section>

      <Section title="Plot">
        <div className={styles.checks}>
          {[['quiet', 'Quiet period'], ['thump', 'Thumping duration'], ['beehive', 'Beehive & indicators'],
            ['neighbours', DOUBLET.neighbours.map((n) => n.name).join(', ')]].map(([k, text]) => (
            <label key={k}><input type="checkbox" checked={show[k]} onChange={() => setShow((s) => ({ ...s, [k]: !s[k] }))} />{text}</label>
          ))}
        </div>
        <label className={styles.row}>Running average
          <select value={avgN} onChange={(e) => setAvgN(Number(e.target.value))}>
            {DOUBLET.avgEpisodes.map((n) => <option key={n} value={n}>{n === 1 ? 'off' : `${n} episodes`}</option>)}
          </select>
        </label>
        <Note>
          Starts are to the second (from each entry's observer note). Gaps over {DOUBLET.maxIntervalMin} min between starts are
          holes in the record: no interval or quiet period is counted across them. Stats use the episodes that start in the span.
          CV = standard deviation ÷ average.
        </Note>
        <Note>Data: <a href="https://geysertimes.org" target="_blank" rel="noreferrer">GeyserTimes.org</a></Note>
      </Section>
    </>
  );

  return (
    <ViewLayout active={active} sidebar={sidebar}>
      {!data && <div className={styles.empty}>{loading ? 'Loading entries from GeyserTimes…' : error ? '' : ' '}</div>}
      {data && (
        <>
          <Section title="Overview" extra={<span>{HISTORY_FROM} → now · click to jump</span>}>
            <DoubletOverview data={data} daily={daily} from={from} to={to} show={show}
                             onPick={(t) => setStart(Math.min(latest, t - spanMs / 2))} />
          </Section>
          <Section title="Doublet Pool thumping" extra={<span>{fmtWhen(from)} → {fmtWhen(to)} · {clock(to, 'ZZZZ')}</span>}>
            <DoubletPlot data={data} from={from} to={to} show={show} avgN={avgN}
                         span={mark} setSpan={setMark} spanStats={markStats} dark={dark} />
          </Section>
        </>
      )}
    </ViewLayout>
  );
}
