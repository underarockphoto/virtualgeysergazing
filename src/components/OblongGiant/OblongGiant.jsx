import { useEffect, useState } from 'react';
import { ViewLayout, Section, Note } from '../Layout/Layout';
import IntervalPlot from './IntervalPlot';
import { useEruptionHistory } from './helpers/useEruptionHistory';
import { fmtHours, fmtWhen, median } from './helpers/format';
import { FEEDS, HISTORY_FROM, GT_REFRESH_WAIT_SEC, colorOf } from '../../helpers/config';
import { clock } from '../../helpers/time';
import styles from './OblongGiant.module.css';

const oblong = FEEDS.find((f) => f.id === 'oblong');
const giant = FEEDS.find((f) => f.id === 'giant');

/**
 * Oblong & Giant: Oblong's intervals since HISTORY_FROM with Giant's eruptions marked.
 * Loads from GeyserTimes when the tab is first opened; Refresh loads again (at most once a minute).
 */
export default function OblongGiant({ active, dark }) {
  const { data, loading, error, reload } = useEruptionHistory(active);
  const [wait, setWait] = useState(0); // seconds until Refresh is allowed again

  useEffect(() => {
    if (!data) return undefined;
    const until = data.to + GT_REFRESH_WAIT_SEC * 1000;
    const tick = () => setWait(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [data]);

  const hours = data?.intervals.map((i) => i.hours) ?? [];
  const lastGiant = data?.giant.at(-1);
  const lastOblong = data?.oblong.at(-1);

  const sidebar = (
    <Section title="Oblong & Giant">
      <Note>Every Oblong and Giant eruption on GeyserTimes since {HISTORY_FROM}. Loaded when this tab opens.</Note>
      <button type="button" className={styles.refresh} onClick={reload} disabled={loading || wait > 0}
              title={wait > 0 ? 'GeyserTimes asks for no more than one request a minute' : 'Load the latest eruptions'}>
        {loading ? 'Loading…' : wait > 0 ? `Refresh (${wait} s)` : 'Refresh'}
      </button>
      {error && <Note error>{error}</Note>}
      {data && (
        <dl className={styles.stats}>
          <dt>Oblong eruptions</dt><dd>{data.oblong.length}</dd>
          <dt>Median interval</dt><dd>{fmtHours(median(hours))}</dd>
          <dt>Range</dt><dd>{fmtHours(Math.min(...hours))} – {fmtHours(Math.max(...hours))}</dd>
          <dt>Last Oblong</dt><dd>{lastOblong ? fmtWhen(lastOblong.time) : '–'}</dd>
          <dt>Giant eruptions</dt><dd>{data.giant.length}</dd>
          <dt>Last Giant</dt><dd>{lastGiant ? fmtWhen(lastGiant.time) : '–'}</dd>
          <dt>Loaded</dt><dd>{clock(data.to, 'HH:mm ZZZZ')}</dd>
        </dl>
      )}
      <Note>
        Entries marked "in eruption" are left out; an Oblong entry within {oblong.gt.minIntervalMin / 60} h of the
        one before counts as the same eruption. Hollow dots: an approximate time.
      </Note>
      <Note>Data: <a href="https://geysertimes.org" target="_blank" rel="noreferrer">GeyserTimes.org</a></Note>
    </Section>
  );

  return (
    <ViewLayout active={active} sidebar={sidebar}>
      <Section title="Oblong intervals" extra={(
        <span className={styles.legend}>
          <span><i className={styles.dot} style={{ background: colorOf(oblong, dark) }} />Oblong (hours since the one before)</span>
          <span><i className={styles.bar} style={{ background: colorOf(giant, dark) }} />Giant eruption</span>
        </span>
      )}>
        {!data && !error && <div className={styles.empty}>{loading ? 'Loading eruptions from GeyserTimes…' : ' '}</div>}
        {data && (
          <IntervalPlot data={data} oblongColor={colorOf(oblong, dark)} giantColor={colorOf(giant, dark)} key={dark ? 'd' : 'l'} />
        )}
      </Section>
    </ViewLayout>
  );
}
