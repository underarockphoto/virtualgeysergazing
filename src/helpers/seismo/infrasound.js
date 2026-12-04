import * as sp from 'seisplotjs';

const { DateTime } = sp.luxon;

// The four YGH infrasound sensors: position and sensitivity (digital counts per pascal)
export const SENSORS = {
  '01': { lat: 44.4664, lon: -110.83074, sens: 11000 },
  '02': { lat: 44.46622, lon: -110.83088, sens: 11000 },
  '03': { lat: 44.46653, lon: -110.83084, sens: 12000 },
  '04': { lat: 44.46631, lon: -110.83044, sens: 12120 },
};

/**
 * Fetch all four infrasound sensors. Returns one Seismogram per sensor.
 * fetchInfrasound(2)            -> the last 2 minutes
 * fetchInfrasound(start, end)   -> a specific range (luxon DateTimes)
 */
export async function fetchInfrasound(minutesOrStart, maybeEnd) {
  const end = maybeEnd ?? DateTime.utc();
  const start = maybeEnd ? minutesOrStart : end.minus({ minutes: minutesOrStart });
  const query = new sp.fdsndataselect.DataSelectQuery()
    .networkCode('WY')
    .stationCode('YGH')
    .locationCode('*') // all four sensors (01-04)
    .channelCode('HDF') // infrasound
    .startTime(start)
    .endTime(end)
    .nodata(404);
  return query.querySeismograms(); // [] if the archive has nothing yet
}

/**
 * Filter one sensor's Seismogram to 3–12 Hz (zero-phase) and convert counts → pascals.
 * Each continuous segment is filtered separately, so gaps stay gaps.
 */
export function filterToPa(seis, lowHz = 3, highHz = 12) {
  const sens = SENSORS[seis.locationCode].sens;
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
