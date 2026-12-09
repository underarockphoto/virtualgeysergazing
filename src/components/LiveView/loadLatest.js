import { fetchInfrasound, filterToPa } from '../../helpers/seismo/infrasound';
import { toCommonGrid } from '../../helpers/seismo/beam';
import { fetchSeismic } from '../../helpers/seismo/seismic';
import { WARMUP_SEC, SEIS_WARMUP_SEC, INFRA_BAND } from '../../helpers/config';
import { DateTime } from '../../helpers/time';

/**
 * Download the latest `minutes` of infrasound and seismic in parallel.
 *  - Infrasound is filtered and lined up once; every feed is aimed from this grid.
 *  - Seismic is kept raw and filtered per band when drawn. A seismic failure doesn't block the infrasound.
 * Returns { sta, seisSta, grid, infraRaw, seisRaw, seisError, start, end } with times in ms.
 *  - `grid` is the default band (INFRA_BAND); `infraRaw` is kept so feeds with their own band can filter it (gridForBand).
 */
export async function loadLatest(minutes, sta = 'YGH', seisSta = sta) {
  const end = DateTime.utc();
  const start = end.minus({ minutes });
  const [infra, seis] = await Promise.allSettled([
    fetchInfrasound(start.minus({ seconds: WARMUP_SEC }), end, sta),
    fetchSeismic(start.minus({ seconds: SEIS_WARMUP_SEC }), end, seisSta),
  ]);

  if (infra.status === 'rejected') throw infra.reason;
  if (infra.value.length < 3) throw new Error('Fewer than 3 infrasound sensors returned data yet.');
  const grid = toCommonGrid(infra.value.map((s) => filterToPa(s, ...INFRA_BAND)));

  let seisRaw = null, seisError = '';
  if (seis.status === 'rejected') seisError = 'Seismic: ' + seis.reason.message;
  else if (!seis.value.length) seisError = 'Seismic: no channels available yet.';
  else seisRaw = seis.value; // filtered per band when drawn (helpers/seismicTraces.js)

  return { sta, seisSta, grid, infraRaw: infra.value, seisRaw, seisError, start: start.toMillis(), end: end.toMillis() };
}
