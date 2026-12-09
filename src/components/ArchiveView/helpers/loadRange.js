import { fetchInfrasound, filterToPa } from '../../../helpers/seismo/infrasound';
import { toCommonGrid } from '../../../helpers/seismo/beam';
import { fetchSeismic } from '../../../helpers/seismo/seismic';
import { WARMUP_SEC, SEIS_WARMUP_SEC, MAX_RANGE_H, INFRA_BAND } from '../../../helpers/config';
import { DateTime } from '../../../helpers/time';

/**
 * Download a fixed past range [startMs, endMs] of infrasound and seismic.
 * Extra data is fetched on BOTH sides so the zero-phase filters settle at each edge
 * (the live view can only pad the start; here the end is in the past, so we can pad it too).
 * Returns the same shape as the live view's data: { grid, infraRaw, seisRaw, seisError, start, end }.
 */
export async function loadRange(startMs, endMs, sta = 'YGH', seisSta = sta) {
  if (!(endMs > startMs)) throw new Error('End must be after start.');
  if (endMs - startMs > MAX_RANGE_H * 3600e3) throw new Error(`Pick ${MAX_RANGE_H} hours or less.`);
  const start = DateTime.fromMillis(startMs, { zone: 'utc' });
  const end = DateTime.fromMillis(endMs, { zone: 'utc' });

  const [infra, seis] = await Promise.allSettled([
    fetchInfrasound(start.minus({ seconds: WARMUP_SEC }), end.plus({ seconds: WARMUP_SEC }), sta),
    fetchSeismic(start.minus({ seconds: SEIS_WARMUP_SEC }), end.plus({ seconds: SEIS_WARMUP_SEC }), seisSta),
  ]);

  if (infra.status === 'rejected') throw infra.reason;
  if (infra.value.length < 3) throw new Error('Fewer than 3 infrasound sensors have data in this range.');
  const grid = toCommonGrid(infra.value.map((s) => filterToPa(s, ...INFRA_BAND)));

  let seisRaw = null, seisError = '';
  if (seis.status === 'rejected') seisError = 'Seismic: ' + seis.reason.message;
  else if (!seis.value.length) seisError = 'Seismic: no data in this range.';
  else seisRaw = seis.value; // filtered per band when drawn (helpers/seismicTraces.js)

  return { sta, seisSta, grid, infraRaw: infra.value, seisRaw, seisError, start: startMs, end: endMs };
}
