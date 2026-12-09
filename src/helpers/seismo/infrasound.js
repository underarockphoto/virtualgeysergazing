import * as sp from 'seisplotjs';
import { stationOf } from '../config';

const { DateTime } = sp.luxon;

// YGH's four infrasound sensors (kept for older code; each station's are in STATIONS in config)
export const SENSORS = stationOf('YGH').sensors;
/** A station's infrasound sensors: { loc: { lat, lon, sens } }. */
export const sensorsOf = (sta) => stationOf(sta).sensors;

/**
 * Fetch all of a station's infrasound sensors. Returns one Seismogram per sensor.
 * fetchInfrasound(2)                   -> YGH, the last 2 minutes
 * fetchInfrasound(start, end, 'YBB')   -> a specific range (luxon DateTimes) at YBB
 */
export async function fetchInfrasound(minutesOrStart, maybeEnd, sta = 'YGH') {
  const end = maybeEnd ?? DateTime.utc();
  const start = maybeEnd ? minutesOrStart : end.minus({ minutes: minutesOrStart });
  const query = new sp.fdsndataselect.DataSelectQuery()
    .networkCode('WY')
    .stationCode(sta)
    .locationCode('*') // all the station's sensors (01-04)
    .channelCode('HDF') // infrasound
    .startTime(start)
    .endTime(end)
    .nodata(404);
  const list = await query.querySeismograms(); // [] if the archive has nothing yet
  return list.filter((s) => sensorsOf(sta)[s.locationCode]); // only the sensors we know the position of
}

/**
 * Filter one sensor's Seismogram to 3–12 Hz (zero-phase) and convert counts → pascals.
 * Each continuous segment is filtered separately, so gaps stay gaps.
 */
export function filterToPa(seis, lowHz = 3, highHz = 12) {
  const sens = sensorsOf(seis.stationCode)[seis.locationCode].sens;
  const segs = seis.segments.map((seg) => {
    const y = Float32Array.from(seg.y);
    let mean = 0;
    for (const v of y) mean += v;
    mean /= y.length;
    for (let i = 0; i < y.length; i++) y[i] = (y[i] - mean) / sens;
    sp.filter.createButterworth(4, sp.filter.BAND_PASS, lowHz, highHz, seis.samplePeriod).filterInPlace(y);
    y.reverse();
    sp.filter.createButterworth(4, sp.filter.BAND_PASS, lowHz, highHz, seis.samplePeriod).filterInPlace(y);
    y.reverse();
    return seg.cloneWithNewData(y);
  });
  return new sp.seismogram.Seismogram(segs);
}
